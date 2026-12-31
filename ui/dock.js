// The new UI's dock and its four sheets, behind ?ui=next. The sheets hold the elements of
// the old panel: moved, never copied, so their ids and handlers keep working.
if (nextUi) (() => {
    const byId = id => document.getElementById(id);
    const panel = byId('controlPanel');
    const item = id => byId(id).closest('.control-item');
    const group = id => byId(id).closest('.control-group');
    const section = id => byId(id).closest('.advanced-section');

    const fluid = byId('fluidControlsContent');
    const settings = section('settingsContent');

    // Reset, reload and about sit right above the old Settings section
    const actions = [];
    for (let el = settings.previousElementSibling; el?.classList.contains('control-item'); el = el.previousElementSibling) {
        actions.unshift(el);
    }

    const layerControls = ['cameraControls', 'mediaControls', 'videoInputControls', 'audioControls'];
    const contents = {
        layers: [group('cameraLayersRow'), ...layerControls.map(byId), fluid],
        prompt: [item('promptInput'), section('promptPresetGrid'), section('negativePromptContent'), group('styleTransferToggle')],
        start: [item('streamControlsRow'), byId('streamOpacityContainer'), group('resolutionSelect'),
            group('controlnetPoseFill'), group('denoiseXFill'), document.querySelector('.controlnet-preset-buttons').closest('.control-group')],
        settings: [settings, ...actions]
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
    for (const [name, icon, label] of buttons) {
        const sheet = sheets.create(name, label, contents[name]);
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.dock = name;
        button.innerHTML = `<i class="fas ${icon}" aria-hidden="true"></i><span>${label}</span>`;
        button.addEventListener('click', () => {
            if (sheets.current === name) {
                sheets.close();
                return;
            }
            sheets.open(name);
            // a text field filled while its sheet was hidden couldn't measure itself
            sheet.querySelectorAll('textarea').forEach(field => {
                field.style.height = 'auto';
                field.style.height = `${field.scrollHeight}px`;
            });
        });
        dock.appendChild(button);
    }
    // The Settings sheet needs no fold of its own
    if (!byId('settingsContent').classList.contains('expanded')) toggleSettings();

    const mark = () => dock.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.dock === sheets.current));
    sheets.onChange(mark);
    document.body.appendChild(dock);
    mark();

    // Draw 3D's buttons move from its layer row to a row above the dock, shown while it is on
    const tools = document.querySelector('.draw3d-tools');
    document.body.appendChild(tools);
    // ...and only with the menus closed
    const followLayer = () => document.documentElement.classList.toggle('next-has-tools',
        cameraLayerOn('draw3d') && !sheets.current);
    sheets.onChange(followLayer);
    document.addEventListener('layerschange', followLayer);
    followLayer();

    // An on-screen keyboard covers the bottom of the page: lift the sheet above it
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', () => {
        const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
        document.documentElement.style.setProperty('--keyboard', `${covered}px`);
    });

    // Ctrl+H and the two-finger double tap hide the (empty) panel; the dock goes with it
    new MutationObserver(() => {
        const hidden = panel.style.display === 'none';
        dock.style.display = hidden ? 'none' : '';
        tools.style.visibility = hidden ? 'hidden' : '';
        if (hidden) sheets.close();
    }).observe(panel, { attributes: true, attributeFilter: ['style'] });
})();
