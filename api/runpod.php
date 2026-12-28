<?php
// On-demand RunPod GPU backend for diffusionlab.de.
//
//   POST api/runpod.php?action=start   create the GPU pod (or join the running one) -> { state, session }
//   GET  api/runpod.php?action=status&session=...  -> { state, podUrl?, token? }
//   GET  api/runpod.php?action=size    -> { size? }: the output size of the GPU that is up, so the
//                                      page shows it before Start (no RunPod call)
//   POST api/runpod.php?action=stop    body { session, cancel? }: leave; an idle pod stops itself.
//                                      cancel (pressed during startup) stops a pod that is still
//                                      booting, unless others wait for it or a webhook warmed it
//   GET  api/runpod.php?action=ice&session=...     -> { iceServers }: short-lived TURN relay
//                                      credentials, only for the visitor who has the GPU
//
// Webhooks (e.g. Apple Shortcuts), authorised by the X-Webhook-Key header instead of the origin:
//   POST api/runpod.php?action=warm&size=512|768|1024   start the GPU without joining the queue; an
//                                      unused GPU of another size is switched or replaced
//   POST api/runpod.php?action=shutdown[&force=1]       stop it now; refused while someone uses it
//   POST api/runpod.php?action=check                    is it up? Read-only, starts and stops nothing
//
// state is one of: starting (pod booting), loading (container up, models loading),
// ready (pod /health says ready; podUrl + token are returned), stopped, error. While
// loading, `stage` carries the pod's own progress label (e.g. "loading models").
//
// One pod at a time, created from a RunPod template; the models, environment and TensorRT
// engines are archives on a global volume that the pod unpacks at boot. After a session it stays on standby for its idle time
// (IDLE_MINUTES, 5), so starting again is quick, then stops itself; it is stopped, not
// deleted: a stopped pod costs nothing and resumes on the same host with its image cached.
// If that host has no free GPU, or RUNPOD_IMAGE names a newer release, a new pod is
// created instead. The time limit and an external cron are the safety nets.
//
// Settings and the RunPod API key are read from api/.secrets/runpod.json, which
// .htaccess blocks for web access and deploy.sh uploads from .env. The browser never
// sees the API key; it gets a short-lived HMAC token that the pod verifies.
//
// Safeguards (as in daydream.php): same-site requests only, fixed actions, the pod id
// only ever comes from our own state file or the RunPod API (never from the request),
// outgoing requests only to the RunPod API and our own pod's proxy URL, rate limits
// on starts, and generic errors without details.
declare(strict_types=1);

ini_set('display_errors', '0');

const RUNPOD_API = 'https://api.runpod.io/v2/';
const SECRETS_DIR = __DIR__ . '/.secrets';
const CONFIG_FILE = SECRETS_DIR . '/runpod.json';
const STATE_FILE = SECRETS_DIR . '/runpod-state.json';
const RATE_FILE = SECRETS_DIR . '/runpod-starts.json';
const ALLOWED_HOSTS = ['diffusionlab.de', 'www.diffusionlab.de'];
const STARTS_PER_VISITOR_PER_HOUR = 6;
const STARTS_PER_HOUR = 30;
const MAX_BODY_BYTES = 1024;
const CLIENT_TIMEOUT_SECONDS = 90;   // a browser that stopped polling for this long has left
const TOKEN_TTL_SECONDS = 1200;      // the page fetches a fresh token from status while it runs
const DEFAULT_MAX_SESSION_MINUTES = 60;
const POD_ID_PATTERN = '/^[a-z0-9]{8,32}$/';
const SESSION_PATTERN = '/^[a-f0-9]{32}$/';
const TURN_API = 'https://rtc.live.cloudflare.com/v1/turn/keys/';
const TURN_KEY_PATTERN = '/^[A-Za-z0-9]{16,64}$/';
const SIZES = ['512', '768', '1024'];
const WEBHOOK_ACTIONS = ['warm', 'shutdown', 'check'];

function respond(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode($body);
    exit;
}

function fail(int $status, string $message): never
{
    respond($status, ['success' => false, 'error' => $message]);
}

function base64url(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

// v1.<payload>.<signature>; the pod checks the signature, that `pod` is its own id and `exp`
function issueToken(string $secret, string $podId): string
{
    $payload = base64url(json_encode(['pod' => $podId, 'exp' => time() + TOKEN_TTL_SECONDS]));
    return 'v1.' . $payload . '.' . base64url(hash_hmac('sha256', 'v1.' . $payload, $secret, true));
}

function loadConfig(): array
{
    $config = is_readable(CONFIG_FILE) ? json_decode((string) file_get_contents(CONFIG_FILE), true) : null;
    if (
        !is_array($config) || empty($config['apiKey']) || empty($config['tokenSecret'])
        || empty($config['templateId']) || empty($config['gpuIds']) || !is_array($config['gpuIds'])
    ) {
        error_log('runpod.php: missing or incomplete ' . CONFIG_FILE);
        fail(500, 'Backend is not configured');
    }
    return $config;
}

// Calls the RunPod REST API. Returns [status, decoded body]; status 0 = unreachable.
function runpod(array $config, string $method, string $path, ?array $body = null): array
{
    $curl = curl_init(RUNPOD_API . $path);
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $config['apiKey'], 'Content-Type: application/json'],
    ]);
    if ($body !== null) {
        curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($body));
    }
    $response = curl_exec($curl);
    $status = $response === false ? 0 : (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    $decoded = is_string($response) ? json_decode($response, true) : null;
    if ($status >= 400 || $status === 0) {
        // Log the API's message for us, never pass it to the browser
        $detail = is_array($decoded) ? ($decoded['detail'] ?? $decoded['error'] ?? '') : '';
        error_log("runpod.php: $method $path -> $status " . substr((string) $detail, 0, 200));
    }
    return [$status, is_array($decoded) ? $decoded : []];
}

function podUrl(array $config, string $podId): string
{
    return 'https://' . $podId . '-' . (int) ($config['port'] ?? 8000) . '.proxy.runpod.net';
}

// Asks the pod itself whether the models are loaded: [ready, stage, size]. The proxy answers
// 502/404 while the container boots.
function podHealth(array $config, string $podId): array
{
    $curl = curl_init(podUrl($config, $podId) . '/health');
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 8, // the pod answers slowly while it builds engines
    ]);
    $response = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    $health = is_string($response) ? json_decode($response, true) : null;
    if ($status !== 200 || !is_array($health)) {
        return [false, 'starting server', null];
    }
    // Only pass on a short, plain stage label (it is shown in the warm-up overlay)
    $stage = preg_replace('/[^a-zA-Z0-9 ,.()-]/', '', substr((string) ($health['stage'] ?? ''), 0, 80));
    $size = (string) ($health['size'] ?? '');
    return [($health['ready'] ?? false) === true, $stage, in_array($size, SIZES, true) ? (int) $size : null];
}

// The pod accepts UDP only from an address:port it has already sent to, so networks that use
// another port per destination (mobile carriers, VPN relays) can't reach it directly; they go
// through Cloudflare's TURN relay instead. The key stays here: the browser only gets
// credentials that expire. Returns [] without a key or on any error (= direct connection only).
function turnServers(array $config, int $ttl): array
{
    $keyId = (string) ($config['turnKeyId'] ?? '');
    $keyToken = (string) ($config['turnKeyToken'] ?? '');
    if (!preg_match(TURN_KEY_PATTERN, $keyId) || $keyToken === '') {
        return [];
    }
    $curl = curl_init(TURN_API . $keyId . '/credentials/generate-ice-servers');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode(['ttl' => $ttl]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $keyToken, 'Content-Type: application/json'],
    ]);
    $response = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    $data = is_string($response) ? json_decode($response, true) : null;
    if ($status < 200 || $status >= 300 || !is_array($data['iceServers'] ?? null)) {
        error_log("runpod.php: TURN credentials -> $status");
        return [];
    }
    $servers = [];
    foreach ($data['iceServers'] as $server) {
        // Browsers block port 53, and waiting for it delays the connection
        $urls = array_values(array_filter(
            (array) ($server['urls'] ?? []),
            fn($url) => is_string($url) && !preg_match('/:53(\?|$)/', $url)
        ));
        if ($urls !== []) {
            $servers[] = ['urls' => $urls] + array_intersect_key($server, ['username' => 0, 'credential' => 0]);
        }
    }
    return $servers;
}

// Asks a ready pod to rebuild its pipeline at another size (1-2 min, same GPU)
function resizePod(array $config, string $podId, string $size): bool
{
    $curl = curl_init(podUrl($config, $podId) . '/resize');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode(['size' => (int) $size]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . issueToken($config['tokenSecret'], $podId), 'Content-Type: application/json'],
    ]);
    curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    if ($status !== 200 && $status !== 202) {
        error_log("runpod.php: resize $podId -> $status");
        return false;
    }
    return true;
}

function createPod(array $config, string $size, int &$status): ?string
{
    $body = [
        'name' => 'diffusionlab-' . gmdate('Ymd-His'),
        'templateId' => $config['templateId'],
        'cloud' => $config['cloud'] ?? 'SECURE',
        'env' => [
            'MAX_SESSION_MINUTES' => (string) ($config['maxSessionMinutes'] ?? DEFAULT_MAX_SESSION_MINUTES),
            'START_SIZE' => $size, // the pod loads this size first
        ],
    ];
    if (!empty($config['ntfyTopic'])) {
        $body['env']['NTFY_TOPIC'] = $config['ntfyTopic']; // the pod pushes "ready" there
    }
    if (!empty($config['image'])) {
        $body['image'] = $config['image']; // the release to run; overrides the template's
    }
    if (!empty($config['dataCenterIds'])) {
        $body['dataCenterIds'] = array_values($config['dataCenterIds']);
    }
    // The global volume holds the archives the pod unpacks at boot (pod/start.sh): free up to
    // 100 GB, no monthly cost while unused, and not tied to one data center. The older network
    // volume is still supported (mounted at /workspace) until it is deleted.
    if (!empty($config['globalVolumeId'])) {
        $body['mounts'] = ['global' => [['volumeId' => $config['globalVolumeId'], 'path' => '/global']]];
    } elseif (!empty($config['networkVolumeId'])) {
        $body['mounts'] = ['network' => [['volumeId' => $config['networkVolumeId'], 'path' => '/workspace']]];
    }
    if (!empty($config['containerDiskGb'])) {
        $body['disk'] = (int) $config['containerDiskGb']; // the unpacked environment, models and engines live here
    }
    // create-pod places exactly the GPU type it is given, so try the list in order
    foreach ($config['gpuIds'] as $gpuId) {
        $body['gpu'] = ['id' => (string) $gpuId, 'count' => 1, 'minCudaVersion' => $config['minCudaVersion'] ?? '12.8'];
        [$status, $pod] = runpod($config, 'POST', 'pods', $body);
        $podId = (string) ($pod['id'] ?? '');
        if ($status >= 200 && $status < 300 && preg_match(POD_ID_PATTERN, $podId)) {
            return $podId;
        }
        // Bad key, out of money, rate limited, or no answer (the pod may exist): another GPU type
        // won't help. Anything else, "no stock" included, moves on to the next type.
        if (in_array($status, [0, 401, 402, 403, 429], true) || ($status >= 200 && $status < 300)) {
            break;
        }
    }
    return null;
}

function terminatePod(array $config, string $podId): void
{
    [$status] = runpod($config, 'DELETE', 'pods/' . $podId);
    if (($status >= 200 && $status < 300) || $status === 404) {
        return; // 404: already gone
    }
    error_log("runpod.php: could not terminate pod $podId; the cron has to catch it");
}

// Stopping keeps the pod for the next session: it then resumes on the same host with
// the image cached (seconds instead of minutes), and a stopped pod costs nothing here
// (no volume disk; the network volume bills either way).
function stopPod(array $config, string $podId): bool
{
    [$status] = runpod($config, 'POST', 'pods/' . $podId . '/action', ['action' => 'stop']);
    if (($status >= 200 && $status < 300) || $status === 409 || $status === 404) {
        return true; // 409: not running any more; 404: deleted
    }
    error_log("runpod.php: could not stop pod $podId; its idle watcher has to catch it");
    return false;
}

// Resumes our stopped pod. Fails (and the caller creates a new pod) when its host has no
// free GPU, or when it runs another image than the configured one (a new release).
function resumePod(array $config, array $pod): bool
{
    if (!empty($config['image']) && ($pod['image'] ?? '') !== $config['image']) {
        return false;
    }
    [$status] = runpod($config, 'POST', 'pods/' . $pod['id'] . '/action', ['action' => 'start']);
    return $status >= 200 && $status < 300;
}

// Caps pod starts (each one costs money) per visitor and in total. The owner (a caller who has
// already passed the webhook key check) is only held to the total.
function checkStartRate(int $now, bool $owner = false): void
{
    $rates = fopen(RATE_FILE, 'c+');
    if ($rates === false || !flock($rates, LOCK_EX)) {
        fail(503, 'Please try again');
    }
    // Owner starts are logged apart, so they don't use up the page's limit at the same address
    $visitor = $owner ? 'owner' : hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    $log = json_decode((string) stream_get_contents($rates), true) ?: [];
    $log = array_values(array_filter($log, fn($entry) => ($entry['t'] ?? 0) > $now - 3600));
    $mine = count(array_filter($log, fn($entry) => ($entry['v'] ?? '') === $visitor));
    if ((!$owner && $mine >= STARTS_PER_VISITOR_PER_HOUR) || count($log) >= STARTS_PER_HOUR) {
        fail(429, 'Too many starts, please wait a bit');
    }
    $log[] = ['t' => $now, 'v' => $visitor];
    ftruncate($rates, 0);
    rewind($rates);
    fwrite($rates, json_encode($log));
    flock($rates, LOCK_UN);
    fclose($rates);
}

// --- request checks -------------------------------------------------------------

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = (string) ($_GET['action'] ?? '');
$isWebhook = in_array($action, WEBHOOK_ACTIONS, true);

// The page's requests must come from our own site. Webhooks have no origin; they need the
// secret instead (checked below, once the settings are read).
$fetchSite = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
$originHost = parse_url($_SERVER['HTTP_ORIGIN'] ?? '', PHP_URL_HOST) ?: '';
if (!$isWebhook && $fetchSite !== 'same-origin' && !in_array($originHost, ALLOWED_HOSTS, true)) {
    fail(403, 'Requests are only accepted from diffusionlab.de');
}

$allowed = ['start' => 'POST', 'status' => 'GET', 'stop' => 'POST', 'warm' => 'POST', 'shutdown' => 'POST', 'check' => 'POST', 'ice' => 'GET', 'size' => 'GET'];
if (!isset($allowed[$action])) {
    fail(404, 'Unknown action');
}
if ($method !== $allowed[$action]) {
    fail(405, 'Method not allowed');
}

$session = (string) ($_GET['session'] ?? '');
if ($method === 'POST') {
    // stop is also sent with navigator.sendBeacon (text/plain), so don't insist on a content type
    $raw = (string) file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
    if (strlen($raw) > MAX_BODY_BYTES) {
        fail(413, 'Request too large');
    }
    $input = $raw === '' ? [] : json_decode($raw, true);
    if (!is_array($input)) {
        fail(400, 'Invalid JSON');
    }
    $session = (string) ($input['session'] ?? $session);
}
if ($session !== '' && !preg_match(SESSION_PATTERN, $session)) {
    fail(400, 'Invalid session');
}

// A warm-up without a size would swap a running GPU for a 512 one, so it has to name it
if ($action === 'warm' && !isset($_GET['size'])) {
    fail(400, 'Size missing');
}
$size = (string) ($_GET['size'] ?? '512');
if (!in_array($size, SIZES, true)) {
    fail(400, 'Size must be 512, 768 or 1024');
}

$config = loadConfig();
if ($isWebhook) {
    // No secret configured = webhooks are off
    $secret = (string) ($config['webhookSecret'] ?? '');
    if (strlen($secret) < 32 || !hash_equals($secret, (string) ($_SERVER['HTTP_X_WEBHOOK_KEY'] ?? ''))) {
        fail(403, 'Not allowed');
    }
}
$maxSessionSeconds = 60 * (int) ($config['maxSessionMinutes'] ?? DEFAULT_MAX_SESSION_MINUTES);

// Everything below runs under one lock on the state file, so two visitors can't
// create two pods
$handle = fopen(STATE_FILE, 'c+');
if ($handle === false || !flock($handle, LOCK_EX)) {
    fail(503, 'Please try again');
}
$state = json_decode((string) stream_get_contents($handle), true) ?: [];
$saveState = function (array $newState) use ($handle): void {
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, json_encode($newState));
    fflush($handle);
};
$now = time();
$podId = (string) ($state['podId'] ?? '');
if ($podId !== '' && !preg_match(POD_ID_PATTERN, $podId)) {
    $podId = ''; // never trust a malformed id, even from our own file
    $state = [];
}
$clients = array_filter(
    (array) ($state['clients'] ?? []),
    fn($lastSeen) => is_int($lastSeen) && $lastSeen > $now - CLIENT_TIMEOUT_SECONDS
);

// --- actions ----------------------------------------------------------------------
// state: podId (kept while the pod exists, also when stopped), startedAt (when the
// current run began; null while stopped), clients (session => last poll, in join order).
// One visitor at a time: the pod runs one stream (a new WebRTC connection replaces the
// old one), so the earliest session still polling has the GPU and the others queue. A
// queued session gets no token, so it can't connect and knock the active one off.

// start: a visitor's page joins. warm: the same pod handling, but nobody joins the queue.
if ($action === 'start' || $action === 'warm') {
    $warm = $action === 'warm';
    if (!$warm && $session === '') {
        $session = bin2hex(random_bytes(16));
    }
    $running = false;
    $rateChecked = false;
    if ($podId !== '') {
        [$status, $pod] = runpod($config, 'GET', 'pods/' . $podId);
        $podStatus = (string) ($pod['status'] ?? '');
        if ($status === 0 || ($status >= 400 && $status !== 404)) {
            fail(502, 'GPU backend is not reachable');
        } elseif (in_array($podStatus, ['RUNNING', 'PROVISIONING', 'STARTING'], true)) {
            $running = true; // join the running pod
        } elseif ($status !== 404 && $podStatus === 'EXITED') {
            checkStartRate($now, $warm);
            $rateChecked = true;
            // A stopped pod keeps the size it was created with, so a start for another size replaces it
            $otherSize = (string) ($pod['env']['START_SIZE'] ?? '512') !== $size;
            if (!$otherSize && resumePod($config, $pod)) {
                $state['startedAt'] = $now;
                $state['size'] = (int) $size;
                $running = true;
            } else {
                terminatePod($config, $podId); // no GPU on its host, outdated image or other size
            }
        } elseif ($status !== 404) {
            terminatePod($config, $podId); // ERROR / TERMINATED
        }
    }
    $joined = $running && empty($rateChecked); // it was already running
    // A webhook asks for a size: a GPU that runs another one is switched, or replaced while it
    // still boots. Never under someone's feet.
    if ($warm && $joined) {
        [$ready, , $podSize] = podHealth($config, $podId);
        // until it is ready, /health doesn't tell the size it is loading
        $current = $ready && $podSize !== null ? $podSize : (int) ($state['size'] ?? $pod['env']['START_SIZE'] ?? 512);
        if ($current !== (int) $size) {
            if ($clients !== []) {
                respond(200, ['success' => false, 'error' => 'GPU is in use', 'message' => "In use at $current px"]);
            }
            if ($ready) {
                if (!resizePod($config, $podId, $size)) {
                    fail(502, 'Could not switch the GPU size');
                }
                $state['size'] = (int) $size;
                $state['warm'] = true;
                $saveState($state);
                respond(200, ['success' => true, 'state' => 'loading', 'message' => "Switching to $size px · 1-2 min"]);
            }
            checkStartRate($now, $warm);
            $rateChecked = true;
            terminatePod($config, $podId);
            $running = $joined = false;
        }
    }
    if (!$running) {
        if (!$rateChecked) {
            checkStartRate($now, $warm);
        }
        $createStatus = 0;
        $podId = createPod($config, $size, $createStatus) ?? '';
        if ($podId === '') {
            $saveState([]);
            // The status code only, to tell no stock from an account problem; details are in the log
            fail(503, "No GPU available right now, please try again later (code $createStatus)");
        }
        $state = ['podId' => $podId, 'startedAt' => $now, 'size' => (int) $size];
        $clients = [];
    }
    // A visitor's cancel must not stop a GPU that the owner warmed up
    if ($warm) {
        $state['warm'] = true;
    } elseif (!$joined) {
        unset($state['warm']);
    }
    if (!$warm) {
        $clients[$session] = $now;
    }
    $state['clients'] = $clients;
    $saveState($state);
    if (!$warm) {
        respond(200, ['success' => true, 'state' => 'starting', 'session' => $session]);
    }
    if ($joined && podHealth($config, $podId)[0]) {
        respond(200, ['success' => true, 'state' => 'ready', 'message' => 'Already up']);
    }
    respond(200, ['success' => true, 'state' => 'starting', 'message' => "Starting · $size px · a few min"]);
}

if ($action === 'shutdown') {
    if ($podId === '') {
        respond(200, ['success' => true, 'state' => 'stopped', 'message' => 'GPU off']);
    }
    if ($clients !== [] && ($_GET['force'] ?? '') !== '1') {
        respond(409, ['success' => false, 'error' => 'GPU is in use', 'message' => 'GPU is in use, not stopped']);
    }
    if (!stopPod($config, $podId)) {
        fail(502, 'Could not stop the GPU');
    }
    $saveState(['podId' => $podId, 'startedAt' => null, 'clients' => []]);
    respond(200, ['success' => true, 'state' => 'stopped', 'message' => 'Stopped']);
}

// Reports only: no state change, and a stopped pod is left alone
if ($action === 'check') {
    $inUse = $clients !== [];
    $startedAt = (int) ($state['startedAt'] ?? 0);
    flock($handle, LOCK_UN); // don't hold up other requests while asking RunPod and the pod
    $podStatus = '';
    if ($podId !== '') {
        [$status, $pod] = runpod($config, 'GET', 'pods/' . $podId);
        if ($status === 0 || ($status >= 400 && $status !== 404)) {
            fail(502, 'GPU backend is not reachable');
        }
        $podStatus = $status === 404 ? '' : (string) ($pod['status'] ?? '');
    }
    if ($podStatus === 'ERROR') {
        $up = 'error';
        $message = 'Error';
    } elseif (!in_array($podStatus, ['RUNNING', 'PROVISIONING', 'STARTING'], true)) {
        $up = 'stopped';
        $message = 'GPU off';
    } elseif ($podStatus !== 'RUNNING' || empty($pod['runtime'])) {
        $up = 'starting';
        $message = 'Starting';
    } else {
        [$ready, $stage, $podSize] = podHealth($config, $podId);
        $up = $ready ? 'ready' : ($stage === 'error' ? 'error' : 'loading');
        $message = $ready ? ($inUse ? 'In use' : '') : ($up === 'error' ? 'Error' : 'Loading');
    }
    $result = ['success' => true, 'state' => $up];
    // What is running, what it costs and since when; nothing to report for a GPU that is off
    if ($up !== 'stopped') {
        $gpu = preg_replace('/^(NVIDIA )?(GeForce )?/', '', (string) ($pod['gpu']['id'] ?? ''));
        $bootSize = (string) ($state['size'] ?? $pod['env']['START_SIZE'] ?? '512');
        $outputSize = $up === 'ready' && $podSize !== null ? $podSize : (in_array($bootSize, SIZES, true) ? (int) $bootSize : null);
        $cost = (float) ($pod['cost'] ?? 0);
        $result += ['gpu' => $gpu, 'size' => $outputSize, 'costPerHour' => $cost, 'dataCenter' => (string) ($pod['dataCenterId'] ?? '')];
        // "RTX 4090 · 1024 px · $0.89/h · EU-RO-1" / "16:13 · 23 min · $0.34"; the state leads only when it is not simply up
        $message = implode(' · ', array_filter([
            $message,
            $gpu,
            $outputSize === null ? '' : $outputSize . ' px',
            $cost > 0 ? sprintf('$%.2f/h', $cost) : '',
            $result['dataCenter'],
        ]));
        if ($startedAt > 0) {
            $seconds = max(0, $now - $startedAt);
            $since = (new DateTime('@' . $startedAt))->setTimezone(new DateTimeZone('Europe/Berlin'));
            $result += ['startedAt' => $since->format(DATE_ATOM), 'durationSeconds' => $seconds];
            $message .= "\n" . $since->format('H:i') . ' · ' . intdiv($seconds, 60) . ' min';
            if ($cost > 0) {
                $result['estimatedCost'] = round($cost * $seconds / 3600, 2);
                $message .= sprintf(' · $%.2f', $result['estimatedCost']);
            }
        }
    }
    respond(200, $result + ['message' => $message]);
}

// From the state file only, so a page load costs no RunPod call. It can be out of date after the
// pod stopped itself; Start then just resumes a GPU of that size.
if ($action === 'size') {
    $up = $podId !== '' && !empty($state['startedAt']) && $now - (int) $state['startedAt'] <= $maxSessionSeconds;
    respond(200, ['success' => true] + ($up && isset($state['size']) ? ['size' => (int) $state['size']] : []));
}

if ($action === 'stop') {
    // Only leaves: the pod stays on standby, so starting again within its idle time
    // (IDLE_MINUTES, 5) takes seconds instead of a 2-4 min cold start. Its idle watcher
    // stops it after that (about $0.07 at $0.89/h); the time limit and the cron still apply.
    $mine = isset($clients[$session]);
    unset($clients[$session]);
    $state['clients'] = $clients;
    // Only for whoever was actually waiting, and only while it is still booting: a ready pod
    // stays on standby
    $released = ($input['cancel'] ?? false) === true && $mine && $clients === [] && $podId !== ''
        && !empty($state['startedAt']) && empty($state['warm']) && !podHealth($config, $podId)[0];
    if ($released) {
        [$status] = runpod($config, 'POST', 'pods/' . $podId . '/action', ['action' => 'stop']);
        if ($status >= 200 && $status < 300) {
            $state = ['podId' => $podId, 'startedAt' => null, 'clients' => []];
        } else {
            terminatePod($config, $podId); // RunPod can't stop it in this phase; nothing is lost yet
            $state = [];
        }
    }
    $saveState($state);
    respond(200, ['success' => true, 'state' => 'stopped', 'released' => $released]);
}

// Relay credentials cost traffic on our Cloudflare account: only the session that has the GPU
// (first in the queue) gets them, and they expire shortly after the pod's time limit.
if ($action === 'ice') {
    $active = $podId !== '' && !empty($state['startedAt']) && $session !== '' && array_key_first($clients) === $session;
    flock($handle, LOCK_UN); // don't hold up other requests while asking Cloudflare
    if (!$active) {
        fail(403, 'Not allowed');
    }
    respond(200, ['success' => true, 'iceServers' => turnServers($config, $maxSessionSeconds + 600)]);
}

// status. The page keeps polling (about every 15 s) during a session; that keeps its
// session alive and fetches a fresh token. An unknown or timed-out session gets
// "stopped" and has to call start again to (re)join the pod.
if ($podId === '' || empty($state['startedAt']) || !isset($clients[$session])) {
    respond(200, ['success' => true, 'state' => 'stopped']);
}
if ($now - (int) $state['startedAt'] > $maxSessionSeconds) {
    stopPod($config, $podId);
    $saveState(['podId' => $podId, 'startedAt' => null, 'clients' => []]);
    respond(200, ['success' => true, 'state' => 'stopped', 'reason' => 'time limit']);
}
$position = (int) array_search($session, array_keys($clients), true);
if ($position > 0) {
    $clients[$session] = $now; // keeps its place (an existing key doesn't move)
    $state['clients'] = $clients;
    $saveState($state);
    respond(200, ['success' => true, 'state' => 'queued', 'position' => $position]);
}

[$status, $pod] = runpod($config, 'GET', 'pods/' . $podId);
if ($status === 404) {
    $saveState([]); // deleted by the cron or by hand
    respond(200, ['success' => true, 'state' => 'stopped']);
}
if ($status === 0 || $status >= 400) {
    fail(502, 'GPU backend is not reachable');
}

$clients[$session] = $now;
$state['clients'] = $clients;
$podStatus = (string) ($pod['status'] ?? '');
$result = ['success' => true, 'uptime' => $now - (int) $state['startedAt'], 'costPerHour' => (float) ($pod['cost'] ?? 0)];
// While it boots, the size it was created for; once ready, what the pod itself reports
$bootSize = (string) ($state['size'] ?? $pod['env']['START_SIZE'] ?? '512');
if (in_array($bootSize, SIZES, true)) {
    $result['size'] = (int) $bootSize;
}
if ($podStatus === 'EXITED') {
    // Stopped itself (idle or time limit): keep it for the next start
    $state = ['podId' => $podId, 'startedAt' => null, 'clients' => []];
    $result['state'] = 'stopped';
} elseif ($podStatus === 'ERROR' || $podStatus === 'TERMINATED') {
    terminatePod($config, $podId);
    $state = [];
    $result['state'] = $podStatus === 'ERROR' ? 'error' : 'stopped';
} elseif ($podStatus !== 'RUNNING' || empty($pod['runtime'])) {
    $result['state'] = 'starting';
} elseif (!([$ready, $stage, $podSize] = podHealth($config, $podId))[0]) {
    $result['state'] = $stage === 'error' ? 'error' : 'loading';
    $result['stage'] = $stage;
} else {
    $result['state'] = 'ready';
    $result['podUrl'] = podUrl($config, $podId);
    $result['token'] = issueToken($config['tokenSecret'], $podId);
    if ($podSize !== null) {
        $result['size'] = $podSize; // older pod images don't report it
        $state['size'] = $podSize;   // a visitor may have switched it
    }
}
$saveState($state);
respond(200, $result);
