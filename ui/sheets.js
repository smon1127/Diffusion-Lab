// The new UI's bottom sheet (side panel on desktop), behind ?ui=next.
// Loaded before script.js: its capture listeners have to run before the drawing input's,
// so that a tap on the picture that closes a sheet does nothing else.
const nextUi = new URLSearchParams(location.search).get('ui') === 'next';
if (nextUi) document.documentElement.classList.add('ui-next');

const sheets = (() => {
    const SWIPE_CLOSE_PX = 60;
    let openName = null;
    const listeners = [];

    function changed(name) {
        openName = name;
        listeners.forEach(listener => listener(name));
    }

    function create(name, title, contents) {
        const sheet = document.createElement('section');
        sheet.className = 'next-sheet';
        sheet.dataset.sheet = name;
        sheet.setAttribute('aria-label', title);
        sheet.innerHTML = `
            <header class="next-sheet-head">
                <h2>${title}</h2>
                <button type="button" aria-label="Close">&times;</button>
            </header>
            <div class="next-sheet-body"></div>`;
        sheet.querySelector('.next-sheet-body').append(...contents);
        sheet.querySelector('button').addEventListener('click', close);
        // A swipe down on the header closes it
        const head = sheet.querySelector('.next-sheet-head');
        let from = null;
        head.addEventListener('pointerdown', e => {
            if (e.target.closest('button')) return;
            from = e.clientY;
            head.setPointerCapture(e.pointerId);
        });
        head.addEventListener('pointerup', e => {
            if (from !== null && e.clientY - from > SWIPE_CLOSE_PX) close();
            from = null;
        });
        head.addEventListener('pointercancel', () => { from = null; });
        document.body.appendChild(sheet);
        return sheet;
    }

    // name: a sheet made with create(), or 'classic' for the old panel
    function open(name) {
        document.querySelectorAll('.next-sheet').forEach(s => s.classList.toggle('open', s.dataset.sheet === name));
        document.documentElement.classList.toggle('next-classic', name === 'classic');
        changed(name);
    }

    function close() {
        if (openName) open(null);
    }

    if (nextUi) {
        let swallow = false; // the rest of the tap that closed a sheet
        const stop = e => {
            e.preventDefault();
            e.stopImmediatePropagation();
        };
        // The picture: the canvases, the bare page or the AI's output
        const onPicture = target => isDrawTarget(target) || !!target.closest?.('#streamOverlay');
        window.addEventListener('pointerdown', e => {
            if (e.isPrimary) swallow = !!openName && onPicture(e.target);
            if (!swallow) return;
            stop(e); // no mousedown, so no splat
            close();
        }, true);
        for (const type of ['pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend']) {
            window.addEventListener(type, e => { if (swallow) stop(e); }, { capture: true, passive: false });
        }
        window.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    }

    return { create, open, close, onChange: listener => listeners.push(listener), get current() { return openName; } };
})();
