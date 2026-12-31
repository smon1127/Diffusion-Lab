// Smoke test for the web app: npm run smoke
// Needs Chromium: npx playwright-core install chromium-headless-shell
// Only files from this folder are loaded; every outside request is blocked.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');
const contract = require('./control-ids.json');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let server, browser, page, url;
const errors = [];

before(async () => {
    server = http.createServer((request, response) => {
        const file = path.join(ROOT, new URL(request.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
        if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(response);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${server.address().port}/`;
    // software WebGL, so it runs without a GPU
    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.route(request => !request.href.startsWith(url), route => route.abort());
});

after(async () => {
    await browser?.close();
    server?.close();
});

// The page finishes restoring settings shortly after it loads
const settle = () => page.waitForTimeout(1500);
const layerBox = id => page.locator(`#cameraLayersList [data-layer="${id}"] input[type="checkbox"]`);
const layerOn = id => page.evaluate(id => cameraLayerOn(id), id);
// Visible pixels of the composited picture
const painted = () => page.evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve, 500));
    const { canvas, ctx } = layerOutput;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 64) if (data[i] > 200) count++;
    return count;
});

async function drag(from, to, modifier) {
    if (modifier) await page.keyboard.down(modifier);
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 5 });
    await page.mouse.up();
    if (modifier) await page.keyboard.up(modifier);
}

test('the page loads', async () => {
    await page.goto(url);
    await page.getByText('Fluid only').click();
    await settle();
    assert.equal(await layerOn('fluid'), true);
    assert.deepEqual(errors, []);
});

test('the elements that remote control and saved settings use exist', async () => {
    const ids = [...Object.values(contract.ids).flat(), ...contract.sliders.flatMap(name => [`${name}Fill`, `${name}Value`])];
    const missing = await page.evaluate(ids => ids.filter(id => !document.getElementById(id)), [...new Set(ids)]);
    assert.deepEqual(missing, []);
    for (const id of contract.layers) assert.equal(await layerBox(id).count(), 1, `layer ${id}`);
});

test('layers toggle from the menu', async () => {
    await page.locator('.panel-header').click();
    await layerBox('fluid').uncheck();
    assert.equal(await layerOn('fluid'), false);
    assert.equal(await painted(), 0);
    await layerBox('color').check();
    assert.ok(await painted() > 0, 'the solid color fills the picture');
    await layerBox('color').uncheck();
    assert.equal(await painted(), 0);
});

test('Draw: a stroke and undo', async () => {
    await layerBox('draw').check();
    await page.evaluate(() => togglePanelVisibility()); // the menu is in the way
    await drag([300, 300], [600, 400], 'Shift');
    assert.ok(await painted() > 0);
    await page.keyboard.press('Control+z');
    assert.equal(await painted(), 0);
    await page.evaluate(() => togglePanelVisibility());
    await layerBox('draw').uncheck();
});

test('Draw 3D: strokes, joining, undo and turning', async () => {
    await layerBox('draw3d').check();
    assert.ok(await painted() > 0, 'the starter shape shows');
    await page.locator('#cameraLayersList [data-layer="draw3d"] .camera-layer-clear').click();
    assert.equal(await painted(), 0);
    await page.evaluate(() => togglePanelVisibility());
    await drag([300, 300], [500, 350]);
    const shape = await painted();
    assert.ok(shape > 0);
    // more lines than there are pieces: from one angle they join
    for (let i = 0; i < 10; i++) await drag([700 + i * 12, 150], [700 + i * 12, 300]);
    assert.equal(await page.evaluate(() => draw3d.strokes), 11);
    assert.ok(await painted() > shape);
    for (let i = 0; i < 10; i++) await page.keyboard.press('Control+z');
    assert.equal(await page.evaluate(() => draw3d.strokes), 1);
    // eight pieces render slowly without a GPU: wait for the picture to catch up
    let left = await painted();
    for (let tries = 0; left !== shape && tries < 20; tries++) left = await painted();
    assert.equal(left, shape);
    // a right-drag turns without drawing
    const before = await page.evaluate(() => draw3d.rotation);
    await page.mouse.move(600, 300);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(700, 300, { steps: 4 });
    await page.mouse.up({ button: 'right' });
    assert.notDeepEqual(await page.evaluate(() => draw3d.rotation), before);
    assert.equal(await page.evaluate(() => draw3d.strokes), 1);
    // spinning waits while drawing, and resumes a second later
    await page.evaluate(() => toggleDraw3d('spin'));
    const angle = () => page.evaluate(() => draw3d.rotation[0]);
    await page.mouse.move(300, 500);
    await page.mouse.down();
    const held = await angle();
    await page.waitForTimeout(1500);
    assert.equal(await angle(), held, 'still while drawing');
    await page.mouse.move(400, 500, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    assert.equal(await angle(), held, 'still just after');
    await page.waitForTimeout(1500);
    assert.notEqual(await angle(), held, 'spins again');
    await page.evaluate(() => { toggleDraw3d('spin'); togglePanelVisibility(); });
});

test('TouchOSC switches and clears Telegram', async () => {
    const send = (action, value) => page.evaluate(message => handleOSCMessage(message), { type: 'osc_message', action, value });
    const receive = () => page.evaluate(() => config.TELEGRAM_RECEIVE);
    await send('toggleTelegramReceive', false);
    await send('toggleTelegramReceive', false);
    assert.equal(await receive(), false);
    await send('toggleTelegramReceive', true);
    assert.equal(await receive(), true);
    await send('clearTelegramWaitlist', 1);
    await page.getByText('Clearing waitlist').waitFor();
});

test('a saved layer list from before Draw 3D gets it on top', async () => {
    await page.evaluate(() => saveToLocalStorage(STORAGE_KEYS.CAMERA_LAYERS,
        cameraSegmentation.layers.filter(layer => layer.id !== 'draw3d')));
    await page.reload();
    await settle();
    assert.equal(await page.evaluate(() => cameraSegmentation.layers[0].id), 'draw3d');
});

test('settings survive a reload', async () => {
    await page.evaluate(() => {
        updateSliderValue('density', 0.75);
        toggleBloom();
        setPrompt('smoke test prompt');
        savePrompts();
    });
    const read = () => page.evaluate(() => ({
        density: document.getElementById('densityValue').value,
        bloom: config.BLOOM,
        bloomToggle: document.getElementById('bloomToggle').classList.contains('active'),
        prompt: document.getElementById('promptInput').value,
        layers: cameraSegmentation.layers.filter(layer => layer.on).map(layer => layer.id)
    }));
    const saved = await read();
    await page.reload();
    await settle();
    assert.deepEqual(await read(), saved);
    assert.deepEqual(errors, []);
});

test('a stream nobody watches is stopped after 5 minutes', async () => {
    const run = (minutes, shown) => page.evaluate(async ([minutes, shown]) => {
        document.getElementById('streamOverlay').classList.toggle('visible', shown);
        Object.assign(streamState, { isStreaming: true, session: null, watchedAt: Date.now() - minutes * 60000 });
        await keepPodSession();
        const streaming = streamState.isStreaming;
        stopStream();
        return streaming;
    }, [minutes, shown]);
    assert.equal(await run(6, true), true, 'shown');
    assert.equal(await run(4, false), true, 'hidden for a short time');
    assert.equal(await run(6, false), false, 'hidden too long');
});

test('new UI (?ui=next): dock, Layers sheet and a tap that only closes it', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url);
    await settle();
    assert.equal(await page.locator('.next-dock').count(), 0, 'no dock without the flag');
    await page.goto(url + '?ui=next');
    await settle();
    const sheet = page.locator('.next-sheet[data-sheet="layers"]');
    assert.equal(await page.locator('#controlPanel').isVisible(), false);
    await page.locator('[data-dock="layers"]').click();
    assert.equal(await sheet.isVisible(), true);
    const before = await layerOn('color');
    await sheet.locator('[data-layer="color"] input[type="checkbox"]').click();
    assert.equal(await layerOn('color'), !before);
    await page.mouse.move(200, 150);
    await page.mouse.down();
    assert.equal(await page.evaluate(() => pointers.some(p => p.down)), false, 'no splat');
    await page.mouse.up();
    assert.equal(await sheet.isVisible(), false);
    // each sheet holds its controls, and nothing is left behind in the old panel
    const holds = { prompt: 'promptInput', start: 'resolutionSelect', settings: 'debugToggle' };
    for (const [name, id] of Object.entries(holds)) {
        await page.locator(`[data-dock="${name}"]`).click();
        await page.locator(`#${id}`).waitFor({ state: 'visible' });
    }
    assert.equal(await page.locator('#panelContent .control-item').count(), 0);
    await page.locator('[data-dock="settings"]').click();
    assert.equal(await page.locator('.next-sheet:visible').count(), 0);
    assert.deepEqual(errors, []);
});

test('new UI: Draw and Spin are a row above the dock, two fingers turn', async () => {
    await page.goto(url + '?ui=next');
    await settle();
    const tools = page.locator('body > .draw3d-tools');
    assert.equal(await tools.isVisible(), false);
    await page.locator('[data-dock="layers"]').click();
    const box = page.locator('.next-sheet[data-sheet="layers"] [data-layer="draw3d"] input[type="checkbox"]');
    await box.check();
    assert.equal(await tools.isVisible(), false, 'no Draw and Spin with a menu open');
    await page.locator('[data-dock="layers"]').click(); // closed
    assert.equal(await tools.isVisible(), true);
    assert.equal(await tools.locator('button').count(), 2);
    for (const name of ['layers', 'prompt', 'start', 'settings']) {
        await page.locator(`[data-dock="${name}"]`).click();
        assert.equal(await tools.isVisible(), false, `no Draw and Spin over ${name}`);
    }
    await page.locator('[data-dock="layers"]').click();
    assert.equal(await page.locator('.next-sheet[data-sheet="layers"] #animationIntervalValue').count(), 1, 'animation is in Layers');
    await page.locator('[data-dock="layers"]').click(); // an open menu swallows touches on the picture
    const touch = await page.context().newCDPSession(page);
    const fingers = (type, x) => touch.send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 200, id: 1 }, { x: x + 80, y: 200, id: 2 }]
    });
    // Spin off: on a slow renderer it can undo the turn before it's read
    const before = await page.evaluate(() => { draw3d.setSpin(false); return draw3d.rotation[0]; });
    await fingers('touchStart', 100);
    for (const x of [130, 160, 190]) await fingers('touchMove', x);
    await fingers('touchEnd');
    assert.ok(await page.evaluate(() => draw3d.rotation[0]) < before - 0.3, 'two fingers turn it');
    assert.equal(await page.evaluate(() => draw3d.strokes), 0, 'and draw nothing');
    await page.locator('[data-dock="layers"]').click();
    await box.uncheck();
    await page.locator('[data-dock="layers"]').click();
    assert.equal(await tools.isVisible(), false);
    assert.deepEqual(errors, []);
});

test('dragging a layer moves it under the pointer and saves the order', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url + '?ui=next');
    await settle();
    await page.locator('[data-dock="layers"]').click();
    const order = () => page.evaluate(() => cameraSegmentation.layers.map(layer => layer.id));
    const before = await order();
    const row = id => page.locator(`.next-sheet[data-sheet="layers"] [data-layer="${id}"]`);
    const handle = await row(before[0]).locator('.camera-layer-handle').boundingBox();
    const rowHeight = (await row(before[1]).boundingBox()).height;
    assert.ok(rowHeight >= 55.5, `thumb-sized rows: ${before[1]} is ${rowHeight}px`);
    const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
    const top = (await row(before[0]).boundingBox()).y;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 100, { steps: 5 }); // direct manipulation
    await page.waitForTimeout(100);
    assert.ok(Math.abs((await row(before[0]).boundingBox()).y - top - 100) < 4, 'the row follows');
    assert.deepEqual(await order(), before, 'not reordered before release');
    await page.mouse.move(x, y + 60, { steps: 5 }); // past the middle of one row
    await page.mouse.up();
    await page.waitForTimeout(400);
    const after = await order();
    assert.equal(after.indexOf(before[0]), 1);
    assert.deepEqual(await page.locator('#cameraLayersList > li').evaluateAll(rows => rows.map(r => r.dataset.layer)), after);
    await page.reload();
    await settle();
    assert.deepEqual(await order(), after);
    assert.deepEqual(errors, []);
});

test('two-finger double tap undoes a 3D stroke, with Draw on or off', async () => {
    await page.goto(url + '?ui=next');
    await settle();
    await page.evaluate(() => {
        for (const [id, on] of [['fluid', false], ['draw', false], ['draw3d', true]]) {
            setCameraLayerChecked(id, on);
            setCameraLayer(id, on);
        }
        sheets.close();
    });
    await settle();
    const touch = await page.context().newCDPSession(page);
    const send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const stroke = async x => {
        await send('touchStart', [[x, 200]]);
        for (const y of [240, 280, 320]) await send('touchMove', [[x, y]]);
        await send('touchEnd', []);
    };
    // Sent from inside the page: round trips to a software renderer would make a tap too long.
    // The fingers move a little, as real ones do.
    const tap = () => page.evaluate(() => {
        const fingers = shift => [100, 200].map((x, identifier) =>
            new Touch({ identifier, target: document.body, clientX: x + shift, clientY: 500 + shift }));
        const fire = (type, touches, changedTouches = touches) => document.body.dispatchEvent(
            new TouchEvent(type, { bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches }));
        fire('touchstart', fingers(0));
        fire('touchmove', fingers(3));
        fire('touchend', [], fingers(3));
    });
    const strokes = () => page.evaluate(() => draw3d.strokes);
    await stroke(80);
    await stroke(300);
    await stroke(200);
    assert.equal(await strokes(), 3);
    const rotation = await page.evaluate(() => draw3d.rotation);
    await tap();
    await tap();
    assert.equal(await strokes(), 2);
    assert.deepEqual(await page.evaluate(() => draw3d.rotation), rotation, 'a tap does not turn the shape');
    await page.waitForTimeout(600);
    await page.evaluate(() => toggleDraw3d('draw'));
    await tap();
    await tap();
    assert.equal(await strokes(), 1, 'with Draw off too');
    await page.evaluate(() => toggleDraw3d('draw'));
    assert.deepEqual(errors, []);
});

test('Draw 3D takes the brush color, with rainbow one box away', async () => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(url);
    await settle();
    await page.evaluate(() => {
        for (const [id, on] of [['fluid', false], ['draw', false], ['draw3d', true]]) {
            setCameraLayerChecked(id, on);
            setCameraLayer(id, on);
        }
        draw3d.clear();
        togglePanelVisibility(); // the menu is in the way
    });
    // Reddest pixels of the picture, to tell a red shape from a rainbow one
    const redShare = async () => {
        await painted();
        return page.evaluate(() => {
            const { canvas, ctx } = layerOutput;
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let shown = 0, red = 0;
            for (let i = 0; i < data.length; i += 16) {
                if (data[i + 3] < 200 || data[i] + data[i + 1] + data[i + 2] < 40) continue; // background
                shown++;
                if (data[i] > 2 * data[i + 1] && data[i] > 2 * data[i + 2]) red++;
            }
            return red / shown;
        });
    };
    await drag([300, 300], [600, 300]);
    // the rainbow's colors move, so only a picked color is checked in the picture
    assert.equal(await page.evaluate(() => config.DRAW3D_RAINBOW), true);

    // holding Shift+click still opens the picker, with no size slider while Draw is off
    await page.keyboard.down('Shift');
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await page.waitForTimeout(1500);
    await page.mouse.up();
    await page.keyboard.up('Shift');
    assert.equal(await page.locator('#draw3dRainbow').isVisible(), true);
    assert.equal(await page.locator('#brushSizeSlider').isVisible(), false);
    await page.locator('#clr-picker .clr-swatches button').nth(1).click(); // #FF0080
    await page.evaluate(() => updateDrawColor('#ff0000'));
    assert.equal(await page.locator('#draw3dRainbow').isChecked(), false);
    assert.ok(await redShare() > 0.6, 'the rainbow stroke takes the picked color');

    // a stroke keeps the color it was drawn with
    await page.locator('#draw3dRainbow').check();
    assert.equal(await page.evaluate(() => config.DRAW3D_RAINBOW), true, 'rainbow again');
    await page.locator('#draw3dRainbow').uncheck();
    await page.locator('.draw-picker-backdrop').click({ position: { x: 5, y: 5 } });
    await page.waitForTimeout(600);
    await drag([300, 500], [600, 500]);
    await page.evaluate(() => updateDrawColor('#0000ff'));
    await drag([300, 150], [600, 150]);
    assert.deepEqual(await page.evaluate(() => draw3d.colors), [null, '#ff0000', '#0000ff']);
    assert.deepEqual(errors, []);
});

test('Draw 3D: three fingers move and zoom the shape, and drawing follows', async () => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(url);
    await settle();
    await page.evaluate(() => {
        for (const [id, on] of [['fluid', false], ['draw', false], ['draw3d', true]]) {
            setCameraLayerChecked(id, on);
            setCameraLayer(id, on);
        }
        draw3d.clear();
        togglePanelVisibility(); // the menu is in the way
    });
    // Three fingers around (640, 360), twisted and moved, then lifted one by one
    const gesture = (dx, dy, twist) => page.evaluate(([dx, dy, twist]) => {
        const fingers = t => [0, 1, 2].map(identifier => {
            const angle = identifier * 2 * Math.PI / 3 + twist * t;
            return new Touch({ identifier, target: document.body, clientX: 640 + dx * t + 90 * Math.cos(angle), clientY: 360 + dy * t + 90 * Math.sin(angle) });
        });
        const fire = (type, touches, changedTouches) => document.body.dispatchEvent(
            new TouchEvent(type, { bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches }));
        fire('touchstart', fingers(0), fingers(0));
        for (let i = 1; i <= 10; i++) fire('touchmove', fingers(i / 10), fingers(i / 10));
        const end = fingers(1);
        fire('touchend', end.slice(0, 2), end.slice(2));
        fire('touchmove', end.slice(0, 2).map(t => new Touch({ identifier: t.identifier, target: document.body, clientX: t.clientX + 60, clientY: t.clientY })), end.slice(0, 2));
        fire('touchend', [], end.slice(0, 2));
    }, [dx, dy, twist]);
    // The middle and width of what's shown, in window pixels
    const shown = async () => {
        await painted();
        return page.evaluate(() => {
            const { canvas, ctx } = layerOutput;
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
            for (let y = 0; y < canvas.height; y += 2) for (let x = 0; x < canvas.width; x += 2) {
                if (data[(y * canvas.width + x) * 4 + 3] < 200 || data[(y * canvas.width + x) * 4] < 20) continue;
                left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
            }
            const k = window.innerWidth / canvas.width;
            return { x: (left + right) / 2 * k, y: (top + bottom) / 2 * k, width: (right - left) * k };
        });
    };
    await drag([540, 360], [740, 360]);
    const before = await shown();
    const rotation = await page.evaluate(() => draw3d.rotation);
    await gesture(200, 100, 0);
    const moved = await shown();
    assert.ok(Math.abs(moved.x - before.x - 200) < 40 && Math.abs(moved.y - before.y - 100) < 40, `moved: ${JSON.stringify([before, moved])}`);
    await gesture(0, 0, Math.PI / 4);
    assert.ok(await page.evaluate(() => draw3d.view.zoom) > 1.6, 'a twist zooms in');
    assert.ok((await shown()).width > moved.width * 1.4);
    assert.deepEqual(await page.evaluate(() => draw3d.rotation), rotation, 'and turns nothing');
    await gesture(0, 0, -Math.PI / 2);
    assert.ok(await page.evaluate(() => draw3d.view.zoom) < 1, 'the other way zooms out');
    // a new line lands under the finger, however the shape was moved
    await page.locator('#cameraLayersList [data-layer="draw3d"] .camera-layer-clear').evaluate(button => button.click());
    assert.deepEqual(await page.evaluate(() => draw3d.view), { zoom: 1, shift: [0, 0] }, 'clear resets the view');
    await gesture(300, 150, -Math.PI / 4);
    await drag([150, 120], [350, 120]);
    const line = await shown();
    assert.ok(Math.abs(line.x - 250) < 30 && Math.abs(line.y - 120) < 30, `under the finger: ${JSON.stringify(line)}`);
    // the mouse does the same
    const view = await page.evaluate(() => draw3d.view);
    await page.mouse.move(600, 300);
    await page.mouse.down({ button: 'middle' });
    await page.mouse.move(700, 300, { steps: 4 });
    await page.mouse.up({ button: 'middle' });
    await page.keyboard.down('Alt');
    await page.mouse.wheel(0, -200);
    await page.keyboard.up('Alt');
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => draw3d.view);
    assert.ok(after.shift[0] > view.shift[0] && after.zoom > view.zoom);
    assert.equal(await page.evaluate(() => draw3d.strokes), 1);
    assert.deepEqual(errors, []);
});

test('Draw 3D: the Smooth slider rounds the shape and is remembered', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url + '?ui=next');
    await settle();
    await page.evaluate(() => {
        for (const [id, on] of [['fluid', false], ['draw', false], ['draw3d', true]]) {
            setCameraLayerChecked(id, on);
            setCameraLayer(id, on);
        }
        draw3d.clear();
        sheets.close();
        // a zigzag, whose corners have something to round
        draw3d.start({ x: 80, y: 300 });
        for (let i = 1; i <= 10; i++) draw3d.move({ x: 80 + i * 22, y: 300 + (i % 2) * 90 });
        draw3d.end();
    });
    const picture = async () => {
        await painted();
        return page.evaluate(() => layerOutput.canvas.toDataURL());
    };
    await page.evaluate(() => { config.DRAW3D_RAINBOW = false; }); // still colors, to compare
    const sharp = await picture();
    await page.evaluate(() => openDrawColorPicker());
    const slider = page.locator('#clr-picker #draw3dSmooth');
    assert.equal(await slider.isVisible(), true);
    await slider.fill('100');
    assert.notEqual(await picture(), sharp);
    assert.ok(await painted() > 0, 'thin lines survive');
    await slider.fill('0');
    assert.equal(await picture(), sharp, 'and back');
    await slider.fill('50');
    await page.reload();
    await settle();
    assert.equal(await slider.inputValue(), '50');
    assert.equal(await page.evaluate(() => config.DRAW3D_SMOOTH), 0.5);
    assert.deepEqual(errors, []);
});
