#!/bin/bash
# Pod entrypoint. The Python environment (~13 GB), the models and the TensorRT engines aren't
# in the image: they live as archives on the global volume (GLOBAL_DIR, free up to 100 GB, no
# monthly cost while unused) and are unpacked to the container disk here in parallel, or built
# first if this release has no environment archive yet (~15 min, once).
# Meanwhile a tiny status server answers /health with the stage, so api/runpod.php and the
# page can show progress; server.py takes port 8000 over once the environment is ready.
set -euo pipefail

PORT="${PORT:-8000}"
RELEASE="$(sha256sum /app/install-env.sh | cut -c1-12)"   # a new install script = a new environment
ENVS="${GLOBAL_DIR:-/global}/envs"
ARCHIVE="$ENVS/env-$RELEASE.tar.zst"
STAGE_FILE=/tmp/stage

stage() { printf '%s' "$1" > "$STAGE_FILE"; echo "[start] $1"; }

# /health while the environment is set up (the system python3, not the env)
stage "preparing"
python3 - "$PORT" "$STAGE_FILE" <<'EOF' &
import http.server, json, sys
port, stage_file = int(sys.argv[1]), sys.argv[2]
class Status(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps({"ready": False, "stage": open(stage_file).read()}).encode()
        self.send_response(200 if self.path == "/health" else 503)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *args):
        pass
http.server.HTTPServer(("0.0.0.0", port), Status).serve_forever()
EOF
STATUS_PID=$!

# Everything big lives on the global volume (GLOBAL_DIR) as a few archives and is unpacked
# onto this pod's own disk, in parallel: the environment, the model cache and the TensorRT
# engines of this GPU (default size). The volume is object storage: one stream reads only
# ~65 MB/s, but streams add up (6 gave ~330 MB/s), so each archive is first copied to local
# disk in several parallel range reads (pfetch), then unpacked and deleted. Nothing runs
# from the volume itself (no atomic rename, slow small files).
GLOBAL="${GLOBAL_DIR:-/global}"
HF_ARCHIVE="$GLOBAL/hf/hub.tar"
STREAMS=4                      # per archive; three archives at once = 12 reads at a time
PIECE=$(( 256 * 1024 * 1024 ))
TMP=/workspace/tmp
mkdir -p /workspace/hf /workspace/engines "$TMP"

# pfetch SRC DST: copies SRC to DST in 256 MB pieces, $STREAMS at a time. Every piece is retried:
# the volume's mount sometimes fails a read with "Cannot allocate memory" under load, and a
# piece that silently stayed empty would make a corrupt archive. Fails if a piece can't be read.
pfetch() {
    local src="$1" dst="$2" size units
    size=$(stat -c %s "$src"); units=$(( (size + PIECE - 1) / PIECE ))
    : > "$dst"
    export PF_SRC="$src" PF_DST="$dst" PF_PIECE="$PIECE"
    seq 0 $(( units - 1 )) | xargs -P "$STREAMS" -I{} bash -c '
        for try in 1 2 3 4 5 6 7 8; do
            dd if="$PF_SRC" of="$PF_DST" bs=16M iflag=skip_bytes,count_bytes oflag=seek_bytes conv=notrunc status=none \
                skip=$(( {} * PF_PIECE )) seek=$(( {} * PF_PIECE )) count="$PF_PIECE" && exit 0
            sleep "$try"
        done
        echo "[start] could not read piece {} of $PF_SRC" >&2; exit 1'
    [ "$(stat -c %s "$dst")" = "$size" ]
}
# unpack ARCHIVE DIR [zstd]: fetch ARCHIVE, extract it into DIR, delete the local copy.
# --no-same-owner: archives were packed under a user namespace; chown fails there, and the resulting
# non-zero tar status skipped the delete and reported a failed unpack.
unpack() {
    local archive="$1" dir="$2" local_copy="$TMP/$(basename "$1")"
    pfetch "$archive" "$local_copy" || { rm -f "$local_copy"; return 1; }
    if [ "${3:-}" = zstd ]; then tar --no-same-owner -I 'zstd -T0' -xf "$local_copy" -C "$dir"; else tar --no-same-owner -xf "$local_copy" -C "$dir"; fi
    rm -f "$local_copy"
}

gpu="$(nvidia-smi --query-gpu=name --format=csv,noheader 2>/dev/null | head -1 | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+|-+$//g' || true)"
size="$(sed -nE 's/^width: *([0-9]+).*/\1/p' /app/config.yaml | head -1)"
case "${START_SIZE:-}" in 512|768|1024) size="$START_SIZE" ;; esac  # server.py loads this size first
ENGINE_ARCHIVE="$GLOBAL/engines/${gpu}-${size:-512}.tar"

t0=$(date +%s)
unpack_models() {
    if [ -f "$HF_ARCHIVE" ]; then
        unpack "$HF_ARCHIVE" /workspace/hf
        echo "[start] models unpacked after $(( $(date +%s) - t0 ))s"
    else
        echo "[start] no model archive on the global volume: the models download on first load"
    fi
}
unpack_engines() {
    # a missing archive is normal (new GPU type or size): server.py builds them and saves them
    if [ -n "$gpu" ] && [ -f "$ENGINE_ARCHIVE" ]; then
        unpack "$ENGINE_ARCHIVE" /workspace/engines
        echo "[start] engines for $gpu unpacked after $(( $(date +%s) - t0 ))s"
    fi
}
stage "unpacking the AI"
unpack_models & MODELS_PID=$!
unpack_engines & ENGINES_PID=$!

if [ -f "$ARCHIVE" ]; then
    unpack "$ARCHIVE" / zstd || { echo "[start] environment unpack failed, retrying once"; rm -rf /opt/env; unpack "$ARCHIVE" / zstd; }
    echo "[start] environment unpacked after $(( $(date +%s) - t0 ))s"
else
    stage "installing the AI (first start of this release, about 15 min)"
    bash /app/install-env.sh
    stage "saving the AI for the next starts"
    mkdir -p "$ENVS"
    tmp="$ARCHIVE.tmp.$$"
    tar -I 'zstd -T0 -3' -cf "$tmp" -C / opt/env
    mv "$tmp" "$ARCHIVE"
    # Older releases' archives are no longer used
    find "$ENVS" -maxdepth 1 -name 'env-*.tar.zst' ! -name "env-$RELEASE.tar.zst" -delete
fi
wait "$MODELS_PID" "$ENGINES_PID" || echo "[start] an unpack failed; the server loads what is missing itself"
echo "[start] environment, models and engines ready after $(( $(date +%s) - t0 ))s (release $RELEASE)"

# First start without a model archive: save the cache the server just downloaded, once it is up
if [ ! -f "$HF_ARCHIVE" ]; then
    (
        until python3 -c "import json, sys, urllib.request; sys.exit(0 if json.load(urllib.request.urlopen('http://127.0.0.1:$PORT/health', timeout=5)).get('ready') else 1)" 2>/dev/null; do sleep 10; done
        mkdir -p "$GLOBAL/hf" && tar -cf "$HF_ARCHIVE.tmp" -C /workspace/hf hub && mv "$HF_ARCHIVE.tmp" "$HF_ARCHIVE" \
            && echo "[start] saved the model archive"
    ) &
fi

# (it may already be gone; under set -e a failing kill would end the script)
kill "$STATUS_PID" 2>/dev/null || true
wait "$STATUS_PID" 2>/dev/null || true
exec /opt/env/venv/bin/python /app/server.py
