// The new UI's dock, behind ?ui=next. Layers has its sheet; the other buttons open the old
// panel at their section until those have sheets too.
if (nextUi) (() => {
    const byId = id => document.getElementById(id);
    const panel = byId('controlPanel');

    // Existing elements are moved, never copied, so their ids and handlers keep working
    const layerControls = ['cameraControls', 'mediaControls', 'videoInputControls', 'audioControls', 'fluidControlsContent'];
    sheets.create('layers', 'Layers', [byId('cameraLayersRow').closest('.control-group'), ...layerControls.map(byId)]);

    const sections = {
        prompt: () => byId('promptInput'),
        start: () => byId('panelContent').firstElementChild,
        settings: () => byId('settingsContent').closest('.advanced-section')
    };
    const buttons = [
        ['layers', 'fa-layer-group', 'Layers'],
        ['prompt', 'fa-pen', 'Prompt'],
        ['start', 'fa-wand-magic-sparkles', 'Start AI'],
        ['settings', 'fa-sliders', 'Settings']
    ];
    const dock = document.createElement('nav');
    dock.className = 'next-dock';
    dock.setAttribute('aria-label', 'Main');
    let active = null;

    for (const [name, icon, label] of buttons) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.dock = name;
        button.innerHTML = `<i class="fas ${icon}" aria-hidden="true"></i><span>${label}</span>`;
        button.addEventListener('click', () => {
            if (active === name) {
                sheets.close();
                return;
            }
            sheets.open(name === 'layers' ? name : 'classic');
            active = name;
            if (sections[name]) {
                setPanelCollapsed(false);
                const target = sections[name]();
                if (name === 'settings' && !byId('settingsContent').classList.contains('expanded')) toggleSettings();
                requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
            }
            mark();
        });
        dock.appendChild(button);
    }

    function mark() {
        dock.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.dock === active));
    }
    sheets.onChange(name => {
        if (name !== 'classic') active = name;
        mark();
    });
    document.body.appendChild(dock);
    mark();

    // Ctrl+H and the two-finger double tap hide the panel; the dock goes with it
    new MutationObserver(() => {
        const hidden = panel.style.display === 'none';
        dock.style.display = hidden ? 'none' : '';
        if (hidden) sheets.close();
        // closed from the panel's own header
        if (sheets.current === 'classic' && panel.classList.contains('collapsed')) sheets.close();
    }).observe(panel, { attributes: true, attributeFilter: ['class', 'style'] });
})();
