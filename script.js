/*
MIT License

Copyright (c) 2017 Pavel Dobryakov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

'use strict';

// Mobile promo section - removed for modern UI

// Simulation section

let canvas = document.getElementById('fluidCanvas') || document.getElementsByTagName('canvas')[0];

// Mobile debugging for canvas initialization
if (isMobile()) {
    console.log('🔍 MOBILE DEBUG: Canvas initialization at script load');
    console.log('🔍 Canvas found:', !!canvas);
    console.log('🔍 Canvas ID:', canvas ? canvas.id : 'none');
    console.log('🔍 Total canvas elements:', document.getElementsByTagName('canvas').length);
    console.log('🔍 All canvas IDs:', Array.from(document.getElementsByTagName('canvas')).map(c => c.id));
}



// Ensure we have a canvas before proceeding
if (canvas) {
    resizeCanvas();
} else if (isMobile()) {
    console.log('🔍 MOBILE DEBUG: No canvas found at script load - will retry after DOM ready');
}

// Slider handle padding to prevent clipping at edges
const SLIDER_HANDLE_PADDING = 0.035; // 3.5% padding on each side

// Device-specific configuration presets
const desktopConfig = {
    SIM_RESOLUTION: 128,        // High-quality simulation for desktop
    DYE_RESOLUTION: 1024,       // High quality
    CAPTURE_RESOLUTION: 512,
    DENSITY_DISSIPATION: 1.0,    // Increased fade rate
    VELOCITY_DISSIPATION: 0.6,
    PRESSURE: 0.37,
    PRESSURE_ITERATIONS: 20,
    CURL: 4,                    // Swirl intensity
    SPLAT_RADIUS: 0.3,         // Increased brush size
    SPLAT_FORCE: 6000,
    SHADING: true,              // Enable 3D lighting effects for desktop
    COLORFUL: false,
    COLOR_UPDATE_SPEED: 10,
    PAUSED: false,
    BACK_COLOR: { r: 0, g: 0, b: 0 },
    STATIC_COLOR: { r: 0, g: 0.831, b: 1 },
    TRANSPARENT: false,
    BLOOM: true,                // Enable bloom for desktop
    BLOOM_ITERATIONS: 8,
    BLOOM_RESOLUTION: 256,
    BLOOM_INTENSITY: 0.4,
    BLOOM_THRESHOLD: 0.6,
    BLOOM_SOFT_KNEE: 0.7,
    SUNRAYS: true,              // Enable sunrays for desktop
    SUNRAYS_RESOLUTION: 196,
    SUNRAYS_WEIGHT: 0.4,
    VELOCITY_DRAWING: false,    // Velocity-based drawing intensity
    FORCE_CLICK: true           // Click burst effects (MOUSE ONLY - never affects OSC)
};

const mobileConfig = {
    SIM_RESOLUTION: 64,         // Lower resolution for mobile
    DYE_RESOLUTION: 512,        // Reduced quality for performance
    CAPTURE_RESOLUTION: 512,
    DENSITY_DISSIPATION: 1.0,    // Increased fade rate
    VELOCITY_DISSIPATION: 0.6,
    PRESSURE: 0.37,
    PRESSURE_ITERATIONS: 20,
    CURL: 4,                    // Swirl intensity
    SPLAT_RADIUS: 0.3,         // Increased brush size
    SPLAT_FORCE: 6000,
    SHADING: false,             // Disable 3D lighting effects for mobile
    COLORFUL: false,
    COLOR_UPDATE_SPEED: 10,
    PAUSED: false,
    BACK_COLOR: { r: 0, g: 0, b: 0 },
    STATIC_COLOR: { r: 0, g: 0.831, b: 1 },
    TRANSPARENT: false,
    BLOOM: false,               // Disable bloom for mobile
    BLOOM_ITERATIONS: 8,
    BLOOM_RESOLUTION: 128,      // Lower bloom resolution for mobile
    BLOOM_INTENSITY: 0.4,
    BLOOM_THRESHOLD: 0.6,
    BLOOM_SOFT_KNEE: 0.7,
    SUNRAYS: false,             // Disable sunrays for mobile
    SUNRAYS_RESOLUTION: 96,     // Lower sunrays resolution for mobile
    SUNRAYS_WEIGHT: 0.4,
    VELOCITY_DRAWING: false,    // Velocity-based drawing intensity
    FORCE_CLICK: true           // Click burst effects (MOUSE ONLY - never affects OSC)
};

// Initialize config based on device type
// Add common parameters to both configs
const commonParams = {
    // StreamDiffusion parameters
    INFERENCE_STEPS: 50,
    SEED: 42,
    CONTROLNET_POSE_SCALE: 0.65,  // Balanced preset default
    CONTROLNET_HED_SCALE: 0.41,   // Balanced preset default
    CONTROLNET_CANNY_SCALE: 0.17, // Balanced preset default
    CONTROLNET_DEPTH_SCALE: 0.43, // Balanced preset default
    CONTROLNET_COLOR_SCALE: 0.26, // Balanced preset default
    GUIDANCE_SCALE: 1,  // SDXL uses lower guidance scale
    DELTA: 0.7,
    // SDXL parameters
    WIDTH: 512,   // AI output resolution (square): see STREAM_RESOLUTIONS
    HEIGHT: 512,
    T_INDEX: 12,
    // Denoise controls
    DENOISE_X: 3,
    DENOISE_Y: 6,
    DENOISE_Z: 6,
    // Animation Parameters
    ANIMATE: true,
    LIVELINESS: 0.62,
    CHAOS: 0.73,
    BREATHING: 0.5,
    COLOR_LIFE: 0.22,
    ANIMATION_INTERVAL: 0.1,
    // Media Parameters
    FLUID_CAMERA_SCALE: 1.0,      // Fluid background camera scale
    FLUID_MEDIA_SCALE: 1.0,       // Fluid background media scale
    MEDIA_SCALE: 1.0,             // Media layer width, as a share of the screen width
    VIDEO_INPUT_DEVICE_ID: null,  // Video input layer: the chosen video device (null = not chosen yet)
    VIDEO_INPUT_SCALE: 1.0,       // Video input layer width, as a share of the screen width
    DRAW_COLOR: '#ffffff',       // Draw and Draw 3D: brush color, with opacity as #rrggbbaa
    DRAW3D_RAINBOW: true,        // Draw 3D: rainbow colors instead of the brush color
    DRAW3D_SMOOTH: 0,            // Draw 3D: 0 to 1, rounds the shape and melts its pieces together
    DRAW_SIZE: 12,                // brush width, px
    // Layer settings
    CAMERA_REMOVE_BG: true,       // camera layer: Remove background
    CAMERA_BLOOM: false,          // with the camera on, the fluid has its own Bloom / Sunrays
    CAMERA_SUNRAYS: false,        // (off by default: they're the heaviest passes)
    BACKGROUND_IMAGE_SCALE: 1.0,  // Background image scale
    // Audio Parameters
    AUDIO_REACTIVITY: 2.0,
    AUDIO_DELAY: 0,
    AUDIO_OPACITY: 0.8,
    AUDIO_COLORFUL: 0.3,
    AUDIO_EDGE_SOFTNESS: 0.25,
    AUDIO_DEVICE_ID: null,        // chosen microphone (null = default)
    AUDIO_BLOB_COLOR: null,       // hex, null = default
    // Debug Parameters
    DEBUG_MODE: false,
    
    // Telegram Parameters
    TELEGRAM_RECEIVE: true,
    TELEGRAM_WAITLIST_INTERVAL: 1,
    
    // OSC Multi-splat channels REMOVED - replaced by OSC velocity drawing system
    HIDE_CURSOR: false,
    
    STREAM_OPACITY: 1,       // AI overlay opacity (not saved, so every visit starts fully opaque)
    STREAM_VISIBLE: true,    // AI overlay shown (always shown again on load)
    PANEL_COLLAPSED: null,   // null = device default (collapsed on mobile)
    PANEL_HIDDEN: false,
    FSR_ENABLED: true, // sharp FSR upscaling of the stream output
    
    // Style Transfer
    STYLE_TRANSFER_ENABLED: true,
    STYLE_STRENGTH: 0.5,
    STYLE_WEIGHT_TYPE: 'linear',
    STYLE_IMAGE_URL: null,
};

// Initialize config based on device type with common parameters
let config = {
    ...(isMobile() ? mobileConfig : desktopConfig),
    ...commonParams
};

// Global State Variables (declared early to avoid initialization order issues)
// Square stream input canvas (see getStreamInputStream). Declared up here because
// update() reads it and first runs while the script is still loading.
// Square resolutions the GPU pod generates at (its TensorRT engines cover 384-1024)
const STREAM_RESOLUTIONS = [512, 768, 1024];
const streamInput = { canvas: null, ctx: null, source: null, loopId: null, pacing: { last: 0 } };

let streamState = {
    isStreaming: false,
    isStarting: false,        // waiting for the GPU pod / first connection
    stops: 0,                 // counts stopStream calls, to catch one during a start request
    cancelled: false,         // whether the last of them was a cancel during startup
    isReconnecting: false,
    failedConnects: 0,       // connections in a row that never came up
    session: null,            // our session id at api/runpod.php
    podUrl: null,             // https://<pod>-8000.proxy.runpod.net once the pod is ready
    token: null,              // short-lived token for the pod (refreshed while streaming)
    sessionUrl: null,         // the pod's /whip/<id> for this connection
    lastParamsJson: null,     // last params sent to the pod (only changes are sent)
    lastStyleImage: null,     // last style image sent (sent once, the pod keeps it)
    keepaliveInterval: null,
    podInfo: null,            // { uptime, costPerHour, at } from the last status call (debug overlay)
    peerConnection: null,     // one connection: input canvas up, AI output down
    mediaStream: null,
    popupWindow: null,
    popupCheckInterval: null,
    promptUpdateInterval: null,
    isUpdatingParameters: false
};

// The camera layer's video (drawn by renderLayers)
let cameraState = {
    active: false,
    wanted: null,     // the camera layer is on (null until the first syncLayers)
    generation: 0,    // bumped on stop, so a start that finishes later is discarded
    stream: null,
    video: null
};

// The checked layers are composited bottom to top into the output canvas (#cameraCanvas),
// which is also what gets streamed. Fluid on its own (optionally over the solid color) is
// shown straight from the fluid canvas instead, at its full resolution and frame rate.
// Declared up here because update() reads it and first runs while the script loads.
const layerOutput = { canvas: null, ctx: null, pacing: { last: 0 }, direct: false };
// The Draw layer (see drawDrawLayer and initDrawInput)
const TWIST_ZOOM = 0.7;           // zoom per radian of a three-finger twist: a quarter turn is 3x
const DRAW_START_DISTANCE = 8; // px two fingers move before it's a line rather than a tap
const BRUSH_HOLD_MS = 300;     // two fingers held still this long: pinch sets the brush size
const PICKER_HOLD_MS = 1000;   // two fingers, or Shift+click, held this long: the brush color picker
const BRUSH_PREVIEW_MS = 700;  // the brush stays this long after the last desktop resize input
const drawing = { paint: null, line: null, strokes: [], stroke: null, mouse: false, touch: null };
let aiLoading = false; // the AI loader shows (connecting, warming up); the camera layer is hidden meanwhile

// The page's layers (the only inputs) and the camera's background removal
let cameraSegmentation = {
    enabled: true,             // Remove background (config.CAMERA_REMOVE_BG); the model loads with the camera
    // Layers, top to bottom; the camera is the cut-out person. With only the camera on,
    // the background is transparent. Order and checks are saved (STORAGE_KEYS.CAMERA_LAYERS)
    layers: [
        { id: 'draw3d', on: false }, // 3D strokes (layers/draw3d.js), on top so the camera can't hide them
        { id: 'camera', on: true },
        { id: 'media', on: false },  // the image / video chosen for it (kept in IndexedDB)
        { id: 'draw', on: false },
        { id: 'video', on: false },  // a video device, e.g. an NDI or OBS virtual camera
        { id: 'audio', on: false },  // off by default: it asks for the microphone
        { id: 'fluid', on: true },
        { id: 'color', on: false }   // config.BACK_COLOR
    ],
    segmenter: null,
    loading: false,
    generation: 0,             // bumped on close, so a load that finishes later is discarded
    hasMask: false,
    lastVideoTime: -1,
    inferenceMs: 0,            // moving average of the inference time
    inferenceRuns: 0,
    skipUntil: 0,              // inference pauses until then when it lags behind
    input: null,               // video scaled down to ~640x480 for the model
    mask: null,                // confidence as alpha, same size as input
    maskImage: null,
    person: null,              // full-resolution frame with the mask applied
    // Layer states as last synced (null until the first syncLayers)
    fluidRunning: null,        // fluid simulation running
    audioRunning: null,        // audio blob and microphone running
    mediaShown: null,          // media layer on, so its controls show
    fluidFrame: null,          // copies of the last fluid / audio frame (their WebGL buffers
    audioFrame: null           // are cleared once shown)
};

// The Video input layer's device (a second camera, capture card, NDI / OBS virtual camera)
let videoInputState = {
    active: false,
    wanted: null,     // the layer is on (null until the first syncLayers)
    generation: 0,    // bumped on stop, so a start that finishes later is discarded
    stream: null,
    video: null
};

// The Media layer's file
let mediaState = {
    mediaElement: null, // image or video element
    mediaType: null,    // 'image' or 'video'
    mediaName: null     // filename
};

// Fluid Background Media System
let fluidBackgroundMedia = {
    loaded: false,
    texture: null,
    width: 0,
    height: 0,
    type: null, // 'image' or 'video'
    element: null, // img or video element
    scale: 1.0
};

// Fluid Background Camera System (drawn inside the fluid; separate from the camera layer)
let fluidBackgroundCamera = {
    active: false,
    stream: null,
    video: null,
    texture: null,
    width: 0,
    height: 0,
    scale: 1.0
};

// Audio Blob System
let audioBlobState = {
    active: false,
    pacing: { last: 0 },
    audioContext: null,
    analyser: null,
    microphone: null,
    dataArray: null,
    frequencyData: null,
    canvas: null,
    gl: null,
    animationId: null,
    
    // Visual properties
    color: { r: 0, g: 0.831, b: 1 }, // Default cyan
    baseColor: { r: 0, g: 0.831, b: 1 }, // Store original color for cycling
    
    // Control properties
    reactivity: 2.0,     // 0.1-3.0 range - How much audio affects the blob
    delay: 0,            // 0-500ms range - Audio delay in milliseconds
    opacity: 0.8,        // 0-1 range - Blob opacity
    colorful: 0.3,       // 0-1 range - Color cycling intensity
    edgeSoftness: 0.25,  // 0-1 range - Blob edge softness
    
    // Audio processing nodes
    delayNode: null,     // DelayNode for audio delay
    previewGain: null,   // GainNode for audio preview (muted by default)
    
    // Shader program
    shaderProgram: null,
    uniforms: {}
};

// Idle Animation System
let idleAnimationEnabled = true;
let lastActivityTime = Date.now();
let idleAnimationTimer = null;
const IDLE_TIMEOUT = 5000; // 5 seconds

function pointerPrototype () {
    this.id = -1;
    this.texcoordX = 0;
    this.texcoordY = 0;
    this.prevTexcoordX = 0;
    this.prevTexcoordY = 0;
    this.deltaX = 0;
    this.deltaY = 0;
    this.down = false;
    this.moved = false;
    this.color = [30, 0, 300];
}

let pointers = [];
let splatStack = [];
pointers.push(new pointerPrototype());

const { gl, ext } = getWebGLContext(canvas);

if (isMobile()) {
    config.DYE_RESOLUTION = 512;
}
if (!ext.supportLinearFiltering) {
    config.DYE_RESOLUTION = 512;
    config.SHADING = false;
    config.BLOOM = false;
    config.SUNRAYS = false;
}

// Wait for DOM to be ready before initializing UI
document.addEventListener('DOMContentLoaded', () => {
    startGUI();
    initializeCursorIndicator();
    
    // The AI starts on "Start AI" (each start boots a paid GPU pod), not on page load
    config.STREAM_VISIBLE = true;
    updateStreamButton(false);
    
    // Start idle animation immediately on page load
    setTimeout(() => {
        if (Date.now() - lastActivityTime >= IDLE_TIMEOUT) {
            startIdleAnimation();
        }
    }, IDLE_TIMEOUT);
});

function getWebGLContext (canvas) {
    const params = { alpha: true, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: false };

    let gl = canvas.getContext('webgl2', params);
    const isWebGL2 = !!gl;
    if (!isWebGL2)
        gl = canvas.getContext('webgl', params) || canvas.getContext('experimental-webgl', params);

    let halfFloat;
    let supportLinearFiltering;
    if (isWebGL2) {
        gl.getExtension('EXT_color_buffer_float');
        supportLinearFiltering = gl.getExtension('OES_texture_float_linear');
    } else {
        halfFloat = gl.getExtension('OES_texture_half_float');
        supportLinearFiltering = gl.getExtension('OES_texture_half_float_linear');
    }

    gl.clearColor(0.0, 0.0, 0.0, 1.0);

    const halfFloatTexType = isWebGL2 ? gl.HALF_FLOAT : halfFloat.HALF_FLOAT_OES;
    let formatRGBA;
    let formatRG;
    let formatR;

    if (isWebGL2)
    {
        formatRGBA = getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, halfFloatTexType);
        formatRG = getSupportedFormat(gl, gl.RG16F, gl.RG, halfFloatTexType);
        formatR = getSupportedFormat(gl, gl.R16F, gl.RED, halfFloatTexType);
    }
    else
    {
        formatRGBA = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
        formatRG = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
        formatR = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
    }

    ga('send', 'event', isWebGL2 ? 'webgl2' : 'webgl', formatRGBA == null ? 'not supported' : 'supported');

    return {
        gl,
        ext: {
            formatRGBA,
            formatRG,
            formatR,
            halfFloatTexType,
            supportLinearFiltering
        }
    };
}

function getSupportedFormat (gl, internalFormat, format, type)
{
    if (!supportRenderTextureFormat(gl, internalFormat, format, type))
    {
        switch (internalFormat)
        {
            case gl.R16F:
                return getSupportedFormat(gl, gl.RG16F, gl.RG, type);
            case gl.RG16F:
                return getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, type);
            default:
                return null;
        }
    }

    return {
        internalFormat,
        format
    }
}

function supportRenderTextureFormat (gl, internalFormat, format, type) {
    let texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);

    let fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

    let status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    return status == gl.FRAMEBUFFER_COMPLETE;
}

// Modern UI Control System - No external dependencies
function startGUI () {
    // Core quality settings - hidden, fixed at high quality
    // DYE_RESOLUTION is fixed at 1024 (high quality) for optimal visuals
    // SIM_RESOLUTION is fixed at 256 for optimal performance
    // SHADING is always enabled for 3D lighting effects
    
    // Initialize modern UI handlers
    initializeModernUI();
    
    // Mobile performance optimizations
    if (isMobile()) {
        config.DYE_RESOLUTION = 512; // Default to medium quality on mobile
        config.BLOOM_ITERATIONS = 4;  // Reduce bloom iterations for mobile
        
        // Collapse control panel by default on mobile for better UX
        const panel = document.getElementById('controlPanel');
        if (panel && !panelTouched) {
            // unless the visitor left it open last time
            panel.classList.toggle('collapsed', loadFromLocalStorage(STORAGE_KEYS.CONFIG)?.PANEL_COLLAPSED ?? true);
        }
    }
}

// Modern UI Event Handlers
function initializeModernUI() {
    // Add slider drag functionality
    addSliderDragHandlers();
    
    // Initialize toggle states
    updateToggleStates();
    
    // Initialize slider positions
    updateSliderPositions();
}

function addSliderDragHandlers() {
    const sliders = ['density', 'velocity', 'pressure', 'vorticity', 'splat', 'bloomIntensity', 'sunray', 'denoiseX', 'denoiseY', 'denoiseZ', 'inferenceSteps', 'seed', 'controlnetPose', 'controlnetHed', 'controlnetCanny', 'controlnetDepth', 'controlnetColor', 'guidanceScale', 'delta', 'animationInterval', 'chaos', 'breathing', 'colorLife', 'backgroundImageScale', 'mediaScale', 'videoInputScale', 'fluidMediaScale', 'fluidCameraScale', 'streamOpacity', 'audioReactivity', 'audioDelay', 'audioOpacity', 'audioColorful', 'audioEdgeSoftness', 'telegramWaitlistInterval', 'styleStrength'];
    
    sliders.forEach(slider => {
        const handle = document.getElementById(slider + 'Handle');
        const container = document.getElementById(slider + 'Fill');
        const sliderContainer = container ? container.parentElement : null;
        if (handle && container && sliderContainer) {
            let isDragging = false;
            
            handle.addEventListener('mousedown', (e) => {
                isDragging = true;
                e.preventDefault();
                // Immediately update slider position on mouse down
                updateSliderFromMouse(e, slider);
            });
            
            document.addEventListener('mousemove', (e) => {
                if (isDragging) {
                    updateSliderFromMouse(e, slider);
                }
            });
            
            document.addEventListener('mouseup', () => {
                isDragging = false;
            });
            
            // Touch support for handle
            handle.addEventListener('touchstart', (e) => {
                isDragging = true;
                e.preventDefault();
                e.stopPropagation(); // Prevent event bubbling
                // Immediately update slider position on touch start
                updateSliderFromTouch(e, slider);
            }, { passive: false }); // Need preventDefault for slider
            
            // Global touch move and end handlers
            document.addEventListener('touchmove', (e) => {
                if (isDragging) {
                    e.preventDefault(); // Prevent scrolling while dragging
                    updateSliderFromTouch(e, slider);
                }
            }, { passive: false }); // Need preventDefault to stop scrolling
            
            document.addEventListener('touchend', (e) => {
                if (isDragging) {
                    isDragging = false;
                    e.preventDefault();
                }
            }, { passive: false });
            
            // Add immediate response on container click/touch
            sliderContainer.addEventListener('mousedown', (e) => {
                if (e.target === sliderContainer || e.target === container) {
                    isDragging = true;
                    e.preventDefault();
                    e.stopPropagation();
                    updateSliderFromMouse(e, slider);
                }
            });
            
            sliderContainer.addEventListener('touchstart', (e) => {
                if (e.target === sliderContainer || e.target === container) {
                    isDragging = true;
                    e.preventDefault();
                    e.stopPropagation(); // Prevent event bubbling
                    updateSliderFromTouch(e, slider);
                }
            }, { passive: false }); // Need preventDefault for slider
        }
    });
}

function updateSliderFromMouse(e, sliderName) {
    const fillElement = document.getElementById(sliderName + 'Fill');
    if (!fillElement) return;
    
    const container = fillElement.parentElement;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const rawPercentage = Math.max(0, Math.min(1, x / rect.width));
    
    // Convert visual percentage back to actual percentage, accounting for handle padding
    const percentage = Math.max(0, Math.min(1, (rawPercentage - SLIDER_HANDLE_PADDING) / (1 - 2 * SLIDER_HANDLE_PADDING)));
    
    updateSliderValue(sliderName, percentage);
}

function updateSliderFromTouch(e, sliderName) {
    const fillElement = document.getElementById(sliderName + 'Fill');
    if (!fillElement) return;
    
    const container = fillElement.parentElement;
    const rect = container.getBoundingClientRect();
    const x = e.touches[0].clientX - rect.left;
    const rawPercentage = Math.max(0, Math.min(1, x / rect.width));
    
    // Convert visual percentage back to actual percentage, accounting for handle padding
    const percentage = Math.max(0, Math.min(1, (rawPercentage - SLIDER_HANDLE_PADDING) / (1 - 2 * SLIDER_HANDLE_PADDING)));
    
    updateSliderValue(sliderName, percentage);
}

function handleSliderClick(event, sliderName, min, max) {
    if (isMobile()) {
        console.log('🔍 MOBILE DEBUG: Slider click for', sliderName, 'event type:', event.type);
        console.log('🔍 Event target:', event.target.className, event.currentTarget.className);
    }
    
    event.stopPropagation(); // Prevent event bubbling
    event.preventDefault(); // Prevent default behavior
    
    const rect = event.currentTarget.getBoundingClientRect();
    let x;
    
    // Handle both mouse and touch events
    if (event.touches && event.touches.length > 0) {
        x = event.touches[0].clientX - rect.left;
    } else if (event.changedTouches && event.changedTouches.length > 0) {
        x = event.changedTouches[0].clientX - rect.left;
    } else {
        x = event.clientX - rect.left;
    }
    
    const rawPercentage = Math.max(0, Math.min(1, x / rect.width));
    
    // Convert visual percentage back to actual percentage, accounting for handle padding
    const percentage = Math.max(0, Math.min(1, (rawPercentage - SLIDER_HANDLE_PADDING) / (1 - 2 * SLIDER_HANDLE_PADDING)));
    
    updateSliderValue(sliderName, percentage);
}

function updateSliderValue(sliderName, percentage, skipSave = false, updateInput = true) {
    // Ensure percentage is between 0 and 1
    percentage = Math.min(1, Math.max(0, percentage));
    
    const sliderMap = {
        'density': { min: 0, max: 4, prop: 'DENSITY_DISSIPATION', decimals: 2 },
        'velocity': { min: 0, max: 4, prop: 'VELOCITY_DISSIPATION', decimals: 2 },
        'pressure': { min: 0, max: 1, prop: 'PRESSURE', decimals: 2 },
        'vorticity': { min: 0, max: 50, prop: 'CURL', decimals: 0 },
        'splat': { min: 0.01, max: 1, prop: 'SPLAT_RADIUS', decimals: 2 },
        'bloomIntensity': { min: 0.1, max: 2, prop: 'BLOOM_INTENSITY', decimals: 2 },
        'sunray': { min: 0.3, max: 1, prop: 'SUNRAYS_WEIGHT', decimals: 2 },
        'denoiseX': { min: 0, max: 45, prop: 'DENOISE_X', decimals: 0 },
        'denoiseY': { min: 0, max: 45, prop: 'DENOISE_Y', decimals: 0 },
        'denoiseZ': { min: 0, max: 45, prop: 'DENOISE_Z', decimals: 0 },
        'inferenceSteps': { min: 1, max: 100, prop: 'INFERENCE_STEPS', decimals: 0 },
        'seed': { min: 0, max: 1000, prop: 'SEED', decimals: 0 },
        'controlnetPose': { min: 0, max: 1, prop: 'CONTROLNET_POSE_SCALE', decimals: 2 },
        'controlnetHed': { min: 0, max: 1, prop: 'CONTROLNET_HED_SCALE', decimals: 2 },
        'controlnetCanny': { min: 0, max: 1, prop: 'CONTROLNET_CANNY_SCALE', decimals: 2 },
        'controlnetDepth': { min: 0, max: 1, prop: 'CONTROLNET_DEPTH_SCALE', decimals: 2 },
        'controlnetColor': { min: 0, max: 1, prop: 'CONTROLNET_COLOR_SCALE', decimals: 2 },
        'guidanceScale': { min: 1, max: 20, prop: 'GUIDANCE_SCALE', decimals: 1 },
        'delta': { min: 0, max: 1, prop: 'DELTA', decimals: 2 },
        'liveliness': { min: 0, max: 1, prop: 'LIVELINESS', decimals: 2 },
        'chaos': { min: 0, max: 1, prop: 'CHAOS', decimals: 2 },
        'breathing': { min: 0, max: 1, prop: 'BREATHING', decimals: 2 },
        'colorLife': { min: 0, max: 1, prop: 'COLOR_LIFE', decimals: 2 },
        'animationInterval': { min: 0, max: 1, prop: 'ANIMATION_INTERVAL', decimals: 2 },
        'backgroundImageScale': { min: 0.1, max: 2.0, prop: 'BACKGROUND_IMAGE_SCALE', decimals: 2 },
        'mediaScale': { min: 0.1, max: 2.0, prop: 'MEDIA_SCALE', decimals: 2, handler: updateMediaScale },
        'videoInputScale': { min: 0.1, max: 2.0, prop: 'VIDEO_INPUT_SCALE', decimals: 2 },
        'fluidMediaScale': { min: 0.1, max: 2.0, prop: 'FLUID_MEDIA_SCALE', decimals: 2, handler: updateFluidMediaScale },
        'fluidCameraScale': { min: 0.1, max: 2.0, prop: 'FLUID_CAMERA_SCALE', decimals: 2, handler: updateFluidCameraScale },
        'tIndexList': { min: 0, max: 50, prop: 'T_INDEX_LIST', decimals: 0, isArray: true },
        'audioReactivity': { min: 0.1, max: 3.0, prop: 'AUDIO_REACTIVITY', decimals: 1, handler: updateAudioReactivity },
        'audioDelay': { min: 0, max: 500, prop: 'AUDIO_DELAY', decimals: 0, handler: updateAudioDelay },
        'audioOpacity': { min: 0, max: 1, prop: 'AUDIO_OPACITY', decimals: 2, handler: updateAudioOpacity },
        'audioColorful': { min: 0, max: 1, prop: 'AUDIO_COLORFUL', decimals: 1, handler: updateAudioColorful },
        'audioEdgeSoftness': { min: 0, max: 1, prop: 'AUDIO_EDGE_SOFTNESS', decimals: 2, handler: updateAudioEdgeSoftness },
        'streamOpacity': { min: 0, max: 1, prop: 'STREAM_OPACITY', decimals: 2, handler: updateStreamOpacity },
        'telegramWaitlistInterval': { min: 1, max: 30, prop: 'TELEGRAM_WAITLIST_INTERVAL', decimals: 0, handler: updateTelegramWaitlistInterval },
        'styleStrength': { min: 0, max: 1, prop: 'STYLE_STRENGTH', decimals: 2 }
    };
    
    const slider = sliderMap[sliderName];
    if (!slider) return;
    
    const value = slider.min + (slider.max - slider.min) * percentage;
    
    // Handle special array case for T_INDEX_LIST
    if (slider.isArray && slider.prop === 'T_INDEX_LIST') {
        // Generate array based on slider value (middle index)
        const middleIndex = Math.round(value);
        const step = Math.max(1, Math.floor(middleIndex / 3));
        config[slider.prop] = [0, middleIndex, Math.min(middleIndex * 2, 50)];
    } else {
        config[slider.prop] = value;
    }
    
    // Call custom handler if defined (for audio controls)
    if (slider.handler && typeof slider.handler === 'function') {
        slider.handler(value);
    }
    
    // Special handling for background media scale
    if (sliderName === 'backgroundImageScale' && backgroundMedia.loaded) {
        if (backgroundMedia.type === 'image' && backgroundMedia.originalDataURL) {
            // Regenerate the entire image with the new scale
            loadBackgroundImage(backgroundMedia.originalDataURL);
        }
        // For videos, scaling is handled in the shader via uniforms - no action needed here
    }
    
    // Update UI
    const fill = document.getElementById(sliderName + 'Fill');
    const valueDisplay = document.getElementById(sliderName + 'Value');
    
    if (fill) {
        // Convert percentage (0-1) to percentage display (0-100) and adjust for handle padding
        const displayPercentage = SLIDER_HANDLE_PADDING * 100 + (percentage * (100 - 2 * SLIDER_HANDLE_PADDING * 100));
        fill.style.width = displayPercentage + '%';
    }
    
    if (valueDisplay && updateInput) {
        if (slider.isArray && slider.prop === 'T_INDEX_LIST') {
            valueDisplay.value = '[' + config[slider.prop].join(',') + ']';
        } else {
            valueDisplay.value = value.toFixed(slider.decimals);
        }
    }
    
    // Save to localStorage only if not loading from storage
    if (!skipSave) {
        saveConfig();
    }
}

function updateSliderPositions() {
    const sliderMap = {
        'density': { prop: 'DENSITY_DISSIPATION', min: 0, max: 4 },
        'velocity': { prop: 'VELOCITY_DISSIPATION', min: 0, max: 4 },
        'pressure': { prop: 'PRESSURE', min: 0, max: 1 },
        'vorticity': { prop: 'CURL', min: 0, max: 50 },
        'splat': { prop: 'SPLAT_RADIUS', min: 0.01, max: 1 },
        'bloomIntensity': { prop: 'BLOOM_INTENSITY', min: 0.1, max: 2 },
        'sunray': { prop: 'SUNRAYS_WEIGHT', min: 0.3, max: 1 },
        'denoiseX': { prop: 'DENOISE_X', min: 0, max: 45 },
        'denoiseY': { prop: 'DENOISE_Y', min: 0, max: 45 },
        'denoiseZ': { prop: 'DENOISE_Z', min: 0, max: 45 },
        'inferenceSteps': { prop: 'INFERENCE_STEPS', min: 1, max: 100 },
        'seed': { prop: 'SEED', min: 0, max: 1000 },
        'controlnetPose': { prop: 'CONTROLNET_POSE_SCALE', min: 0, max: 1 },
        'controlnetHed': { prop: 'CONTROLNET_HED_SCALE', min: 0, max: 1 },
        'controlnetCanny': { prop: 'CONTROLNET_CANNY_SCALE', min: 0, max: 1 },
        'controlnetDepth': { prop: 'CONTROLNET_DEPTH_SCALE', min: 0, max: 1 },
        'controlnetColor': { prop: 'CONTROLNET_COLOR_SCALE', min: 0, max: 1 },
        'guidanceScale': { prop: 'GUIDANCE_SCALE', min: 1, max: 20 },
        'delta': { prop: 'DELTA', min: 0, max: 1 },
        'liveliness': { prop: 'LIVELINESS', min: 0, max: 1 },
        'chaos': { prop: 'CHAOS', min: 0, max: 1 },
        'breathing': { prop: 'BREATHING', min: 0, max: 1 },
        'colorLife': { prop: 'COLOR_LIFE', min: 0, max: 1 },
        'animationInterval': { prop: 'ANIMATION_INTERVAL', min: 0, max: 1 },
        'backgroundImageScale': { prop: 'BACKGROUND_IMAGE_SCALE', min: 0.1, max: 2.0 },
        'mediaScale': { prop: 'MEDIA_SCALE', min: 0.1, max: 2.0 },
        'videoInputScale': { prop: 'VIDEO_INPUT_SCALE', min: 0.1, max: 2.0 },
        'fluidMediaScale': { prop: 'FLUID_MEDIA_SCALE', min: 0.1, max: 2.0 },
        'fluidCameraScale': { prop: 'FLUID_CAMERA_SCALE', min: 0.1, max: 2.0 },
        'tIndexList': { prop: 'T_INDEX_LIST', min: 0, max: 50, isArray: true },
        'audioReactivity': { prop: 'AUDIO_REACTIVITY', min: 0.1, max: 3.0 },
        'audioDelay': { prop: 'AUDIO_DELAY', min: 0, max: 500 },
        'audioOpacity': { prop: 'AUDIO_OPACITY', min: 0, max: 1 },
        'audioColorful': { prop: 'AUDIO_COLORFUL', min: 0, max: 1 },
        'audioEdgeSoftness': { prop: 'AUDIO_EDGE_SOFTNESS', min: 0, max: 1 },
        'telegramWaitlistInterval': { prop: 'TELEGRAM_WAITLIST_INTERVAL', min: 1, max: 30 },
        'styleStrength': { prop: 'STYLE_STRENGTH', min: 0, max: 1 },
        'streamOpacity': { prop: 'STREAM_OPACITY', min: 0, max: 1 }
    };
    
    Object.keys(sliderMap).forEach(sliderName => {
        const slider = sliderMap[sliderName];
        let percentage;
        
        if (slider.isArray && slider.prop === 'T_INDEX_LIST') {
            // For T_INDEX_LIST, use the middle value to determine percentage
            const middleValue = Array.isArray(config[slider.prop]) ? config[slider.prop][1] || 8 : 8;
            percentage = (middleValue - slider.min) / (slider.max - slider.min);
        } else {
            // Handle undefined config values gracefully
            const configValue = config[slider.prop];
            if (configValue === undefined || configValue === null || isNaN(configValue)) {
                // Use default value (middle of range) for undefined properties
                const defaultValue = slider.min + (slider.max - slider.min) * 0.5;
                config[slider.prop] = defaultValue;
                percentage = 0.5;
                console.warn(`Config property ${slider.prop} was undefined, using default value: ${defaultValue}`);
            } else {
                percentage = (configValue - slider.min) / (slider.max - slider.min);
            }
        }
        
        updateSliderValue(sliderName, percentage, true); // Skip saving when loading
    });
}

function updateToggleStates() {
    updateToggle('colorfulToggle', config.COLORFUL);
    updateToggle('pausedToggle', config.PAUSED);
    updateToggle('animateToggle', config.ANIMATE);
    updateToggle('hideCursorToggle', config.HIDE_CURSOR);
    updateToggle('bloomToggle', fluidEffect('BLOOM'));
    updateToggle('styleTransferToggle', config.STYLE_TRANSFER_ENABLED);
    updateStyleTransferVisibility();
    updateModelControls();
    updateToggle('fsrToggle', config.FSR_ENABLED);
    updateToggle('sunraysToggle', fluidEffect('SUNRAYS'));
    updateToggle('velocityDrawingToggle', config.VELOCITY_DRAWING);
    updateToggle('forceClickToggle', config.FORCE_CLICK);
    updateToggle('debugToggle', config.DEBUG_MODE);
    updateToggle('removeBackgroundToggle', config.CAMERA_REMOVE_BG);
    
    // Apply cursor hiding CSS class if needed
    if (config.HIDE_CURSOR) {
        document.body.classList.add('hide-cursor');
    } else {
        document.body.classList.remove('hide-cursor');
    }
    
    // Update cursor indicator visibility
    if (cursorIndicator) {
        cursorIndicator.style.display = config.HIDE_CURSOR ? 'block' : 'none';
    }
}

function updateToggle(toggleId, state) {
    const toggle = document.getElementById(toggleId);
    if (toggle) {
        if (state) {
            toggle.classList.add('active');
        } else {
            toggle.classList.remove('active');
        }
    }
}

// Toggle Functions
// Set once the visitor taps the panel header. The page finishes setting up a while after it is
// usable, and must not undo what was tapped in the meantime.
let panelTouched = false;

// Slides the panel open or shut. Nothing is resized while it moves: only position and clipping
// animate, so the blurred panel isn't laid out again on every frame. With the header at the
// bottom (touch screens, see index.html) the header stays put and the controls slide out from
// behind it; otherwise the whole panel slides.
const PANEL_SLIDE_MS = 300;

function setPanelCollapsed(collapsed) {
    const panel = document.getElementById('controlPanel');
    const content = document.getElementById('panelContent');
    const running = panel.getAnimations().find(animation => animation.id === 'slide');
    const elapsed = running ? running.currentTime : PANEL_SLIDE_MS;
    panel.getAnimations().concat(content.getAnimations())
        .forEach(animation => animation.id === 'slide' && animation.cancel());
    panel.style.height = content.style.display = '';

    const measure = shut => {
        panel.classList.toggle('collapsed', shut);
        return { top: panel.offsetTop, height: panel.offsetHeight };
    };
    const shutBox = measure(true);
    const openBox = measure(false);
    panel.classList.toggle('collapsed', collapsed);

    const travel = openBox.height - shutBox.height;
    if (travel > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        if (collapsed) {
            // until it has slid away
            panel.style.height = `${openBox.height}px`;
            content.style.display = 'block';
        }
        const slide = (element, open, shut) => {
            const animation = element.animate(collapsed ? [open, shut] : [shut, open],
                { id: 'slide', duration: PANEL_SLIDE_MS, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' });
            animation.currentTime = PANEL_SLIDE_MS - elapsed; // turning round mid-way starts from there
            return animation;
        };
        let animations;
        if (getComputedStyle(panel).flexDirection === 'column-reverse') {
            // the panel's top edge comes down, and the controls move with it, behind the header
            // rounded like the panel itself: in portrait its bottom corners are square
            const style = getComputedStyle(panel);
            const radius = [style.borderTopLeftRadius, style.borderTopRightRadius,
                style.borderBottomRightRadius, style.borderBottomLeftRadius].join(' ');
            const edge = cut => ({ clipPath: `inset(${cut}px 0px 0px 0px round ${radius})` });
            const controls = y => ({ transform: `translateY(${y}px)`, clipPath: `inset(0px 0px ${y}px 0px)` });
            animations = [slide(panel, edge(0), edge(travel)), slide(content, controls(0), controls(travel))];
        } else {
            // the negative insets leave the shadow visible
            const frame = (y, cut) => ({ transform: `translateY(${y}px)`, clipPath: `inset(-40px -40px ${cut}px -40px)` });
            animations = [slide(panel, frame(0, 0), frame(shutBox.top - openBox.top, travel))];
        }
        animations[0].onfinish = () => {
            panel.style.height = content.style.display = '';
            animations.forEach(animation => animation.cancel());
        };
    }
    // Close color picker when panel is collapsed (especially important on tablets)
    if (collapsed && typeof Coloris !== 'undefined') {
        Coloris.close();
    }
}

function togglePanel() {
    setPanelCollapsed(!document.getElementById('controlPanel').classList.contains('collapsed'));
}

function togglePanelVisibility() {
    const panel = document.getElementById('controlPanel');
    if (panel.style.display === 'none') {
        panel.style.display = ''; // back to the stylesheet's flex layout
    } else {
        panel.style.display = 'none';
        // Close color picker when panel is hidden (especially important on tablets)
        if (typeof Coloris !== 'undefined') {
            Coloris.close();
        }
    }
}

function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement ||
        document.mozFullScreenElement || document.msFullscreenElement;
}

// Called from a click: browsers only allow fullscreen from a click or tap release,
// not from touchstart (that is why it used to work only on the second tap)
function toggleFullscreen() {
    const doc = document.documentElement;
    if (getFullscreenElement()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen ||
            document.mozCancelFullScreen || document.msExitFullscreen;
        Promise.resolve(exit.call(document)).catch(err => console.log('Exit fullscreen failed:', err));
        return;
    }
    const request = doc.requestFullscreen || doc.webkitRequestFullscreen ||
        doc.mozRequestFullScreen || doc.msRequestFullscreen;
    if (!request) {
        // iPhone Safari has no fullscreen for pages; a home screen app opens without the bars
        showCameraNotice(/iPhone|iPod/.test(navigator.userAgent)
            ? 'For fullscreen on iPhone: tap Share, then Add to Home Screen, and open Diffusion Lab from there.'
            : 'Fullscreen is not supported in this browser.');
        return;
    }
    Promise.resolve(request.call(doc, { navigationUI: 'hide' })).catch(err => {
        console.log('Fullscreen request failed:', err);
        showFullscreenFeedback('Fullscreen not supported');
    });
}

function showFullscreenFeedback(message) {
    // Show a temporary message to the user
    const button = document.getElementById('fullscreenToggleButton');
    if (button) {
        const originalTooltip = button.querySelector('.tooltiptext').textContent;
        button.querySelector('.tooltiptext').textContent = message;
        
        // Reset tooltip after 2 seconds
        setTimeout(() => {
            button.querySelector('.tooltiptext').textContent = originalTooltip;
        }, 2000);
    }
}

function updateFullscreenButton() {
    const icon = document.getElementById('fullscreenIcon');
    const tooltip = document.getElementById('fullscreenTooltip');
    
    if (!icon || !tooltip) return;
    
    if (getFullscreenElement()) {
        icon.className = 'fas fa-compress';
        tooltip.textContent = 'Exit Fullscreen';
    } else {
        icon.className = 'fas fa-expand';
        tooltip.textContent = 'Enter Fullscreen';
    }
}

// Safe wrapper functions for mobile compatibility
function safeTogglePanel(event) {
    try {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (isMobile()) {
            console.log('🔍 MOBILE DEBUG: Panel toggle called');
        }
        panelTouched = true;
        togglePanel();
    } catch (error) {
        console.error('Error in safeTogglePanel:', error);
    }
}

function safeToggleStream(event) {
    try {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (isMobile()) {
            console.log('🔍 MOBILE DEBUG: Stream toggle called');
        }
        toggleStream();
    } catch (error) {
        console.error('Error in safeToggleStream:', error);
    }
}

function safeRestartStream(event) {
    try {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (isMobile()) {
            console.log('🔍 MOBILE DEBUG: Stream restart called');
        }
        restartStream();
    } catch (error) {
        console.error('Error in safeRestartStream:', error);
    }
}

function safeToggleNegativePrompt(event) {
    try {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        if (isMobile()) {
            console.log('🔍 MOBILE DEBUG: Negative prompt toggle called');
        }
        toggleNegativePrompt();
    } catch (error) {
        console.error('Error in safeToggleNegativePrompt:', error);
    }
}

// Ensure global availability of safe functions for mobile
window.safeTogglePanel = safeTogglePanel;
window.safeToggleStream = safeToggleStream;
window.safeRestartStream = safeRestartStream;
window.safeToggleNegativePrompt = safeToggleNegativePrompt;

// Also ensure toggle functions are globally available
window.toggleDebug = toggleDebug;

// Ensure original functions are globally available as fallback (deferred)
function ensureGlobalFunctions() {
    if (typeof toggleStream !== 'undefined') window.toggleStream = toggleStream;
    if (typeof restartStream !== 'undefined') window.restartStream = restartStream;
    if (typeof toggleNegativePrompt !== 'undefined') window.toggleNegativePrompt = toggleNegativePrompt;
}

// Make togglePanel available immediately since it's defined above
window.togglePanel = togglePanel;

// Mobile debugging - log function availability
if (isMobile()) {
    console.log('🔍 MOBILE DEBUG: Function availability check:');
    console.log('🔍 safeTogglePanel:', typeof window.safeTogglePanel);
    console.log('🔍 safeToggleStream:', typeof window.safeToggleStream);
}

// Mobile pull-down gesture to close control panel
function initializeMobilePanelGestures() {
    // Skip if not mobile or already initialized
    if (!isMobile()) return;
    
    console.log('🔍 MOBILE DEBUG: Initializing mobile panel gestures');
    
    try {
        const panel = document.getElementById('controlPanel');
        const panelHeader = document.querySelector('.panel-header');
        const panelContent = document.querySelector('.panel-content');
        
        console.log('🔍 MOBILE DEBUG: Panel elements found:', {
            panel: !!panel,
            panelHeader: !!panelHeader,
            panelContent: !!panelContent,
            panelCollapsed: panel ? panel.classList.contains('collapsed') : 'N/A'
        });
        
        if (!panel || !panelHeader) {
            console.log('🔍 MOBILE DEBUG: Missing panel elements, aborting gesture setup');
            return;
        }
        
        let startY = 0;
        let startTime = 0;
        let isDragging = false;
        let startScrollTop = 0;
        
        // Only add gesture to header to avoid conflicts with content scrolling
        setupGestureHandlers(panelHeader, panel, true);
        
        function setupGestureHandlers(element, panel, isHeader) {
            // Use AbortController for proper cleanup
            const controller = new AbortController();
            const signal = controller.signal;
            
            element.addEventListener('touchstart', (e) => {
                try {
                    // Only handle if panel is expanded (not collapsed)
                    if (!e.touches || e.touches.length === 0 || panel.classList.contains('collapsed')) return;
                    
                    startY = e.touches[0].clientY;
                    startTime = Date.now();
                    isDragging = false;
                } catch (err) {
                    console.warn('Touch start error:', err);
                }
            }, { passive: true, signal });
            
            element.addEventListener('touchmove', (e) => {
                try {
                    if (!e.touches || e.touches.length === 0 || panel.classList.contains('collapsed')) return;
                    
                    const currentY = e.touches[0].clientY;
                    const deltaY = currentY - startY;
                    
                    // Only track significant downward movement
                    if (deltaY > 15) {
                        isDragging = true;
                    }
                } catch (err) {
                    console.warn('Touch move error:', err);
                }
            }, { passive: true, signal });
            
            element.addEventListener('touchend', (e) => {
                try {
                    if (!e.changedTouches || e.changedTouches.length === 0 || panel.classList.contains('collapsed')) return;
                    
                    const endTime = Date.now();
                    const duration = endTime - startTime;
                    const endY = e.changedTouches[0].clientY;
                    const deltaY = endY - startY;
                    
                    // Close panel if dragged down significantly
                    const isValidPull = deltaY > 40 && duration < 500;
                    
                    if (isDragging && isValidPull) {
                        setPanelCollapsed(true);
                        // Prevent the click event from firing
                        e.preventDefault();
                        e.stopPropagation();
                    }
                    
                    isDragging = false;
                } catch (err) {
                    console.warn('Touch end error:', err);
                }
            }, { passive: false, signal }); // passive: false to allow preventDefault
        }
    } catch (err) {
        console.error('Failed to initialize mobile panel gestures:', err);
    }
}

function toggleColorful() {
    if (isMobile()) {
        console.log('🔍 MOBILE DEBUG: toggleColorful called, current value:', config.COLORFUL);
    }
    config.COLORFUL = !config.COLORFUL;
    updateToggle('colorfulToggle', config.COLORFUL);
    saveConfig();
}

function togglePaused() {
    if (isMobile()) {
        console.log('🔍 MOBILE DEBUG: togglePaused called, current value:', config.PAUSED);
    }
    config.PAUSED = !config.PAUSED;
    updateToggle('pausedToggle', config.PAUSED);
    saveConfig();
}

function toggleAnimate() {
    config.ANIMATE = !config.ANIMATE;
    updateToggle('animateToggle', config.ANIMATE);
    saveConfig();
    
    // Start or stop animation based on state
    if (config.ANIMATE && !config.PAUSED) {
        startIdleAnimation();
    } else if (idleAnimationTimer) {
        clearTimeout(idleAnimationTimer);
        idleAnimationTimer = null;
    }
}

function toggleHideCursor() {
    config.HIDE_CURSOR = !config.HIDE_CURSOR;
    applyHideCursor();
    saveConfig();
}

function applyHideCursor() {
    updateToggle('hideCursorToggle', config.HIDE_CURSOR);
    
    // Apply or remove cursor hiding CSS class
    if (config.HIDE_CURSOR) {
        document.body.classList.add('hide-cursor');
    } else {
        document.body.classList.remove('hide-cursor');
    }
    
    // Update cursor indicator visibility
    if (cursorIndicator) {
        cursorIndicator.style.display = config.HIDE_CURSOR ? 'block' : 'none';
    }
    
}

// Cursor indicator functionality
let cursorIndicator = null;

function updateCursorIndicator(x, y) {
    if (cursorIndicator && config.HIDE_CURSOR) {
        cursorIndicator.style.left = x + 'px';
        cursorIndicator.style.top = y + 'px';
    }
}

function initializeCursorIndicator() {
    cursorIndicator = document.getElementById('cursorIndicator');
    if (!cursorIndicator) return;
    
    // Track mouse movement for cursor indicator
    document.addEventListener('mousemove', (e) => {
        updateCursorIndicator(e.clientX, e.clientY);
    });
}

// With the camera on, bloom and sunrays have their own settings (CAMERA_BLOOM /
// CAMERA_SUNRAYS, off by default), so turning them on there doesn't change the others
function fluidEffect(name) {
    return config[(cameraLayerOn('camera') ? 'CAMERA_' : '') + name];
}

function toggleFluidEffect(name) {
    const key = (cameraLayerOn('camera') ? 'CAMERA_' : '') + name;
    config[key] = !config[key];
    saveConfig();
    updateFluidEffectControls();
}

function updateFluidEffectControls() {
    updateToggle('bloomToggle', fluidEffect('BLOOM'));
    updateToggle('sunraysToggle', fluidEffect('SUNRAYS'));
    updateKeywords();
}

function toggleBloom() {
    toggleFluidEffect('BLOOM');
}

function toggleSunrays() {
    toggleFluidEffect('SUNRAYS');
}

function toggleVelocityDrawing() {
    if (isMobile()) {
        console.log('🔍 MOBILE DEBUG: toggleVelocityDrawing called, current value:', config.VELOCITY_DRAWING);
    }
    config.VELOCITY_DRAWING = !config.VELOCITY_DRAWING;
    updateToggle('velocityDrawingToggle', config.VELOCITY_DRAWING);
    saveConfig();
}

function toggleForceClick() {
    config.FORCE_CLICK = !config.FORCE_CLICK;
    updateToggle('forceClickToggle', config.FORCE_CLICK);
    saveConfig();
}

function toggleSettings() {
    const content = document.getElementById('settingsContent');
    const toggle = document.getElementById('settingsIcon');
    
    if (content.classList.contains('expanded')) {
        content.classList.remove('expanded');
        toggle.textContent = '▶';
    } else {
        content.classList.add('expanded');
        toggle.textContent = '▼';
    }
}

function toggleDebug() {
    config.DEBUG_MODE = !config.DEBUG_MODE;
    applyDebugMode();
    saveConfig();
}

function applyDebugMode() {
    updateToggle('debugToggle', config.DEBUG_MODE);
    
    // Control mobile debug overlay visibility
    const debugOverlay = document.getElementById('mobileDebug');
    const oscMessagesDiv = document.getElementById('oscMessages');
    
    if (debugOverlay) {
        if (config.DEBUG_MODE) {
            debugOverlay.style.display = 'block';
            debugOverlay.style.setProperty('display', 'block', 'important');
            console.log('🔍 Debug mode enabled - OSC messages and debug overlay will be shown');
            // Set initial OSC section visibility (hidden since no messages yet)
            updateOSCSectionVisibility();
        } else {
            debugOverlay.style.display = 'none';
            debugOverlay.style.setProperty('display', 'none', 'important');
            // Clear OSC messages when debug is disabled
            if (oscMessagesDiv) {
                oscMessagesDiv.innerHTML = '';
                // Update OSC section visibility after clearing
                updateOSCSectionVisibility();
            }
            console.log('🔍 Debug mode disabled');
        }
    }
    
    updateStreamButton(streamState.isStreaming);
    updateStreamInputPreview();
}
  

  
  

function toggleNegativePrompt() {
    const content = document.getElementById('negativePromptContent');
    const toggle = document.getElementById('negativePromptIcon');
    
    if (content.classList.contains('expanded')) {
        content.classList.remove('expanded');
        toggle.textContent = '▶';
    } else {
        content.classList.add('expanded');
        toggle.textContent = '▼';
    }
}

function toggleTelegramReceive() {
    // Toggle the global state
    if (typeof config.TELEGRAM_RECEIVE === 'undefined') {
        config.TELEGRAM_RECEIVE = true; // Default to enabled
    }
    config.TELEGRAM_RECEIVE = !config.TELEGRAM_RECEIVE;
    
    // Update the UI toggle
    updateToggle('telegramReceiveToggle', config.TELEGRAM_RECEIVE);
    
    // Show/hide waitlist controls based on state
    updateTelegramControlsVisibility();
    
    // Save the setting
    saveTelegramSettings();
    
    console.log(`📱 Telegram receive ${config.TELEGRAM_RECEIVE ? 'enabled' : 'disabled'}`);
}

// Style Transfer Functions
function toggleStyleTransfer() {
    config.STYLE_TRANSFER_ENABLED = !config.STYLE_TRANSFER_ENABLED;
    updateToggle('styleTransferToggle', config.STYLE_TRANSFER_ENABLED);
    updateStyleTransferVisibility();
    saveConfig();
    debouncedParameterUpdate();
}

function updateStyleTransferVisibility() {
    const isEnabled = config.STYLE_TRANSFER_ENABLED;
    const styleUploadContainer = document.querySelector('.style-upload-container');
    const styleStrengthItem = document.querySelector('#styleStrengthValue')?.closest('.control-item');
    const styleWeightTypeItem = document.querySelector('#styleWeightType')?.closest('.control-item');
    
    // Hide/show style upload container
    if (styleUploadContainer) {
        styleUploadContainer.style.display = isEnabled ? 'block' : 'none';
    }
    
    // Hide/show style strength slider
    if (styleStrengthItem) {
        styleStrengthItem.style.display = isEnabled ? 'block' : 'none';
    }
    
    // Hide/show weight type dropdown
    if (styleWeightTypeItem) {
        styleWeightTypeItem.style.display = isEnabled ? 'block' : 'none';
    }
}

function updateStyleWeightType() {
    const select = document.getElementById('styleWeightType');
    config.STYLE_WEIGHT_TYPE = select.value;
    saveConfig();
}

// Set once the visitor picks a size here; until then Start takes a running GPU's size
let sizePickedByVisitor = false;

function adoptPodSize(size) {
    if (sizePickedByVisitor || !STREAM_RESOLUTIONS.includes(size) || size === getStreamResolution()) return;
    config.WIDTH = size;
    config.HEIGHT = size;
    updateModelControls();
    if (streamInput.canvas) ensureStreamInputCanvas();
}

// Shows the size of a GPU that is already up (e.g. warmed by a shortcut) instead of the default
async function showRunningPodSize() {
    try {
        adoptPodSize((await runpodApi('size')).size);
    } catch {
        // no backend (local copy) or unreachable: keep the current size
    }
}

function updateResolution() {
    sizePickedByVisitor = true;
    const select = document.getElementById('resolutionSelect');
    const size = getStreamResolution(Number(select.value));
    config.WIDTH = size;
    config.HEIGHT = size;
    saveConfig();
    if (streamInput.canvas) ensureStreamInputCanvas();

    // The pod rebuilds its pipeline for the new size when we reconnect (1-2 min, same GPU)
    if (streamState.isStreaming) {
        addStreamEventToDebug({ type: 'resolution_changed', resolution: size });
        reconnectStream(`Switching to ${size} × ${size}`);
    }
}

function getStreamResolution(size = config.WIDTH) {
    return STREAM_RESOLUTIONS.includes(size) ? size : STREAM_RESOLUTIONS[0];
}

// Show only the ControlNet sliders the pod's model has (see AI_MODEL)
function updateModelControls() {
    const resolutionSelect = document.getElementById('resolutionSelect');
    if (resolutionSelect) resolutionSelect.value = String(getStreamResolution());

    const supportedScales = new Set(AI_MODEL.controlnets.map(cn => cn.scaleProp).filter(Boolean));
    const sliderScales = {
        controlnetPose: 'CONTROLNET_POSE_SCALE',
        controlnetHed: 'CONTROLNET_HED_SCALE',
        controlnetCanny: 'CONTROLNET_CANNY_SCALE',
        controlnetDepth: 'CONTROLNET_DEPTH_SCALE',
        controlnetColor: 'CONTROLNET_COLOR_SCALE'
    };
    Object.entries(sliderScales).forEach(([slider, prop]) => {
        const item = document.getElementById(`${slider}Fill`)?.closest('.control-item');
        if (item) item.style.display = supportedScales.has(prop) ? '' : 'none';
    });
}

function handleStyleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.match(/^image\/(png|jpeg|jpg)$/)) {
        alert('Please select a PNG or JPG image file.');
        return;
    }
    
    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
        alert('Image file is too large. Please select an image smaller than 5MB.');
        return;
    }
    
    // Read the file and display preview
    const reader = new FileReader();
    reader.onload = function(e) {
        const dataURL = e.target.result;
        const previewImg = document.getElementById('styleImagePreviewImg');
        const previewContainer = document.getElementById('styleImagePreview');
        const placeholder = previewContainer.querySelector('.style-upload-placeholder');
        
        // Show image and hide placeholder
        previewImg.src = dataURL;
        previewImg.style.display = 'block';
        if (placeholder) placeholder.style.display = 'none';
        
        // Store in config
        config.STYLE_IMAGE_URL = dataURL;
        
        // Save to localStorage for persistence
        saveToLocalStorage(STORAGE_KEYS.STYLE_IMAGE, dataURL);
        
        saveConfig();
        
        // Show delete button
        showStyleImageDeleteButton();
        
        debouncedParameterUpdate();
        console.log('✅ Style image uploaded:', file.name);
    };
    reader.readAsDataURL(file);
}

function deleteStyleImage() {
    // Clear the image (which also turns style transfer off in the stream)
    config.STYLE_IMAGE_URL = null;
    debouncedParameterUpdate();
    
    // Clear from localStorage
    localStorage.removeItem(STORAGE_KEYS.STYLE_IMAGE);
    
    // Hide image preview
    const previewImg = document.getElementById('styleImagePreviewImg');
    const previewContainer = document.getElementById('styleImagePreview');
    const placeholder = previewContainer.querySelector('.style-upload-placeholder');
    const deleteButton = previewContainer.querySelector('.style-delete-button');
    
    if (previewImg) previewImg.style.display = 'none';
    if (previewImg) previewImg.src = '';
    if (placeholder) placeholder.style.display = 'flex';
    if (deleteButton) deleteButton.style.display = 'none';
    
    // Clear file input
    const fileInput = document.getElementById('styleImageUpload');
    if (fileInput) fileInput.value = '';
    
    saveConfig();
    console.log('🗑️ Style image deleted');
}

function showStyleImageDeleteButton() {
    const previewContainer = document.getElementById('styleImagePreview');
    if (!previewContainer) return;
    
    let deleteButton = previewContainer.querySelector('.style-delete-button');
    if (!deleteButton) {
        // Create delete button
        deleteButton = document.createElement('button');
        deleteButton.className = 'style-delete-button';
        deleteButton.innerHTML = '<i class="fas fa-times"></i>';
        deleteButton.title = 'Delete style image';
        deleteButton.onclick = (e) => {
            e.stopPropagation();
            deleteStyleImage();
        };
        previewContainer.appendChild(deleteButton);
    }
    deleteButton.style.display = 'block';
}

function loadStyleImage() {
    const savedImageUrl = loadFromLocalStorage(STORAGE_KEYS.STYLE_IMAGE);
    if (savedImageUrl) {
        config.STYLE_IMAGE_URL = savedImageUrl;
        const previewImg = document.getElementById('styleImagePreviewImg');
        const previewContainer = document.getElementById('styleImagePreview');
        
        if (previewImg && previewContainer) {
            const placeholder = previewContainer.querySelector('.style-upload-placeholder');
            previewImg.src = savedImageUrl;
            previewImg.style.display = 'block';
            if (placeholder) placeholder.style.display = 'none';
            showStyleImageDeleteButton();
            console.log('✅ Style image loaded from storage');
        }
    }
}



function generateTelegramQR(retryCount = 0) {
    const canvas = document.getElementById('telegramQRCanvas');
    if (!canvas) {
        console.error('QR Canvas element not found');
        return;
    }
    
    // Check if both token and username fields have values
    if (!validateTelegramFields()) {
        console.log('Token or username fields are empty, skipping QR generation');
        // Clear the canvas
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
    }
    
    // Use stored bot username or fallback to default
    const botUsername = telegramBotUsername || 'DiffusionPromptBot';
    const telegramBotUrl = `https://t.me/${botUsername}`;
    
    // Check if QRious library is loaded
    if (typeof QRious === 'undefined') {
        if (retryCount < 5) { // Limit to 5 retries (2.5 seconds)
            console.warn(`QRious library not loaded yet, retrying in 500ms... (${retryCount + 1}/5)`);
            setTimeout(() => generateTelegramQR(retryCount + 1), 500);
            return;
        } else {
            console.error('QRious library failed to load after 5 attempts');
            // Show fallback message
            const ctx = canvas.getContext('2d');
            canvas.width = 300;
            canvas.height = 300;
            ctx.fillStyle = '#ffeeee';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#cc0000';
            ctx.font = '16px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('QR Library Failed to Load', canvas.width/2, canvas.height/2 - 20);
            ctx.font = '12px Arial';
            ctx.fillText(telegramBotUrl, canvas.width/2, canvas.height/2 + 10);
            return;
        }
    }
    
    console.log('📱 Generating QR code for:', telegramBotUrl);
    
    // Determine QR code size based on screen size
    const isMobile = window.innerWidth <= 768;
    const qrSize = isMobile ? 120 : 300;
    
    try {
        // Create QR code using QRious
        const qr = new QRious({
            element: canvas,
            value: telegramBotUrl,
            size: qrSize,
            background: 'white',
            foreground: 'black',
            level: 'M'
        });
        
        console.log('📱 Telegram QR code generated successfully with QRious');
        canvas.style.display = 'block';
        
    } catch (error) {
        console.error('Failed to generate QR code with QRious:', error);
        // Fallback: show error message on canvas
        const ctx = canvas.getContext('2d');
        canvas.width = qrSize;
        canvas.height = qrSize;
        ctx.fillStyle = '#ffcccc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ff0000';
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('QR Generation Error:', canvas.width/2, canvas.height/2 - 20);
        ctx.font = '12px Arial';
        ctx.fillText(error.message, canvas.width/2, canvas.height/2);
        ctx.fillText(telegramBotUrl, canvas.width/2, canvas.height/2 + 20);
    }
}

function validateTelegramBotToken(token) {
    // Telegram bot token format: 8-10 digits, colon, 35 alphanumeric chars with underscores/hyphens
    const tokenPattern = /^[0-9]{8,10}:[a-zA-Z0-9_-]{35}$/;
    return tokenPattern.test(token);
}

async function fetchTelegramBotInfo(token) {
    try {
        console.log('📱 Fetching bot information from Telegram API...');
        const response = await fetch(`https://api.telegram.org/bot${token}/getMe`);
        const data = await response.json();
        
        if (data.ok && data.result) {
            console.log('📱 Bot info fetched successfully:', data.result);
            return {
                success: true,
                username: data.result.username,
                firstName: data.result.first_name,
                id: data.result.id
            };
        } else {
            console.error('📱 Telegram API error:', data.description || 'Unknown error');
            return {
                success: false,
                error: data.description || 'Invalid bot token'
            };
        }
    } catch (error) {
        console.error('📱 Network error fetching bot info:', error);
        return {
            success: false,
            error: 'Network error: Unable to connect to Telegram API'
        };
    }
}

// Store bot username in memory after API call
let telegramBotUsername = null;

async function fetchAndStoreBotUsername(token) {
    // Validate token format first
    if (!validateTelegramBotToken(token)) {
        console.log('📱 Invalid token format, skipping bot info fetch');
        telegramBotUsername = null;
        updateTelegramBotElements();
        return;
    }
    
    try {
        console.log('📱 Fetching bot information...');
        const botInfo = await fetchTelegramBotInfo(token);
        
        if (botInfo.success && botInfo.username) {
            telegramBotUsername = botInfo.username;
            console.log(`📱 Bot username fetched: ${telegramBotUsername}`);
            
            // Update UI elements with new username
            updateTelegramBotElements();
            
        } else {
            console.error('📱 Failed to fetch bot info:', botInfo.error);
            telegramBotUsername = null;
            updateTelegramBotElements();
        }
    } catch (error) {
        console.error('📱 Error fetching bot info:', error);
        telegramBotUsername = null;
        updateTelegramBotElements();
    }
}

function validateTelegramFields() {
    const effectiveToken = getEffectiveTelegramToken();
    const hasToken = effectiveToken && effectiveToken.length > 0;
    const hasUsername = telegramBotUsername && telegramBotUsername.length > 0;
    
    return hasToken && hasUsername;
}

function updateTelegramBotElements() {
    // Use stored bot username or fallback to default
    const botUsername = telegramBotUsername || 'DiffusionPromptBot';
    
    // Check if both token and username are available
    const fieldsValid = validateTelegramFields();
    
    // Update bot link
    const botLink = document.getElementById('telegramBotLink');
    if (botLink) {
        botLink.href = `https://t.me/${botUsername}`;
        botLink.closest('.control-item').style.display = fieldsValid ? 'block' : 'none';
    }
    
    // Update bot display name
    const botDisplayName = document.getElementById('telegramBotDisplayName');
    if (botDisplayName) {
        botDisplayName.textContent = `@${botUsername}`;
    }
    
    // Update QR code section visibility
    const qrSection = document.getElementById('telegramQRContent');
    if (qrSection) {
        qrSection.style.display = fieldsValid ? 'block' : 'none';
    }
    
    // Generate QR code if fields are valid
    if (fieldsValid) {
        generateTelegramQR();
    }
    
    console.log(`📱 Updated Telegram bot elements for: @${botUsername} (visible: ${fieldsValid})`);
}

// Add event listener to fetch bot info when token changes
document.addEventListener('DOMContentLoaded', function() {
    const tokenInput = document.getElementById('telegramTokenInput');
    
    if (tokenInput) {
        // Clear stored username when token changes
        tokenInput.addEventListener('input', function() {
            telegramBotUsername = null;
            updateTelegramBotElements();
        });
        
        // Fetch bot info with debouncing
        let fetchTimeout;
        tokenInput.addEventListener('input', function() {
            clearTimeout(fetchTimeout);
            const token = this.value.trim();
            
            if (token.length > 0) {
                // Debounce the fetch to avoid excessive API calls
                fetchTimeout = setTimeout(() => {
                    fetchAndStoreBotUsername(token);
                }, 1000); // Wait 1 second after user stops typing
            } else {
                // Clear username if token is empty
                telegramBotUsername = null;
                updateTelegramBotElements();
            }
        });
        
        // Also trigger on blur for immediate response
        tokenInput.addEventListener('blur', function() {
            clearTimeout(fetchTimeout);
            const token = this.value.trim();
            if (token.length > 0) {
                fetchAndStoreBotUsername(token);
            }
        });
    }
    
    // Initialize bot username for hardcoded token if no user token is provided
    setTimeout(() => {
        const effectiveToken = getEffectiveTelegramToken();
        if (effectiveToken && !telegramBotUsername) {
            console.log('📱 Initializing bot username for hardcoded token...');
            fetchAndStoreBotUsername(effectiveToken);
        }
    }, 1000); // Wait 1 second after DOM is ready
});

// Telegram Waitlist System - Server-Only Management
// Client now only applies prompts when instructed by server

function updateTelegramControlsVisibility() {
    const isVisible = config.TELEGRAM_RECEIVE === true;
    const displayValue = isVisible ? 'block' : 'none';
    
    // Control visibility of individual Telegram elements
    const waitlistControls = document.getElementById('telegramWaitlistControls');
    const clearButton = document.getElementById('telegramClearButton');
    const qrContent = document.getElementById('telegramQRContent');
    
    if (waitlistControls) waitlistControls.style.display = displayValue;
    if (clearButton) clearButton.style.display = displayValue;
    if (qrContent) qrContent.style.display = displayValue;
    
    // Find and hide/show the Bot Token section
    const telegramTokenInput = document.getElementById('telegramTokenInput');
    if (telegramTokenInput) {
        const botTokenSection = telegramTokenInput.closest('.control-item');
        if (botTokenSection) botTokenSection.style.display = displayValue;
    }
    
    // Find and hide/show the Telegram Bot Link section
    const telegramBotLink = document.getElementById('telegramBotLink');
    if (telegramBotLink) {
        const botLinkSection = telegramBotLink.closest('.control-item');
        if (botLinkSection) botLinkSection.style.display = displayValue;
    }
}

function updateTelegramWaitlistInterval(value) {
    // Ensure we store and send integer values
    const intValue = Math.round(value);
    config.TELEGRAM_WAITLIST_INTERVAL = intValue;
    console.log(`📱 Telegram waitlist interval set to ${intValue} seconds`);
    
    // Add to debug log
    addTelegramMessageToDebug({
        type: 'telegram_waitlist_interval_changed',
        interval: intValue
    });
    
    // Notify server of interval change
    sendToServer({
        type: 'telegram_waitlist_interval_changed',
        interval: intValue
    });
    
    // Save settings
    saveTelegramSettings();
}

function addToTelegramWaitlist(message) {
    // Add to debug log
    addTelegramMessageToDebug({
        type: 'telegram_waitlist_added',
        prompt: message.prompt,
        from: message.from,
        messageType: message.type || 'telegram_prompt'
    });
    
    const waitlistEntry = {
        prompt: message.prompt,
        from: message.from,
        timestamp: new Date().toLocaleString(),
        id: Date.now() + Math.random(), // Simple unique ID
        chatId: message.chatId, // Store for server feedback
        addedAt: Date.now(), // Add timestamp for smart processing
        type: message.type || 'telegram_prompt', // Store message type
        // Store additional data for ControlNet presets
        ...(message.type === 'controlnet_preset' ? {
            presetName: message.presetName,
            presetDisplayName: message.presetDisplayName,
            presetDescription: message.presetDescription,
            parameters: message.parameters
        } : {})
    };
    
    // Handle different types of prompts
    if (message.type === 'controlnet_preset') {
        // Apply ControlNet preset parameters
        Object.entries(message.parameters).forEach(([key, value]) => {
            if (config.hasOwnProperty(key)) {
                config[key] = value;
                console.log(`⚙️ Updated ${key} = ${value}`);
            }
        });
        
        // Update all slider positions and values
        updateSliderPositions();
        
        // Save configuration
        saveConfig();
        
        console.log(`✅ Applied ControlNet preset: ${message.presetDisplayName}`);
        
        // Confirm to server that ControlNet preset was applied
        sendToServer({
            type: 'controlnet_preset_applied',
            presetName: message.presetName,
            presetDisplayName: message.presetDisplayName,
            from: message.from,
            chatId: message.chatId
        });
    } else if (message.isPreset && message.presetName) {
        // Handle prompt preset
        setPrompt(message.prompt);
        
        // Confirm to server that prompt preset was applied
        sendToServer({
            type: 'telegram_prompt_applied',
            promptId: message.id,
            prompt: message.prompt,
            from: message.from,
            chatId: message.chatId,
            isPreset: true,
            presetName: message.presetName
        });
    } else {
        // Handle regular prompt (default behavior)
        setPrompt(message.prompt);
        
        // Confirm to server that prompt was applied
        sendToServer({
            type: 'telegram_prompt_applied',
            promptId: message.id,
            prompt: message.prompt,
            from: message.from,
            chatId: message.chatId
        });
    }
    
    // Update debug display
    if (config.DEBUG_MODE) {
        updateMobileDebugInfo({
            status: 'Running',
            panelState: document.getElementById('controlPanel')?.classList.contains('collapsed') ? 'collapsed' : 'expanded',
            touchEvents: window.mobileDebugTouchCount || 0,
            canvasReady: !!document.getElementById('fluidCanvas'),
            screenSize: `${window.innerWidth}x${window.innerHeight}`,
            timestamp: new Date().toLocaleTimeString()
        });
    }
}



function clearTelegramWaitlist() {
    // Add to debug log
    addTelegramMessageToDebug({
        type: 'telegram_waitlist_cleared'
    });
    
    // Notify server to clear its waitlist
    sendToServer({
        type: 'telegram_waitlist_cleared'
    });
    
    console.log('📱 Requested server to clear Telegram waitlist');
    
    // Show brief notification
    const notification = document.createElement('div');
    notification.textContent = '🗑️ Clearing waitlist...';
    notification.style.cssText = `
        position: fixed; top: 20px; right: 20px; background: rgba(255, 107, 107, 0.9);
        color: white; padding: 10px 15px; border-radius: 5px; z-index: 10000;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
    `;
    document.body.appendChild(notification);
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 3000);
}


function getTelegramWaitlistInfo() {
    const isEnabled = config.TELEGRAM_RECEIVE === true;
    const interval = config.TELEGRAM_WAITLIST_INTERVAL || 1;
    
    let status = 'Disabled';
    if (isEnabled) {
        status = 'Server Managed';
    }
    
    return {
        status: status,
        count: '?', // Server manages queue now
        nextPrompt: null, // Server manages queue now
        interval: interval
    };
}

// Send message to server via WebSocket
function sendToServer(message) {
    if (oscWebSocket && oscWebSocket.readyState === WebSocket.OPEN) {
        try {
            oscWebSocket.send(JSON.stringify(message));
            console.log('📤 Sent to server:', message.type);
        } catch (error) {
            console.error('❌ Error sending to server:', error);
        }
    } else {
        console.log('⚠️ Cannot send to server: WebSocket not connected');
    }
}


function setPrompt(promptText) {
    const promptInput = document.getElementById('promptInput');
    console.log('🎯 setPrompt called with:', promptText);
    console.log('🎯 promptInput element:', promptInput);
    console.log('🎯 Current prompt value before setting:', promptInput ? promptInput.value : 'N/A');
    
    if (promptInput) {
        promptInput.value = promptText;
        console.log('✅ Prompt input field updated to:', promptInput.value);
        
        // Save the new prompt
        savePrompts();
        
        updatePromptPresetButtons();
        
        // Trigger parameter update if stream is active
        debouncedParameterUpdate();
        
        console.log('✅ Prompt set to:', promptText);
        
        // Verify the value is still set after a short delay
        setTimeout(() => {
            console.log('🔍 Prompt verification after 100ms:', promptInput.value);
        }, 100);
    } else {
        console.error('❌ promptInput element not found!');
    }
}

function setPromptPreset(presetIndex) {
    if (presetIndex >= 0 && presetIndex < PROMPT_PRESETS.length) {
        setPrompt(PROMPT_PRESETS[presetIndex].prompt);
    }
}

// One button per preset in prompt-presets.js (the list the Telegram bot uses too)
function initPromptPresetButtons() {
    const grid = document.getElementById('promptPresetGrid');
    if (!grid) return;
    PROMPT_PRESETS.forEach(preset => {
        const button = document.createElement('button');
        button.className = 'preset-btn';
        button.textContent = preset.name;
        button.dataset.prompt = preset.prompt;
        button.addEventListener('click', () => setPrompt(preset.prompt));
        grid.appendChild(button);
    });
    updatePromptPresetButtons();
}

// Highlight the preset that matches the current prompt
function updatePromptPresetButtons() {
    const promptText = document.getElementById('promptInput')?.value;
    document.querySelectorAll('#promptPresetGrid .preset-btn').forEach(button => {
        button.classList.toggle('active', button.dataset.prompt === promptText);
    });
}

// ControlNet Presets based on Stable Diffusion Art best practices
function setControlNetPreset(presetName, event) {
    // Remove active class from all buttons
    document.querySelectorAll('.preset-button').forEach(btn => btn.classList.remove('active'));
    
    // Add active class to clicked button
    if (event && event.target) {
        event.target.classList.add('active');
    } else {
        // Fallback: find button by preset name
        const buttons = document.querySelectorAll('.preset-button');
        buttons.forEach(btn => {
            if (btn.textContent.toLowerCase() === presetName.toLowerCase()) {
                btn.classList.add('active');
            }
        });
    }
    
    let presetConfig = {};
    
    switch(presetName) {
        case 'balanced':
            // Balanced preset: Good for general use with moderate control
            presetConfig = {
                CONTROLNET_POSE_SCALE: 0.65,
                CONTROLNET_HED_SCALE: 0.41,
                CONTROLNET_CANNY_SCALE: 0.17,
                CONTROLNET_DEPTH_SCALE: 0.43,
                CONTROLNET_COLOR_SCALE: 0.26,
                DENOISE_X: 3,
                DENOISE_Y: 6,
                DENOISE_Z: 6
            };
            break;
            
        case 'portrait':
            // Portrait preset: Optimized for human subjects with strong pose control
            presetConfig = {
                CONTROLNET_POSE_SCALE: 0.85,  // Strong pose control for human figures
                CONTROLNET_HED_SCALE: 0.70,   // Good edge detection for faces
                CONTROLNET_CANNY_SCALE: 0.40, // Moderate edge detection
                CONTROLNET_DEPTH_SCALE: 0.60, // Good depth for facial features
                CONTROLNET_COLOR_SCALE: 0.75, // Strong color preservation for skin tones
                DENOISE_X: 2,
                DENOISE_Y: 4,
                DENOISE_Z: 6
            };
            break;
            
        case 'composition':
            // Composition preset: Strong structural control with Canny and Depth
            presetConfig = {
                CONTROLNET_POSE_SCALE: 0.40,  // Less pose control
                CONTROLNET_HED_SCALE: 0.45,   // Moderate soft edges
                CONTROLNET_CANNY_SCALE: 0.80, // Strong edge detection for composition
                CONTROLNET_DEPTH_SCALE: 0.75, // Strong depth control
                CONTROLNET_COLOR_SCALE: 0.35, // Lower color control for more creativity
                DENOISE_X: 4,
                DENOISE_Y: 8,
                DENOISE_Z: 12
            };
            break;
            
        case 'artistic':
            // Artistic preset: More creative freedom with subtle controls
            presetConfig = {
                CONTROLNET_POSE_SCALE: 0.30,  // Loose pose control
                CONTROLNET_HED_SCALE: 0.75,   // Strong soft edge detection
                CONTROLNET_CANNY_SCALE: 0.25, // Minimal hard edges
                CONTROLNET_DEPTH_SCALE: 0.35, // Subtle depth guidance
                CONTROLNET_COLOR_SCALE: 0.40, // Moderate color influence
                DENOISE_X: 6,
                DENOISE_Y: 12,
                DENOISE_Z: 18
            };
            break;
    }
    
    // Apply the preset configuration
    Object.keys(presetConfig).forEach(key => {
        if (config.hasOwnProperty(key)) {
            config[key] = presetConfig[key];
        }
    });
    
    // Update all slider positions and values
    updateSliderPositions();
    
    // Save configuration
    saveConfig();
    
    console.log(`Applied ControlNet preset: ${presetName}`);
}

function isMobile () {
    const mobile = /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
           ('ontouchstart' in window) || 
           (navigator.maxTouchPoints > 0);
    
    // Mobile debugging
    if (mobile) {
        console.log('🔍 MOBILE DEBUG: Device detected as mobile');
        console.log('🔍 User Agent:', navigator.userAgent);
        console.log('🔍 Touch Support:', 'ontouchstart' in window);
        console.log('🔍 Max Touch Points:', navigator.maxTouchPoints);
        console.log('🔍 Screen Size:', window.screen.width, 'x', window.screen.height);
        console.log('🔍 Viewport Size:', window.innerWidth, 'x', window.innerHeight);
    }
    
    return mobile;
}


// Mobile Debug Overlay System
function initializeMobileDebug() {
    if (!isMobile()) return;
    
    const debugOverlay = document.getElementById('mobileDebug');
    const debugInfo = document.getElementById('debugInfo');
    
    if (debugOverlay && debugInfo) {
        // Show debug overlay only if debug mode is enabled
        if (config.DEBUG_MODE) {
            debugOverlay.style.display = 'block';
            debugOverlay.style.setProperty('display', 'block', 'important');
        }
        
        // Initial debug info
        updateMobileDebugInfo({
            status: 'Initializing...',
            panelState: 'unknown',
            touchEvents: 0,
            canvasReady: !!document.getElementById('fluidCanvas')
        });
        
        // Update debug info periodically
        setInterval(() => {
            const panel = document.getElementById('controlPanel');
            updateMobileDebugInfo({
                status: 'Running',
                panelState: panel ? (panel.classList.contains('collapsed') ? 'collapsed' : 'expanded') : 'missing',
                touchEvents: window.mobileDebugTouchCount || 0,
                canvasReady: !!document.getElementById('fluidCanvas'),
                screenSize: `${window.innerWidth}x${window.innerHeight}`,
                timestamp: new Date().toLocaleTimeString()
            });
        }, 2000);
    }
}

function updateMobileDebugInfo(info) {
    const debugInfo = document.getElementById('debugInfo');
    if (!debugInfo) return;
    
    // Get OSC status info
    const oscStatus = getOSCStatusForDebug();
    
    // Get Telegram waitlist info
    const waitlistInfo = getTelegramWaitlistInfo();
    
    const streamStatus = getStreamStatusForDebug();
    
    debugInfo.innerHTML = `
        <div><span style="color: #60a5fa;">Status:</span> <span style="color: #fbbf24;">${info.status}</span></div>
        <div><span style="color: #60a5fa;">Panel:</span> <span style="color: #fbbf24;">${info.panelState}</span></div>
        <div><span style="color: #60a5fa;">Touch Events:</span> <span style="color: #fbbf24;">${info.touchEvents}</span></div>
        <div><span style="color: #60a5fa;">Canvas:</span> <span style="color: #fbbf24;">${info.canvasReady ? 'Ready' : 'Missing'}</span></div>
        <div><span style="color: #60a5fa;">Screen:</span> <span style="color: #fbbf24;">${info.screenSize || 'Unknown'}</span></div>
        <div><span style="color: #60a5fa;">Time:</span> <span style="color: #fbbf24;">${info.timestamp || 'N/A'}</span></div>
        <div><span style="color: #60a5fa;">OSC Server:</span> <span style="color: ${oscStatus.color};">${oscStatus.text}</span></div>
        <div style="margin-top: 8px; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 6px;">
            <div><span style="color: #f472b6;">📱 Telegram:</span> <span style="color: #fbbf24;">${waitlistInfo.status}</span></div>
            <div><span style="color: #f472b6;">Waitlist:</span> <span style="color: #fbbf24;">${waitlistInfo.count} queued</span></div>
            ${waitlistInfo.nextPrompt ? `<div><span style="color: #f472b6;">Next:</span> <span style="color: #fbbf24;">"${waitlistInfo.nextPrompt}"</span></div>` : ''}
            <div><span style="color: #f472b6;">Interval:</span> <span style="color: #fbbf24;">${waitlistInfo.interval}s</span></div>
        </div>
        <div style="margin-top: 8px; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 6px;">
            <div><span style="color: #8b5cf6;">🖥️ GPU:</span> <span style="color: ${streamStatus.color};">${streamStatus.text}</span></div>
            ${streamState.podUrl ? `<div><span style="color: #8b5cf6;">Pod:</span> <span style="color: #fbbf24;">${new URL(streamState.podUrl).hostname.split('-')[0]}</span></div>` : ''}
            ${streamState.podInfo ? `<div><span style="color: #8b5cf6;">Running:</span> <span style="color: #fbbf24;">${formatPodCost(streamState.podInfo)}</span></div>` : ''}
            ${streamState.peerConnection ? `<div><span style="color: #8b5cf6;">WebRTC:</span> <span style="color: #fbbf24;">${streamState.peerConnection.connectionState}</span></div>` : ''}
        </div>
    `;
}

// Stream statistics, from the browser's WebRTC counters and the pod's /health ("in" = frames
// that reached the GPU, "AI" = new images, "out" = frames sent back). The debug view shows
// them; a relayed connection that stays very slow gets a hint to turn off Private Relay / VPN.
const FPS_SAMPLE_MS = 2000;
const SLOW_FPS = 5;                  // the pod sends a steady 30 fps back
const SLOW_SAMPLES_BEFORE_HINT = 5;  // 10 s, so a hiccup or the start doesn't count
const fpsSample = { pc: null, at: 0, sent: 0, received: 0, slow: 0, hintDismissed: false };

async function updateStreamStats() {
    const element = document.getElementById('debugFps');
    const pc = streamState.peerConnection;
    // A background tab decodes no video, so its rates say nothing about the network
    if (!pc || document.hidden) {
        Object.assign(fpsSample, { pc: null, slow: 0 });
        if (element) element.textContent = '';
        showSlowRelayHint(false);
        return;
    }
    const stats = await pc.getStats();
    let sent = 0, received = 0, pair = null;
    stats.forEach(report => {
        if (report.type === 'outbound-rtp' && report.kind === 'video') sent += report.framesSent || 0;
        if (report.type === 'inbound-rtp' && report.kind === 'video') received += report.framesDecoded || 0;
        if (report.type === 'transport' && report.selectedCandidatePairId) pair = stats.get(report.selectedCandidatePairId);
        if (report.type === 'candidate-pair' && report.selected) pair = report; // Firefox
    });
    const local = pair && stats.get(pair.localCandidateId);
    const relayed = local?.candidateType === 'relay';
    const gpu = relayed || config.DEBUG_MODE
        ? (await fetch(streamState.podUrl + '/health', { cache: 'no-store' }).then(r => r.json()).catch(() => null))?.fps
        : null;
    if (pc !== streamState.peerConnection) return; // stopped or reconnected meanwhile

    const now = performance.now();
    const seconds = (now - fpsSample.at) / 1000;
    const known = fpsSample.pc === pc;
    const sentFps = (sent - fpsSample.sent) / seconds;
    const receivedFps = (received - fpsSample.received) / seconds;
    Object.assign(fpsSample, { pc, at: now, sent, received });

    // Frames lost on the way down, or on the way up
    const slow = known && relayed && (receivedFps < SLOW_FPS || (!!gpu && sentFps >= SLOW_FPS && gpu.in < sentFps / 4));
    fpsSample.slow = slow ? fpsSample.slow + 1 : 0;
    showSlowRelayHint(fpsSample.slow >= SLOW_SAMPLES_BEFORE_HINT);

    if (!element) return;
    const rate = (value) => known ? value.toFixed(1) : '…';
    const route = local ? [local.candidateType, local.relayProtocol].filter(Boolean).join('/') : '?';
    const rtt = pair?.currentRoundTripTime;
    element.textContent = !config.DEBUG_MODE ? '' : [
        `Browser fps: sent ${rate(sentFps)} · received ${rate(receivedFps)}`,
        gpu ? `GPU fps: in ${gpu.in} · AI ${gpu.ai} · out ${gpu.out}` : 'GPU fps: n/a',
        `Route: ${route}${rtt === undefined ? '' : ` · ${Math.round(rtt * 1000)} ms`}`
    ].join('\n');
}

function showSlowRelayHint(visible) {
    const hint = document.getElementById('slowRelayHint');
    if (hint) hint.hidden = !visible || fpsSample.hintDismissed;
}

function dismissSlowRelayHint() {
    fpsSample.hintDismissed = true;
    showSlowRelayHint(false);
}

setInterval(() => updateStreamStats().catch(error => console.warn('Stream stats failed:', error)), FPS_SAMPLE_MS);

function getOSCStatusForDebug() {
    if (oscConnectionStatus === 'connected' && oscServerIP) {
        return {
            text: `192.168.178.59:8000`,
            color: '#22c55e' // Green
        };
    } else if (oscConnectionStatus === 'https_blocked') {
        return {
            text: 'HTTPS Blocked',
            color: '#f59e0b' // Orange
        };
    } else {
        return {
            text: 'Disconnected',
            color: '#ef4444' // Red
        };
    }
}

// "4 min · ~$0.06 at $0.89/h", extrapolated from the last status call
function formatPodCost({ uptime, costPerHour, at }) {
    const seconds = uptime + (Date.now() - at) / 1000;
    const cost = (seconds / 3600) * costPerHour;
    return `${Math.floor(seconds / 60)} min · ~$${cost.toFixed(2)} at $${costPerHour.toFixed(2)}/h`;
}

function getStreamStatusForDebug() {
    if (streamState.isStreaming) return { text: 'Active', color: '#22c55e' };
    if (streamState.isStarting) return { text: 'Starting', color: '#8b5cf6' };
    return { text: 'Idle', color: '#6b7280' };
}

function updateOSCSectionVisibility() {
    const oscInfoDiv = document.getElementById('oscInfo');
    const oscMessagesDiv = document.getElementById('oscMessages');
    
    if (!oscInfoDiv || !oscMessagesDiv) return;
    
    // Hide OSC section if no messages, show if messages exist
    if (oscMessagesDiv.children.length === 0) {
        oscInfoDiv.style.display = 'none';
    } else {
        oscInfoDiv.style.display = 'block';
    }
}

function updateTelegramSectionVisibility() {
    const telegramInfoDiv = document.getElementById('telegramInfo');
    const telegramMessagesDiv = document.getElementById('telegramMessages');
    
    if (!telegramInfoDiv || !telegramMessagesDiv) return;
    
    // Hide Telegram section if no messages, show if messages exist
    if (telegramMessagesDiv.children.length === 0) {
        telegramInfoDiv.style.display = 'none';
    } else {
        telegramInfoDiv.style.display = 'block';
    }
}

function updateStreamSectionVisibility() {
    const infoDiv = document.getElementById('streamInfo');
    const messagesDiv = document.getElementById('streamMessages');
    if (!infoDiv || !messagesDiv) return;
    infoDiv.style.display = messagesDiv.children.length === 0 ? 'none' : 'block';
}

function addOSCMessageToDebug(message) {
    if (!config.DEBUG_MODE) return;
    
    const oscMessagesDiv = document.getElementById('oscMessages');
    if (!oscMessagesDiv) return;
    
    const timestamp = new Date().toLocaleTimeString();
    let messageText = '';
    let messageColor = '#60a5fa'; // Default blue
    
    if (message.type === 'osc_message') {
        if (message.parameter) {
            // Format parameter name for better readability
            const paramName = message.parameter.replace('OSC_SPLAT_', 'S').replace('_', '');
            const value = typeof message.value === 'number' ? message.value.toFixed(3) : message.value;
            messageText = `${paramName} = ${value}`;
            messageColor = '#60a5fa'; // Blue for parameters
        } else if (message.action) {
            messageText = `Action: ${message.action}`;
            messageColor = '#22c55e'; // Green for actions
        }
    } else if (message.type === 'osc_velocity_drawing') {
        const velocity = Math.sqrt(message.deltaX * message.deltaX + message.deltaY * message.deltaY);
        messageText = `VelDraw${message.channel}: (${message.x.toFixed(2)}, ${message.y.toFixed(2)}) v=${velocity.toFixed(2)}`;
        messageColor = '#f59e0b'; // Orange for velocity drawing
    } else if (message.type === 'server_info') {
        messageText = 'Server Info';
        messageColor = '#a855f7'; // Purple for server info
    } else {
        messageText = JSON.stringify(message);
    }
    
    const messageElement = document.createElement('div');
    messageElement.style.cssText = `
        margin-bottom: 2px;
        font-size: 10px;
        line-height: 1.2;
    `;
    messageElement.innerHTML = `
        <span style="color: #6b7280;">${timestamp}</span> 
        <span style="color: ${messageColor};">${messageText}</span>
    `;
    
    oscMessagesDiv.appendChild(messageElement);
    
    // Keep only the last 20 messages
    while (oscMessagesDiv.children.length > 20) {
        oscMessagesDiv.removeChild(oscMessagesDiv.firstChild);
    }
    
    // Auto-scroll to bottom
    oscMessagesDiv.scrollTop = oscMessagesDiv.scrollHeight;
    
    // Update OSC section visibility
    updateOSCSectionVisibility();
}

function addTelegramMessageToDebug(message) {
    if (!config.DEBUG_MODE) return;
    
    const telegramMessagesDiv = document.getElementById('telegramMessages');
    if (!telegramMessagesDiv) return;
    
    const timestamp = new Date().toLocaleTimeString();
    let messageText = '';
    let messageColor = '#60a5fa'; // Default blue
    
    if (message.type === 'telegram_prompt' || message.type === 'apply_telegram_prompt') {
        const prompt = message.prompt || 'No prompt';
        const from = message.from || 'Unknown';
        messageText = `Prompt from ${from}: "${prompt}"`;
        messageColor = '#60a5fa'; // Blue for prompts
    } else if (message.type === 'controlnet_preset') {
        const presetName = message.presetName || 'Unknown preset';
        messageText = `ControlNet Preset: ${presetName}`;
        messageColor = '#22c55e'; // Green for presets
    } else if (message.type === 'telegram_prompt_applied') {
        const prompt = message.prompt || 'No prompt';
        messageText = `Applied: "${prompt}"`;
        messageColor = '#10b981'; // Emerald for applied prompts
    } else if (message.type === 'telegram_waitlist_cleared') {
        messageText = 'Waitlist cleared';
        messageColor = '#f59e0b'; // Orange for waitlist actions
    } else if (message.type === 'telegram_waitlist_interval_changed') {
        const interval = message.interval || 'Unknown';
        messageText = `Interval changed to ${interval}s`;
        messageColor = '#8b5cf6'; // Purple for settings changes
    } else if (message.type === 'telegram_token_updated') {
        messageText = 'Bot token updated';
        messageColor = '#ef4444'; // Red for token updates
    } else if (message.type === 'telegram_waitlist_added') {
        const prompt = message.prompt || 'No prompt';
        const from = message.from || 'Unknown';
        messageText = `Added to waitlist: "${prompt}" from ${from}`;
        messageColor = '#f59e0b'; // Orange for waitlist additions
    } else if (message.type === 'telegram_waitlist_processing') {
        const prompt = message.prompt || 'No prompt';
        const from = message.from || 'Unknown';
        messageText = `Processing: "${prompt}" from ${from}`;
        messageColor = '#10b981'; // Emerald for processing
    } else if (message.type === 'telegram_prompt_processed') {
        const prompt = message.prompt || 'No prompt';
        const from = message.from || 'Unknown';
        const timestamp = message.timestamp || 'Unknown time';
        messageText = `Processed: "${prompt}" from ${from} (${timestamp})`;
        messageColor = '#10b981'; // Emerald for processed
    } else {
        messageText = JSON.stringify(message);
    }
    
    const messageElement = document.createElement('div');
    messageElement.style.cssText = `
        margin-bottom: 2px;
        font-size: 10px;
        line-height: 1.2;
    `;
    messageElement.innerHTML = `
        <span style="color: #6b7280;">${timestamp}</span> 
        <span style="color: ${messageColor};">${messageText}</span>
    `;
    
    telegramMessagesDiv.appendChild(messageElement);
    
    // Keep only the last 20 messages
    while (telegramMessagesDiv.children.length > 20) {
        telegramMessagesDiv.removeChild(telegramMessagesDiv.firstChild);
    }
    
    // Auto-scroll to bottom
    telegramMessagesDiv.scrollTop = telegramMessagesDiv.scrollHeight;
    
    // Update Telegram section visibility
    updateTelegramSectionVisibility();
}

// [text, color] per stream event type for the debug overlay
const STREAM_EVENT_LABELS = {
    stream_connecting: ['Starting...', '#f59e0b'],
    pod_starting: ['GPU pod starting', '#f59e0b'],
    pod_ready: ['GPU pod ready', '#22c55e'],
    stream_started: ['Stream started', '#10b981'],
    stream_stopped: ['Stream stopped', '#ef4444'],
    stream_connected: ['WebRTC connected', '#22c55e'],
    stream_disconnected: ['WebRTC disconnected', '#ef4444'],
    resolution_changed: ['Resolution changed', '#06a3d7']
};

function addStreamEventToDebug(message) {
    if (!config.DEBUG_MODE) return;
    const messagesDiv = document.getElementById('streamMessages');
    if (!messagesDiv) return;

    let [text, color] = STREAM_EVENT_LABELS[message.type] || [JSON.stringify(message), '#60a5fa'];
    if (message.type === 'stream_error') {
        [text, color] = [`Error: ${message.error || 'Unknown error'}`, '#ef4444'];
    } else if (message.type === 'parameters_updated') {
        const prompt = message.prompt || '';
        [text, color] = [`Parameters updated: "${prompt.substring(0, 30)}${prompt.length > 30 ? '...' : ''}"`, '#8b5cf6'];
    } else if (message.type === 'pod_ready' && message.uptime) {
        text += ` after ${message.uptime}s`;
    } else if (message.type === 'resolution_changed') {
        text += ` to ${message.resolution}`;
    }

    // textContent: messages can carry server error text
    const row = document.createElement('div');
    row.style.cssText = 'margin-bottom: 2px; font-size: 10px; line-height: 1.2;';
    const time = document.createElement('span');
    time.style.color = '#6b7280';
    time.textContent = new Date().toLocaleTimeString() + ' ';
    const label = document.createElement('span');
    label.style.color = color;
    label.textContent = text;
    row.append(time, label);
    messagesDiv.appendChild(row);

    while (messagesDiv.children.length > 20) messagesDiv.removeChild(messagesDiv.firstChild);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    updateStreamSectionVisibility();
}


function captureScreenshot () {
    let res = getResolution(config.CAPTURE_RESOLUTION);
    let target = createFBO(res.width, res.height, ext.formatRGBA.internalFormat, ext.formatRGBA.format, ext.halfFloatTexType, gl.NEAREST);
    render(target);

    let texture = framebufferToTexture(target);
    texture = normalizeTexture(texture, target.width, target.height);

    let captureCanvas = textureToCanvas(texture, target.width, target.height);
    let datauri = captureCanvas.toDataURL();
    
    // Check if device is iOS (iPad/iPhone)
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
                  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    
    if (isIOS) {
        // Show image in modal for iOS devices so users can long-press to save to Photos
        showScreenshotModal(datauri);
    } else {
        // Use download behavior for other devices
        downloadURI('fluid.png', datauri);
    }
    URL.revokeObjectURL(datauri);
}

function showScreenshotModal(datauri) {
    // Create modal overlay
    const modal = document.createElement('div');
    modal.id = 'screenshotModal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.9);
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        z-index: 10000;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
    `;
    
    // Create image element
    const img = document.createElement('img');
    img.src = datauri;
    img.style.cssText = `
        max-width: 90%;
        max-height: 70%;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
        user-select: none;
        -webkit-user-select: none;
    `;
    
    // Create instruction text
    const instructions = document.createElement('div');
    instructions.style.cssText = `
        color: white;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 18px;
        text-align: center;
        margin-top: 20px;
        padding: 0 20px;
        line-height: 1.4;
    `;
    instructions.innerHTML = `
        <div style="font-weight: 600; margin-bottom: 8px;">Screenshot Captured!</div>
        <div style="font-size: 16px; opacity: 0.9;">Long press the image above to save to Photos</div>
        <div style="font-size: 14px; opacity: 0.7; margin-top: 12px;">Tap anywhere else to close</div>
    `;
    
    // Create close button
    const closeButton = document.createElement('button');
    closeButton.textContent = '✕';
    closeButton.style.cssText = `
        position: absolute;
        top: 20px;
        right: 20px;
        background: rgba(255, 255, 255, 0.2);
        border: none;
        color: white;
        font-size: 24px;
        width: 44px;
        height: 44px;
        border-radius: 22px;
        cursor: pointer;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
    `;
    
    // Add elements to modal
    modal.appendChild(closeButton);
    modal.appendChild(img);
    modal.appendChild(instructions);
    
    // Close modal function
    const closeModal = () => {
        if (modal.parentNode) {
            modal.parentNode.removeChild(modal);
        }
    };
    
    // Event listeners
    closeButton.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    
    // ESC key to close
    const handleKeydown = (e) => {
        if (e.key === 'Escape') {
            closeModal();
            document.removeEventListener('keydown', handleKeydown);
        }
    };
    document.addEventListener('keydown', handleKeydown);
    
    // Add to DOM
    document.body.appendChild(modal);
    
    // Auto-close after 30 seconds
    setTimeout(() => {
        if (modal.parentNode) {
            closeModal();
        }
    }, 30000);
}

// Video recording functionality
let videoRecorder = {
    mediaRecorder: null,
    recordedChunks: [],
    isRecording: false,
    displayStream: null
};

async function toggleVideoRecording() {
    if (videoRecorder.isRecording) {
        stopVideoRecording();
    } else {
        await startVideoRecording();
    }
}

async function startVideoRecording() {
    try {
        // Check if there's an active stream
        if (!streamState.isStreaming) {
            alert('Please start the AI first before recording.');
            return;
        }

        // Request screen capture with audio
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
            video: {
                mediaSource: 'screen',
                width: { ideal: 1920 },
                height: { ideal: 1080 },
                frameRate: { ideal: 30 }
            },
            audio: {
                mediaSource: 'screen',
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false
            }
        });

        videoRecorder.displayStream = displayStream;
        videoRecorder.recordedChunks = [];

        // Create MediaRecorder with MP4 support
        const options = {
            mimeType: 'video/webm;codecs=vp9,opus' // WebM with VP9 for better compatibility
        };
        
        // Fallback to other formats if VP9 not supported
        if (!MediaRecorder.isTypeSupported(options.mimeType)) {
            options.mimeType = 'video/webm;codecs=vp8,opus';
            if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                options.mimeType = 'video/webm';
            }
        }

        videoRecorder.mediaRecorder = new MediaRecorder(displayStream, options);

        videoRecorder.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                videoRecorder.recordedChunks.push(event.data);
            }
        };

        videoRecorder.mediaRecorder.onstop = () => {
            downloadRecording();
            cleanup();
        };

        // Handle when user stops screen sharing
        displayStream.getVideoTracks()[0].onended = () => {
            if (videoRecorder.isRecording) {
                stopVideoRecording();
            }
        };

        videoRecorder.mediaRecorder.start(1000); // Collect data every second
        videoRecorder.isRecording = true;
        
        updateRecordButton(true);
        
        alert('Recording started! Please select the stream window to record. Click "Stop Recording" when done.');

    } catch (error) {
        console.error('Error starting video recording:', error);
        alert('Failed to start recording. Please make sure you grant screen capture permission and select the stream window.');
        cleanup();
    }
}

function stopVideoRecording() {
    if (videoRecorder.mediaRecorder && videoRecorder.isRecording) {
        videoRecorder.mediaRecorder.stop();
        videoRecorder.isRecording = false;
        updateRecordButton(false);
    }
}

function downloadRecording() {
    if (videoRecorder.recordedChunks.length === 0) {
        console.warn('No recorded data available');
        return;
    }

    const blob = new Blob(videoRecorder.recordedChunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    
    // Generate filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const filename = `fluid-stream-${timestamp}.webm`;
    
    downloadURI(filename, url);
    URL.revokeObjectURL(url);
}

function updateRecordButton(isRecording) {
    const button = document.getElementById('recordButton');
    if (button) {
        button.textContent = isRecording ? 'Stop Recording' : 'Record Video';
        button.className = isRecording ? 'modern-button streaming' : 'modern-button';
    }
}

function cleanup() {
    if (videoRecorder.displayStream) {
        videoRecorder.displayStream.getTracks().forEach(track => track.stop());
        videoRecorder.displayStream = null;
    }
    videoRecorder.mediaRecorder = null;
    videoRecorder.recordedChunks = [];
    videoRecorder.isRecording = false;
    updateRecordButton(false);
}

// Background media functionality (images and videos)
let backgroundMedia = {
    texture: null,
    loaded: false,
    canvas: null,
    width: 0,
    height: 0,
    type: null, // 'image' or 'video'
    element: null, // img or video element
    originalDataURL: null // for images only
};


function initializeMediaUpload() {
    // Initialize fluid background media upload
    const fluidMediaUpload = document.getElementById('mediaUpload');
    if (fluidMediaUpload) {
        fluidMediaUpload.onchange = handleFluidBackgroundUpload;
        console.log('✅ Fluid background media upload initialized');
    } else {
        console.warn('⚠️ Fluid background media upload input not found');
    }
    
    // Initialize style image upload
    const styleImageUpload = document.getElementById('styleImageUpload');
    if (styleImageUpload) {
        styleImageUpload.onchange = handleStyleImageUpload;
        console.log('✅ Style image upload initialized');
    } else {
        console.warn('⚠️ Style image upload input not found');
    }
    
    {
        // Tablet-optimized touch handling for background media button
        const backgroundMediaButton = document.querySelector('label[for="mediaUpload"]');
        if (backgroundMediaButton) {
            // Handle touch events to eliminate delays
            backgroundMediaButton.addEventListener('touchend', (e) => {
                e.preventDefault();
                e.stopPropagation();
                // Trigger the file input immediately
                const fileInput = document.getElementById('mediaUpload');
                if (fileInput) {
                    fileInput.click();
                }
            }, { passive: false });
            
            // Handle click events as fallback
            backgroundMediaButton.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const fileInput = document.getElementById('mediaUpload');
                if (fileInput) {
                    fileInput.click();
                }
            });
            
            // Handle keyboard events for accessibility
            backgroundMediaButton.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const fileInput = document.getElementById('mediaUpload');
                    if (fileInput) {
                        fileInput.click();
                    }
                }
            });
        }
    }
    
    // Initialize full-window drag and drop
    initializeFullWindowDragDrop();

    updateBackgroundControls();
}

// Full-window drag and drop system for media files
let dragDropState = {
    dragCounter: 0,
    overlay: null,
    isInitialized: false
};

function initializeFullWindowDragDrop() {
    if (dragDropState.isInitialized) return;
    
    // Create drag overlay element
    createDragOverlay();
    
    // Add global drag and drop event listeners
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        document.addEventListener(eventName, handleDragEvent, false);
    });
    
    dragDropState.isInitialized = true;
    console.log('✅ Full-window drag and drop initialized');
}

function createDragOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'mediaDragOverlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: linear-gradient(135deg, 
            rgba(0, 212, 255, 0.1), 
            rgba(0, 150, 255, 0.15), 
            rgba(0, 100, 255, 0.1)
        );
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 3px dashed rgba(0, 212, 255, 0.6);
        box-sizing: border-box;
        display: none;
        z-index: 10000;
        pointer-events: none;
        animation: dragPulse 2s ease-in-out infinite;
    `;
    
    // Create inner content
    const content = document.createElement('div');
    content.style.cssText = `
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        text-align: center;
        color: white;
        font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
        pointer-events: none;
    `;
    
    content.innerHTML = `
        <div style="font-size: 64px; margin-bottom: 20px; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.5));">📁</div>
        <div style="font-size: 28px; font-weight: bold; margin-bottom: 10px; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">Drop Media Files Here</div>
        <div style="font-size: 18px; opacity: 0.9; text-shadow: 0 1px 2px rgba(0,0,0,0.5);">Images (PNG, JPG) or Videos (MP4, WebM, MOV)</div>
    `;
    
    overlay.appendChild(content);
    document.body.appendChild(overlay);
    dragDropState.overlay = overlay;
    
    // Add CSS animation
    if (!document.getElementById('dragDropStyles')) {
        const style = document.createElement('style');
        style.id = 'dragDropStyles';
        style.textContent = `
            @keyframes dragPulse {
                0%, 100% { 
                    border-color: rgba(0, 212, 255, 0.6);
                    background: linear-gradient(135deg, 
                        rgba(0, 212, 255, 0.1), 
                        rgba(0, 150, 255, 0.15), 
                        rgba(0, 100, 255, 0.1)
                    );
                }
                50% { 
                    border-color: rgba(0, 212, 255, 0.9);
                    background: linear-gradient(135deg, 
                        rgba(0, 212, 255, 0.15), 
                        rgba(0, 150, 255, 0.2), 
                        rgba(0, 100, 255, 0.15)
                    );
                }
            }
        `;
        document.head.appendChild(style);
    }
}

// A file dropped anywhere goes into the Media layer
function handleDragEvent(e) {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
        
    // Prevent default browser behavior
    e.preventDefault();
    e.stopPropagation();
    
    switch (e.type) {
        case 'dragenter':
            handleDragEnter(e);
            break;
        case 'dragover':
            handleDragOver(e);
            break;
        case 'dragleave':
            handleDragLeave(e);
            break;
        case 'drop':
            handleDrop(e);
            break;
    }
}

function handleDragEnter(e) {
    dragDropState.dragCounter++;
    
    // Only show overlay on first drag enter
    if (dragDropState.dragCounter === 1) {
        showDragOverlay();
    }
}

function handleDragOver(e) {
    // Required to allow dropping
    e.dataTransfer.dropEffect = 'copy';
}

function handleDragLeave(e) {
    dragDropState.dragCounter--;
    
    // Only hide overlay when leaving the window completely
    if (dragDropState.dragCounter <= 0) {
        dragDropState.dragCounter = 0;
        hideDragOverlay();
    }
}

function handleDrop(e) {
    dragDropState.dragCounter = 0;
    hideDragOverlay();
    
    const files = Array.from(e.dataTransfer.files);
    
    if (files.length === 0) {
        console.log('🎬 No files dropped');
        return;
    }
    
    // The Media layer takes one file
    const file = files[0];
    console.log('🎬 File dropped:', file.name, file.type);
    
    loadLayerMediaFile(file);
}

function showDragOverlay() {
    if (dragDropState.overlay) {
        dragDropState.overlay.style.display = 'block';
        // Trigger animation by forcing reflow
        dragDropState.overlay.offsetHeight;
        console.log('🎬 Drag overlay shown');
    }
}

function hideDragOverlay() {
    if (dragDropState.overlay) {
        dragDropState.overlay.style.display = 'none';
        console.log('🎬 Drag overlay hidden');
    }
}


function loadBackgroundImage(dataURL) {
    const img = new Image();
    img.onload = function() {
        // Create a canvas that matches the WebGL viewport aspect ratio
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { 
            alpha: true, 
            antialias: true,
            premultipliedAlpha: false 
        });
        
        // Get current canvas (WebGL viewport) dimensions
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const viewportAspect = viewportWidth / viewportHeight;
        const imageAspect = img.width / img.height;
        
        // Set canvas size to match viewport aspect ratio with high-DPI support
        const devicePixelRatio = window.devicePixelRatio || 1;
        const maxSize = Math.min(2048, Math.max(viewportWidth, viewportHeight) * devicePixelRatio);
        let canvasWidth, canvasHeight;
        
        if (viewportAspect > 1) {
            canvasWidth = Math.min(maxSize, viewportWidth * devicePixelRatio);
            canvasHeight = canvasWidth / viewportAspect;
        } else {
            canvasHeight = Math.min(maxSize, viewportHeight * devicePixelRatio);
            canvasWidth = canvasHeight * viewportAspect;
        }
        
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        
        // Clear canvas with transparent background
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Enable high-quality image smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        // Additional quality settings
        if (ctx.webkitImageSmoothingEnabled !== undefined) {
            ctx.webkitImageSmoothingEnabled = true;
        }
        if (ctx.mozImageSmoothingEnabled !== undefined) {
            ctx.mozImageSmoothingEnabled = true;
        }
        
        // Calculate how to fit the image in the canvas without stretching
        let drawWidth, drawHeight, drawX, drawY;
        
        if (imageAspect > viewportAspect) {
            // Image is wider than viewport - fit to width
            drawWidth = canvas.width;
            drawHeight = canvas.width / imageAspect;
            drawX = 0;
            drawY = (canvas.height - drawHeight) / 2;
        } else {
            // Image is taller than viewport - fit to height  
            drawHeight = canvas.height;
            drawWidth = canvas.height * imageAspect;
            drawX = (canvas.width - drawWidth) / 2;
            drawY = 0;
        }
        
        // Allow scaling up to canvas size for better quality, but respect original image size
        const maxScale = Math.min(
            canvas.width / img.width, 
            canvas.height / img.height,
            2.0 // Allow up to 2x upscaling for small images
        );
        const baseScale = Math.min(maxScale, Math.min(drawWidth / img.width, drawHeight / img.height));
        
        // Apply user scale setting (stored in config.BACKGROUND_IMAGE_SCALE) - inverted
        const userScale = config.BACKGROUND_IMAGE_SCALE || 1.0;
        const scale = baseScale / userScale;
        drawWidth = img.width * scale;
        drawHeight = img.height * scale;
        drawX = (canvas.width - drawWidth) / 2;
        drawY = (canvas.height - drawHeight) / 2;
        
        // Flip the image vertically to fix upside-down rendering in WebGL
        ctx.save();
        ctx.scale(1, -1); // Flip vertically
        ctx.translate(0, -canvas.height); // Adjust for flip
        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
        ctx.restore();
        
        // Create WebGL texture
        createBackgroundTexture(canvas);
        
        // Update UI
        updateImagePreview(dataURL);
        showClearButton(true);
        
        backgroundMedia.canvas = canvas;
        backgroundMedia.width = canvas.width;
        backgroundMedia.height = canvas.height;
        backgroundMedia.loaded = true;
        backgroundMedia.type = 'image';
        backgroundMedia.element = img;
    };
    img.src = dataURL;
}


function createBackgroundTexture(canvas) {
    // Delete existing texture if it exists
    if (backgroundMedia.texture) {
        gl.deleteTexture(backgroundMedia.texture);
    }
    
    // Create new texture
    backgroundMedia.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, backgroundMedia.texture);
    
    // Set texture parameters for high quality
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    
    // Upload image data to texture
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    
    // Generate mipmaps for better quality at different scales
    gl.generateMipmap(gl.TEXTURE_2D);
    
    gl.bindTexture(gl.TEXTURE_2D, null);
}

function updateBackgroundVideoTexture() {
    if (!backgroundMedia.loaded || backgroundMedia.type !== 'video' || !backgroundMedia.element) return;
    
    const video = backgroundMedia.element;
    
    // Check if video has data to render
    if (video.readyState < video.HAVE_CURRENT_DATA) return;
    
    // Create texture if it doesn't exist
    if (!backgroundMedia.texture) {
        backgroundMedia.texture = gl.createTexture();
    }
    
    gl.bindTexture(gl.TEXTURE_2D, backgroundMedia.texture);
    
    // Set texture parameters for real-time video
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    
    // Upload video frame to texture
    try {
        if (video.videoWidth > 0 && video.videoHeight > 0) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
            backgroundMedia.width = video.videoWidth;
            backgroundMedia.height = video.videoHeight;
        }
    } catch (e) {
        // Video might not be ready yet or have codec issues
        console.warn('Failed to update background video texture:', e);
    }
    
    // Unbind texture
    gl.bindTexture(gl.TEXTURE_2D, null);
}

// updateCameraTexture function removed - using simple canvas instead

function updateImagePreview(dataURL) {
    updateMediaPreview(dataURL, 'image');
}

function updateMediaPreview(url, type) {
    // Preview removed - no longer showing thumbnails in control panel
    console.log(`📁 Media loaded: ${type} - ${url.substring(0, 50)}...`);
}

function showClearButton(show) {
    const clearButton = document.getElementById('clearImageButton');
    if (clearButton) {
        clearButton.style.display = show ? 'inline-block' : 'none';
    }
    
    // Also show/hide the scale slider
    const scaleControl = document.getElementById('backgroundScaleControl');
    if (scaleControl) {
        scaleControl.style.display = show ? 'block' : 'none';
    }
}


function clearBackgroundMedia() {
    // Clear WebGL texture
    if (backgroundMedia.texture) {
        gl.deleteTexture(backgroundMedia.texture);
        backgroundMedia.texture = null;
    }
    
    // Clean up video element if it exists
    if (backgroundMedia.type === 'video' && backgroundMedia.element) {
        backgroundMedia.element.pause();
        // Remove event listeners before clearing src to prevent error alerts
        backgroundMedia.element.onerror = null;
        backgroundMedia.element.oncanplaythrough = null;
        backgroundMedia.element.onloadedmetadata = null;
        backgroundMedia.element.src = '';
        backgroundMedia.element = null;
    }
    
    // Reset state
    backgroundMedia.loaded = false;
    backgroundMedia.canvas = null;
    backgroundMedia.width = 0;
    backgroundMedia.height = 0;
    backgroundMedia.originalDataURL = null;
    backgroundMedia.type = null;
    backgroundMedia.element = null;
    
    // Clear UI
    const mediaUpload = document.getElementById('mediaUpload');
    if (mediaUpload) mediaUpload.value = '';
    
    updateBackgroundControls();
}

function clearAllBackground() {
    clearBackgroundMedia();
}


function clearFluidBackgroundMediaOnly() {
    // Clear only uploaded media, not camera
    if (fluidBackgroundMedia.loaded) {
        // Clean up texture
        if (fluidBackgroundMedia.texture) {
            gl.deleteTexture(fluidBackgroundMedia.texture);
            fluidBackgroundMedia.texture = null;
        }
        
        // Clean up media element
        if (fluidBackgroundMedia.element) {
            if (fluidBackgroundMedia.type === 'video') {
                fluidBackgroundMedia.element.pause();
                fluidBackgroundMedia.element.src = '';
            }
            // Revoke object URL to free memory
            if (fluidBackgroundMedia.element.src && fluidBackgroundMedia.element.src.startsWith('blob:')) {
                URL.revokeObjectURL(fluidBackgroundMedia.element.src);
            }
            fluidBackgroundMedia.element = null;
        }
        
        // Reset media state
        fluidBackgroundMedia.loaded = false;
        fluidBackgroundMedia.type = null;
        fluidBackgroundMedia.width = 0;
        fluidBackgroundMedia.height = 0;
        fluidBackgroundMedia.scale = 1.0;
        
        // Hide media controls and reset file input
        const mediaScaleControl = document.getElementById('fluidMediaScaleControl');
        const clearMediaButton = document.getElementById('clearFluidMediaButton');
        const mediaUpload = document.getElementById('mediaUpload');
        if (mediaScaleControl) mediaScaleControl.style.display = 'none';
        if (clearMediaButton) clearMediaButton.style.display = 'none';
        if (mediaUpload) mediaUpload.value = '';
        
        console.log('🗑️ Fluid background media cleared (camera remains active)');
    }
}

function loadFluidBackgroundFile(file) {
    const url = URL.createObjectURL(file);
    
    if (file.type.startsWith('image/')) {
        loadFluidBackgroundImage(url, file.name);
    } else if (file.type.startsWith('video/')) {
        loadFluidBackgroundVideo(url, file.name);
    }
}

function loadFluidBackgroundImage(dataURL, filename) {
    const img = new Image();
    img.onload = function() {
        // Store the image element
        fluidBackgroundMedia.element = img;
        fluidBackgroundMedia.type = 'image';
        fluidBackgroundMedia.width = img.width;
        fluidBackgroundMedia.height = img.height;
        fluidBackgroundMedia.loaded = true;
        fluidBackgroundMedia.scale = config.FLUID_MEDIA_SCALE || 1.0; // Initialize from config
        
        // Show controls
        const clearMediaButton = document.getElementById('clearFluidMediaButton');
        const mediaScaleControl = document.getElementById('fluidMediaScaleControl');
        if (clearMediaButton) clearMediaButton.style.display = 'inline-block';
        if (mediaScaleControl) mediaScaleControl.style.display = 'block';
        
        console.log(`🖼️ Fluid background image loaded: ${filename} (${img.width}x${img.height})`);
    };
    img.onerror = function() {
        console.error('Failed to load fluid background image');
    };
    img.src = dataURL;
}

function loadFluidBackgroundVideo(url, filename) {
    const video = document.createElement('video');
    video.onloadedmetadata = function() {
        // Store the video element
        fluidBackgroundMedia.element = video;
        fluidBackgroundMedia.type = 'video';
        fluidBackgroundMedia.width = video.videoWidth;
        fluidBackgroundMedia.height = video.videoHeight;
        fluidBackgroundMedia.loaded = true;
        fluidBackgroundMedia.scale = config.FLUID_MEDIA_SCALE || 1.0; // Initialize from config
        
        // Configure video
        video.muted = true;
        video.loop = true;
        video.play();
        
        // Show controls
        const clearMediaButton = document.getElementById('clearFluidMediaButton');
        const mediaScaleControl = document.getElementById('fluidMediaScaleControl');
        if (clearMediaButton) clearMediaButton.style.display = 'inline-block';
        if (mediaScaleControl) mediaScaleControl.style.display = 'block';
        
        console.log(`🎥 Fluid background video loaded: ${filename} (${video.videoWidth}x${video.videoHeight})`);
    };
    video.onerror = function() {
        console.error('Failed to load fluid background video');
    };
    video.src = url;
}

function updateBackgroundControls() {
    const clearButton = document.getElementById('clearBackgroundButton');
    const scaleControl = document.getElementById('backgroundScaleControl');
    
    const hasBackground = backgroundMedia.loaded;
    
    if (clearButton) {
        clearButton.style.display = hasBackground ? 'inline-block' : 'none';
    }
    
    // Show scale control for both images and videos, not camera
    if (scaleControl) {
        const showScale = backgroundMedia.loaded && (backgroundMedia.type === 'image' || backgroundMedia.type === 'video');
        scaleControl.style.display = showScale ? 'block' : 'none';
    }
}

function showClearButton(show) {
    // Legacy function - now handled by updateBackgroundControls
    updateBackgroundControls();
}

function framebufferToTexture (target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    let length = target.width * target.height * 4;
    let texture = new Float32Array(length);
    gl.readPixels(0, 0, target.width, target.height, gl.RGBA, gl.FLOAT, texture);
    return texture;
}

function normalizeTexture (texture, width, height) {
    let result = new Uint8Array(texture.length);
    let id = 0;
    for (let i = height - 1; i >= 0; i--) {
        for (let j = 0; j < width; j++) {
            let nid = i * width * 4 + j * 4;
            result[nid + 0] = clamp01(texture[id + 0]) * 255;
            result[nid + 1] = clamp01(texture[id + 1]) * 255;
            result[nid + 2] = clamp01(texture[id + 2]) * 255;
            result[nid + 3] = clamp01(texture[id + 3]) * 255;
            id += 4;
        }
    }
    return result;
}

function clamp01 (input) {
    return Math.min(Math.max(input, 0), 1);
}

function textureToCanvas (texture, width, height) {
    let captureCanvas = document.createElement('canvas');
    let ctx = captureCanvas.getContext('2d');
    captureCanvas.width = width;
    captureCanvas.height = height;

    let imageData = ctx.createImageData(width, height);
    imageData.data.set(texture);
    ctx.putImageData(imageData, 0, 0);

    return captureCanvas;
}

function downloadURI (filename, uri) {
    let link = document.createElement('a');
    link.download = filename;
    link.href = uri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

class Material {
    constructor (vertexShader, fragmentShaderSource) {
        this.vertexShader = vertexShader;
        this.fragmentShaderSource = fragmentShaderSource;
        this.programs = [];
        this.activeProgram = null;
        this.uniforms = [];
    }

    setKeywords (keywords) {
        let hash = 0;
        for (let i = 0; i < keywords.length; i++)
            hash += hashCode(keywords[i]);

        let program = this.programs[hash];
        if (program == null)
        {
            let fragmentShader = compileShader(gl.FRAGMENT_SHADER, this.fragmentShaderSource, keywords);
            program = createProgram(this.vertexShader, fragmentShader);
            this.programs[hash] = program;
        }

        if (program == this.activeProgram) return;

        this.uniforms = getUniforms(program);
        this.activeProgram = program;
    }

    bind () {
        gl.useProgram(this.activeProgram);
    }
}

class Program {
    constructor (vertexShader, fragmentShader) {
        this.uniforms = {};
        this.program = createProgram(vertexShader, fragmentShader);
        this.uniforms = getUniforms(this.program);
    }

    bind () {
        gl.useProgram(this.program);
    }
}

function createProgram (vertexShader, fragmentShader) {
    let program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        console.trace(gl.getProgramInfoLog(program));

    return program;
}

function getUniforms (program) {
    let uniforms = [];
    let uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < uniformCount; i++) {
        let uniformName = gl.getActiveUniform(program, i).name;
        uniforms[uniformName] = gl.getUniformLocation(program, uniformName);
    }
    return uniforms;
}

function compileShader (type, source, keywords) {
    source = addKeywords(source, keywords);

    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        console.trace(gl.getShaderInfoLog(shader));

    return shader;
};

function addKeywords (source, keywords) {
    if (keywords == null) return source;
    let keywordsString = '';
    keywords.forEach(keyword => {
        keywordsString += '#define ' + keyword + '\n';
    });
    return keywordsString + source;
}

const baseVertexShader = compileShader(gl.VERTEX_SHADER, `
    precision highp float;

    attribute vec2 aPosition;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform vec2 texelSize;

    void main () {
        vUv = aPosition * 0.5 + 0.5;
        vL = vUv - vec2(texelSize.x, 0.0);
        vR = vUv + vec2(texelSize.x, 0.0);
        vT = vUv + vec2(0.0, texelSize.y);
        vB = vUv - vec2(0.0, texelSize.y);
        gl_Position = vec4(aPosition, 0.0, 1.0);
    }
`);

const blurVertexShader = compileShader(gl.VERTEX_SHADER, `
    precision highp float;

    attribute vec2 aPosition;
    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    uniform vec2 texelSize;

    void main () {
        vUv = aPosition * 0.5 + 0.5;
        float offset = 1.33333333;
        vL = vUv - texelSize * offset;
        vR = vUv + texelSize * offset;
        gl_Position = vec4(aPosition, 0.0, 1.0);
    }
`);

const blurShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    uniform sampler2D uTexture;

    void main () {
        vec4 sum = texture2D(uTexture, vUv) * 0.29411764;
        sum += texture2D(uTexture, vL) * 0.35294117;
        sum += texture2D(uTexture, vR) * 0.35294117;
        gl_FragColor = sum;
    }
`);

const copyShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    uniform sampler2D uTexture;

    void main () {
        gl_FragColor = texture2D(uTexture, vUv);
    }
`);

const clearShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    uniform sampler2D uTexture;
    uniform float value;

    void main () {
        gl_FragColor = value * texture2D(uTexture, vUv);
    }
`);

const colorShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;

    uniform vec4 color;

    void main () {
        gl_FragColor = color;
    }
`);

const simpleTextureShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;

    void main () {
        gl_FragColor = texture2D(uTexture, vUv);
    }
`);

const backgroundVideoShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform float uCanvasAspect;
    uniform float uVideoAspect;
    uniform float uScale;

    void main () {
        vec2 uv = vUv;
        
        // Flip vertically
        uv.y = 1.0 - uv.y;
        
        // Simple aspect ratio correction
        float canvasAspect = uCanvasAspect;
        float mediaAspect = uVideoAspect;
        
        if (canvasAspect > mediaAspect) {
            // Canvas wider than media - fit width, crop height
            uv.y = (uv.y - 0.5) * (mediaAspect / canvasAspect) + 0.5;
        } else {
            // Canvas taller than media - fit height, crop width
            uv.x = (uv.x - 0.5) * (canvasAspect / mediaAspect) + 0.5;
        }
        
        // Apply user scale
        uv = (uv - 0.5) / uScale + 0.5;
        
        // Sample texture
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
            gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
        } else {
            gl_FragColor = texture2D(uTexture, uv);
        }
    }
`);

const checkerboardShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform float aspectRatio;

    #define SCALE 25.0

    void main () {
        vec2 uv = floor(vUv * SCALE * vec2(aspectRatio, 1.0));
        float v = mod(uv.x + uv.y, 2.0);
        v = v * 0.1 + 0.8;
        gl_FragColor = vec4(vec3(v), 1.0);
    }
`);

const displayShaderSource = `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uTexture;
    uniform sampler2D uBloom;
    uniform sampler2D uSunrays;
    uniform sampler2D uDithering;
    uniform vec2 ditherScale;
    uniform vec2 texelSize;

    vec3 linearToGamma (vec3 color) {
        color = max(color, vec3(0));
        return max(1.055 * pow(color, vec3(0.416666667)) - 0.055, vec3(0));
    }

    void main () {
        vec3 c = texture2D(uTexture, vUv).rgb;

    #ifdef SHADING
        vec3 lc = texture2D(uTexture, vL).rgb;
        vec3 rc = texture2D(uTexture, vR).rgb;
        vec3 tc = texture2D(uTexture, vT).rgb;
        vec3 bc = texture2D(uTexture, vB).rgb;

        float dx = length(rc) - length(lc);
        float dy = length(tc) - length(bc);

        vec3 n = normalize(vec3(dx, dy, length(texelSize)));
        vec3 l = vec3(0.0, 0.0, 1.0);

        float diffuse = clamp(dot(n, l) + 0.7, 0.7, 1.0);
        c *= diffuse;
    #endif

    #ifdef BLOOM
        vec3 bloom = texture2D(uBloom, vUv).rgb;
    #endif

    #ifdef SUNRAYS
        float sunrays = texture2D(uSunrays, vUv).r;
        c *= sunrays;
    #ifdef BLOOM
        bloom *= sunrays;
    #endif
    #endif

    #ifdef BLOOM
        float noise = texture2D(uDithering, vUv * ditherScale).r;
        noise = noise * 2.0 - 1.0;
        bloom += noise / 255.0;
        bloom = linearToGamma(bloom);
        c += bloom;
    #endif

        float a = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c, a);
    }
`;

const bloomPrefilterShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform vec3 curve;
    uniform float threshold;

    void main () {
        vec3 c = texture2D(uTexture, vUv).rgb;
        float br = max(c.r, max(c.g, c.b));
        float rq = clamp(br - curve.x, 0.0, curve.y);
        rq = curve.z * rq * rq;
        c *= max(rq, br - threshold) / max(br, 0.0001);
        gl_FragColor = vec4(c, 0.0);
    }
`);

const bloomBlurShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uTexture;

    void main () {
        vec4 sum = vec4(0.0);
        sum += texture2D(uTexture, vL);
        sum += texture2D(uTexture, vR);
        sum += texture2D(uTexture, vT);
        sum += texture2D(uTexture, vB);
        sum *= 0.25;
        gl_FragColor = sum;
    }
`);

const bloomFinalShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uTexture;
    uniform float intensity;

    void main () {
        vec4 sum = vec4(0.0);
        sum += texture2D(uTexture, vL);
        sum += texture2D(uTexture, vR);
        sum += texture2D(uTexture, vT);
        sum += texture2D(uTexture, vB);
        sum *= 0.25;
        gl_FragColor = sum * intensity;
    }
`);

const sunraysMaskShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;

    void main () {
        vec4 c = texture2D(uTexture, vUv);
        float br = max(c.r, max(c.g, c.b));
        c.a = 1.0 - min(max(br * 20.0, 0.0), 0.8);
        gl_FragColor = c;
    }
`);

const sunraysShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTexture;
    uniform float weight;

    #define ITERATIONS 16

    void main () {
        float Density = 0.3;
        float Decay = 0.95;
        float Exposure = 0.7;

        vec2 coord = vUv;
        vec2 dir = vUv - 0.5;

        dir *= 1.0 / float(ITERATIONS) * Density;
        float illuminationDecay = 1.0;

        float color = texture2D(uTexture, vUv).a;

        for (int i = 0; i < ITERATIONS; i++)
        {
            coord -= dir;
            float col = texture2D(uTexture, coord).a;
            color += col * illuminationDecay * weight;
            illuminationDecay *= Decay;
        }

        gl_FragColor = vec4(color * Exposure, 0.0, 0.0, 1.0);
    }
`);

const splatShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uTarget;
    uniform float aspectRatio;
    uniform vec3 color;
    uniform vec2 point;
    uniform float radius;

    void main () {
        vec2 p = vUv - point.xy;
        p.x *= aspectRatio;
        vec3 splat = exp(-dot(p, p) / radius) * color;
        vec3 base = texture2D(uTarget, vUv).xyz;
        gl_FragColor = vec4(base + splat, 1.0);
    }
`);

const advectionShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform vec2 texelSize;
    uniform vec2 dyeTexelSize;
    uniform float dt;
    uniform float dissipation;

    vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
        vec2 st = uv / tsize - 0.5;

        vec2 iuv = floor(st);
        vec2 fuv = fract(st);

        vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
        vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
        vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
        vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);

        return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
    }

    void main () {
    #ifdef MANUAL_FILTERING
        vec2 coord = vUv - dt * bilerp(uVelocity, vUv, texelSize).xy * texelSize;
        vec4 result = bilerp(uSource, coord, dyeTexelSize);
    #else
        vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
        vec4 result = texture2D(uSource, coord);
    #endif
        float decay = 1.0 + dissipation * dt;
        gl_FragColor = result / decay;
    }`,
    ext.supportLinearFiltering ? null : ['MANUAL_FILTERING']
);

const divergenceShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uVelocity, vL).x;
        float R = texture2D(uVelocity, vR).x;
        float T = texture2D(uVelocity, vT).y;
        float B = texture2D(uVelocity, vB).y;

        vec2 C = texture2D(uVelocity, vUv).xy;
        if (vL.x < 0.0) { L = -C.x; }
        if (vR.x > 1.0) { R = -C.x; }
        if (vT.y > 1.0) { T = -C.y; }
        if (vB.y < 0.0) { B = -C.y; }

        float div = 0.5 * (R - L + T - B);
        gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
    }
`);

const curlShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uVelocity, vL).y;
        float R = texture2D(uVelocity, vR).y;
        float T = texture2D(uVelocity, vT).x;
        float B = texture2D(uVelocity, vB).x;
        float vorticity = R - L - T + B;
        gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
    }
`);

const vorticityShader = compileShader(gl.FRAGMENT_SHADER, `
    precision highp float;
    precision highp sampler2D;

    varying vec2 vUv;
    varying vec2 vL;
    varying vec2 vR;
    varying vec2 vT;
    varying vec2 vB;
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform float curl;
    uniform float dt;

    void main () {
        float L = texture2D(uCurl, vL).x;
        float R = texture2D(uCurl, vR).x;
        float T = texture2D(uCurl, vT).x;
        float B = texture2D(uCurl, vB).x;
        float C = texture2D(uCurl, vUv).x;

        vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
        force /= length(force) + 0.0001;
        force *= curl * C;
        force.y *= -1.0;

        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity += force * dt;
        velocity = min(max(velocity, -1000.0), 1000.0);
        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`);

const pressureShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;

    void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        float C = texture2D(uPressure, vUv).x;
        float divergence = texture2D(uDivergence, vUv).x;
        float pressure = (L + R + B + T - divergence) * 0.25;
        gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
    }
`);

const gradientSubtractShader = compileShader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    precision mediump sampler2D;

    varying highp vec2 vUv;
    varying highp vec2 vL;
    varying highp vec2 vR;
    varying highp vec2 vT;
    varying highp vec2 vB;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;

    void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity.xy -= vec2(R - L, T - B);
        gl_FragColor = vec4(velocity, 0.0, 1.0);
    }
`);

const blit = (() => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    return (target, clear = false) => {
        if (target == null)
        {
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
        else
        {
            gl.viewport(0, 0, target.width, target.height);
            gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        }
        if (clear)
        {
            gl.clearColor(0.0, 0.0, 0.0, 1.0);
            gl.clear(gl.COLOR_BUFFER_BIT);
        }
        // CHECK_FRAMEBUFFER_STATUS();
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }
})();

function CHECK_FRAMEBUFFER_STATUS () {
    let status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status != gl.FRAMEBUFFER_COMPLETE)
        console.trace("Framebuffer error: " + status);
}

let dye;
let velocity;
let divergence;
let curl;
let pressure;
let bloom;
let bloomFramebuffers = [];
let sunrays;
let sunraysTemp;

// Create a simple noise texture for dithering instead of loading external file
let ditheringTexture = createNoiseTexture();

const blurProgram            = new Program(blurVertexShader, blurShader);
const copyProgram            = new Program(baseVertexShader, copyShader);
const clearProgram           = new Program(baseVertexShader, clearShader);
const colorProgram           = new Program(baseVertexShader, colorShader);
const simpleTextureProgram   = new Program(baseVertexShader, simpleTextureShader);
const backgroundVideoProgram = new Program(baseVertexShader, backgroundVideoShader);
const checkerboardProgram    = new Program(baseVertexShader, checkerboardShader);
const bloomPrefilterProgram  = new Program(baseVertexShader, bloomPrefilterShader);
const bloomBlurProgram       = new Program(baseVertexShader, bloomBlurShader);
const bloomFinalProgram      = new Program(baseVertexShader, bloomFinalShader);
const sunraysMaskProgram     = new Program(baseVertexShader, sunraysMaskShader);
const sunraysProgram         = new Program(baseVertexShader, sunraysShader);
const splatProgram           = new Program(baseVertexShader, splatShader);
const advectionProgram       = new Program(baseVertexShader, advectionShader);
const divergenceProgram      = new Program(baseVertexShader, divergenceShader);
const curlProgram            = new Program(baseVertexShader, curlShader);
const vorticityProgram       = new Program(baseVertexShader, vorticityShader);
const pressureProgram        = new Program(baseVertexShader, pressureShader);
const gradienSubtractProgram = new Program(baseVertexShader, gradientSubtractShader);

const displayMaterial = new Material(baseVertexShader, displayShaderSource);

function initFramebuffers () {
    let simRes = getResolution(config.SIM_RESOLUTION);
    let dyeRes = getResolution(config.DYE_RESOLUTION);

    const texType = ext.halfFloatTexType;
    const rgba    = ext.formatRGBA;
    const rg      = ext.formatRG;
    const r       = ext.formatR;
    const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    gl.disable(gl.BLEND);

    if (dye == null)
        dye = createDoubleFBO(dyeRes.width, dyeRes.height, rgba.internalFormat, rgba.format, texType, filtering);
    else
        dye = resizeDoubleFBO(dye, dyeRes.width, dyeRes.height, rgba.internalFormat, rgba.format, texType, filtering);

    if (velocity == null)
        velocity = createDoubleFBO(simRes.width, simRes.height, rg.internalFormat, rg.format, texType, filtering);
    else
        velocity = resizeDoubleFBO(velocity, simRes.width, simRes.height, rg.internalFormat, rg.format, texType, filtering);

    divergence = createFBO      (simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);
    curl       = createFBO      (simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);
    pressure   = createDoubleFBO(simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);

    initBloomFramebuffers();
    initSunraysFramebuffers();
}

function initBloomFramebuffers () {
    let res = getResolution(config.BLOOM_RESOLUTION);

    const texType = ext.halfFloatTexType;
    const rgba = ext.formatRGBA;
    const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    bloom = createFBO(res.width, res.height, rgba.internalFormat, rgba.format, texType, filtering);

    bloomFramebuffers.length = 0;
    for (let i = 0; i < config.BLOOM_ITERATIONS; i++)
    {
        let width = res.width >> (i + 1);
        let height = res.height >> (i + 1);

        if (width < 2 || height < 2) break;

        let fbo = createFBO(width, height, rgba.internalFormat, rgba.format, texType, filtering);
        bloomFramebuffers.push(fbo);
    }
}

function initSunraysFramebuffers () {
    let res = getResolution(config.SUNRAYS_RESOLUTION);

    const texType = ext.halfFloatTexType;
    const r = ext.formatR;
    const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    sunrays     = createFBO(res.width, res.height, r.internalFormat, r.format, texType, filtering);
    sunraysTemp = createFBO(res.width, res.height, r.internalFormat, r.format, texType, filtering);
}

function createFBO (w, h, internalFormat, format, type, param) {
    gl.activeTexture(gl.TEXTURE0);
    let texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

    let fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);

    let texelSizeX = 1.0 / w;
    let texelSizeY = 1.0 / h;

    return {
        texture,
        fbo,
        width: w,
        height: h,
        texelSizeX,
        texelSizeY,
        attach (id) {
            gl.activeTexture(gl.TEXTURE0 + id);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            return id;
        }
    };
}

function createDoubleFBO (w, h, internalFormat, format, type, param) {
    let fbo1 = createFBO(w, h, internalFormat, format, type, param);
    let fbo2 = createFBO(w, h, internalFormat, format, type, param);

    return {
        width: w,
        height: h,
        texelSizeX: fbo1.texelSizeX,
        texelSizeY: fbo1.texelSizeY,
        get read () {
            return fbo1;
        },
        set read (value) {
            fbo1 = value;
        },
        get write () {
            return fbo2;
        },
        set write (value) {
            fbo2 = value;
        },
        swap () {
            let temp = fbo1;
            fbo1 = fbo2;
            fbo2 = temp;
        }
    }
}

function resizeFBO (target, w, h, internalFormat, format, type, param) {
    let newFBO = createFBO(w, h, internalFormat, format, type, param);
    copyProgram.bind();
    gl.uniform1i(copyProgram.uniforms.uTexture, target.attach(0));
    blit(newFBO);
    return newFBO;
}

function resizeDoubleFBO (target, w, h, internalFormat, format, type, param) {
    if (target.width == w && target.height == h)
        return target;
    target.read = resizeFBO(target.read, w, h, internalFormat, format, type, param);
    target.write = createFBO(w, h, internalFormat, format, type, param);
    target.width = w;
    target.height = h;
    target.texelSizeX = 1.0 / w;
    target.texelSizeY = 1.0 / h;
    return target;
}


function createNoiseTexture() {
    let texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    
    // Create a 256x256 noise texture for dithering (ultra fine)
    const size = 256;
    const data = new Uint8Array(size * size * 3);
    
    for (let i = 0; i < data.length; i += 3) {
        // Generate subtle noise pattern (reduced contrast for less visibility)
        const noise = 128 + (Math.random() - 0.5) * 64; // Range: 96-160 instead of 0-255
        data[i] = noise;     // R
        data[i + 1] = noise; // G
        data[i + 2] = noise; // B
    }
    
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, size, size, 0, gl.RGB, gl.UNSIGNED_BYTE, data);
    
    return {
        texture,
        width: size,
        height: size,
        attach (id) {
            gl.activeTexture(gl.TEXTURE0 + id);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            return id;
        }
    };
}

function updateKeywords () {
    let displayKeywords = [];
    if (config.SHADING) displayKeywords.push("SHADING");
    if (fluidEffect('BLOOM')) displayKeywords.push("BLOOM");
    if (fluidEffect('SUNRAYS')) displayKeywords.push("SUNRAYS");
    displayMaterial.setKeywords(displayKeywords);
}

updateKeywords();
initFramebuffers();
multipleSplats(parseInt(Math.random() * 20) + 5);

let lastUpdateTime = Date.now();
let colorUpdateTimer = 0.0;
let previousColorfulState = config.COLORFUL;
// requestAnimationFrame follows the display (up to 120 Hz on ProMotion screens), so
// loops skip frames to hold their own rate: the fluid at 60 fps, the camera and the
// stream input at 30 fps, which is all the camera delivers and the stream sends.
const FLUID_MAX_FPS = 60;
const CAMERA_FPS = 30;

function frameDue(pacing, fps) {
    const now = performance.now();
    if (now - pacing.last < 1000 / fps - 2) return false; // 2 ms slack for frame jitter
    pacing.last = now;
    return true;
}

let isFluidVisible = true; // Track fluid visibility for performance optimization
const fluidPacing = { last: 0 };
let performanceStats = { skippedFrames: 0, renderedFrames: 0 }; // Performance monitoring
update();

function update () {
    // Skip all fluid operations when not visible for performance
    if (!isFluidVisible) {
        performanceStats.skippedFrames++;
        requestAnimationFrame(update);
        return;
    }
    
    // Composited, the fluid only needs the output canvas's rate (30 fps with the camera)
    const fps = fluidComposited() ? layerFps() : FLUID_MAX_FPS;
    if (!frameDue(fluidPacing, fps)) {
        requestAnimationFrame(update);
        return;
    }

    performanceStats.renderedFrames++;
    
    const dt = calcDeltaTime(1 / fps);
    
    // Composited, the fluid is drawn into the output canvas, so more pixels than that
    // canvas has (e.g. Retina's 2x) are wasted
    if (resizeCanvas(fluidComposited() ? layerOutput.canvas : null))
        initFramebuffers();
    updateColors(dt);
    applyInputs();
    if (!config.PAUSED)
        step(dt);
    render(null);
    if (fluidComposited()) copyCameraBackgroundFrame(canvas, 'fluidFrame');
    if (streamInput.source === canvas && isStreamInputActive()) renderStreamInput();
    requestAnimationFrame(update);
}

function calcDeltaTime (maxDt = 0.016666) {
    let now = Date.now();
    let dt = (now - lastUpdateTime) / 1000;
    dt = Math.min(dt, maxDt);
    lastUpdateTime = now;
    return dt;
}

function resizeCanvas (maxSize = null) {
    // The size the canvas is shown at, so the picture keeps its aspect ratio
    // (on phones that changes as the URL bar shows and hides)
    if (!canvas.clientWidth || !canvas.clientHeight) return false; // hidden: keep the last size
    let width = scaleByPixelRatio(canvas.clientWidth);
    let height = scaleByPixelRatio(canvas.clientHeight);

    // Limit canvas resolution on mobile for better performance
    const maxMobileSize = 1024;
    if (isMobile() && Math.max(width, height) > maxMobileSize) {
        const scale = maxMobileSize / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
    }

    // Optional size limit, e.g. the camera canvas the fluid is drawn into as background
    if (maxSize) {
        const scale = Math.min(1, maxSize.width / width, maxSize.height / height);
        width = Math.floor(width * scale);
        height = Math.floor(height * scale);
    }
    
    if (canvas.width != width || canvas.height != height) {
        canvas.width = width;
        canvas.height = height;
        return true;
    }
    return false;
}

function updateColors (dt) {
    // Check if colorful mode state has changed
    if (previousColorfulState !== config.COLORFUL) {
        // Colorful mode state changed - update all pointer colors immediately
        pointers.forEach(p => {
            p.color = generateColor();
        });
        
        if (window.oscPointers) {
            Object.values(window.oscPointers).forEach(p => {
                p.color = generateColor();
                if (config.DEBUG_MODE) {
                    console.log(`🎨 OSC Color Updated (mode changed):`, p.color);
                }
            });
        }
        
        previousColorfulState = config.COLORFUL;
        
        if (config.DEBUG_MODE) {
            console.log(`🎨 Colorful mode changed to: ${config.COLORFUL}`);
        }
    }
    
    if (!config.COLORFUL) return;

    colorUpdateTimer += dt * config.COLOR_UPDATE_SPEED;
    if (colorUpdateTimer >= 1) {
        colorUpdateTimer = wrap(colorUpdateTimer, 0, 1);
        pointers.forEach(p => {
            p.color = generateColor();
        });
        
        // Update OSC pointer colors when colorful mode is enabled
        if (window.oscPointers) {
            Object.values(window.oscPointers).forEach(p => {
                p.color = generateColor();
                if (config.DEBUG_MODE) {
                    console.log(`🎨 OSC Color Updated:`, p.color);
                }
            });
        }
    }
}

function applyInputs () {
    if (splatStack.length > 0)
        multipleSplats(splatStack.pop());

    pointers.forEach(p => {
        if (p.moved) {
            p.moved = false;
            splatPointer(p);
        }
    });
}

function step (dt) {
    gl.disable(gl.BLEND);

    curlProgram.bind();
    gl.uniform2f(curlProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(curlProgram.uniforms.uVelocity, velocity.read.attach(0));
    blit(curl);

    vorticityProgram.bind();
    gl.uniform2f(vorticityProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(vorticityProgram.uniforms.uVelocity, velocity.read.attach(0));
    gl.uniform1i(vorticityProgram.uniforms.uCurl, curl.attach(1));
    gl.uniform1f(vorticityProgram.uniforms.curl, config.CURL);
    gl.uniform1f(vorticityProgram.uniforms.dt, dt);
    blit(velocity.write);
    velocity.swap();

    divergenceProgram.bind();
    gl.uniform2f(divergenceProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(divergenceProgram.uniforms.uVelocity, velocity.read.attach(0));
    blit(divergence);

    clearProgram.bind();
    gl.uniform1i(clearProgram.uniforms.uTexture, pressure.read.attach(0));
    gl.uniform1f(clearProgram.uniforms.value, config.PRESSURE);
    blit(pressure.write);
    pressure.swap();

    pressureProgram.bind();
    gl.uniform2f(pressureProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(pressureProgram.uniforms.uDivergence, divergence.attach(0));
    for (let i = 0; i < config.PRESSURE_ITERATIONS; i++) {
        gl.uniform1i(pressureProgram.uniforms.uPressure, pressure.read.attach(1));
        blit(pressure.write);
        pressure.swap();
    }

    gradienSubtractProgram.bind();
    gl.uniform2f(gradienSubtractProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(gradienSubtractProgram.uniforms.uPressure, pressure.read.attach(0));
    gl.uniform1i(gradienSubtractProgram.uniforms.uVelocity, velocity.read.attach(1));
    blit(velocity.write);
    velocity.swap();

    advectionProgram.bind();
    gl.uniform2f(advectionProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    if (!ext.supportLinearFiltering)
        gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    let velocityId = velocity.read.attach(0);
    gl.uniform1i(advectionProgram.uniforms.uVelocity, velocityId);
    gl.uniform1i(advectionProgram.uniforms.uSource, velocityId);
    gl.uniform1f(advectionProgram.uniforms.dt, dt);
    gl.uniform1f(advectionProgram.uniforms.dissipation, config.VELOCITY_DISSIPATION);
    blit(velocity.write);
    velocity.swap();

    if (!ext.supportLinearFiltering)
        gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, dye.texelSizeX, dye.texelSizeY);
    gl.uniform1i(advectionProgram.uniforms.uVelocity, velocity.read.attach(0));
    gl.uniform1i(advectionProgram.uniforms.uSource, dye.read.attach(1));
    gl.uniform1f(advectionProgram.uniforms.dissipation, config.DENSITY_DISSIPATION);
    blit(dye.write);
    dye.swap();
}

function render (target) {
    const useBloom = fluidEffect('BLOOM');
    const useSunrays = fluidEffect('SUNRAYS');
    if (useBloom)
        applyBloom(dye.read, bloom);
    if (useSunrays) {
        applySunrays(dye.read, dye.write, sunrays);
        blur(sunrays, sunraysTemp, 1);
    }

    if (target == null || !config.TRANSPARENT) {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.BLEND);
    }
    else {
        gl.disable(gl.BLEND);
    }

    // The fluid is see-through, so the layers below it show. Shown directly over the solid
    // color layer, it draws that color itself. Clear explicitly otherwise: a composited
    // fluid canvas is never presented, so the browser never clears it and the frames
    // would pile up (fluid never fades).
    if (!fluidComposited() && cameraLayerOn('color') && !config.TRANSPARENT)
        drawColor(target, config.BACK_COLOR);
    else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target == null ? null : target.fbo);
        gl.clearColor(0.0, 0.0, 0.0, 0.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }
    if (target == null && config.TRANSPARENT)
        drawCheckerboard(target);
    
    // Draw fluid background camera if active (bottom layer)
    if (fluidBackgroundCamera.active && fluidBackgroundCamera.video) {
        drawFluidBackgroundCamera(target);
    }
    
    // Draw fluid background media if loaded (top layer)
    if (fluidBackgroundMedia.loaded && fluidBackgroundMedia.element) {
        drawFluidBackgroundMedia(target);
    }
    
    // Draw background media if loaded
    if (backgroundMedia.loaded && backgroundMedia.texture) {
        // Update video texture if it's a video
        if (backgroundMedia.type === 'video') {
            updateBackgroundVideoTexture();
        }
        drawBackgroundMedia(target);
    } else if (backgroundMedia.loaded && !backgroundMedia.texture) {
        // Debug: Media loaded but no texture
        console.warn('Background media loaded but texture missing:', backgroundMedia.type);
    }
    
    drawDisplay(target);
}

function drawColor (target, color) {
    colorProgram.bind();
    gl.uniform4f(colorProgram.uniforms.color, color.r, color.g, color.b, 1);
    blit(target);
}


function drawBackgroundMedia (target) {
    // Enable blending for the background media with premultiplied alpha
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    
    // Bind the background media texture
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, backgroundMedia.texture);
    
    if (backgroundMedia.type === 'video') {
        // Use background video program for videos with scaling support
        backgroundVideoProgram.bind();
        gl.uniform1i(backgroundVideoProgram.uniforms.uTexture, 0);
        
        // Calculate aspect ratios for proper video scaling
        const canvasWidth = target == null ? gl.drawingBufferWidth : target.width;
        const canvasHeight = target == null ? gl.drawingBufferHeight : target.height;
        const canvasAspect = canvasWidth / canvasHeight;
        const videoAspect = backgroundMedia.width / backgroundMedia.height;
        
        gl.uniform1f(backgroundVideoProgram.uniforms.uCanvasAspect, canvasAspect);
        gl.uniform1f(backgroundVideoProgram.uniforms.uVideoAspect, videoAspect);
        gl.uniform1f(backgroundVideoProgram.uniforms.uScale, config.BACKGROUND_IMAGE_SCALE || 1.0);
    } else {
        // Use simple texture program for images (already have proper scaling)
        simpleTextureProgram.bind();
        gl.uniform1i(simpleTextureProgram.uniforms.uTexture, 0);
    }
    
    // Draw the background media
    blit(target);
    
    // Restore blending state
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

function drawFluidBackgroundMedia(target) {
    // Create texture if not exists
    if (!fluidBackgroundMedia.texture) {
        fluidBackgroundMedia.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, fluidBackgroundMedia.texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    
    // Update texture with current media
    gl.bindTexture(gl.TEXTURE_2D, fluidBackgroundMedia.texture);
    try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fluidBackgroundMedia.element);
    } catch (e) {
        console.warn('Failed to update fluid background texture:', e);
        return;
    }
    
    // Enable blending
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    
    // Use background video program for proper scaling
    backgroundVideoProgram.bind();
    gl.uniform1i(backgroundVideoProgram.uniforms.uTexture, 0);
    
    // Calculate aspect ratios
    const canvasWidth = target == null ? gl.drawingBufferWidth : target.width;
    const canvasHeight = target == null ? gl.drawingBufferHeight : target.height;
    const canvasAspect = canvasWidth / canvasHeight;
    const mediaAspect = fluidBackgroundMedia.width / fluidBackgroundMedia.height;
    
    // Pass uniforms
    gl.uniform1f(backgroundVideoProgram.uniforms.uCanvasAspect, canvasAspect);
    gl.uniform1f(backgroundVideoProgram.uniforms.uVideoAspect, mediaAspect);
    gl.uniform1f(backgroundVideoProgram.uniforms.uScale, fluidBackgroundMedia.scale);
    
    // Draw the media
    blit(target);
    
    // Restore blending state
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

function drawFluidBackgroundCamera(target) {
    // Create texture if not exists
    if (!fluidBackgroundCamera.texture) {
        fluidBackgroundCamera.texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, fluidBackgroundCamera.texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    
    // Update texture with current camera frame
    gl.bindTexture(gl.TEXTURE_2D, fluidBackgroundCamera.texture);
    try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fluidBackgroundCamera.video);
        
        // Mobile debugging for first few frames
        if (isMobile() && !fluidBackgroundCamera.debugFrameCount) {
            fluidBackgroundCamera.debugFrameCount = 0;
        }
        if (isMobile() && fluidBackgroundCamera.debugFrameCount < 3) {
            fluidBackgroundCamera.debugFrameCount++;
            console.log(`📱 Fluid background camera frame ${fluidBackgroundCamera.debugFrameCount}: texture updated successfully`);
        }
        
    } catch (e) {
        if (isMobile()) {
            console.warn('📱 Mobile fluid background camera texture update failed:', e);
        } else {
            console.warn('Failed to update fluid background camera texture:', e);
        }
        return;
    }
    
    // Enable blending
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    
    // Use background video program for proper scaling
    backgroundVideoProgram.bind();
    gl.uniform1i(backgroundVideoProgram.uniforms.uTexture, 0);
    
    // Calculate aspect ratios
    const canvasWidth = target == null ? gl.drawingBufferWidth : target.width;
    const canvasHeight = target == null ? gl.drawingBufferHeight : target.height;
    const canvasAspect = canvasWidth / canvasHeight;
    const cameraAspect = fluidBackgroundCamera.width / fluidBackgroundCamera.height;
    
    // Pass uniforms
    gl.uniform1f(backgroundVideoProgram.uniforms.uCanvasAspect, canvasAspect);
    gl.uniform1f(backgroundVideoProgram.uniforms.uVideoAspect, cameraAspect);
    gl.uniform1f(backgroundVideoProgram.uniforms.uScale, fluidBackgroundCamera.scale);
    
    // Draw the camera feed
    blit(target);
    
    // Restore blending state
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

// drawCameraFeed function removed - using simple canvas overlay instead

function drawCheckerboard (target) {
    checkerboardProgram.bind();
    gl.uniform1f(checkerboardProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    blit(target);
}

function drawDisplay (target) {
    let width = target == null ? gl.drawingBufferWidth : target.width;
    let height = target == null ? gl.drawingBufferHeight : target.height;

    displayMaterial.bind();
    if (config.SHADING)
        gl.uniform2f(displayMaterial.uniforms.texelSize, 1.0 / width, 1.0 / height);
    gl.uniform1i(displayMaterial.uniforms.uTexture, dye.read.attach(0));
    if (fluidEffect('BLOOM')) {
        gl.uniform1i(displayMaterial.uniforms.uBloom, bloom.attach(1));
        gl.uniform1i(displayMaterial.uniforms.uDithering, ditheringTexture.attach(2));
        let scale = getTextureScale(ditheringTexture, width, height);
        gl.uniform2f(displayMaterial.uniforms.ditherScale, scale.x, scale.y);
    }
    if (fluidEffect('SUNRAYS'))
        gl.uniform1i(displayMaterial.uniforms.uSunrays, sunrays.attach(3));
    blit(target);
}

function applyBloom (source, destination) {
    if (bloomFramebuffers.length < 2)
        return;

    let last = destination;

    gl.disable(gl.BLEND);
    bloomPrefilterProgram.bind();
    let knee = config.BLOOM_THRESHOLD * config.BLOOM_SOFT_KNEE + 0.0001;
    let curve0 = config.BLOOM_THRESHOLD - knee;
    let curve1 = knee * 2;
    let curve2 = 0.25 / knee;
    gl.uniform3f(bloomPrefilterProgram.uniforms.curve, curve0, curve1, curve2);
    gl.uniform1f(bloomPrefilterProgram.uniforms.threshold, config.BLOOM_THRESHOLD);
    gl.uniform1i(bloomPrefilterProgram.uniforms.uTexture, source.attach(0));
    blit(last);

    bloomBlurProgram.bind();
    for (let i = 0; i < bloomFramebuffers.length; i++) {
        let dest = bloomFramebuffers[i];
        gl.uniform2f(bloomBlurProgram.uniforms.texelSize, last.texelSizeX, last.texelSizeY);
        gl.uniform1i(bloomBlurProgram.uniforms.uTexture, last.attach(0));
        blit(dest);
        last = dest;
    }

    gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.BLEND);

    for (let i = bloomFramebuffers.length - 2; i >= 0; i--) {
        let baseTex = bloomFramebuffers[i];
        gl.uniform2f(bloomBlurProgram.uniforms.texelSize, last.texelSizeX, last.texelSizeY);
        gl.uniform1i(bloomBlurProgram.uniforms.uTexture, last.attach(0));
        gl.viewport(0, 0, baseTex.width, baseTex.height);
        blit(baseTex);
        last = baseTex;
    }

    gl.disable(gl.BLEND);
    bloomFinalProgram.bind();
    gl.uniform2f(bloomFinalProgram.uniforms.texelSize, last.texelSizeX, last.texelSizeY);
    gl.uniform1i(bloomFinalProgram.uniforms.uTexture, last.attach(0));
    gl.uniform1f(bloomFinalProgram.uniforms.intensity, config.BLOOM_INTENSITY);
    blit(destination);
}

function applySunrays (source, mask, destination) {
    gl.disable(gl.BLEND);
    sunraysMaskProgram.bind();
    gl.uniform1i(sunraysMaskProgram.uniforms.uTexture, source.attach(0));
    blit(mask);

    sunraysProgram.bind();
    gl.uniform1f(sunraysProgram.uniforms.weight, config.SUNRAYS_WEIGHT);
    gl.uniform1i(sunraysProgram.uniforms.uTexture, mask.attach(0));
    blit(destination);
}

function blur (target, temp, iterations) {
    blurProgram.bind();
    for (let i = 0; i < iterations; i++) {
        gl.uniform2f(blurProgram.uniforms.texelSize, target.texelSizeX, 0.0);
        gl.uniform1i(blurProgram.uniforms.uTexture, target.attach(0));
        blit(temp);

        gl.uniform2f(blurProgram.uniforms.texelSize, 0.0, target.texelSizeY);
        gl.uniform1i(blurProgram.uniforms.uTexture, temp.attach(0));
        blit(target);
    }
}

function splatPointer (pointer) {
    let dx = pointer.deltaX * config.SPLAT_FORCE;
    let dy = pointer.deltaY * config.SPLAT_FORCE;
    
    if (config.VELOCITY_DRAWING) {
        // Calculate velocity magnitude from deltas
        const velocity = Math.sqrt(pointer.deltaX * pointer.deltaX + pointer.deltaY * pointer.deltaY);
        
        // Scale velocity for reasonable multiplier range (0.5x to 3x)
        const velocityMultiplier = Math.min(3.0, 0.5 + velocity * 25.0);
        
        // Apply velocity scaling to force (affects splat size and intensity)
        dx *= velocityMultiplier;
        dy *= velocityMultiplier;
        
        // Create brighter color based on velocity
        const brightColor = {
            r: Math.min(1.0, pointer.color.r * velocityMultiplier),
            g: Math.min(1.0, pointer.color.g * velocityMultiplier), 
            b: Math.min(1.0, pointer.color.b * velocityMultiplier)
        };
        
        splat(pointer.texcoordX, pointer.texcoordY, dx, dy, brightColor);
    } else {
        splat(pointer.texcoordX, pointer.texcoordY, dx, dy, pointer.color);
    }
}

function multipleSplats (amount) {
    for (let i = 0; i < amount; i++) {
        const color = generateColor();
        color.r *= 10.0;
        color.g *= 10.0;
        color.b *= 10.0;
        const x = Math.random();
        const y = Math.random();
        // Increased force for longer movements (from 1000 to 2500)
        const dx = 2500 * (Math.random() - 0.5);
        const dy = 2500 * (Math.random() - 0.5);
        splat(x, y, dx, dy, color);
    }
}

function createVelocityClickEffect(x, y, baseColor) {
    // Randomized parameters for varied effects each time
    const centralForceMultiplier = 1.5 + Math.random() * 1.0; // 1.5x to 2.5x (reduced from 4x)
    const centralBrightness = 1.8 + Math.random() * 0.7; // 1.8x to 2.5x brightness
    
    // Create enhanced central splat with randomized strength
    const centralForce = config.SPLAT_FORCE * centralForceMultiplier;
    const enhancedColor = {
        r: Math.min(1.0, baseColor.r * centralBrightness),
        g: Math.min(1.0, baseColor.g * centralBrightness),
        b: Math.min(1.0, baseColor.b * centralBrightness)
    };
    
    // Central splat with more randomized direction
    const centralDx = centralForce * (Math.random() - 0.5) * (0.2 + Math.random() * 0.3);
    const centralDy = centralForce * (Math.random() - 0.5) * (0.2 + Math.random() * 0.3);
    splat(x, y, centralDx, centralDy, enhancedColor);
    
    // Randomized burst parameters
    const burstCount = 3 + Math.floor(Math.random() * 3); // 3-5 splats
    const burstRadius = 0.003 + Math.random() * 0.005; // 0.003-0.008 base radius (much smaller)
    const burstForceBase = config.SPLAT_FORCE * (0.8 + Math.random() * 0.4); // 0.8x-1.2x force
    
    for (let i = 0; i < burstCount; i++) {
        // Base angle with jitter for irregular pattern
        const baseAngle = (i / burstCount) * Math.PI * 2;
        const angleJitter = (Math.random() - 0.5) * 0.4; // ±0.2 radians jitter
        const angle = baseAngle + angleJitter;
        
        // Randomized radius for each splat
        const splatRadius = burstRadius * (0.3 + Math.random() * 0.5); // 0.3x-0.8x of base radius
        const burstX = x + Math.cos(angle) * splatRadius;
        const burstY = y + Math.sin(angle) * splatRadius;
        
        // Ensure burst splats stay within canvas bounds
        const clampedX = Math.max(0, Math.min(1, burstX));
        const clampedY = Math.max(0, Math.min(1, burstY));
        
        // Randomized outward force for each splat
        const forceVariation = 0.4 + Math.random() * 0.8; // 0.4x-1.2x force variation
        const outwardDx = Math.cos(angle) * burstForceBase * forceVariation;
        const outwardDy = Math.sin(angle) * burstForceBase * forceVariation;
        
        // More varied color for each burst splat
        const colorIntensity = 1.3 + Math.random() * 0.7; // 1.3x-2.0x brightness
        const burstColor = {
            r: Math.min(1.0, baseColor.r * colorIntensity),
            g: Math.min(1.0, baseColor.g * colorIntensity),
            b: Math.min(1.0, baseColor.b * colorIntensity)
        };
        
        splat(clampedX, clampedY, outwardDx, outwardDy, burstColor);
    }
}

function splat (x, y, dx, dy, color) {
    // Debug logging for OSC splats
    if (config.DEBUG_MODE) {
        console.log(`🎨 SPLAT CALLED: pos(${x.toFixed(3)}, ${y.toFixed(3)}) delta(${dx.toFixed(1)}, ${dy.toFixed(1)}) color(${color.r.toFixed(2)}, ${color.g.toFixed(2)}, ${color.b.toFixed(2)})`);
    }
    
    splatProgram.bind();
    gl.uniform1i(splatProgram.uniforms.uTarget, velocity.read.attach(0));
    gl.uniform1f(splatProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    gl.uniform2f(splatProgram.uniforms.point, x, y);
    gl.uniform3f(splatProgram.uniforms.color, dx, dy, 0.0);
    gl.uniform1f(splatProgram.uniforms.radius, correctRadius(config.SPLAT_RADIUS / 100.0));
    blit(velocity.write);
    velocity.swap();

    gl.uniform1i(splatProgram.uniforms.uTarget, dye.read.attach(0));
    gl.uniform3f(splatProgram.uniforms.color, color.r, color.g, color.b);
    blit(dye.write);
    dye.swap();
}

// performSplatAtPosition function REMOVED - replaced by OSC velocity drawing system
// This function created random directional splats (shooting effect) which is unwanted

function correctRadius (radius) {
    let aspectRatio = canvas.width / canvas.height;
    if (aspectRatio > 1)
        radius *= aspectRatio;
    return radius;
}

canvas.addEventListener('mousedown', e => {
    let posX = e.offsetX;
    let posY = e.offsetY;
    let pointer = pointers.find(p => p.id == -1);
    if (pointer == null)
        pointer = new pointerPrototype();
    updatePointerDownData(pointer, -1, posX, posY);
});

// Listen on window so drawing continues over the menu and the stream frame;
// positions are converted to canvas coordinates. pointermove rather than mousemove:
// dragging the frame suppresses mouse events, pointer events still arrive.
window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return; // touch has its own handlers
    let pointer = pointers[0];
    if (drawing.mouse) return;
    
    // Allow movement without clicking when velocity drawing is enabled
    if (!pointer.down && !config.VELOCITY_DRAWING) return;
    
    const rect = canvas.getBoundingClientRect();
    let posX = e.clientX - rect.left;
    let posY = e.clientY - rect.top;
    
    // Initialize pointer if velocity drawing is on but pointer isn't down
    if (!pointer.down && config.VELOCITY_DRAWING) {
        // Only initialize if this is truly the first time
        if (pointer.texcoordX === 0 && pointer.texcoordY === 0) {
            pointer.texcoordX = posX / canvas.clientWidth;
            pointer.texcoordY = 1.0 - posY / canvas.clientHeight;
            pointer.prevTexcoordX = pointer.texcoordX;
            pointer.prevTexcoordY = pointer.texcoordY;
            pointer.color = generateColor();
        }
    }
    
    updatePointerMoveData(pointer, posX, posY);
});

window.addEventListener('mouseup', () => {
    updatePointerUpData(pointers[0]);
});

canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    if (drawing.touch?.draw) return; // two fingers draw
    const touches = e.targetTouches;
    
    // Enhanced mobile touch handling
    if (isMobile()) {
        // Count touch events for debug overlay
        window.mobileDebugTouchCount = (window.mobileDebugTouchCount || 0) + 1;
        
        console.log('🔍 MOBILE DEBUG: Canvas touchstart with', touches.length, 'touches');
        console.log('🔍 Touch coordinates:', touches[0] ? {x: touches[0].clientX, y: touches[0].clientY} : 'none');
        console.log('🔍 Canvas dimensions:', {width: canvas.clientWidth, height: canvas.clientHeight});
        
        // Add haptic feedback if available (but not for 2-finger tap)
        if (navigator.vibrate && touches.length < 2) {
            navigator.vibrate(10);
        }
        
        // Optimize for mobile performance (allow 2-finger double tap)
        if (touches.length > 2) {
            console.log('🔍 MOBILE DEBUG: Too many touches, limiting to 2');
            // Limit to 2 touches on mobile for better performance
            return;
        }
    }
    
    while (touches.length >= pointers.length)
        pointers.push(new pointerPrototype());
    for (let i = 0; i < touches.length; i++) {
        const rect = canvas.getBoundingClientRect();
        let posX = touches[i].clientX - rect.left;
        let posY = touches[i].clientY - rect.top;
        
        if (isMobile()) {
            console.log('🔍 MOBILE DEBUG: Processing touch', i, 'at position:', {posX, posY});
            console.log('🔍 Canvas rect:', rect);
        }
        
        updatePointerDownData(pointers[i + 1], touches[i].identifier, posX, posY);
    }
}, { passive: false }); // Need preventDefault for fluid interaction

canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (drawing.touch?.draw) return;
    const touches = e.targetTouches;
    
    // Mobile-optimized touch move handling
    if (isMobile()) {
        // Throttle touch events on mobile for better performance
        if (e.timeStamp - (canvas.lastTouchMove || 0) < 16) { // ~60fps
            return;
        }
        canvas.lastTouchMove = e.timeStamp;
        console.log('🔍 MOBILE DEBUG: Canvas touchmove with', touches.length, 'touches');
    }
    
    for (let i = 0; i < touches.length; i++) {
        let pointer = pointers[i + 1];
        
        // Allow touch movement without touching when velocity drawing is enabled
        if (!pointer.down && !config.VELOCITY_DRAWING) continue;
        
        const rect = canvas.getBoundingClientRect();
        let posX = touches[i].clientX - rect.left;
        let posY = touches[i].clientY - rect.top;
        
        // Initialize pointer if velocity drawing is on but pointer isn't down
        if (!pointer.down && config.VELOCITY_DRAWING) {
            // Only initialize if this is truly the first time
            if (pointer.texcoordX === 0 && pointer.texcoordY === 0) {
                pointer.texcoordX = posX / canvas.clientWidth;
                pointer.texcoordY = 1.0 - posY / canvas.clientHeight;
                pointer.prevTexcoordX = pointer.texcoordX;
                pointer.prevTexcoordY = pointer.texcoordY;
                pointer.color = generateColor();
            }
        }
        
        updatePointerMoveData(pointer, posX, posY);
    }
}, { passive: false });

window.addEventListener('touchend', e => {
    const touches = e.changedTouches;
    
    for (let i = 0; i < touches.length; i++)
    {
        let pointer = pointers.find(p => p.id == touches[i].identifier);
        if (pointer == null) continue;
        updatePointerUpData(pointer);
    }
}, { passive: true }); // No preventDefault needed for touchend

window.addEventListener('keydown', e => {
    // Skip shortcuts if user is typing in an input field
    const activeElement = document.activeElement;
    const isTyping = activeElement && (
        activeElement.tagName === 'INPUT' || 
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.contentEditable === 'true'
    );
    
    if (isTyping) return;
    
    // Require Ctrl modifier for shortcuts to avoid conflicts with text input
    // Use only Ctrl key to avoid interfering with Mac Cmd shortcuts
    // Undo the last stroke (Ctrl or Cmd, as usual for undo)
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && (draw3dTurns() || cameraLayerOn('draw'))) {
        e.preventDefault();
        if (draw3dTurns()) draw3d.undo();
        else undoStroke();
        return;
    }

    if (e.ctrlKey) {
        if (e.code === 'KeyP') {
            e.preventDefault();
            config.PAUSED = !config.PAUSED;
            updateToggle('pausedToggle', config.PAUSED);
            saveConfig();
        }
        if (e.code === 'KeyB') {
            e.preventDefault();
            splatStack.push(parseInt(Math.random() * 20) + 5);
        }
        if (e.code === 'KeyC') {
            e.preventDefault();
            config.COLORFUL = !config.COLORFUL;
            updateToggle('colorfulToggle', config.COLORFUL);
            saveConfig();
        }
        if (e.code === 'KeyD') {
            e.preventDefault();
            toggleDebug();
        }
        if (e.code === 'KeyR') {
            e.preventDefault();
            toggleVideoRecording();
        }
        if (e.code === 'KeyX') {
            e.preventDefault();
            resetValues();
        }
        if (e.code === 'KeyA') {
            e.preventDefault();
            toggleAnimate();
        }
        if (e.code === 'KeyV') {
            e.preventDefault();
            toggleVelocityDrawing();
        }
        if (e.code === 'KeyH') {
            e.preventDefault();
            toggleHideCursor();
            togglePanelVisibility();
        }
        if (e.code === 'Enter') {
            e.preventDefault();
            toggleHideCursor();
            togglePanelVisibility();
        }
        if (e.code === 'KeyO') {
            e.preventDefault();
            togglePanel();
        }
        if (e.code === 'Space') {
            e.preventDefault();
            captureScreenshot();
        }
        
        // Prompt preset shortcuts (Ctrl+1 through Ctrl+6)
        if (e.code === 'Digit1') {
            e.preventDefault();
            setPromptPreset(0); // Blooming flower
        }
        if (e.code === 'Digit2') {
            e.preventDefault();
            setPromptPreset(1); // Jellyfish Ballet
        }
        if (e.code === 'Digit3') {
            e.preventDefault();
            setPromptPreset(2); // Fractal Jellyfish
        }
        if (e.code === 'Digit4') {
            e.preventDefault();
            setPromptPreset(3); // Aurora Mountains
        }
        if (e.code === 'Digit5') {
            e.preventDefault();
            setPromptPreset(4); // Floating Islands
        }
        if (e.code === 'Digit6') {
            e.preventDefault();
            setPromptPreset(5); // Magic Forest
        }
    }
});

function updatePointerDownData (pointer, id, posX, posY) {
    pointer.id = id;
    pointer.down = true;
    pointer.moved = false;
    pointer.texcoordX = posX / canvas.clientWidth;
    pointer.texcoordY = 1.0 - posY / canvas.clientHeight;
    pointer.prevTexcoordX = pointer.texcoordX;
    pointer.prevTexcoordY = pointer.texcoordY;
    pointer.deltaX = 0;
    pointer.deltaY = 0;
    pointer.color = generateColor();
    
    // Create enhanced click effect when force click is enabled AND not in velocity drawing mode
    if (config.FORCE_CLICK && !config.VELOCITY_DRAWING) {
        createVelocityClickEffect(pointer.texcoordX, pointer.texcoordY, pointer.color);
    }
}

function updatePointerMoveData (pointer, posX, posY) {
    pointer.prevTexcoordX = pointer.texcoordX;
    pointer.prevTexcoordY = pointer.texcoordY;
    pointer.texcoordX = posX / canvas.clientWidth;
    pointer.texcoordY = 1.0 - posY / canvas.clientHeight;
    pointer.deltaX = correctDeltaX(pointer.texcoordX - pointer.prevTexcoordX);
    pointer.deltaY = correctDeltaY(pointer.texcoordY - pointer.prevTexcoordY);
    pointer.moved = Math.abs(pointer.deltaX) > 0 || Math.abs(pointer.deltaY) > 0;
}

function updatePointerUpData (pointer) {
    pointer.down = false;
}

function correctDeltaX (delta) {
    let aspectRatio = canvas.width / canvas.height;
    if (aspectRatio < 1) delta *= aspectRatio;
    return delta;
}

function correctDeltaY (delta) {
    let aspectRatio = canvas.width / canvas.height;
    if (aspectRatio > 1) delta /= aspectRatio;
    return delta;
}

function generateColor () {
    if (config.COLORFUL) {
        let c = HSVtoRGB(Math.random(), 1.0, 1.0);
        c.r *= 0.15;
        c.g *= 0.15;
        c.b *= 0.15;
        return c;
    } else {
        // Use static color when Colorful is disabled
        return {
            r: config.STATIC_COLOR.r * 0.15,
            g: config.STATIC_COLOR.g * 0.15,
            b: config.STATIC_COLOR.b * 0.15
        };
    }
}

// Organic Animation Functions
function resetActivityTimer() {
    lastActivityTime = Date.now();
    
    // Only reset animation if Animate toggle is OFF
    if (!config.ANIMATE) {
        if (idleAnimationTimer) {
            clearTimeout(idleAnimationTimer);
            idleAnimationTimer = null;
        }
        scheduleIdleAnimation();
    }
    // When Animate is ON, don't interrupt the continuous animation
}

function scheduleIdleAnimation() {
    if (!idleAnimationEnabled || !config.ANIMATE) return;
    
    idleAnimationTimer = setTimeout(() => {
        if (Date.now() - lastActivityTime >= IDLE_TIMEOUT) {
            startIdleAnimation();
        } else {
            scheduleIdleAnimation();
        }
    }, IDLE_TIMEOUT);
}

function startIdleAnimation() {
    if (!idleAnimationEnabled || config.PAUSED || !config.ANIMATE) return;
    
    // Create organic fluid animation
    createOrganicSplat();
    
    // Use interval and breathing to determine timing
    const interval = config.ANIMATION_INTERVAL; // 0-1 range, flipped logic
    const breathing = config.BREATHING;
    
    // Breathing affects timing variation
    const breathingPhase = Math.sin(Date.now() * 0.003 * (breathing + 0.1)) * 0.5 + 0.5;
    
    // Flipped interval logic: 0 = very slow (3000ms), 1 = fast (358ms)
    // At 10% slider (0.1): default comfortable speed
    const minInterval = 358;   // 0.358 seconds (fast)
    const maxInterval = 3000;  // 3.0 seconds (very slow)
    const baseInterval = maxInterval - (interval * (maxInterval - minInterval)); // Flipped
    
    // Breathing creates natural rhythm variations
    const breathingVariation = 0.8 + (breathing * breathingPhase * 0.4); // 0.8-1.2 variation
    const finalInterval = baseInterval * breathingVariation;
    
    idleAnimationTimer = setTimeout(() => {
        if (config.ANIMATE) {
            // When Animate toggle is ON, continue regardless of user activity
            startIdleAnimation(); // Continue organic animation
        } else if (Date.now() - lastActivityTime >= IDLE_TIMEOUT || liveliness > 0.1) {
            // When Animate toggle is OFF, only animate during idle periods
            startIdleAnimation(); // Continue organic animation
        } else {
            scheduleIdleAnimation(); // User became active, wait again
        }
    }, finalInterval);
}

function createOrganicSplat() {
    // Redesigned animation parameters with intuitive 0-1 ranges and Ctrl+B intensity
    const interval = config.ANIMATION_INTERVAL; // Now controls splat count instead of liveliness
    const chaos = config.CHAOS;
    const breathing = config.BREATHING;
    const colorLife = config.COLOR_LIFE;
    
    // Enhanced breathing effect with more dramatic timing variations
    const time = Date.now() * 0.001;
    const breathingSpeed = 0.5 + (breathing * 1.5); // 0.5-2.0 speed range
    const breathingPhase = Math.sin(time * breathingSpeed) * 0.5 + 0.5;
    
    // INTERVAL: Controls splat count (0 = few splats, 1 = many splats)
    const baseSplatCount = Math.floor(interval * 7 + 1); // Clean 1-8 range
    const breathingPulse = 0.7 + (breathing * breathingPhase * 0.6); // 0.7-1.3 multiplier
    const finalSplatCount = Math.max(1, Math.floor(baseSplatCount * breathingPulse));
    
    // Create organic splats with redesigned logic
    for (let i = 0; i < finalSplatCount; i++) {
        const color = generateOrganicColor(colorLife);
        
        // CHAOS: Intuitive position spreading (0 = tight cluster, 1 = full screen chaos)
        const clusterCenter = chaos < 0.5 ? 0.5 : Math.random(); // Low chaos = center, high chaos = anywhere
        const spreadRadius = chaos * 0.8; // 0-0.8 spread range
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.random() * spreadRadius;
        
        const x = Math.max(0, Math.min(1, clusterCenter + Math.cos(angle) * distance));
        const y = Math.max(0, Math.min(1, clusterCenter + Math.sin(angle) * distance));
        
        // CHAOS: Flow direction (0 = coherent streams, 1 = random directions)
        const coherentFlow = (1 - chaos) * (Math.PI * 0.25 + time * 0.1); // Slow rotating flow
        const randomChaos = chaos * Math.PI * 2 * Math.random();
        const flowWeight = 1 - chaos;
        const finalAngle = coherentFlow * flowWeight + randomChaos * chaos;
        
        // INTERVAL: Force strength (0 = gentle, 1 = powerful like Ctrl+B)
        const baseForce = 3000 + (interval * 15000); // 3k-18k range (matches Ctrl+B intensity)
        const breathingForce = 0.8 + (breathing * breathingPhase * 0.4); // 0.8-1.2 breathing boost
        const forceStrength = baseForce * breathingForce;
        
        const dx = forceStrength * Math.cos(finalAngle);
        const dy = forceStrength * Math.sin(finalAngle);
        
        // BREATHING: Size variation (0 = consistent size, 1 = dramatic pulsing)
        const sizeBase = 1.0 + (breathing * 0.5); // 1.0-1.5 base size
        const sizePulse = 1.0 + (breathing * breathingPhase * 0.8); // 1.0-1.8 pulse range
        const originalRadius = config.SPLAT_RADIUS;
        config.SPLAT_RADIUS *= sizeBase * sizePulse;
        
        splat(x, y, dx, dy, color);
        
        // Restore original radius
        config.SPLAT_RADIUS = originalRadius;
    }
}

function generateOrganicColor(colorLife) {
    const time = Date.now() * 0.001;
    
    // Rainbow only with the Colorful toggle on; otherwise the brush color (STATIC_COLOR),
    // whose brightness COLOR LIFE makes pulse (0 = steady)
    if (config.COLORFUL) {
        // Slowly evolving rainbow with a hue wobble and a gentle brightness pulse
        const baseHue = (time * 0.2) % 1.0;
        const finalHue = (baseHue + Math.sin(time * 0.15) * 0.4 + 1) % 1.0;
        const brightness = 0.8 + Math.sin(time * 0.3) * 0.2;

        let c = HSVtoRGB(finalHue, 1.0, brightness);
        c.r *= 10.0; // Match Ctrl+B intensity
        c.g *= 10.0;
        c.b *= 10.0;
        return c;
    } else {
        // Static color with subtle Color Life variations
        const pulsation = Math.sin(time * 0.4) * colorLife * 0.3; // Gentle pulsing
        const baseIntensity = 1.0 + pulsation; // 0.7-1.3 intensity range
        const ctrlBMultiplier = 10.0; // Match Ctrl+B intensity
        
        return {
            r: config.STATIC_COLOR.r * baseIntensity * ctrlBMultiplier,
            g: config.STATIC_COLOR.g * baseIntensity * ctrlBMultiplier,
            b: config.STATIC_COLOR.b * baseIntensity * ctrlBMultiplier
        };
    }
}

function initializeIdleAnimation() {
    // Start the idle animation system
    resetActivityTimer();
    
    // Only track canvas interactions to reset idle timer
    // UI interactions (sliders, buttons) won't stop the animation
    canvas.addEventListener('mousedown', resetActivityTimer, { passive: true });
    window.addEventListener('mousemove', resetActivityTimer, { passive: true });
    canvas.addEventListener('touchstart', resetActivityTimer, { passive: true });
    canvas.addEventListener('touchmove', resetActivityTimer, { passive: true });
    
    // Start animation immediately if ANIMATE toggle is on
    if (config.ANIMATE) {
        startIdleAnimation();
    } else {
        // Otherwise wait for idle timeout
        scheduleIdleAnimation();
    }
}

function HSVtoRGB (h, s, v) {
    let r, g, b, i, f, p, q, t;
    i = Math.floor(h * 6);
    f = h * 6 - i;
    p = v * (1 - s);
    q = v * (1 - f * s);
    t = v * (1 - (1 - f) * s);

    switch (i % 6) {
        case 0: r = v, g = t, b = p; break;
        case 1: r = q, g = v, b = p; break;
        case 2: r = p, g = v, b = t; break;
        case 3: r = p, g = q, b = v; break;
        case 4: r = t, g = p, b = v; break;
        case 5: r = v, g = p, b = q; break;
    }

    return {
        r,
        g,
        b
    };
}

// Color conversion utilities
function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16) / 255,
        g: parseInt(result[2], 16) / 255,
        b: parseInt(result[3], 16) / 255
    } : null;
}

function rgbToHex(r, g, b) {
    const toHex = (c) => {
        const hex = Math.round(c * 255).toString(16);
        return hex.length == 1 ? "0" + hex : hex;
    };
    return "#" + toHex(r) + toHex(g) + toHex(b);
}

// Color picker event handlers
function updateStaticColor(hexColor) {
    const rgb = hexToRgb(hexColor);
    if (rgb) {
        config.STATIC_COLOR = rgb;
        saveConfig();
    }
}

function updateBackgroundColor(hexColor) {
    const rgb = hexToRgb(hexColor);
    if (rgb) {
        config.BACK_COLOR = rgb;
        saveConfig();
    }
}


function wrap (value, min, max) {
    let range = max - min;
    if (range == 0) return min;
    return (value - min) % range + min;
}

function getResolution (resolution) {
    let aspectRatio = gl.drawingBufferWidth / gl.drawingBufferHeight;
    if (aspectRatio < 1)
        aspectRatio = 1.0 / aspectRatio;

    let min = Math.round(resolution);
    let max = Math.round(resolution * aspectRatio);

    if (gl.drawingBufferWidth > gl.drawingBufferHeight)
        return { width: max, height: min };
    else
        return { width: min, height: max };
}

function getTextureScale (texture, width, height) {
    return {
        x: width / texture.width,
        y: height / texture.height
    };
}

function scaleByPixelRatio (input) {
    let pixelRatio = window.devicePixelRatio || 1;
    return Math.floor(input * pixelRatio);
}

function hashCode (s) {
    if (s.length == 0) return 0;
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
        hash = (hash << 5) - hash + s.charCodeAt(i);
        hash |= 0; // Convert to 32bit integer
    }
    return hash;
};

// StreamDiffusion functionality (state variables moved to top of file)
// GPU backend. api/runpod.php starts an on-demand RunPod GPU pod running StreamDiffusion
// (see pod/) and, once its models are loaded, hands out the pod's URL and a short-lived
// token. The page then talks to the pod directly: one WebRTC connection carries the input
// canvas up and the AI output back (POST /whip), live changes go to POST /params.
// The pod deletes itself when nobody uses it, so a closed tab costs at most a few minutes.
const RUNPOD_API_URL = 'api/runpod.php';
const POD_START_TIMEOUT_MS = 10 * 60 * 1000; // resuming takes 1-2 min; a GPU machine new to the image ~7
const POD_STATUS_POLL_MS = 2000;             // while the pod starts
const POD_KEEPALIVE_MS = 15000;              // while streaming: keeps our session, refreshes the token
const UNWATCHED_STOP_MS = 5 * 60 * 1000;     // nobody can see the AI output: stop the stream
const POD_RESIZE_TIMEOUT_MS = 5 * 60 * 1000; // rebuilding the pipeline at another size: 1-2 min
// The first use of a size on a GPU type builds its TensorRT engines (~15 min, the pod says
// "building engines ..."); start and size switch then wait this long instead
const POD_ENGINE_BUILD_TIMEOUT_MS = 30 * 60 * 1000;
const isEngineBuild = (stage) => /^building engines/.test(stage || '');
const ICE_GATHERING_TIMEOUT_MS = 3000;
const MAX_FAILED_CONNECTS = 2;
const CANNOT_CONNECT = "Can't connect to the GPU from this network. Try another network, or turn off your VPN.";
const STYLE_IMAGE_MAX_SIZE = 512;            // px; the style image is sent once, downscaled

// action: 'start' | 'status' | 'stop' | 'ice' | 'size'; resolves with the JSON or throws its error text
async function runpodApi(action, session = streamState.session, extra = {}) {
    const isStatus = action === 'status' || action === 'ice' || action === 'size'; // reads are GETs
    let url = `${RUNPOD_API_URL}?action=${action}` + (isStatus ? `&session=${encodeURIComponent(session || '')}` : '');
    if (action === 'start') url += `&size=${getStreamResolution()}`; // a new GPU boots at this size
    const response = await fetch(url, isStatus
        ? { cache: 'no-store' }
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(session ? { session, ...extra } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
        throw new Error(data.error || `GPU backend error (HTTP ${response.status})`);
    }
    return data;
}

// fetch() to the running pod, with its token
function podFetch(path, options = {}) {
    const headers = { ...(options.headers || {}), Authorization: `Bearer ${streamState.token}` };
    return fetch(streamState.podUrl + path, { ...options, headers });
}

// The pod runs SDXL-Turbo with exactly these ControlNets (pod/config.yaml, matched by
// model_id); the page only sets their scales. `scaleProp` ties a ControlNet to its slider;
// sliders without a ControlNet here are hidden.
const AI_MODEL = {
    label: 'SDXL Turbo',
    controlnets: [
        { model_id: 'xinsir/controlnet-depth-sdxl-1.0', scaleProp: 'CONTROLNET_DEPTH_SCALE' },
        { model_id: 'xinsir/controlnet-canny-sdxl-1.0', scaleProp: 'CONTROLNET_CANNY_SCALE' }
    ]
};

function updateStreamStatus(status, className = '') {
    const statusElement = document.getElementById('streamStatus');
    if (statusElement) {
        // Hide idle status text, show others
        if (className === 'idle') {
            statusElement.textContent = '';
            statusElement.style.display = 'none';
        } else {
        statusElement.textContent = status;
            statusElement.style.display = 'inline';
        }
        statusElement.className = `stream-status ${className}`;
    }
}

function updateStreamButton(isStreaming) {
    // The main button is now the hide/show button, no longer the stream toggle
    const hideButton = document.getElementById('hideStreamToggle');
    
    // Show/hide stream controls row and opacity based on whether we have a valid stream
    const streamControlsRow = document.getElementById('streamControlsRow');
    const opacityContainer = document.getElementById('streamOpacityContainer');
    
    // Debug mode shows the stream controls without a stream, e.g. to edit the frame
    const showControls = isStreaming || config.DEBUG_MODE;
    
    if (streamControlsRow) {
        streamControlsRow.style.display = showControls ? 'flex' : 'none';
    }
    
    if (opacityContainer) {
        opacityContainer.style.display = showControls ? 'block' : 'none';
    }
    
    // "Start AI" while idle; afterwards it hides/shows the overlay (also while starting)
    if (hideButton) {
        const overlay = document.getElementById('streamOverlay');
        const isVisible = overlay && overlay.classList.contains('visible');
        hideButton.textContent = !isStreaming && !streamState.isStarting ? 'Start AI'
            : isVisible ? 'Hide Diffusion' : 'Show Diffusion';
    }
}

function buildStreamParams() {
    return {
        prompt: document.getElementById('promptInput').value,
        negative_prompt: document.getElementById('negativePromptInput').value,
        seed: config.SEED,
        delta: config.DELTA,
        num_inference_steps: config.INFERENCE_STEPS,
        guidance_scale: config.GUIDANCE_SCALE,
        t_index_list: [config.T_INDEX],
        controlnets: AI_MODEL.controlnets.map(cn => ({
            model_id: cn.model_id,
            enabled: true,
            conditioning_scale: config[cn.scaleProp]
        })),
        ip_adapter: {
            scale: config.STYLE_STRENGTH || 0.5,
            // Off without a style image, even when toggled on
            enabled: !!(config.STYLE_TRANSFER_ENABLED && config.STYLE_IMAGE_URL)
        }
    };
}

// Sends the params to the pod when they changed. Runs every second while streaming (OSC
// and Telegram change `config` directly and reach the pod only this way) and right after
// UI changes (debounced). A failed send is simply retried on the next tick.
// Also used directly as an event listener, so `force` is an option, not a boolean argument.
async function updateStreamParameters({ force = false } = {}) {
    if (!streamState.isStreaming || streamState.isUpdatingParameters) return;

    const params = buildStreamParams();
    const json = JSON.stringify(params);
    // The style image is sent only when it changes; the pod keeps the last one
    const newStyleImage = params.ip_adapter.enabled && config.STYLE_IMAGE_URL !== streamState.lastStyleImage
        ? config.STYLE_IMAGE_URL : null;
    if (!force && !newStyleImage && json === streamState.lastParamsJson) return;

    streamState.isUpdatingParameters = true;
    try {
        const body = { ...params };
        if (newStyleImage) body.ip_adapter_style_image_url = await shrinkImageDataUrl(newStyleImage, STYLE_IMAGE_MAX_SIZE);
        const response = await podFetch('/params', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
        streamState.lastParamsJson = json;
        if (newStyleImage) streamState.lastStyleImage = newStyleImage;
        addStreamEventToDebug({ type: 'parameters_updated', prompt: params.prompt });
    } catch (error) {
        console.warn('Failed to update stream parameters:', error);
        addStreamEventToDebug({ type: 'stream_error', error: 'Parameter update failed: ' + error.message });
    } finally {
        streamState.isUpdatingParameters = false;
    }
}

// Downscales an image data URL to a JPEG of at most maxSize px on its longer side
function shrinkImageDataUrl(dataUrl, maxSize) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
            const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(image.width * scale);
            canvas.height = Math.round(image.height * scale);
            canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.9));
        };
        image.onerror = () => reject(new Error('Could not read the style image'));
        image.src = dataUrl;
    });
}

// Direct connection first; the relay (api/runpod.php, Cloudflare TURN) is for networks that
// can't reach the pod. Without it we still try directly.
async function getIceServers() {
    const direct = [{ urls: 'stun:stun.l.google.com:19302' }];
    try {
        const { iceServers } = await runpodApi('ice');
        return direct.concat(iceServers || []);
    } catch (error) {
        console.warn('No relay available:', error);
        return direct;
    }
}

// One peer connection: the input canvas goes up, the AI output comes back on it.
// The pod (aiortc) can't take trickled ICE candidates, so the offer waits for all of them.
async function connectToPod(mediaStream) {
    const pc = new RTCPeerConnection({
        iceServers: await getIceServers(),
        // ?relay=1 forces the relay, to test it from a network that would connect directly
        iceTransportPolicy: new URLSearchParams(location.search).get('relay') === '1' ? 'relay' : 'all'
    });
    let wasConnected = false;
    pc.addTransceiver(mediaStream.getVideoTracks()[0], { direction: 'sendrecv', streams: [mediaStream] });
    pc.ontrack = (event) => {
        const video = document.getElementById('streamOverlayVideo');
        video.srcObject = new MediaStream([event.track]);
        video.style.display = 'block';
        // Explicit play(): iOS doesn't autoplay a video it hasn't shown yet
        video.play().catch(() => {});
        // The loader stays up until AI frames actually play
        video.addEventListener('playing', () => setStreamLoader('hidden'), { once: true });
        syncPopupVideo();
        startStreamUpscaler();
    };

    await pc.setLocalDescription(await pc.createOffer());
    await waitForIceGathering(pc);

    await ensurePodSize(getStreamResolution());
    const response = await podFetch(`/whip?size=${getStreamResolution()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/sdp' },
        body: pc.localDescription.sdp
    });
    if (response.status !== 201) {
        pc.close();
        throw new Error(`The GPU refused the connection (HTTP ${response.status}): ${await response.text()}`);
    }
    streamState.sessionUrl = response.headers.get('Location');
    await pc.setRemoteDescription({ type: 'answer', sdp: await response.text() });

    pc.addEventListener('connectionstatechange', () => {
        if (pc !== streamState.peerConnection) return; // replaced by a reconnect
        const state = pc.connectionState;
        addStreamEventToDebug({ type: state === 'connected' ? 'stream_connected' : (state === 'failed' || state === 'disconnected') ? 'stream_disconnected' : 'stream_connecting' });
        if (state === 'connected') {
            wasConnected = true;
            streamState.failedConnects = 0;
        }
        if (state === 'failed') {
            // A connection that never worked won't start working: say so instead of retrying
            // for ever, and leave the GPU to its idle stop
            if (!wasConnected && ++streamState.failedConnects >= MAX_FAILED_CONNECTS) {
                stopStream();
                document.getElementById('streamOverlay')?.classList.add('visible');
                setStreamLoader('error', STREAM_ERROR_TITLE, CANNOT_CONNECT);
                updateStreamStatus('Error: ' + CANNOT_CONNECT, 'error');
                return;
            }
            updateStreamStatus('Connection lost, reconnecting...', 'connecting');
            reconnectStream('Reconnecting');
        }
    });
    return pc;
}

// Rebuilds the pod's pipeline at another size if needed (1-2 min) and waits for it. The
// rebuild runs in the background on the pod, since the proxy cuts requests after 100 s.
async function ensurePodSize(size) {
    const response = await podFetch('/resize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ size })
    });
    if (response.status === 200) return;
    if (response.status !== 202) throw new Error(`The GPU couldn't switch size (HTTP ${response.status}): ${await response.text()}`);
    const started = Date.now();
    let limit = POD_RESIZE_TIMEOUT_MS;
    let lastCheckIn = started;
    while (Date.now() - started < limit) {
        await sleep(POD_STATUS_POLL_MS);
        // api/runpod.php forgets a session after 90 s without a status call, and an engine
        // build outlasts the stream keepalive's absence (it starts only after connecting)
        if (Date.now() - lastCheckIn > POD_KEEPALIVE_MS) {
            lastCheckIn = Date.now();
            await runpodApi('status').catch(() => null);
        }
        const health = await fetch(streamState.podUrl + '/health', { cache: 'no-store' }).then(r => r.json()).catch(() => null);
        if (health?.ready) {
            // the token may be near its 20-min expiry after a long build: take a fresh one
            const status = await runpodApi('status').catch(() => null);
            if (status?.state === 'ready') streamState.token = status.token;
            return;
        }
        if (isEngineBuild(health?.stage)) limit = POD_ENGINE_BUILD_TIMEOUT_MS;
        if (health?.stage === 'error') throw new Error("The GPU couldn't switch size");
        if (health?.stage) setStreamLoader('loading', `Switching to ${size} × ${size}`, getStreamLoaderDetail(health.stage));
    }
    throw new Error('Switching size took too long');
}

function waitForIceGathering(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise(resolve => {
        const done = () => {
            clearTimeout(timer);
            pc.removeEventListener('icegatheringstatechange', onChange);
            resolve();
        };
        const onChange = () => { if (pc.iceGatheringState === 'complete') done(); };
        const timer = setTimeout(done, ICE_GATHERING_TIMEOUT_MS); // send what we have
        pc.addEventListener('icegatheringstatechange', onChange);
    });
}

// FSR display upscaling
// AMD FidelityFX FSR 1 (MIT): EASU upscales the square stream output to the frame's
// screen size with edge-aware filtering, then RCAS sharpens it. The RCAS pass crops
// the square to the frame like object-fit: cover, so alignment is unchanged. The
// <video> stays underneath, invisible, as the frame source.
const FSR_MAX_SIZE = 2048;       // px, cap on the upscaled square
const FSR_SHARPNESS_STOPS = 0.2; // RCAS: 0 = sharpest, each stop halves it

const FSR_VERTEX_SHADER = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

// Port of FsrEasuF from ffx_fsr1.h: 12 taps around the source pixel, local edge
// direction and length from 4 bilinear quads, anisotropic Lanczos-like weights
const FSR_EASU_SHADER = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uInputSize;
uniform vec2 uOutputSize;
out vec4 outColor;

vec3 fetch(vec2 p) {
    ivec2 i = clamp(ivec2(p), ivec2(0), ivec2(uInputSize) - 1);
    return texelFetch(uTex, i, 0).rgb;
}
float luma(vec3 c) { return c.b * 0.5 + (c.r * 0.5 + c.g); }

void easuSet(inout vec2 dir, inout float len, float w, float lA, float lB, float lC, float lD, float lE) {
    float lenX = max(abs(lD - lC), abs(lC - lB));
    float dirX = lD - lB;
    dir.x += dirX * w;
    lenX = clamp(abs(dirX) / max(lenX, 1e-5), 0.0, 1.0);
    len += lenX * lenX * w;
    float lenY = max(abs(lE - lC), abs(lC - lA));
    float dirY = lE - lA;
    dir.y += dirY * w;
    lenY = clamp(abs(dirY) / max(lenY, 1e-5), 0.0, 1.0);
    len += lenY * lenY * w;
}

void easuTap(inout vec3 aC, inout float aW, vec2 off, vec2 dir, vec2 len, float lob, float clp, vec3 c) {
    vec2 v = vec2(dot(off, dir), dot(off, vec2(-dir.y, dir.x))) * len;
    float d2 = min(dot(v, v), clp);
    float wB = 0.4 * d2 - 1.0;
    float wA = lob * d2 - 1.0;
    wB *= wB;
    wA *= wA;
    wB = 1.5625 * wB - 0.5625;
    float w = wB * wA;
    aC += c * w;
    aW += w;
}

void main() {
    vec2 pp = gl_FragCoord.xy * (uInputSize / uOutputSize) - 0.5;
    vec2 fp = floor(pp);
    pp -= fp;

    //    b c
    //  e f g h
    //  i j k l
    //    n o
    vec3 b = fetch(fp + vec2(0.0, -1.0)), c = fetch(fp + vec2(1.0, -1.0));
    vec3 e = fetch(fp + vec2(-1.0, 0.0)), f = fetch(fp), g = fetch(fp + vec2(1.0, 0.0)), h = fetch(fp + vec2(2.0, 0.0));
    vec3 i = fetch(fp + vec2(-1.0, 1.0)), j = fetch(fp + vec2(0.0, 1.0)), k = fetch(fp + vec2(1.0, 1.0)), l = fetch(fp + vec2(2.0, 1.0));
    vec3 n = fetch(fp + vec2(0.0, 2.0)), o = fetch(fp + vec2(1.0, 2.0));

    float bL = luma(b), cL = luma(c), eL = luma(e), fL = luma(f), gL = luma(g), hL = luma(h);
    float iL = luma(i), jL = luma(j), kL = luma(k), lL = luma(l), nL = luma(n), oL = luma(o);

    vec2 dir = vec2(0.0);
    float len = 0.0;
    easuSet(dir, len, (1.0 - pp.x) * (1.0 - pp.y), bL, eL, fL, gL, jL);
    easuSet(dir, len, pp.x * (1.0 - pp.y), cL, fL, gL, hL, kL);
    easuSet(dir, len, (1.0 - pp.x) * pp.y, fL, iL, jL, kL, nL);
    easuSet(dir, len, pp.x * pp.y, gL, jL, kL, lL, oL);

    float dirR = dot(dir, dir);
    bool zro = dirR < 1.0 / 32768.0;
    dirR = zro ? 1.0 : inversesqrt(dirR);
    dir.x = zro ? 1.0 : dir.x;
    dir *= dirR;
    len = len * 0.5;
    len *= len;
    float stretch = dot(dir, dir) / max(abs(dir.x), abs(dir.y));
    vec2 len2 = vec2(1.0 + (stretch - 1.0) * len, 1.0 - 0.5 * len);
    float lob = 0.5 - 0.29 * len;
    float clp = 1.0 / lob;

    vec3 aC = vec3(0.0);
    float aW = 0.0;
    easuTap(aC, aW, vec2(0.0, -1.0) - pp, dir, len2, lob, clp, b);
    easuTap(aC, aW, vec2(1.0, -1.0) - pp, dir, len2, lob, clp, c);
    easuTap(aC, aW, vec2(-1.0, 1.0) - pp, dir, len2, lob, clp, i);
    easuTap(aC, aW, vec2(0.0, 1.0) - pp, dir, len2, lob, clp, j);
    easuTap(aC, aW, vec2(0.0, 0.0) - pp, dir, len2, lob, clp, f);
    easuTap(aC, aW, vec2(-1.0, 0.0) - pp, dir, len2, lob, clp, e);
    easuTap(aC, aW, vec2(1.0, 1.0) - pp, dir, len2, lob, clp, k);
    easuTap(aC, aW, vec2(2.0, 1.0) - pp, dir, len2, lob, clp, l);
    easuTap(aC, aW, vec2(2.0, 0.0) - pp, dir, len2, lob, clp, h);
    easuTap(aC, aW, vec2(1.0, 0.0) - pp, dir, len2, lob, clp, g);
    easuTap(aC, aW, vec2(1.0, 2.0) - pp, dir, len2, lob, clp, o);
    easuTap(aC, aW, vec2(0.0, 2.0) - pp, dir, len2, lob, clp, n);

    // Clamp to the 4 nearest source pixels, removing ringing
    vec3 mn = min(min(f, g), min(j, k));
    vec3 mx = max(max(f, g), max(j, k));
    outColor = vec4(min(mx, max(mn, aC / aW)), 1.0);
}`;

// Port of FsrRcasF from ffx_fsr1.h: contrast-adaptive sharpening on a 5-tap cross,
// limited so it can't create new extremes. uOffset applies the cover crop.
const FSR_RCAS_SHADER = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform ivec2 uSize;
uniform vec2 uOffset;
uniform float uSharpness;
out vec4 outColor;

vec3 fetch(ivec2 p) { return texelFetch(uTex, clamp(p, ivec2(0), uSize - 1), 0).rgb; }

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy + uOffset);
    vec3 b = fetch(p + ivec2(0, 1));
    vec3 d = fetch(p + ivec2(-1, 0));
    vec3 e = fetch(p);
    vec3 f = fetch(p + ivec2(1, 0));
    vec3 h = fetch(p + ivec2(0, -1));

    vec3 mn4 = min(min(b, d), min(f, h));
    vec3 mx4 = max(max(b, d), max(f, h));
    vec3 hitMin = min(mn4, e) / (4.0 * mx4 + 1e-5);
    vec3 hitMax = (1.0 - max(mx4, e)) / min(4.0 * mn4 - 4.0, -1e-5);
    vec3 lobeRGB = max(-hitMin, hitMax);
    float lobe = max(-0.1875, min(max(lobeRGB.r, max(lobeRGB.g, lobeRGB.b)), 0.0)) * uSharpness;
    outColor = vec4((lobe * (b + d + h + f) + e) / (4.0 * lobe + 1.0), 1.0);
}`;

const streamUpscaler = { gl: null, failed: false, running: false, easu: null, rcas: null,
    videoTex: null, easuTex: null, easuFbo: null, easuSize: 0 };

function initStreamUpscaler() {
    if (streamUpscaler.gl || streamUpscaler.failed) return !!streamUpscaler.gl;
    const fsrCanvas = document.getElementById('streamOverlayFsr');
    const gl = fsrCanvas?.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false });
    if (!gl) {
        console.warn('⚠️ WebGL2 unavailable, showing the stream without FSR');
        streamUpscaler.failed = true;
        return false;
    }

    const compile = (fragmentSource) => {
        const program = gl.createProgram();
        [[gl.VERTEX_SHADER, FSR_VERTEX_SHADER], [gl.FRAGMENT_SHADER, fragmentSource]].forEach(([type, source]) => {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
            gl.attachShader(program, shader);
        });
        gl.bindAttribLocation(program, 0, 'aPos');
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
        const uniforms = {};
        for (let u = 0; u < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); u++) {
            const name = gl.getActiveUniform(program, u).name;
            uniforms[name] = gl.getUniformLocation(program, name);
        }
        return { program, uniforms };
    };

    try {
        streamUpscaler.easu = compile(FSR_EASU_SHADER);
        streamUpscaler.rcas = compile(FSR_RCAS_SHADER);
    } catch (error) {
        console.warn('⚠️ FSR shaders failed to compile, showing the stream without FSR:', error);
        streamUpscaler.failed = true;
        return false;
    }

    // One full-screen triangle
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const makeTexture = () => {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return texture;
    };
    streamUpscaler.videoTex = makeTexture();
    streamUpscaler.easuTex = makeTexture();
    streamUpscaler.easuFbo = gl.createFramebuffer();
    streamUpscaler.gl = gl;
    return true;
}

function startStreamUpscaler() {
    if (!config.FSR_ENABLED || streamUpscaler.running || !initStreamUpscaler()) return;
    streamUpscaler.running = true;
    document.querySelector('.stream-overlay-content')?.classList.add('fsr-active');
    scheduleUpscaledFrame();
}

function stopStreamUpscaler() {
    streamUpscaler.running = false;
    document.querySelector('.stream-overlay-content')?.classList.remove('fsr-active');
}

function toggleFsrUpscaling() {
    config.FSR_ENABLED = !config.FSR_ENABLED;
    updateToggle('fsrToggle', config.FSR_ENABLED);
    saveConfig();
    if (config.FSR_ENABLED && streamState.isStreaming) startStreamUpscaler();
    else stopStreamUpscaler();
}

// One upscale per decoded video frame
function scheduleUpscaledFrame() {
    if (!streamUpscaler.running) return;
    const video = document.getElementById('streamOverlayVideo');
    const next = () => {
        renderUpscaledFrame();
        scheduleUpscaledFrame();
    };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(next);
    else requestAnimationFrame(next);
}

function renderUpscaledFrame() {
    const { gl } = streamUpscaler;
    const video = document.getElementById('streamOverlayVideo');
    const fsrCanvas = document.getElementById('streamOverlayFsr');
    const content = fsrCanvas.parentElement;
    if (!gl || !streamUpscaler.running || !video.videoWidth || !content.clientWidth) return;

    // Upscaled square = frame's longer side on screen, capped
    const dpr = window.devicePixelRatio || 1;
    const fullSide = Math.max(content.clientWidth, content.clientHeight) * dpr;
    const scale = Math.min(1, FSR_MAX_SIZE / fullSide);
    const size = Math.max(Math.round(fullSide * scale), video.videoWidth);
    const k = size / fullSide;
    const outW = Math.round(content.clientWidth * dpr * k);
    const outH = Math.round(content.clientHeight * dpr * k);
    if (fsrCanvas.width !== outW || fsrCanvas.height !== outH) {
        fsrCanvas.width = outW;
        fsrCanvas.height = outH;
    }

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, streamUpscaler.videoTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

    if (streamUpscaler.easuSize !== size) {
        gl.bindTexture(gl.TEXTURE_2D, streamUpscaler.easuTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, streamUpscaler.easuFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, streamUpscaler.easuTex, 0);
        streamUpscaler.easuSize = size;
    }

    // EASU: video -> upscaled square
    const { easu, rcas } = streamUpscaler;
    gl.bindFramebuffer(gl.FRAMEBUFFER, streamUpscaler.easuFbo);
    gl.viewport(0, 0, size, size);
    gl.useProgram(easu.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, streamUpscaler.videoTex);
    gl.uniform1i(easu.uniforms.uTex, 0);
    gl.uniform2f(easu.uniforms.uInputSize, video.videoWidth, video.videoHeight);
    gl.uniform2f(easu.uniforms.uOutputSize, size, size);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // RCAS: sharpen and crop to the frame
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, outW, outH);
    gl.useProgram(rcas.program);
    gl.bindTexture(gl.TEXTURE_2D, streamUpscaler.easuTex);
    gl.uniform1i(rcas.uniforms.uTex, 0);
    gl.uniform2i(rcas.uniforms.uSize, size, size);
    gl.uniform2f(rcas.uniforms.uOffset, Math.floor((size - outW) / 2), Math.floor((size - outH) / 2));
    gl.uniform1f(rcas.uniforms.uSharpness, Math.pow(2, -FSR_SHARPNESS_STOPS));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// Stream loader
// Covers the overlay while the GPU pod starts (its stage comes from api/runpod.php) and
// until the first AI frame plays.
const streamWarmup = { startedAt: 0 };
const STREAM_ERROR_TITLE = "The AI couldn't start";
const START_CANCELLED = 'Start cancelled';
const KEEP_TAB_OPEN = 'Keep this tab open while the AI starts.';
// api/runpod.php drops a session that hasn't polled for 90 s (a phone suspends a background tab)
const SESSION_LAPSE_MS = 80 * 1000;

function setStreamLoader(state, title = '', detail = '', advice = KEEP_TAB_OPEN) {
    aiLoading = state === 'loading';
    const loader = document.getElementById('streamOverlayLoading');
    if (!loader) return;
    loader.classList.toggle('error', state === 'error');
    loader.style.display = state === 'hidden' ? 'none' : '';
    document.getElementById('streamLoaderTitle').textContent = title;
    document.getElementById('streamLoaderAdvice').textContent = advice;
    // Errors show a friendly title and hint; the raw message goes into "Technical details"
    const isError = state === 'error';
    document.getElementById('streamLoaderDetail').textContent = isError ? '' : detail;
    document.getElementById('streamLoaderTechnicalText').textContent = isError ? detail : '';
    const technical = document.getElementById('streamLoaderTechnical');
    technical.style.display = isError && detail ? '' : 'none';
    if (!isError) technical.open = false;
    document.querySelector('.stream-overlay-content')?.classList.toggle('stream-warming', state !== 'hidden');
}

function getStreamLoaderDetail(stage = '') {
    const size = getStreamResolution();
    const seconds = Math.round((Date.now() - streamWarmup.startedAt) / 1000);
    return [stage, `${AI_MODEL.label} · ${size} × ${size} · ${seconds}s`].filter(Boolean).join(' · ');
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// One session id per browser, kept across reloads and tabs: a reopened page reclaims its
// place at the GPU instead of queueing behind its own closed tab (whose stop beacon may
// never have arrived; api/runpod.php only forgets a silent session after 90 s)
function getVisitorSession() {
    try {
        let id = localStorage.getItem(STORAGE_KEYS.POD_SESSION);
        if (!/^[a-f0-9]{32}$/.test(id || '')) {
            id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
            localStorage.setItem(STORAGE_KEYS.POD_SESSION, id);
        }
        return id;
    } catch {
        return null; // no storage (private mode): api/runpod.php makes one
    }
}

// Starts the GPU pod (or joins the running one) and waits until its models are loaded.
// Throws if it fails, takes too long, or the start was cancelled (stopStream clears the session).
async function waitForPod() {
    streamWarmup.startedAt = Date.now();
    setStreamLoader('loading', 'Starting a GPU', getStreamLoaderDetail());
    const stops = streamState.stops;
    const { session } = await runpodApi('start', getVisitorSession());
    if (streamState.stops !== stops) {
        releasePodSession(session, streamState.cancelled); // stopped before the backend answered
        throw new Error(START_CANCELLED);
    }
    streamState.session = session;
    addStreamEventToDebug({ type: 'pod_starting' });

    const titles = { starting: 'Starting a GPU', loading: 'Loading the AI' };
    let lastPoll = Date.now();
    let failedPolls = 0;
    while (streamState.session === session) {
        let status;
        try {
            status = await runpodApi('status', session);
            failedPolls = 0;
        } catch (error) {
            // A suspended tab's request can fail on return
            if (++failedPolls >= 3) throw error;
            await sleep(POD_STATUS_POLL_MS);
            continue;
        }
        if (streamState.session !== session) break;
        // We were away so long that the server dropped us: join again. The GPU went on booting,
        // or stopped after its idle time and resumes now.
        const lapsed = status.state === 'stopped' && Date.now() - lastPoll > SESSION_LAPSE_MS;
        lastPoll = Date.now();
        if (lapsed) {
            await runpodApi('start', session);
            if (streamState.session !== session) {
                releasePodSession(session, streamState.cancelled); // stopped while rejoining
                break;
            }
            streamWarmup.startedAt = Date.now();
            continue;
        }
        adoptPodSize(status.size); // the loader shows the GPU's size, and a running GPU isn't switched
        if (status.state === 'queued') {
            // Another visitor has the GPU; we're connected automatically when it frees up
            streamWarmup.startedAt = Date.now(); // the start timeout counts from our turn
            const ahead = status.position === 1 ? "You're next" : `${status.position} visitors ahead of you`;
            setStreamLoader('loading', 'The AI is in use', `${ahead}: it starts as soon as it's free`);
            await sleep(POD_STATUS_POLL_MS);
            continue;
        }
        if (status.state === 'ready') {
            rememberPodStatus(status);
            streamState.podUrl = status.podUrl;
            streamState.token = status.token;
            addStreamEventToDebug({ type: 'pod_ready', uptime: status.uptime });
            return;
        }
        if (status.state === 'error') throw new Error('The GPU failed to start');
        if (status.state === 'stopped') throw new Error('The GPU stopped before it was ready');
        const startLimit = isEngineBuild(status.stage) ? POD_ENGINE_BUILD_TIMEOUT_MS : POD_START_TIMEOUT_MS;
        if (Date.now() - streamWarmup.startedAt > startLimit) throw new Error('The GPU took too long to start');
        // The GPU boots without us now, then waits 5 min for us (IDLE_MINUTES)
        const minutes = isEngineBuild(status.stage) ? 15 : 3;
        setStreamLoader('loading', titles[status.state] || 'Starting a GPU', getStreamLoaderDetail(status.stage),
            `You can switch away now: set a ${minutes}-minute timer, then come back.`);
        await sleep(POD_STATUS_POLL_MS);
    }
    throw new Error(START_CANCELLED);
}

// The pod's idle stop only counts connections, so the page ends a stream that nobody watches.
// "Watched": the AI view is shown in a visible tab, or the pop-out window is visible.
function isStreamWatched() {
    const popup = streamState.popupWindow;
    if (popup && !popup.closed && popup.document.visibilityState === 'visible') return true;
    return !document.hidden && !!document.getElementById('streamOverlay')?.classList.contains('visible');
}

// While streaming: keeps our session on the pod alive and refreshes the token
async function keepPodSession() {
    if (!streamState.isStreaming) return;
    // Wall-clock time, since background tabs run timers late
    if (isStreamWatched()) streamState.watchedAt = Date.now();
    else if (Date.now() - streamState.watchedAt > UNWATCHED_STOP_MS) {
        stopStream();
        updateStreamStatus('Stopped: AI view not shown for 5 min', 'idle');
        return;
    }
    try {
        const status = await runpodApi('status');
        rememberPodStatus(status);
        if (status.state === 'ready') {
            streamState.token = status.token;
        } else if (status.state === 'stopped' || status.state === 'error' || status.state === 'queued') {
            // e.g. the pod hit its time limit or was stopped elsewhere, or our session
            // timed out (tab in the background) and someone else has the GPU now
            stopStream();
            document.getElementById('streamOverlay')?.classList.add('visible');
            setStreamLoader('error', 'The AI session ended', `GPU state: ${status.state}`);
            updateStreamStatus('Session ended', 'error');
        }
    } catch (error) {
        console.warn('GPU status check failed:', error); // try again on the next tick
    }
}

// For the debug overlay: how long the pod has been running and what it costs
function rememberPodStatus(status) {
    streamState.podInfo = { uptime: status.uptime || 0, costPerHour: status.costPerHour || 0, at: Date.now() };
}

function stopStreamPlayback() {
    stopStreamUpscaler();
    const video = document.getElementById('streamOverlayVideo');
    if (video) {
        video.srcObject = null;
        video.style.display = 'none';
    }
}

// The pop-out shows the same WebRTC stream as the overlay
function openStreamPopup() {
    if (streamState.popupWindow && !streamState.popupWindow.closed) {
        syncPopupVideo(streamState.popupWindow);
        streamState.popupWindow.focus();
        return streamState.popupWindow;
    }
    
    const width = 512;
    const height = 512;
    const left = (window.screen.width - width) / 2;
    const top = (window.screen.height - height) / 2;

    console.log('🆕 Opening new popup window for stream');
    const popupWindow = window.open(
        '',
        'DiffusionLab_AI_Stream',
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=no,menubar=no,toolbar=no,status=no`
    );

    if (!popupWindow) {
        throw new Error('Popup blocked. Please allow popups for this site.');
    }

    const doc = popupWindow.document;
    doc.title = 'Diffusion Lab – AI Stream';
    doc.body.style.cssText = 'margin:0;background:#000;overflow:hidden;';
    doc.body.innerHTML = `
        <div id="streamPopupWaiting" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#888;font:14px sans-serif;">Waiting for stream...</div>
        <video id="streamPopupVideo" autoplay muted playsinline style="width:100vw;height:100vh;object-fit:contain;display:block;"></video>`;
    syncPopupVideo(popupWindow);

    return popupWindow;
}

// Point the pop-out's video at the overlay's current stream (also after reconnects)
function syncPopupVideo(popupWindow = streamState.popupWindow) {
    if (!popupWindow || popupWindow.closed) return;
    const popupVideo = popupWindow.document.getElementById('streamPopupVideo');
    const source = document.getElementById('streamOverlayVideo')?.srcObject;
    if (!popupVideo || !source || popupVideo.srcObject === source) return;

    popupVideo.srcObject = source;
    popupVideo.play().catch(() => {});
    const waiting = popupWindow.document.getElementById('streamPopupWaiting');
    if (waiting) waiting.style.display = 'none';
}

async function startStream(showOverlay = true) {
    if (streamState.isStreaming || streamState.isStarting) return;
    streamState.isStarting = true;
    streamState.failedConnects = 0;
    updateStreamStatus('Starting...', 'connecting');
    updateStreamButton(false);
    addStreamEventToDebug({ type: 'stream_connecting' });
    openStreamOverlay(showOverlay);

    try {
        await waitForPod();

        setStreamLoader('loading', 'Connecting', getStreamLoaderDetail());
        streamState.mediaStream = getStreamInputStream(getStreamingCanvas());
        if (!streamState.mediaStream) throw new Error('Failed to capture the canvas stream');
        streamState.peerConnection = await connectToPod(streamState.mediaStream);

        streamState.isStreaming = true;
        streamState.watchedAt = Date.now();
        await updateStreamParameters({ force: true });
        updateStreamStatus('Active', 'active');
        addStreamEventToDebug({ type: 'stream_started' });

        streamState.promptUpdateInterval = setInterval(() => updateStreamParameters(), 1000);
        streamState.keepaliveInterval = setInterval(keepPodSession, POD_KEEPALIVE_MS);
        // Forget a pop-out the user closed
        streamState.popupCheckInterval = setInterval(() => {
            if (streamState.popupWindow && streamState.popupWindow.closed) {
                clearInterval(streamState.popupCheckInterval);
                streamState.popupWindow = null;
                streamState.popupCheckInterval = null;
            }
        }, 1000);
    } catch (error) {
        const cancelled = error.message === START_CANCELLED;
        console.error('Failed to start stream:', error);
        stopStream();
        if (!cancelled) {
            addStreamEventToDebug({ type: 'stream_error', error: error.message });
            // stopStream() closed the overlay; reopen it to explain what went wrong
            document.getElementById('streamOverlay')?.classList.add('visible');
            setStreamLoader('error', STREAM_ERROR_TITLE, error.message);
            updateStreamStatus('Error: ' + error.message, 'error');
        }
    } finally {
        streamState.isStarting = false;
        updateStreamButton(streamState.isStreaming);
    }
}

// Ends the session: closes the connection and tells the backend, which terminates the
// pod when nobody else uses it
// byUser: a press on Stop. During startup that also releases the GPU that is still booting.
function stopStream(byUser = false) {
    const { session } = streamState;
    const cancel = byUser && streamState.isStarting;
    streamState.stops += 1;
    streamState.cancelled = cancel;
    streamState.isStreaming = false;
    addStreamEventToDebug({ type: 'stream_stopped' });

    closePodConnection();
    Object.assign(streamState, { session: null, podUrl: null, token: null, sessionUrl: null, podInfo: null });

    if (streamState.mediaStream) {
        streamState.mediaStream.getTracks().forEach(track => track.stop());
        streamState.mediaStream = null;
    }
    // A pop-out stays open (it shows the stream again after a restart)
    if (streamState.popupWindow && streamState.popupWindow.closed) streamState.popupWindow = null;
    [streamState.popupCheckInterval, streamState.promptUpdateInterval, streamState.keepaliveInterval].forEach(clearInterval);
    streamState.popupCheckInterval = streamState.promptUpdateInterval = streamState.keepaliveInterval = null;

    closeStreamOverlay();
    // The pod stays on standby for its idle time (5 min): starting again then takes seconds
    updateStreamStatus(session ? 'Stopped · GPU on standby for 5 min' : 'Idle', 'idle');
    updateStreamButton(false);
    if (session) releasePodSession(session, cancel);
}

// Tells the backend we left. With cancel it stops a GPU that is still booting for us.
async function releasePodSession(session, cancel) {
    try {
        const { released } = await runpodApi('stop', session, { cancel });
        if (released) updateStreamStatus('Cancelled · GPU off', 'idle');
    } catch (error) {
        console.warn('GPU stop failed:', error);
    }
}

// Closes the WebRTC connection and ends that session on the pod (the pod keeps running)
function closePodConnection() {
    if (streamState.peerConnection) {
        streamState.peerConnection.close();
        streamState.peerConnection = null;
    }
    if (streamState.sessionUrl && streamState.podUrl) {
        podFetch(streamState.sessionUrl, { method: 'DELETE', keepalive: true }).catch(() => {});
    }
    streamState.sessionUrl = null;
    streamState.lastParamsJson = null;
    streamState.lastStyleImage = null; // a reconnect may land on a fresh pipeline
    stopStreamPlayback();
}

// New WebRTC connection to the same pod: for the restart button, a size change (the pod
// rebuilds its pipeline, 1-2 min) or a dropped connection. No new GPU, no cold start.
async function reconnectStream(title = 'Reconnecting') {
    if (!streamState.isStreaming) return startStream();
    if (streamState.isReconnecting) return;
    streamState.isReconnecting = true;
    streamWarmup.startedAt = Date.now();
    closePodConnection();
    setStreamLoader('loading', title, getStreamLoaderDetail());
    try {
        streamState.peerConnection = await connectToPod(streamState.mediaStream);
        await updateStreamParameters({ force: true });
        updateStreamStatus('Active', 'active');
    } catch (error) {
        console.error('Reconnect failed:', error);
        stopStream();
        document.getElementById('streamOverlay')?.classList.add('visible');
        setStreamLoader('error', STREAM_ERROR_TITLE, error.message);
        updateStreamStatus('Error: ' + error.message, 'error');
    } finally {
        streamState.isReconnecting = false;
    }
}

function toggleStream() {
    if (streamState.isStreaming || streamState.isStarting) stopStream(true);
    else startStream();
}

function restartStream() {
    return reconnectStream('Reconnecting');
}

// Best effort on leaving the page; the pod's idle shutdown is the real guarantee
window.addEventListener('pagehide', () => {
    closePodConnection(); // ends the session on the pod, which otherwise has to notice the drop
    if (streamState.session) {
        navigator.sendBeacon(`${RUNPOD_API_URL}?action=stop`, JSON.stringify({ session: streamState.session }));
    }
});
// Back from the back/forward cache: that session was stopped on pagehide
window.addEventListener('pageshow', (event) => {
    if (event.persisted && (streamState.session || streamState.isStreaming)) stopStream();
});

// Stream overlay management
function openStreamOverlay(showOverlay = true) {
    const overlay = document.getElementById('streamOverlay');
    const video = document.getElementById('streamOverlayVideo');
    if (!overlay || !video) {
        console.error('Stream overlay elements not found');
        return;
    }
    if (showOverlay) overlay.classList.add('visible');
    video.style.display = 'none';
    setStreamLoader('loading', 'Starting a GPU');
}

function closeStreamOverlay() {
    document.getElementById('streamOverlay')?.classList.remove('visible');
    stopStreamPlayback();
}

function popOutStream() {
    if (!streamState.isStreaming) {
        console.warn('No stream available to pop out');
        return;
    }
    // Keep the overlay visible, just open popup window
    streamState.popupWindow = openStreamPopup();
}

// The main stream button: "Start AI" while idle, then hides/shows the AI overlay
function toggleStreamVisibility() {
    if (!streamState.isStreaming && !streamState.isStarting) {
        startStream(true);
        return;
    }
    const overlay = document.getElementById('streamOverlay');
    if (!overlay) return;
    const isVisible = overlay.classList.toggle('visible');
    config.STREAM_VISIBLE = isVisible;
    saveConfig();
    updateStreamButton(streamState.isStreaming);
}


// Stream frame editor
// The layout is stored relative to the window so it survives resizes: the center
// as a fraction of width/height, the size as a fraction of the window height.
const OVERLAY_MIN_SIZE = 80; // px
const OVERLAY_SNAP_DISTANCE = 20; // px from a screen border that snaps to full screen
const OVERLAY_TAP_MAX_MOVE = 10;  // px a tap may move and still count as a tap
const OVERLAY_TAP_MAX_MS = 300;
const OVERLAY_DOUBLE_TAP_MS = 350;
const OVERLAY_DOUBLE_TAP_DISTANCE = 40; // px between the two taps
let overlayLayout = null;   // { x, y, w, h }, { fullscreen: true }, or null for the default centered square
let overlayDrag = null;
let overlayLastTap = null;
let overlayLastPointerType = 'mouse';
const overlayPointers = new Map(); // pointerId -> { x, y } of the pointers down on the frame

// Phone-sized screen with touch input, judged by the device screen (either orientation),
// so a narrow desktop window doesn't count
function isPhoneScreen() {
    return Math.min(window.screen.width, window.screen.height) < 600 &&
        window.matchMedia('(pointer: coarse)').matches;
}

function initializeOverlayEditor() {
    const overlay = document.getElementById('streamOverlay');
    if (!overlay) return;

    ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(name => {
        const handle = document.createElement('div');
        handle.className = 'overlay-handle';
        handle.dataset.handle = name;
        overlay.appendChild(handle);
    });

    // The frame fills the screen by default. Phones always start that way; elsewhere a saved
    // layout is restored
    overlayLayout = (!isPhoneScreen() && loadFromLocalStorage(STORAGE_KEYS.OVERLAY_LAYOUT)) || { fullscreen: true };
    applyOverlayLayout();

    overlay.addEventListener('pointerdown', startOverlayDrag);
    overlay.addEventListener('pointermove', moveOverlayDrag);
    overlay.addEventListener('pointerup', endOverlayDrag);
    overlay.addEventListener('pointercancel', endOverlayDrag);
    overlay.addEventListener('dblclick', () => {
        // Touch double taps are detected in endOverlayDrag(); a browser that also fires
        // dblclick for them would otherwise toggle twice
        if (overlayLastPointerType !== 'mouse') return;
        if (overlay.classList.contains('editing')) toggleOverlayFullscreen();
    });
    overlay.addEventListener('wheel', (e) => {
        // A trackpad pinch arrives as ctrl+wheel: scale the frame instead of zooming the page
        if (!overlay.classList.contains('editing') || !e.ctrlKey) return;
        e.preventDefault();
        scaleOverlayBy(Math.exp(-e.deltaY / 100));
    }, { passive: false });
    window.addEventListener('resize', applyOverlayLayout);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('editing')) toggleOverlayEdit();
    });
}

function toggleOverlayEdit() {
    const overlay = document.getElementById('streamOverlay');
    const button = document.getElementById('editOverlayButton');
    if (!overlay) return;

    const editing = overlay.classList.toggle('editing');
    if (button) button.classList.toggle('active', editing);
    overlayPointers.clear();
    overlayDrag = null;

    // The frame has to be visible to edit it
    if (editing && !overlay.classList.contains('visible')) {
        toggleStreamVisibility();
    }
}

// Double-click / double tap toggles: a centered square jumps to full screen,
// anything else (including full screen) goes back to the default square
function toggleOverlayFullscreen() {
    if (isCenteredSquareFrame()) {
        overlayLayout = { fullscreen: true };
        saveToLocalStorage(STORAGE_KEYS.OVERLAY_LAYOUT, overlayLayout);
    } else {
        overlayLayout = null;
        localStorage.removeItem(STORAGE_KEYS.OVERLAY_LAYOUT);
    }
    applyOverlayLayout();
}

function isCenteredSquareFrame() {
    if (!overlayLayout) return true;
    if (overlayLayout.fullscreen) return false;
    const frame = getOverlayScreenRect();
    return Math.abs(frame.w - frame.h) < 4 &&
        Math.abs(frame.cx - window.innerWidth / 2) < 12 &&
        Math.abs(frame.cy - window.innerHeight / 2) < 30;
}

function applyOverlayLayout() {
    const overlay = document.getElementById('streamOverlay');
    if (!overlay) return;

    if (!overlayLayout) {
        // Back to the stylesheet's centered square
        ['left', 'top', 'width', 'height', 'transform'].forEach(prop => overlay.style[prop] = '');
        return;
    }

    if (overlayLayout.fullscreen) {
        overlay.style.left = '0px';
        overlay.style.top = '0px';
        overlay.style.width = `${window.innerWidth}px`;
        overlay.style.height = `${window.innerHeight}px`;
        overlay.style.transform = 'none';
        return;
    }

    const H = window.innerHeight;
    overlay.style.left = `${overlayLayout.x * window.innerWidth}px`;
    overlay.style.top = `${overlayLayout.y * H}px`;
    overlay.style.width = `${overlayLayout.w * H}px`;
    overlay.style.height = `${overlayLayout.h * H}px`;
    overlay.style.transform = 'translate(-50%, -50%)';
}

function startOverlayDrag(e) {
    const overlay = e.currentTarget;
    overlayLastPointerType = e.pointerType;
    if (!overlay.classList.contains('editing')) return;

    overlayPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    overlay.setPointerCapture(e.pointerId);
    e.preventDefault();
    if (overlayPointers.size > 2) return;

    const rect = overlay.getBoundingClientRect();
    const frame = { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, w: rect.width, h: rect.height };
    if (overlayPointers.size === 2) {
        // A second finger turns the drag into a pinch
        const [a, b] = [...overlayPointers.values()];
        overlayDrag = {
            handle: 'pinch',
            startDistance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
            startMidX: (a.x + b.x) / 2,
            startMidY: (a.y + b.y) / 2,
            ...frame
        };
        overlayLastTap = null;
        return;
    }
    overlayDrag = {
        handle: e.target.dataset.handle || 'move',
        startX: e.clientX,
        startY: e.clientY,
        startTime: e.timeStamp,
        ...frame
    };
}

// Scales the frame around the fingers' midpoint, which it also follows, like pinching a photo.
// The aspect ratio stays; the frame can't get smaller than OVERLAY_MIN_SIZE.
function pinchOverlay() {
    const [a, b] = [...overlayPointers.values()];
    const { startDistance, startMidX, startMidY, cx, cy, w, h } = overlayDrag;
    const scale = Math.max(Math.hypot(b.x - a.x, b.y - a.y) / startDistance, OVERLAY_MIN_SIZE / Math.min(w, h));
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    setOverlayFrame(midX + (cx - startMidX) * scale, midY + (cy - startMidY) * scale, w * scale, h * scale);
}

function scaleOverlayBy(factor) {
    const rect = document.getElementById('streamOverlay').getBoundingClientRect();
    const scale = Math.max(factor, OVERLAY_MIN_SIZE / Math.min(rect.width, rect.height));
    setOverlayFrame(rect.left + rect.width / 2, rect.top + rect.height / 2, rect.width * scale, rect.height * scale);
    saveToLocalStorage(STORAGE_KEYS.OVERLAY_LAYOUT, overlayLayout);
}

// Center and size in screen pixels
function setOverlayFrame(cx, cy, w, h) {
    const H = window.innerHeight;
    overlayLayout = { x: cx / window.innerWidth, y: cy / H, w: w / H, h: h / H };
    applyOverlayLayout();
}

function moveOverlayDrag(e) {
    if (overlayPointers.has(e.pointerId)) overlayPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!overlayDrag) return;
    if (overlayDrag.handle === 'pinch') {
        pinchOverlay();
        return;
    }
    const { handle, startX, startY } = overlayDrag;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    let { cx, cy, w, h } = overlayDrag;

    if (handle === 'move') {
        cx += dx;
        cy += dy;
    } else {
        // Sides and corners resize symmetrically, so the center stays put
        if (handle.includes('e')) w += 2 * dx;
        if (handle.includes('w')) w -= 2 * dx;
        if (handle.includes('s')) h += 2 * dy;
        if (handle.includes('n')) h -= 2 * dy;
        w = Math.max(OVERLAY_MIN_SIZE, w);
        h = Math.max(OVERLAY_MIN_SIZE, h);

        // An edge near (or past) a screen border snaps that axis to full screen.
        // Computed from the drag start each move, so dragging back in unsnaps it.
        const W = window.innerWidth;
        const H = window.innerHeight;
        const resizesX = handle.includes('e') || handle.includes('w');
        const resizesY = handle.includes('n') || handle.includes('s');
        if (resizesX && (cx - w / 2 <= OVERLAY_SNAP_DISTANCE || cx + w / 2 >= W - OVERLAY_SNAP_DISTANCE)) {
            cx = W / 2;
            w = W;
        }
        if (resizesY && (cy - h / 2 <= OVERLAY_SNAP_DISTANCE || cy + h / 2 >= H - OVERLAY_SNAP_DISTANCE)) {
            cy = H / 2;
            h = H;
        }
    }

    setOverlayFrame(cx, cy, w, h);
}

function endOverlayDrag(e) {
    overlayPointers.delete(e.pointerId);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!overlayDrag) return;
    // Lifting either finger ends a pinch, so the remaining one doesn't make the frame jump
    const drag = overlayDrag;
    overlayDrag = null;
    saveToLocalStorage(STORAGE_KEYS.OVERLAY_LAYOUT, overlayLayout);
    if (drag.handle !== 'pinch' && e.type === 'pointerup' && e.pointerType !== 'mouse') detectOverlayDoubleTap(e, drag);
}

// Touch has no reliable dblclick (and touch-action: none turns off the browser's own
// double-tap handling), so two quick taps in about the same place count as a double tap.
// Times come from the events, so a busy main thread doesn't stretch the gap.
function detectOverlayDoubleTap(e, drag) {
    const now = e.timeStamp;
    const isTap = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < OVERLAY_TAP_MAX_MOVE &&
        now - drag.startTime < OVERLAY_TAP_MAX_MS;
    if (!isTap) {
        overlayLastTap = null;
        return;
    }
    const last = overlayLastTap;
    if (last && now - last.time < OVERLAY_DOUBLE_TAP_MS &&
        Math.hypot(e.clientX - last.x, e.clientY - last.y) < OVERLAY_DOUBLE_TAP_DISTANCE) {
        overlayLastTap = null;
        toggleOverlayFullscreen();
    } else {
        overlayLastTap = { time: now, x: e.clientX, y: e.clientY };
    }
}


// Audio Blob System

// Input mode toggle group
function toggleFluidBackgroundCamera() {
    const button = document.getElementById('fluidCameraButton');
    if (!button) return;

    if (fluidBackgroundCamera.active) {
        stopFluidBackgroundCamera();
        button.textContent = '📷 Camera';
        button.classList.remove('active');
    } else {
        startFluidBackgroundCamera();
        button.textContent = '📷 Stop Camera';
        button.classList.add('active');
    }
}

async function startFluidBackgroundCamera() {
    try {
        console.log('📷 Starting fluid background camera...');
        
        // Mobile-optimized camera constraints (same as regular camera)
        let constraints = {
            video: {
                width: { ideal: 1920, min: 640 },
                height: { ideal: 1080, min: 480 },
                facingMode: 'user',
                frameRate: { ideal: 30, min: 15 }
            }
        };
        
        // Mobile-specific optimizations for better camera access
        if (isMobile()) {
            console.log('📱 Applying mobile-specific fluid background camera settings');
            constraints.video = {
                width: { ideal: 1280, max: 1920 },
                height: { ideal: 720, max: 1080 },
                facingMode: 'user',
                frameRate: { ideal: 24, max: 30 }
            };
        }
        
        // Request camera access
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // Create video element
        const video = document.createElement('video');
        video.srcObject = stream;
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;
        
        // Wait for video to be ready
        await new Promise((resolve) => {
            video.onloadedmetadata = () => {
                video.play();
                resolve();
            };
        });
        
        // Store camera state
        fluidBackgroundCamera.active = true;
        fluidBackgroundCamera.stream = stream;
        fluidBackgroundCamera.video = video;
        fluidBackgroundCamera.width = video.videoWidth;
        fluidBackgroundCamera.height = video.videoHeight;
        fluidBackgroundCamera.scale = config.FLUID_CAMERA_SCALE || 1.0; // Initialize from config
        
        // Show controls
        const cameraScaleControl = document.getElementById('fluidCameraScaleControl');
        if (cameraScaleControl) cameraScaleControl.style.display = 'block';
        
        console.log(`📷 Fluid background camera started: ${video.videoWidth}x${video.videoHeight}`);
        
        // Mobile debugging
        if (isMobile()) {
            console.log('📱 MOBILE FLUID CAMERA DEBUG: Successfully started');
            console.log('📱 Resolution:', `${video.videoWidth}x${video.videoHeight}`);
            console.log('📱 Scale factor:', fluidBackgroundCamera.scale);
        }
        
    } catch (error) {
        console.error('Failed to start fluid background camera:', error);
        
        // Mobile-specific error handling with fallback
        if (isMobile()) {
            console.log('📱 Mobile fluid background camera failed, trying fallback...');
            try {
                // Ultra-simple mobile fallback
                const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true });
                
                const video = document.createElement('video');
                video.srcObject = fallbackStream;
                video.autoplay = true;
                video.muted = true;
                video.playsInline = true;
                
                await new Promise((resolve) => {
                    video.onloadedmetadata = () => {
                        video.play();
                        resolve();
                    };
                });
                
                // Store camera state
                fluidBackgroundCamera.active = true;
                fluidBackgroundCamera.stream = fallbackStream;
                fluidBackgroundCamera.video = video;
                fluidBackgroundCamera.width = video.videoWidth;
                fluidBackgroundCamera.height = video.videoHeight;
                fluidBackgroundCamera.scale = config.FLUID_CAMERA_SCALE || 1.0;
                
                // Show controls
                const cameraScaleControl = document.getElementById('fluidCameraScaleControl');
                if (cameraScaleControl) cameraScaleControl.style.display = 'block';
                
                console.log('📱 Mobile fluid background camera fallback successful:', `${video.videoWidth}x${video.videoHeight}`);
                return;
                
            } catch (fallbackError) {
                console.error('📱 Mobile fluid background camera fallback also failed:', fallbackError);
            }
        }
        
        alert('Failed to access camera for fluid background. Please check permissions.');
    }
}

function stopFluidBackgroundCamera() {
    if (fluidBackgroundCamera.active) {
        // Clean up texture
        if (fluidBackgroundCamera.texture) {
            gl.deleteTexture(fluidBackgroundCamera.texture);
            fluidBackgroundCamera.texture = null;
        }
        
        // Stop camera stream
        if (fluidBackgroundCamera.stream) {
            fluidBackgroundCamera.stream.getTracks().forEach(track => track.stop());
            fluidBackgroundCamera.stream = null;
        }
        
        // Clean up video element
        if (fluidBackgroundCamera.video) {
            fluidBackgroundCamera.video.srcObject = null;
            fluidBackgroundCamera.video = null;
        }
        
        // Reset state
        fluidBackgroundCamera.active = false;
        fluidBackgroundCamera.width = 0;
        fluidBackgroundCamera.height = 0;
        
        // Hide camera scale control
        const cameraScaleControl = document.getElementById('fluidCameraScaleControl');
        if (cameraScaleControl) cameraScaleControl.style.display = 'none';
        
        console.log('📷 Fluid background camera stopped');
    }
}

function handleFluidBackgroundUpload(event) {
    const file = event.target.files[0];
    if (!file) {
        console.log('🎬 No fluid background file selected');
        return;
    }
    
    console.log('🌊 Fluid background media selected:', file.name, file.type);
    
    // Validate file type
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        alert('Please select an image or video file for fluid background.');
        return;
    }
    
    // Validate file size (max 50MB as mentioned in tooltip)
    const maxSize = 50 * 1024 * 1024; // 50MB in bytes
    if (file.size > maxSize) {
        alert('File size too large. Please select a file smaller than 50MB.');
        return;
    }
    
    // Load the file into fluid background system
    loadFluidBackgroundFile(file);
}

// Frees the Media layer's current file
function releaseMediaElement() {
    const el = mediaState.mediaElement;
    if (!el) return;
    if (el.src && el.src.startsWith('blob:')) URL.revokeObjectURL(el.src);
    if (mediaState.mediaType === 'video') {
        el.pause();
        el.src = '';
    }
}

async function loadImageMedia(url, filename) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            mediaState.mediaElement = img;
            mediaState.mediaType = 'image';
            mediaState.mediaName = filename;
            
            console.log(`🖼️ Image loaded: ${filename} (${img.width}x${img.height})`);
            resolve();
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Failed to load image'));
        };
        img.src = url;
    });
}

async function loadVideoMedia(url, filename) {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        video.onloadedmetadata = () => {
            mediaState.mediaElement = video;
            mediaState.mediaType = 'video';
            mediaState.mediaName = filename;
            video.muted = true; // Prevent audio feedback
            video.loop = true;
            video.play();
            
            console.log(`🎥 Video loaded: ${filename} (${video.videoWidth}x${video.videoHeight})`);
            resolve();
        };
        video.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Failed to load video'));
        };
        video.src = url;
    });
}

// The video element is never added to the page, and iOS Safari only autoplays videos that
// are visible, so it has to be started explicitly (otherwise the first frame stays frozen)
async function playCameraVideo(video) {
    try {
        await video.play();
    } catch (error) {
        // Without a recent tap some browsers refuse; the next tap anywhere starts it
        console.warn('⚠️ Camera video did not start, waiting for a tap:', error);
        document.addEventListener('pointerdown', () => video.play().catch(() => {}), { once: true });
    }
}

// A playing video for a camera stream. Never added to the page; renderLayers draws it.
async function createStreamVideo(stream) {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.autoplay = true;
    video.playsInline = true;
    video.muted = true;
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('The camera did not start in time.')), 10000);
        video.addEventListener('loadedmetadata', () => {
            clearTimeout(timeout);
            resolve();
        }, { once: true });
    });
    await playCameraVideo(video);
    return video;
}

// Opens the camera for the camera layer (renderLayers draws it)
async function startCamera() {
    const generation = ++cameraState.generation;
    let stream = null;
    try {
        if (!window.isSecureContext) throw new Error('The camera needs https:// (or localhost).');
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access.');
        try {
            stream = await navigator.mediaDevices.getUserMedia(cameraConstraints());
        } catch (error) {
            if (error.name !== 'OverconstrainedError') throw error;
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        if (generation !== cameraState.generation) throw new Error('stopped');

        const video = await createStreamVideo(stream);
        if (generation !== cameraState.generation) throw new Error('stopped');

        cameraState.stream = stream;
        cameraState.video = video;
        cameraState.active = true;
        console.log(`📹 Camera started: ${video.videoWidth}x${video.videoHeight}`);
    } catch (error) {
        if (stream) stream.getTracks().forEach(track => track.stop());
        if (generation !== cameraState.generation) return; // turned off meanwhile
        console.error('❌ Failed to start camera:', error);
        showCameraNotice(cameraErrorMessage(error));
        // Nothing to show: uncheck the layer
        setCameraLayerChecked('camera', false);
        setCameraLayer('camera', false);
    }
}

function cameraConstraints() {
    if (isMobile()) {
        return { video: { width: { ideal: 1280, max: 1920 }, height: { ideal: 720, max: 1080 }, facingMode: 'user', frameRate: { ideal: 24, max: 30 } } };
    }
    // Chrome is more reliable with lenient constraints
    if (navigator.userAgent.includes('Chrome')) return { video: { facingMode: 'user' } };
    return { video: { width: { ideal: 1920, min: 640 }, height: { ideal: 1080, min: 480 }, facingMode: 'user', frameRate: { ideal: 30, min: 15 } } };
}

function cameraErrorMessage(error) {
    switch (error.name) {
        case 'NotAllowedError': return 'Camera permission denied. Please allow camera access and refresh the page.';
        case 'NotFoundError': return 'No camera found on this device.';
        case 'NotReadableError': return 'Camera is already in use by another application.';
        default: return `Failed to access camera: ${error.message}`;
    }
}

// Camera background removal: MediaPipe ImageSegmenter, loaded only while the toggle is on.
// The bundle and WASM come from jsDelivr (keep the version in sync with package.json),
// the model is served from this site.
const MEDIAPIPE_VISION_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0';
const SELFIE_SEGMENTER_MODEL = 'models/selfie_segmenter.tflite';
const SEGMENTATION_MAX_WIDTH = 640;
const SEGMENTATION_FRAME_BUDGET_MS = 16;
const SEGMENTATION_MAX_SKIP_MS = 250;


// Draws into the rect flipped horizontally, so the camera looks like a mirror (selfie view)
function drawCameraImage(ctx, image, x, y, w, h) {
    ctx.save();
    ctx.translate(2 * x + w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(image, x, y, w, h);
    ctx.restore();
}

function toggleCameraBackgroundRemoval() {
    setCameraBackgroundRemoval(!cameraSegmentation.enabled);
}

// save = false when it's turned off because the model failed (it may work next time)
function setCameraBackgroundRemoval(enabled, save = true) {
    cameraSegmentation.enabled = enabled;
    updateToggle('removeBackgroundToggle', enabled);
    if (!enabled) closeCameraSegmenter();
    if (save) {
        config.CAMERA_REMOVE_BG = enabled;
        saveConfig();
    }
}

function cameraLayerOn(id) {
    return cameraSegmentation.layers.some(layer => layer.id === id && layer.on);
}

function setCameraLayer(id, on) {
    const layer = cameraSegmentation.layers.find(l => l.id === id);
    if (!layer) return;
    // Nothing to show yet: pick a file first; the layer turns on once it's loaded
    if (id === 'media' && on && !mediaState.mediaElement) {
        setCameraLayerChecked('media', false);
        document.getElementById('cameraMediaInput').click();
        return;
    }
    layer.on = on;
    saveToLocalStorage(STORAGE_KEYS.CAMERA_LAYERS, cameraSegmentation.layers);
    syncLayers();
}

// For OSC buttons
function toggleLayer(id) {
    const on = !cameraLayerOn(id);
    setCameraLayerChecked(id, on);
    setCameraLayer(id, on);
}

function setCameraLayerChecked(id, on) {
    const box = document.querySelector(`#cameraLayersList [data-layer="${id}"] input[type="checkbox"]`);
    if (box) box.checked = on;
}

// The Media layer's file input (the folder button in its row)
function loadCameraLayerMedia(input) {
    const file = input.files[0];
    input.value = ''; // choosing the same file again still fires change
    loadLayerMediaFile(file);
}

// Loads an image or video into the Media layer and turns it on. A chosen file is kept in
// IndexedDB, so it's back after a reload (restore: the saved one, with its saved check).
async function loadLayerMediaFile(file, { restore = false, turnOn = true } = {}) {
    if (!file || !(file.type.startsWith('image/') || file.type.startsWith('video/'))) return;
    releaseMediaElement();
    const url = URL.createObjectURL(file);
    try {
        if (file.type.startsWith('image/')) await loadImageMedia(url, file.name);
        else await loadVideoMedia(url, file.name);
    } catch (error) {
        console.error('Failed to load the media layer file:', error);
        if (!restore) showCameraNotice('That file could not be opened. Try another image or video.');
        return;
    }
    document.getElementById('cameraMediaName').textContent = file.name;
    if (!restore) {
        saveLayerMediaFile(file);
        updateSliderValue('mediaScale', (defaultLayerWidth() - 0.1) / 1.9);
    }
    if (turnOn) {
        setCameraLayerChecked('media', true);
        setCameraLayer('media', true);
    }
}

const MEDIA_FILE_MAX_SAVED = 50 * 1024 * 1024;

function mediaDbRequest(mode, run) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open(STORAGE_PREFIX + 'media', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('files');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const request = run(open.result.transaction('files', mode).objectStore('files'));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        };
    });
}

// Larger files aren't kept (the previous one is dropped, so it doesn't come back instead)
function saveLayerMediaFile(file) {
    mediaDbRequest('readwrite', store => file.size <= MEDIA_FILE_MAX_SAVED ? store.put(file, 'layer') : store.delete('layer'))
        .catch(error => console.warn('⚠️ Could not keep the media file:', error));
}

function restoreLayerMediaFile(turnOn) {
    mediaDbRequest('readonly', store => store.get('layer'))
        .then(file => loadLayerMediaFile(file, { restore: true, turnOn }))
        .catch(error => console.warn('⚠️ Could not restore the media file:', error));
}

function drawCameraLayerMedia(ctx) {
    const el = mediaState.mediaElement;
    if (!el) return;
    const isVideo = mediaState.mediaType === 'video';
    if (isVideo && el.paused) el.play().catch(() => {});
    drawAtWidth(ctx, el, isVideo ? el.videoWidth : el.naturalWidth, isVideo ? el.videoHeight : el.naturalHeight, config.MEDIA_SCALE);
}

// Centered; share is the width as a share of the screen width, the height follows the
// aspect ratio (Media and Video input)
function drawAtWidth(ctx, el, mw, mh, share) {
    if (!mw || !mh) return;
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    const scale = cw / mw * (share || 1);
    ctx.drawImage(el, (cw - mw * scale) / 2, (ch - mh * scale) / 2, mw * scale, mh * scale);
}

// The starting width for a new file or device: full width on a phone, a fifth on bigger screens
function defaultLayerWidth() {
    return isPhoneScreen() ? 1 : 0.2;
}

// Video input layer: any video device the browser lists. NDI arrives this way through a
// virtual camera (NDI Tools' webcam, or OBS with the NDI plugin and its Virtual Camera).
function syncVideoInputLayer() {
    const state = videoInputState;
    const wanted = cameraLayerOn('video');
    if (wanted === state.wanted) return;
    state.wanted = wanted;
    showLayerControls('videoInputControls', wanted);
    if (wanted) startVideoInput();
    else stopVideoInput();
}

async function startVideoInput() {
    const state = videoInputState;
    const generation = ++state.generation;
    let stream = null;
    try {
        if (!window.isSecureContext) throw new Error('Video devices need https:// (or localhost).');
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access.');
        const deviceId = config.VIDEO_INPUT_DEVICE_ID;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: deviceId ? { deviceId: { exact: deviceId } } : true });
        } catch (error) {
            // The saved device is gone (unplugged, NDI tool closed): the default one instead
            if (!deviceId || !['OverconstrainedError', 'NotFoundError'].includes(error.name)) throw error;
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        if (generation !== state.generation) throw new Error('stopped');
        const video = await createStreamVideo(stream);
        if (generation !== state.generation) throw new Error('stopped');

        state.stream = stream;
        state.video = video;
        state.active = true;
        const opened = stream.getVideoTracks()[0]?.getSettings().deviceId || '';
        const devices = await updateVideoInputDevices(opened);
        console.log(`📺 Video input started: ${video.videoWidth}x${video.videoHeight}`);
        // First time: an NDI or other virtual camera if there is one (labels are only known now)
        if (!config.VIDEO_INPUT_DEVICE_ID) {
            const virtual = devices.find(d => /ndi|obs|virtual/i.test(d.label));
            selectVideoInputDevice(virtual ? virtual.deviceId : opened);
        }
    } catch (error) {
        if (stream) stream.getTracks().forEach(track => track.stop());
        if (generation !== state.generation) return; // turned off meanwhile
        console.error('❌ Failed to start the video input:', error);
        showCameraNotice(cameraErrorMessage(error));
        setCameraLayerChecked('video', false);
        setCameraLayer('video', false);
    }
}

function stopVideoInput() {
    const state = videoInputState;
    state.generation++; // discards a start that's still in progress
    state.active = false;
    if (state.stream) {
        state.stream.getTracks().forEach(track => track.stop());
        state.stream = null;
    }
    if (state.video) {
        state.video.srcObject = null;
        state.video = null;
    }
}

// Fills the device list (labels are empty until camera access is granted)
async function updateVideoInputDevices(current) {
    const select = document.getElementById('videoInputSelect');
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    select.replaceChildren(...devices.map((d, i) => new Option(d.label || `Video device ${i + 1}`, d.deviceId)));
    select.value = current;
    return devices;
}

// A newly chosen device starts at the default width, like a new media file
function selectVideoInputDevice(deviceId) {
    const changed = deviceId !== config.VIDEO_INPUT_DEVICE_ID;
    config.VIDEO_INPUT_DEVICE_ID = deviceId;
    if (changed) updateSliderValue('videoInputScale', (defaultLayerWidth() - 0.1) / 1.9); // saves the config
    const opened = videoInputState.stream?.getVideoTracks()[0]?.getSettings().deviceId;
    if (videoInputState.active && opened !== deviceId) {
        stopVideoInput();
        startVideoInput();
    }
}

function drawVideoInputLayer(ctx) {
    const video = videoInputState.video;
    if (!videoInputState.active || !video) return;
    if (video.paused) video.play().catch(() => {});
    drawAtWidth(ctx, video, video.videoWidth, video.videoHeight, config.VIDEO_INPUT_SCALE);
}

// Restores the saved layers and puts the list in that order. Unknown entries are
// dropped and layers added since then go in at their default position.
function initCameraLayers() {
    const seg = cameraSegmentation;
    const saved = loadFromLocalStorage(STORAGE_KEYS.CAMERA_LAYERS);
    if (Array.isArray(saved)) {
        const defaults = seg.layers;
        const layers = saved
            .filter((l, i) => l && defaults.some(d => d.id === l.id) && saved.findIndex(o => o && o.id === l.id) === i)
            .map(l => ({ id: l.id, on: !!l.on }));
        // A new layer goes right below the one above it in the defaults (or on top)
        defaults.forEach((d, i) => {
            if (layers.some(l => l.id === d.id)) return;
            const above = i > 0 ? layers.findIndex(l => l.id === defaults[i - 1].id) : -1;
            layers.splice(above + 1, 0, { ...d });
        });
        seg.layers = layers;
    }
    // The media layer turns on again once its saved file is restored
    const media = seg.layers.find(l => l.id === 'media');
    const mediaWasOn = media.on;
    media.on = false;
    restoreLayerMediaFile(mediaWasOn);

    const list = document.getElementById('cameraLayersList');
    if (!list) return;
    seg.layers.forEach(layer => {
        const item = list.querySelector(`[data-layer="${layer.id}"]`);
        item.querySelector('input[type="checkbox"]').checked = layer.on;
        list.appendChild(item);
    });
    list.addEventListener('pointerdown', startCameraLayerDrag);
}

// Dragging a handle: the row follows the finger and the others slide out of its way. The
// rows are only reordered in the page once it's let go, then moved, never rebuilt, so the
// color picker keeps its listeners. Document listeners, so the drag can't lose the pointer.
const LAYER_SETTLE_MS = 180; // as the transition in the styles
const DRAG_SCROLL_EDGE = 48; // px from the edge of the menu where it scrolls along
const DRAG_SCROLL_SPEED = 8; // px per frame

function startCameraLayerDrag(e) {
    const item = e.target.closest('.camera-layer-handle') && e.target.closest('.camera-layer');
    if (!item) return;
    const list = item.parentElement;
    if (list.classList.contains('reordering')) return; // one at a time
    e.preventDefault();
    list.classList.add('reordering');
    item.classList.add('dragging');

    const items = [...list.children];
    const from = items.indexOf(item);
    const boxes = items.map(el => ({ top: el.offsetTop, height: el.offsetHeight }));
    const own = boxes[from];
    const first = boxes[0];
    const last = boxes[boxes.length - 1];
    const step = own.height + (boxes[1].top - first.top - first.height); // row and gap
    const scroller = list.closest('.next-sheet-body, .panel-content');
    const startScroll = scroller.scrollTop;
    const startY = e.clientY;
    let y = startY;
    let to = from;
    let frame;

    const place = () => {
        const moved = y - startY + scroller.scrollTop - startScroll;
        const offset = Math.max(first.top - own.top, Math.min(last.top + last.height - own.top - own.height, moved));
        item.style.transform = `translateY(${offset}px) scale(1.02)`;
        // A row gives way once the leading edge of the dragged one passes its middle
        to = from;
        boxes.forEach(({ top, height }, i) => {
            const middle = top + height / 2;
            if (i < from && own.top + offset < middle) to = Math.min(to, i);
            if (i > from && own.top + offset + own.height > middle) to = Math.max(to, i);
        });
        items.forEach((el, i) => {
            if (el === item) return;
            const shift = i >= to && i < from ? step : i > from && i <= to ? -step : 0;
            el.style.transform = shift ? `translateY(${shift}px)` : '';
        });
    };

    // Held near the top or bottom of the menu, it scrolls to the rest of the list
    const autoScroll = () => {
        const view = scroller.getBoundingClientRect();
        const rows = list.getBoundingClientRect();
        if (y < view.top + DRAG_SCROLL_EDGE && rows.top < view.top) scroller.scrollTop -= DRAG_SCROLL_SPEED;
        else if (y > view.bottom - DRAG_SCROLL_EDGE && rows.bottom > view.bottom) scroller.scrollTop += DRAG_SCROLL_SPEED;
        place();
        frame = requestAnimationFrame(autoScroll);
    };

    const move = ev => {
        if (ev.pointerId === e.pointerId) y = ev.clientY;
    };
    const end = ev => {
        if (ev.pointerId !== e.pointerId) return;
        cancelAnimationFrame(frame);
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', end);
        document.removeEventListener('pointercancel', end);
        y = ev.type === 'pointercancel' ? startY : ev.clientY;
        place();
        if (ev.type === 'pointercancel') {
            to = from;
            items.forEach(el => { el.style.transform = ''; });
        }
        // Glide into the free slot, then make that the order
        const slot = to < from ? boxes[to].top : boxes[to].top + boxes[to].height - own.height;
        item.classList.add('settling');
        item.style.transform = to === from ? '' : `translateY(${slot - own.top}px)`;
        setTimeout(() => {
            list.classList.remove('reordering');
            item.classList.remove('dragging', 'settling');
            items.forEach(el => { el.style.transform = ''; });
            if (to === from) return;
            list.insertBefore(item, items[to < from ? to : to + 1] || null);
            const seg = cameraSegmentation;
            seg.layers = [...list.children].map(el => seg.layers.find(l => l.id === el.dataset.layer));
            saveToLocalStorage(STORAGE_KEYS.CAMERA_LAYERS, seg.layers);
            syncLayers(); // the order decides what's drawn over what
        }, LAYER_SETTLE_MS);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    autoScroll();
}

// Applies the layer list: starts and stops each layer's source, shows its controls, and
// picks what's shown and streamed (the output canvas, or the fluid canvas directly)
function syncLayers() {
    syncCameraLayer();
    syncMediaLayer();
    syncVideoInputLayer();
    syncAudioLayer();
    syncFluidLayer();
    document.dispatchEvent(new Event('layerschange')); // the new UI's tool row follows
    layerOutput.direct = isFluidDirect();
    layerOutput.canvas.style.display = layerOutput.direct ? 'none' : 'block';
    // Composited, the fluid canvas stays on top, invisible, for the drawing input
    canvas.style.opacity = layerOutput.direct ? '' : '0';
    switchStreamingCanvas();
}

// Fluid alone, or over the solid color (which the fluid then draws itself)
function isFluidDirect() {
    const on = cameraSegmentation.layers.filter(l => l.on).map(l => l.id);
    return on[0] === 'fluid' && (on.length === 1 || (on.length === 2 && on[1] === 'color'));
}

// The fluid is drawn into the output canvas rather than shown itself
function fluidComposited() {
    return !!cameraSegmentation.fluidRunning && !layerOutput.direct;
}

// The output canvas only needs the camera's rate while a camera (or video input) is on
function layerFps() {
    return cameraState.active || videoInputState.active ? CAMERA_FPS : FLUID_MAX_FPS;
}

// Camera layer: opens the camera and shows its controls (Remove background)
function syncCameraLayer() {
    const wanted = cameraLayerOn('camera');
    if (wanted === cameraState.wanted) return;
    cameraState.wanted = wanted;
    showLayerControls('cameraControls', wanted);
    if (wanted) {
        // One camera stream at a time
        if (fluidBackgroundCamera.active) stopFluidBackgroundCamera();
        startCamera();
    } else {
        stopCamera();
    }
    updateFluidEffectControls(); // the fluid has its own Bloom / Sunrays with the camera
}

// Media layer: shows its controls (Fit, Scale); the file is loaded by loadLayerMediaFile
function syncMediaLayer() {
    const seg = cameraSegmentation;
    const wanted = cameraLayerOn('media');
    if (wanted === seg.mediaShown) return;
    seg.mediaShown = wanted;
    showLayerControls('mediaControls', wanted);
    // drawCameraLayerMedia plays it again
    if (!wanted && mediaState.mediaType === 'video') mediaState.mediaElement.pause();
}

// Audio layer: the microphone and blob run (drawn into the output canvas), the microphone
// sound goes into the stream, and the audio controls show. Off stops the microphone.
function syncAudioLayer() {
    const seg = cameraSegmentation;
    const wanted = cameraLayerOn('audio');
    if (wanted === seg.audioRunning) return;
    seg.audioRunning = wanted;
    if (wanted) startAudioBlob();
    else if (audioBlobState.active) stopAudioBlob();
}

// Fluid layer: the simulation runs and the fluid canvas takes the drawing input (on top
// of the output canvas, invisible while composited). Its controls show.
function syncFluidLayer() {
    const seg = cameraSegmentation;
    const wanted = cameraLayerOn('fluid');
    if (wanted === seg.fluidRunning) return;
    seg.fluidRunning = wanted;
    canvas.style.display = wanted ? 'block' : 'none';
    isFluidVisible = wanted;
    showLayerControls('fluidControlsContent', wanted);
    updateFluidEffectControls();
    if (wanted) {
        multipleSplats(parseInt(Math.random() * 20) + 5); // something to see right away
        if (config.ANIMATE) {
            clearTimeout(idleAnimationTimer);
            startIdleAnimation();
        }
    }
}

// Shows or hides a layer's controls. They're below the layer list, but the list is kept
// at its place on screen anyway (e.g. when the audio controls appear after the
// microphone permission), so it never jumps while you work with it.
function showLayerControls(id, show) {
    const controls = document.getElementById(id);
    if (!controls) return;
    const list = document.getElementById('cameraLayersList');
    // the new UI (?ui=next) has the list in a sheet
    const scroller = list.closest('.next-sheet-body') || document.getElementById('panelContent');
    const before = list.getBoundingClientRect().top;
    controls.style.display = show ? 'block' : 'none';
    const moved = list.getBoundingClientRect().top - before;
    if (moved && scroller) scroller.scrollTop += moved;
}

function initLayerOutput() {
    drawing.paint = createSegmentationCanvas();
    drawing.line = createSegmentationCanvas();
    repaintDrawing();
    window.addEventListener('resize', repaintDrawing);
    initDrawInput();
    initDraw3dInput();
    setInterval(updatePerfStats, FPS_SAMPLE_MS);
    initPickerHold();
    initBrushWheel();
    layerOutput.canvas = document.getElementById('cameraCanvas');
    layerOutput.ctx = layerOutput.canvas.getContext('2d');
    resizeLayerOutput();
    window.addEventListener('resize', resizeLayerOutput);
    renderLayers();
}

function resizeLayerOutput() {
    layerOutput.canvas.width = window.innerWidth;
    layerOutput.canvas.height = window.innerHeight;
}

// Draws the checked layers bottom to top. Nothing below an opaque layer (the solid color,
// or the camera without a cut-out) shows, so drawing starts there.
function renderLayers() {
    requestAnimationFrame(renderLayers);
    const out = layerOutput;
    perfSample.frames++;
    if (out.direct || !frameDue(out.pacing, layerFps())) return;
    perfSample.composites++;
    const ctx = out.ctx;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    // While the AI loads, the camera isn't drawn (and its background removal pauses), so
    // the phone has more to spare for starting the stream
    const layers = cameraSegmentation.layers.filter(l => l.on && !(l.id === 'camera' && aiLoading));
    let bottom = layers.findIndex(l => isOpaqueLayer(l.id));
    if (bottom === -1) bottom = layers.length - 1;
    for (let i = bottom; i >= 0; i--) drawLayer(ctx, layers[i].id);
}

function isOpaqueLayer(id) {
    const seg = cameraSegmentation;
    return id === 'color' || (id === 'camera' && cameraState.active && !(seg.enabled && seg.hasMask));
}

function drawLayer(ctx, id) {
    if (id === 'camera') {
        drawCameraLayer(ctx);
    } else if (id === 'media') {
        drawCameraLayerMedia(ctx);
    } else if (id === 'video') {
        drawVideoInputLayer(ctx);
    } else if (id === 'draw') {
        drawDrawLayer(ctx);
    } else if (id === 'draw3d') {
        draw3d.setPaint(config.DRAW_COLOR, config.DRAW3D_RAINBOW);
            draw3d.setSmooth(config.DRAW3D_SMOOTH);
            draw3d.composite(ctx, aiLoading); // no animation while the AI loads
    } else if (id === 'color') {
        ctx.fillStyle = rgbToHex(config.BACK_COLOR.r, config.BACK_COLOR.g, config.BACK_COLOR.b);
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    } else {
        const frame = cameraSegmentation[id + 'Frame']; // fluidFrame, audioFrame
        if (frame) ctx.drawImage(frame.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
    }
}

// Draw layer. The drawing is a list of strokes, so the last one can be undone; their points
// are fractions of the window, so it stretches with the window like the other layers.
// Finished strokes are painted on `paint`. The stroke in progress is drawn opaque on `line`
// and laid over it with the brush's opacity, so a see-through line has no darker joints.
function drawDrawLayer(ctx) {
    const { paint, line, stroke } = drawing;
    const { width, height } = ctx.canvas;
    ctx.drawImage(paint.canvas, 0, 0, width, height);
    if (!stroke) return;
    ctx.globalAlpha = stroke.alpha;
    ctx.drawImage(line.canvas, 0, 0, width, height);
    ctx.globalAlpha = 1;
}

// Sizes the canvases to the window and draws the strokes onto them
function repaintDrawing() {
    const { paint, line, strokes, stroke } = drawing;
    for (const { canvas } of [paint, line]) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    for (const finished of strokes) {
        drawLine(finished);
        paintLine(finished);
    }
    if (stroke) drawLine(stroke);
}

// A whole stroke on the line canvas, ready for more points
function drawLine({ color, size, points }) {
    const ctx = drawing.line.ctx;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = ctx.lineJoin = 'round';
    points.forEach((point, i) => drawSegment(points[i - 1] || point, point));
}

function drawSegment(from, to) {
    const ctx = drawing.line.ctx;
    const { width, height } = ctx.canvas;
    ctx.beginPath();
    ctx.moveTo(from.x * width, from.y * height);
    ctx.lineTo(to.x * width, to.y * height);
    ctx.stroke();
}

function paintLine({ alpha }) {
    const ctx = drawing.paint.ctx;
    ctx.globalAlpha = alpha;
    ctx.drawImage(drawing.line.canvas, 0, 0);
    ctx.globalAlpha = 1;
}

const windowFraction = ({ x, y }) => ({ x: x / window.innerWidth, y: y / window.innerHeight });

function startStroke(point) {
    const color = config.DRAW_COLOR;
    drawing.stroke = {
        color: color.slice(0, 7),
        alpha: color.length === 9 ? parseInt(color.slice(7), 16) / 255 : 1,
        size: config.DRAW_SIZE,
        points: [windowFraction(point)]
    };
    drawLine(drawing.stroke);
}

function extendStroke(point) {
    const stroke = drawing.stroke;
    if (!stroke) return;
    const next = windowFraction(point);
    drawSegment(stroke.points[stroke.points.length - 1], next);
    stroke.points.push(next);
}

function endStroke() {
    const stroke = drawing.stroke;
    if (!stroke) return;
    drawing.stroke = null;
    drawing.strokes.push(stroke);
    paintLine(stroke);
}

function undoStroke() {
    if (drawing.strokes.pop()) repaintDrawing();
}

function clearDrawing() {
    drawing.strokes = [];
    drawing.stroke = null;
    repaintDrawing();
}

// The picture itself: the canvases, or the bare page when the fluid canvas is hidden. Not
// the menu or other controls.
function isDrawTarget(target) {
    return target === canvas || target === layerOutput.canvas ||
        target === document.body || target === document.documentElement;
}

// With the Draw layer on: Shift+drag with a mouse, or a drag with two fingers (the line
// follows the point between them); two fingers held still, then pinched, set the brush size.
// Listening in the capture phase, so the fluid doesn't get the same input. Two-finger taps are counted with the layer off too.
function initDrawInput() {
    window.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || !e.shiftKey || !cameraLayerOn('draw') || !isDrawTarget(e.target)) return;
        e.preventDefault(); // no mousedown, so no splat
        drawing.mouse = true;
        startStroke({ x: e.clientX, y: e.clientY });
    }, true);
    window.addEventListener('pointermove', e => {
        if (drawing.mouse && e.pointerType === 'mouse') extendStroke({ x: e.clientX, y: e.clientY });
    }, true);
    const endMouse = () => {
        if (!drawing.mouse) return;
        drawing.mouse = false;
        endStroke();
    };
    window.addEventListener('pointerup', endMouse, true);
    window.addEventListener('pointercancel', endMouse, true);
    window.addEventListener('blur', endMouse);

    const midpoint = touches => ({
        x: (touches[0].clientX + touches[1].clientX) / 2,
        y: (touches[0].clientY + touches[1].clientY) / 2
    });
    const onPicture = e => Array.from(e.touches).filter(t => isDrawTarget(t.target));

    window.addEventListener('touchstart', e => {
        const touches = onPicture(e);
        if (drawing.touch) {
            if (touches.length > 2) {
                drawing.touch.tap = false;
                clearTimeout(drawing.touch.hold);
            }
            return;
        }
        if (touches.length !== 2) return;
        const draw = cameraLayerOn('draw') && !draw3dDrawing();
        drawing.touch = { from: midpoint(touches), spread: fingerDistance(touches), time: e.timeStamp, tap: true, draw };
        if (!draw) return;
        e.preventDefault();
        pointers.forEach(updatePointerUpData); // the first finger stops moving the fluid
        const gesture = drawing.touch;
        gesture.hold = setTimeout(() => startBrushScale(gesture), BRUSH_HOLD_MS);
    }, { capture: true, passive: false });

    window.addEventListener('touchmove', e => {
        const gesture = drawing.touch;
        if (!gesture) return;
        if (gesture.draw) e.preventDefault();
        const touches = onPicture(e);
        if (touches.length < 2) return;
        const point = midpoint(touches);
        if (gesture.scale) {
            scaleBrush(gesture.scale, fingerDistance(touches));
            return;
        }
        if (gesture.tap) {
            const moved = Math.hypot(point.x - gesture.from.x, point.y - gesture.from.y);
            const pinched = Math.abs(fingerDistance(touches) - gesture.spread);
            if (moved < DRAW_START_DISTANCE && pinched < DRAW_START_DISTANCE) {
                gesture.spreadNow = fingerDistance(touches);
                return;
            }
            gesture.tap = false;
            clearTimeout(gesture.hold);
            if (gesture.draw) startStroke(gesture.from);
        }
        extendStroke(point); // does nothing without a stroke
    }, { capture: true, passive: false });

    const endTouch = e => {
        const gesture = drawing.touch;
        if (!gesture) return;
        if (onPicture(e).length < 2) {
            clearTimeout(gesture.hold);
            endStroke();
            endBrushScale(gesture);
        }
        if (onPicture(e).length) return;
        drawing.touch = null;
        if (e.type === 'touchend' && gesture.tap && e.timeStamp - gesture.time < 300) twoFingerTap(e.timeStamp);
    };
    window.addEventListener('touchend', endTouch, true);
    window.addEventListener('touchcancel', endTouch, true);
}

// Draw 3D. With its layer on and Draw pressed, one finger or a plain mouse drag draws; with
// Draw off it goes to the fluid. Two fingers turn the shape (desktop: right-drag or a
// trackpad scroll); they stay with the Draw layer while that is on and Draw 3D isn't drawing.
// Capture phase, and propagation stops here, so the fluid never sees these.
const draw3dDrawing = () => cameraLayerOn('draw3d') && draw3d.drawing;
const draw3dTurns = () => cameraLayerOn('draw3d') && (draw3d.drawing || !cameraLayerOn('draw'));

function toggleDraw3d(name) {
    if (name === 'draw') draw3d.setDrawing(!draw3d.drawing);
    else draw3d.setSpin(!draw3d.spin);
    document.querySelector('[data-draw3d="draw"]').setAttribute('aria-pressed', draw3d.drawing);
    document.querySelector('[data-draw3d="spin"]').setAttribute('aria-pressed', draw3d.spin);
}

function initDraw3dInput() {
    let pointer = null; // the pointerId of the drag in progress
    let turning = null; // where it last was, for a right-drag
    let panning = false; // that drag moves the shape instead (middle, or Shift+right)
    let three = null; // the three fingers' last positions, moving and zooming
    let threeUsed = false; // the rest of a three-finger touch doesn't turn or stir
    let twoFingers = null; // the point between them, while turning
    let resting = false; // not moved far yet: a tap must not turn the shape
    const claim = e => {
        e.preventDefault();
        e.stopPropagation();
    };
    const at = e => ({ x: e.clientX, y: e.clientY });
    window.addEventListener('pointerdown', e => {
        if (!cameraLayerOn('draw3d') || !isDrawTarget(e.target)) return;
        if (!e.isPrimary) { // a second finger: not a stroke after all
            draw3d.cancel();
            pointer = null;
            return;
        }
        const mouse = e.pointerType === 'mouse';
        const right = mouse && (e.button === 2 || e.button === 1);
        if (!right && (e.button !== 0 || e.shiftKey || !draw3d.drawing)) return;
        claim(e); // no mousedown, so no splat
        pointer = e.pointerId;
        turning = right ? at(e) : null;
        panning = right && (e.button === 1 || e.shiftKey);
        if (!right) draw3d.start(at(e));
    }, true);
    window.addEventListener('pointermove', e => {
        if (e.pointerId !== pointer) return;
        claim(e);
        if (!turning) {
            draw3d.move(at(e));
            return;
        }
        draw3d[panning ? 'pan' : 'turn'](e.clientX - turning.x, e.clientY - turning.y);
        turning = at(e);
    }, true);
    const finish = keep => e => {
        if (pointer === null || (e.pointerId !== undefined && e.pointerId !== pointer)) return;
        pointer = null;
        if (turning) turning = null;
        else if (!keep) draw3d.cancel();
        else if (!draw3d.end()) showCameraNotice('The 3D shape is full. Undo or clear it to draw more.');
    };
    window.addEventListener('pointerup', finish(true), true);
    window.addEventListener('pointercancel', finish(false), true);
    window.addEventListener('blur', finish(false));
    window.addEventListener('contextmenu', e => {
        if (cameraLayerOn('draw3d') && isDrawTarget(e.target)) e.preventDefault();
    }, true);
    // A trackpad's two-finger scroll turns it; with Alt it zooms, with Shift or a pinch it
    // sizes the brush
    window.addEventListener('wheel', e => {
        if (e.altKey && !e.ctrlKey && cameraLayerOn('draw3d') && isDrawTarget(e.target)) {
            claim(e);
            draw3d.scale(Math.exp(-e.deltaY * 0.002));
            return;
        }
        if (e.ctrlKey || e.shiftKey || !cameraLayerOn('draw3d') || !isDrawTarget(e.target)) return;
        claim(e);
        draw3d.turn(-e.deltaX / 2, -e.deltaY / 2);
    }, { capture: true, passive: false });

    // Three fingers: dragging moves the shape, twisting zooms (clockwise is nearer)
    const moveAndZoom = fingers => {
        const now = new Map(fingers.slice(0, 3).map(t => [t.identifier, { x: t.clientX, y: t.clientY }]));
        const center = points => ({
            x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
            y: points.reduce((sum, p) => sum + p.y, 0) / points.length
        });
        if (three && [...now.keys()].every(id => three.has(id))) {
            const from = center([...three.values()]), to = center([...now.values()]);
            let twist = 0;
            for (const [id, p] of now) {
                const q = three.get(id);
                const angle = Math.atan2(p.y - to.y, p.x - to.x) - Math.atan2(q.y - from.y, q.x - from.x);
                twist += Math.atan2(Math.sin(angle), Math.cos(angle)) / 3; // the short way round
            }
            draw3d.pan(to.x - from.x, to.y - from.y);
            draw3d.scale(Math.exp(twist * TWIST_ZOOM));
        }
        three = now;
    };

    // The fluid reads touch events, so they are held back from it here
    const touch = e => {
        const fingers = Array.from(e.touches).filter(t => isDrawTarget(t.target));
        if (!e.touches.length) threeUsed = false;
        if (fingers.length >= 3 && cameraLayerOn('draw3d') && !threeUsed) {
            threeUsed = true;
            pointers.forEach(updatePointerUpData);
            // the first two fingers may have begun a line, a tap or a resize on the Draw layer
            if (drawing.touch) {
                clearTimeout(drawing.touch.hold);
                endBrushScale(drawing.touch);
                drawing.stroke = null;
                drawing.touch = null;
            }
        }
        if (threeUsed) {
            claim(e);
            twoFingers = null;
            if (fingers.length >= 3) moveAndZoom(fingers);
            else three = null;
            return;
        }
        if (fingers.length === 1 && draw3dDrawing()) claim(e);
        // not under the color picker, which a two-finger hold opens
        if (fingers.length !== 2 || !draw3dTurns() || document.querySelector('.draw-picker-backdrop')) {
            twoFingers = null;
            return;
        }
        claim(e);
        const middle = { x: (fingers[0].clientX + fingers[1].clientX) / 2, y: (fingers[0].clientY + fingers[1].clientY) / 2 };
        if (e.type === 'touchstart' || !twoFingers) {
            pointers.forEach(updatePointerUpData); // the first finger stops stirring
            twoFingers = middle;
            resting = true;
            return;
        }
        if (resting && Math.hypot(middle.x - twoFingers.x, middle.y - twoFingers.y) < DRAW_START_DISTANCE) return;
        resting = false;
        draw3d.turn(middle.x - twoFingers.x, middle.y - twoFingers.y);
        twoFingers = middle;
    };
    const lift = e => {
        twoFingers = three = null;
        if (!e.touches.length) threeUsed = false;
    };
    for (const type of ['touchstart', 'touchmove']) window.addEventListener(type, touch, { capture: true, passive: false });
    for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, lift, true);
}

// The debug view's frame rates: the page's (animation frames), the composited picture's and
// Draw 3D's re-renders
const perfSample = { at: 0, frames: 0, composites: 0, renders: 0 };

function updatePerfStats() {
    const now = performance.now();
    const seconds = (now - perfSample.at) / 1000;
    const rate = n => Math.round(n / seconds);
    const element = document.getElementById('debugPerf');
    if (element) {
        element.textContent = !config.DEBUG_MODE ? '' : layerOutput.direct
            ? 'Frame rate: turn on a second layer to measure'
            : `Page ${rate(perfSample.frames)} fps, picture ${rate(perfSample.composites)} fps, ` +
              `Draw 3D ${rate(draw3d.renders - perfSample.renders)} renders/s`;
    }
    Object.assign(perfSample, { at: now, frames: 0, composites: 0, renders: draw3d.renders });
}

// The brush at its size, shown where it's being resized
function showBrush({ x, y }) {
    const circle = document.createElement('div');
    circle.className = 'brush-preview';
    circle.style.left = `${x}px`;
    circle.style.top = `${y}px`;
    circle.style.width = circle.style.height = `${config.DRAW_SIZE}px`;
    circle.style.backgroundColor = config.DRAW_COLOR.slice(0, 7);
    document.body.appendChild(circle);
    return circle;
}

// Not saved: the caller saves once the resizing is over
function setBrushSize(size, circle) {
    const next = Math.min(100, Math.max(2, size));
    config.DRAW_SIZE = next;
    showBrushSize();
    circle.style.width = circle.style.height = `${next}px`;
}

// Two fingers held still: pinching them sets the size
function startBrushScale(gesture) {
    gesture.tap = false;
    gesture.scale = { circle: showBrush(gesture.from), size: config.DRAW_SIZE, spread: gesture.spreadNow || gesture.spread };
    if (navigator.vibrate) navigator.vibrate(30);
}

function scaleBrush({ circle, size, spread }, distance) {
    setBrushSize(size * distance / Math.max(spread, 1), circle);
}

function endBrushScale(gesture) {
    if (!gesture.scale) return;
    gesture.scale.circle.remove();
    gesture.scale = null;
    saveConfig();
}

// The desktop counterpart, with the Draw layer on: a trackpad pinch or Shift+scroll over the
// picture. The brush shows at the cursor until the input pauses.
function initBrushWheel() {
    let circle = null;
    let timer = null;
    const resize = (e, factor) => {
        e.preventDefault(); // no page zoom or scroll
        if (!circle) circle = showBrush({ x: e.clientX, y: e.clientY });
        setBrushSize(config.DRAW_SIZE * factor, circle);
        clearTimeout(timer);
        timer = setTimeout(() => {
            circle.remove();
            circle = null;
            saveConfig();
        }, BRUSH_PREVIEW_MS);
    };
    const applies = e => cameraLayerOn('draw') && isDrawTarget(e.target);

    // Chrome, Edge and Firefox report a trackpad pinch as ctrl+wheel
    window.addEventListener('wheel', e => {
        if (!(e.ctrlKey || e.shiftKey) || !applies(e)) return;
        // Shift turns a mouse wheel sideways on some systems
        const delta = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 16 : 1);
        // a mouse notch is far bigger than a pinch step
        resize(e, Math.exp(-Math.max(-25, Math.min(25, delta)) / 100));
    }, { passive: false });

    // Safari on a Mac has its own pinch events. Touch devices fire them too, so not there.
    if (navigator.maxTouchPoints) return;
    let last = 1;
    window.addEventListener('gesturestart', e => {
        last = 1;
        if (applies(e)) e.preventDefault();
    }, { passive: false });
    window.addEventListener('gesturechange', e => {
        if (!applies(e)) return;
        resize(e, e.scale / last);
        last = e.scale;
    }, { passive: false });
}

function fingerDistance(touches) {
    return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
}

// A double tap with two fingers undoes the last stroke while the Draw layer is on, and
// otherwise hides the menu and cursor, like Ctrl+H
let lastTwoFingerTap = -Infinity;

function twoFingerTap(time) {
    const second = time - lastTwoFingerTap < 400;
    lastTwoFingerTap = second ? -Infinity : time;
    if (navigator.vibrate) navigator.vibrate(second ? [100, 50, 100] : 50);
    if (!second) return;
    if (draw3dTurns()) {
        draw3d.undo();
        return;
    }
    if (cameraLayerOn('draw')) {
        undoStroke();
        return;
    }
    toggleHideCursor();
    togglePanelVisibility();
}

// With Draw or Draw 3D on, holding two fingers or Shift+click still, anywhere, opens the brush
// color picker. Moving (drawing, turning, or pinching the brush size) calls it off.
function initPickerHold() {
    let timer = null;
    let from = null; // where the fingers or the mouse were when the hold began
    const cancel = () => {
        clearTimeout(timer);
        from = null;
    };
    const start = points => {
        cancel();
        if (!cameraLayerOn('draw') && !cameraLayerOn('draw3d')) return;
        from = points;
        timer = setTimeout(() => {
            from = null;
            // what was begun for drawing or resizing is dropped
            if (drawing.touch) {
                clearTimeout(drawing.touch.hold);
                drawing.touch.tap = false;
                endBrushScale(drawing.touch);
            }
            drawing.mouse = false;
            if (drawing.stroke) drawing.stroke = null;
            openDrawColorPicker();
        }, PICKER_HOLD_MS);
    };
    const points = list => Array.from(list, ({ clientX: x, clientY: y }) => ({ x, y }));
    const movedAway = now => from && now.some((p, i) => from[i] && Math.hypot(p.x - from[i].x, p.y - from[i].y) > DRAW_START_DISTANCE);

    window.addEventListener('touchstart', e => {
        if (e.touches.length === 2) start(points(e.touches));
        else cancel();
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', e => {
        if (movedAway(points(e.touches))) cancel();
    }, { capture: true, passive: true });
    window.addEventListener('touchend', cancel, true);
    window.addEventListener('touchcancel', cancel, true);

    window.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button === 0 && e.shiftKey) start(points([e]));
    }, true);
    window.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse' && movedAway(points([e]))) cancel();
    }, true);
    const mouseUp = e => { if (e.pointerType === 'mouse') cancel(); };
    window.addEventListener('pointerup', mouseUp, true);
    window.addEventListener('pointercancel', mouseUp, true);
    window.addEventListener('blur', cancel);
}

// The panel header: a tap or click opens and closes the menu. On release, so that a
// two-finger hold starting on it doesn't.
function initPanelHeader() {
    const header = document.querySelector('.panel-header');
    let gesture = null;
    // not targetTouches: that only counts the fingers on the same child element
    const onHeader = e => Array.from(e.touches).filter(t => header.contains(t.target)).length;
    header.addEventListener('click', () => safeTogglePanel());
    header.addEventListener('touchstart', e => {
        if (!gesture) gesture = { x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false };
    }, { passive: true });
    header.addEventListener('touchmove', e => {
        const touch = e.touches[0];
        if (gesture && Math.hypot(touch.clientX - gesture.x, touch.clientY - gesture.y) > 10) gesture.moved = true;
    }, { passive: true });
    header.addEventListener('touchend', e => {
        e.preventDefault(); // no click as well
        if (!gesture || onHeader(e)) return;
        const { moved } = gesture;
        gesture = null;
        // moved: a pull down, see initializeMobilePanelGestures. Backdrop: the hold opened the picker
        if (!moved && !document.querySelector('.draw-picker-backdrop')) safeTogglePanel();
    }, { passive: false });
    header.addEventListener('touchcancel', () => { gesture = null; });
}

// The brush color picker, in the middle of the screen. The backdrop takes the
// click or tap that closes it, so nothing underneath reacts.
function openDrawColorPicker() {
    const input = document.getElementById('drawColorPicker');
    const picker = document.getElementById('clr-picker');
    if (!input || !picker || document.querySelector('.draw-picker-backdrop')) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'draw-picker-backdrop';
    backdrop.addEventListener('click', () => {
        Coloris.close();
        backdrop.remove();
    });
    document.body.appendChild(backdrop);
    picker.classList.add('draw-centred');
    input.addEventListener('close', () => {
        picker.classList.remove('draw-centred');
        // after the click that closed it has been delivered to the backdrop
        setTimeout(() => backdrop.remove(), 400);
    }, { once: true });
    input.click();
}

// The size slider inside the color picker, shown when it's opened for the brush
function initBrushSizeSlider() {
    const picker = document.getElementById('clr-picker');
    const input = document.getElementById('drawColorPicker');
    const row = document.createElement('label');
    row.className = 'brush-size-row';
    row.innerHTML = 'Size <input type="range" id="brushSizeSlider" min="2" max="100" step="1"> <output id="brushSizeValue"></output>';
    picker.insertBefore(row, picker.querySelector('.clr-swatches'));
    const slider = row.querySelector('input');
    slider.addEventListener('input', () => {
        config.DRAW_SIZE = Number(slider.value);
        showBrushSize();
    });
    slider.addEventListener('change', saveConfig);
    const rainbow = document.createElement('label');
    rainbow.className = 'rainbow-row';
    rainbow.innerHTML = '<input type="checkbox" id="draw3dRainbow"> Rainbow 3D shape';
    picker.insertBefore(rainbow, picker.querySelector('.clr-swatches')); // below Size
    rainbow.querySelector('input').addEventListener('change', e => {
        config.DRAW3D_RAINBOW = e.target.checked;
        showDrawPaint();
        saveConfig();
    });
    const smooth = document.createElement('label');
    smooth.className = 'smooth-row';
    smooth.innerHTML = 'Smooth <input type="range" id="draw3dSmooth" min="0" max="100" step="1"> <output id="draw3dSmoothValue"></output>';
    picker.insertBefore(smooth, rainbow);
    smooth.querySelector('input').addEventListener('input', e => {
        config.DRAW3D_SMOOTH = e.target.value / 100;
        showDrawPaint();
    });
    smooth.querySelector('input').addEventListener('change', saveConfig);
    // before Coloris opens and places the picker, so it has its full height
    input.addEventListener('click', () => {
        picker.classList.add('draw-picker');
        picker.classList.toggle('paints-3d', cameraLayerOn('draw3d'));
        // the size is Draw's brush only
        picker.classList.toggle('no-brush-size', cameraLayerOn('draw3d') && !cameraLayerOn('draw'));
        showBrushSize();
        showDrawPaint();
    });
    input.addEventListener('close', () => picker.classList.remove('draw-picker'));
}

function showBrushSize() {
    const slider = document.getElementById('brushSizeSlider');
    if (!slider) return;
    slider.value = config.DRAW_SIZE;
    document.getElementById('brushSizeValue').textContent = Math.round(config.DRAW_SIZE);
}

// Draw 3D's swatch, and the picker's Smooth slider and Rainbow box
function showDrawPaint() {
    const slider = document.getElementById('draw3dSmooth');
    if (slider) {
        slider.value = Math.round(config.DRAW3D_SMOOTH * 100);
        document.getElementById('draw3dSmoothValue').textContent = slider.value;
    }
    const swatch = document.getElementById('draw3dColor');
    if (swatch) swatch.style.background = config.DRAW3D_RAINBOW ? '' : config.DRAW_COLOR; // '': the CSS rainbow
    const box = document.getElementById('draw3dRainbow');
    if (box) box.checked = config.DRAW3D_RAINBOW;
}

function updateDrawColor(color) {
    config.DRAW_COLOR = color;
    // a color picked for the 3D shape replaces its rainbow
    if (cameraLayerOn('draw3d')) config.DRAW3D_RAINBOW = false;
    const swatch = document.getElementById('drawColorPicker');
    swatch.value = color;
    swatch.style.backgroundColor = color;
    showDrawPaint();
    saveConfig();
}

// The camera, mirrored and filling the screen. With Remove background on it's the cut-out
// person; the plain frame shows while the model loads. Only the camera is mirrored, so
// drawing on the fluid stays aligned.
function drawCameraLayer(ctx) {
    const video = cameraState.video;
    if (!cameraState.active || !video.videoWidth) return;
    if (video.paused) video.play().catch(() => {});
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    const scale = Math.max(cw / video.videoWidth, ch / video.videoHeight);
    const w = video.videoWidth * scale, h = video.videoHeight * scale;
    const x = (cw - w) / 2, y = (ch - h) / 2;

    const seg = cameraSegmentation;
    if (seg.enabled) {
        ensureCameraSegmenter();
        if (seg.segmenter) updateCameraMask(video);
    }
    if (!seg.enabled || !seg.hasMask) {
        drawCameraImage(ctx, video, x, y, w, h);
        return;
    }

    // Person: the full-resolution frame, cut out by the upscaled (and so softened) mask
    const person = seg.person;
    if (person.canvas.width !== video.videoWidth || person.canvas.height !== video.videoHeight) {
        person.canvas.width = video.videoWidth;
        person.canvas.height = video.videoHeight;
    }
    person.ctx.globalCompositeOperation = 'copy';
    person.ctx.drawImage(video, 0, 0);
    person.ctx.globalCompositeOperation = 'destination-in';
    person.ctx.imageSmoothingEnabled = true;
    person.ctx.drawImage(seg.mask.canvas, 0, 0, person.canvas.width, person.canvas.height);
    drawCameraImage(ctx, person.canvas, x, y, w, h);
}

// Called right after the fluid or audio blob renders, while its buffer is still readable
function copyCameraBackgroundFrame(source, key) {
    const seg = cameraSegmentation;
    if (!seg[key]) seg[key] = createSegmentationCanvas();
    const frame = seg[key].canvas;
    if (frame.width !== source.width || frame.height !== source.height) {
        frame.width = source.width;
        frame.height = source.height;
    }
    seg[key].ctx.globalCompositeOperation = 'copy'; // replace, don't blend over the last frame
    seg[key].ctx.drawImage(source, 0, 0);
}

function createSegmentationCanvas() {
    const canvas = document.createElement('canvas');
    return { canvas, ctx: canvas.getContext('2d') };
}

async function loadCameraSegmenter() {
    const { FilesetResolver, ImageSegmenter } = await import(`${MEDIAPIPE_VISION_URL}/vision_bundle.mjs`);
    const fileset = await FilesetResolver.forVisionTasks(`${MEDIAPIPE_VISION_URL}/wasm`);
    const create = (delegate) => ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SELFIE_SEGMENTER_MODEL, delegate },
        // A regular canvas for WebGL, since older Safari has no WebGL on OffscreenCanvas
        canvas: document.createElement('canvas'),
        runningMode: 'VIDEO',
        outputConfidenceMasks: true,
        outputCategoryMask: false
    });

    try {
        return await create('GPU');
    } catch (gpuError) {
        console.warn('⚠️ Segmenter GPU delegate unavailable, using CPU:', gpuError);
        return await create('CPU');
    }
}

function ensureCameraSegmenter() {
    const seg = cameraSegmentation;
    if (seg.segmenter || seg.loading) return;

    seg.loading = true;
    const generation = seg.generation;
    console.log('🧍 Loading background removal model...');
    loadCameraSegmenter().then(segmenter => {
        if (generation !== seg.generation) {
            segmenter.close();
            return;
        }
        seg.segmenter = segmenter;
        console.log('✅ Background removal ready');
    }).catch(error => {
        if (generation !== seg.generation) return;
        console.error('❌ Failed to load background removal:', error);
        failCameraSegmentation();
    }).finally(() => {
        if (generation === seg.generation) seg.loading = false;
    });
}

// Turns the toggle off and keeps showing the plain camera
function failCameraSegmentation() {
    setCameraBackgroundRemoval(false, false);
    showCameraNotice('Background removal is not available on this device. Showing the normal camera.');
}

function closeCameraSegmenter() {
    const seg = cameraSegmentation;
    seg.generation++;
    seg.loading = false;
    if (seg.segmenter) {
        seg.segmenter.close();
        seg.segmenter = null;
    }
    seg.hasMask = false;
    seg.lastVideoTime = -1;
    seg.inferenceMs = 0;
    seg.inferenceRuns = 0;
    seg.skipUntil = 0;
}

function updateCameraMask(video) {
    const seg = cameraSegmentation;
    const now = performance.now();
    // Only new video frames, and none while inference is catching up (the last mask is reused)
    if (video.currentTime === seg.lastVideoTime || now < seg.skipUntil) return;
    seg.lastVideoTime = video.currentTime;

    if (!seg.input) {
        seg.input = createSegmentationCanvas();
        seg.mask = createSegmentationCanvas();
        seg.person = createSegmentationCanvas();
    }
    const scale = Math.min(1, SEGMENTATION_MAX_WIDTH / video.videoWidth);
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    if (seg.input.canvas.width !== width || seg.input.canvas.height !== height) {
        seg.input.canvas.width = seg.mask.canvas.width = width;
        seg.input.canvas.height = seg.mask.canvas.height = height;
        seg.maskImage = seg.mask.ctx.createImageData(width, height);
    }
    seg.input.ctx.drawImage(video, 0, 0, width, height);

    try {
        // With a callback, the masks are freed by MediaPipe as soon as it returns
        seg.segmenter.segmentForVideo(seg.input.canvas, now, result => {
            const mask = result.confidenceMasks && result.confidenceMasks[0];
            if (!mask) return;
            writeMaskAlpha(mask.getAsFloat32Array());
            seg.hasMask = true;
        });
    } catch (error) {
        console.error('❌ Background removal failed:', error);
        failCameraSegmentation();
        return;
    }

    // The first run compiles shaders and would skew the average, so it isn't counted
    const took = performance.now() - now;
    if (!seg.inferenceRuns++) return;
    seg.inferenceMs = seg.inferenceMs ? seg.inferenceMs * 0.9 + took * 0.1 : took;
    if (seg.inferenceMs > SEGMENTATION_FRAME_BUDGET_MS) {
        seg.skipUntil = now + Math.min(seg.inferenceMs, SEGMENTATION_MAX_SKIP_MS);
    }
}

function writeMaskAlpha(confidence) {
    const seg = cameraSegmentation;
    const data = seg.maskImage.data;
    for (let i = 0, a = 3; i < confidence.length; i++, a += 4) {
        // Smoothstep from 0.25 to 0.75 feathers the edge instead of a hard cut at 0.5
        const t = Math.min(1, Math.max(0, (confidence[i] - 0.25) * 2));
        data[a] = t * t * (3 - 2 * t) * 255;
    }
    seg.mask.ctx.putImageData(seg.maskImage, 0, 0);
}

// Non-blocking message at the bottom of the screen
function showCameraNotice(message) {
    let notice = document.getElementById('cameraNotice');
    if (!notice) {
        notice = document.createElement('div');
        notice.id = 'cameraNotice';
        notice.className = 'camera-notice';
        notice.setAttribute('role', 'status');
        document.body.appendChild(notice);
    }
    notice.textContent = message;
    notice.classList.add('visible');
    clearTimeout(notice.hideTimer);
    notice.hideTimer = setTimeout(() => notice.classList.remove('visible'), 6000);
}

// renderCameraFeed function removed - now using WebGL texture integration

function stopCamera() {
    cameraState.generation++; // discards a start that's still in progress
    cameraState.active = false;
    // Free the segmenter; it loads again on the next start if the toggle is still on
    closeCameraSegmenter();
    if (cameraState.stream) {
        cameraState.stream.getTracks().forEach(track => track.stop());
        cameraState.stream = null;
    }
    if (cameraState.video) {
        cameraState.video.srcObject = null;
        cameraState.video = null;
    }
}

async function startAudioBlob() {
    try {
        // Populate audio input devices only if not already done
        const select = document.getElementById('audioInputSelect');
        if (!select || !select.hasAttribute('data-listener-added')) {
            await populateAudioInputs();
        }
        
        // The saved microphone, or the default one if it's gone
        const deviceId = audioBlobState.selectedDeviceId;
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true });
        } catch (error) {
            if (!deviceId || error.name !== 'OverconstrainedError') throw error;
            audioBlobState.selectedDeviceId = null;
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        if (!cameraSegmentation.audioRunning) {
            // The layer was turned off while the microphone permission was pending
            stream.getTracks().forEach(track => track.stop());
            return;
        }
        audioBlobState.audioStream = stream;
        
        // Initialize Web Audio API
        audioBlobState.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        audioBlobState.analyser = audioBlobState.audioContext.createAnalyser();
        audioBlobState.microphone = audioBlobState.audioContext.createMediaStreamSource(stream);
        
        // Create audio nodes for preview control
        audioBlobState.previewGain = audioBlobState.audioContext.createGain();
        audioBlobState.previewGain.gain.value = 0; // Start muted
        
        // Create delay node for preview audio
        audioBlobState.delayNode = audioBlobState.audioContext.createDelay(10.0); // Max 10 seconds delay
        audioBlobState.delayNode.delayTime.value = (audioBlobState.delay || 0) / 1000; // Convert ms to seconds
        
        // Configure analyser
        audioBlobState.analyser.fftSize = 512;
        audioBlobState.analyser.smoothingTimeConstant = 0.8;
        
        // Initialize frequency data array
        audioBlobState.frequencyData = new Uint8Array(audioBlobState.analyser.frequencyBinCount);
        
        // Connect audio graph:
        // microphone -> analyser (for visuals)
        //           -> delayNode -> previewGain -> destination (for preview)
        audioBlobState.microphone.connect(audioBlobState.analyser);
        audioBlobState.microphone.connect(audioBlobState.delayNode);
        audioBlobState.delayNode.connect(audioBlobState.previewGain);
        audioBlobState.previewGain.connect(audioBlobState.audioContext.destination);
        
        console.log('🎵 Audio initialized:', {
            streamActive: stream.active,
            audioTracks: stream.getAudioTracks().length,
            analyzerConnected: audioBlobState.analyser !== null
        });
        
        // Only shown through the output canvas (renderAudioBlob copies each frame)
        const audioCanvas = document.getElementById('audioBlobCanvas');
        audioBlobState.canvas = audioCanvas;
        audioCanvas.style.display = 'block';
        audioCanvas.style.opacity = '0';
        resizeAudioCanvas();
        initAudioBlobGL();

        showLayerControls('audioControls', true);
        const previewButton = document.getElementById('previewAudioButton');
        if (previewButton) previewButton.style.display = 'block';
        
        // Initialize delay buffer
        audioBlobState.delayBuffer = [];
        audioBlobState.delayIndex = 0;
        
        audioBlobState.active = true;

        // The microphone sound goes into the stream too
        await integrateAudioWithStream();
                
        // Start rendering loop
        renderAudioBlob();
        
        console.log('Audio blob started successfully');
        
    } catch (error) {
        console.error('Failed to start audio blob:', error);
        if (!cameraSegmentation.audioRunning) return; // turned off meanwhile
        showCameraNotice('Could not access the microphone. Please check the permission.');
        setCameraLayerChecked('audio', false);
        setCameraLayer('audio', false);
    }
}

function stopAudioBlob() {
    audioBlobState.active = false;
    
    // Stop animation
    if (audioBlobState.animationId) {
        cancelAnimationFrame(audioBlobState.animationId);
    }
    
    // Clean up audio resources
    if (audioBlobState.microphone) {
        audioBlobState.microphone.disconnect();
    }
    if (audioBlobState.previewGain) {
        audioBlobState.previewGain.disconnect();
        audioBlobState.previewGain.gain.value = 0;
    }
    if (audioBlobState.delayNode) {
        audioBlobState.delayNode.disconnect();
    }
    
    // Hide and reset preview button
    const previewButton = document.getElementById('previewAudioButton');
    if (previewButton) {
        previewButton.style.display = 'none';
        previewButton.classList.remove('active');
    }
    if (audioBlobState.audioContext) {
        audioBlobState.audioContext.close();
    }
    if (audioBlobState.audioStream) {
        audioBlobState.audioStream.getTracks().forEach(track => track.stop());
        audioBlobState.audioStream = null;
    }
    
    // Clean up frequency data array
    audioBlobState.frequencyData = null;
    
    if (audioBlobState.canvas) audioBlobState.canvas.style.display = 'none';
    showLayerControls('audioControls', false);
    removeAudioFromStream();
    
    console.log('Audio blob stopped');
}

function resizeAudioCanvas() {
    if (!audioBlobState.canvas) return;
    
    audioBlobState.canvas.width = window.innerWidth;
    audioBlobState.canvas.height = window.innerHeight;
    
    if (audioBlobState.gl) {
        audioBlobState.gl.viewport(0, 0, audioBlobState.canvas.width, audioBlobState.canvas.height);
    }
}

function initAudioBlobGL() {
    const canvas = audioBlobState.canvas;
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    
    if (!gl) {
        console.error('WebGL not supported for audio blob');
        return;
    }
    
    audioBlobState.gl = gl;
    
    // Enable blending for transparency (the shader outputs premultiplied alpha)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    
    // Create shader program for audio blob
    const vertexShaderSource = `
        attribute vec2 a_position;
        varying vec2 v_position;
        
        void main() {
            v_position = a_position;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;
    
    const fragmentShaderSource = `
        precision mediump float;
        varying vec2 v_position;
        
        uniform float u_time;
        uniform float u_bassLevel;
        uniform float u_midLevel;
        uniform float u_trebleLevel;
        uniform vec2 u_resolution;
        uniform vec3 u_baseColor;
        uniform float u_opacity;
        uniform float u_colorful;
        uniform float u_edgeSoftness;
        uniform bool u_bloom;
        uniform bool u_sunrays;
        uniform float u_bloomIntensity;
        uniform float u_sunraysWeight;
        
        // Enhanced noise functions for organic blob shape
        float hash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
        }
        
        float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f); // Smooth interpolation
            
            float a = hash(i);
            float b = hash(i + vec2(1.0, 0.0));
            float c = hash(i + vec2(0.0, 1.0));
            float d = hash(i + vec2(1.0, 1.0));
            
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        
        float fbm(vec2 p) {
            float f = 0.0;
            float amplitude = 0.5;
            for(int i = 0; i < 6; i++) {
                f += amplitude * noise(p);
                p *= 2.0;
                amplitude *= 0.5;
            }
            return f;
        }
        
        // Turbulence function for more chaotic movement
        float turbulence(vec2 p) {
            float t = 0.0;
            float amplitude = 1.0;
            for(int i = 0; i < 4; i++) {
                t += abs(noise(p)) * amplitude;
                p *= 2.0;
                amplitude *= 0.5;
            }
            return t;
        }
        
        // Bloom effect function
        vec3 applyBloom(vec3 color, float intensity) {
            // Simple bloom approximation using glow
            float luminance = dot(color, vec3(0.299, 0.587, 0.114));
            float bloom = smoothstep(0.3, 1.0, luminance);
            vec3 bloomColor = color * bloom * intensity * 2.0;
            return color + bloomColor;
        }
        
        // Sunrays effect function
        vec3 applySunrays(vec3 color, vec2 pos, float weight) {
            vec2 center = vec2(0.0, 0.0);
            vec2 dir = normalize(pos - center);
            float dist = length(pos - center);
            
            // Create radial rays
            float rays = 0.0;
            for(int i = 0; i < 8; i++) {
                float angle = float(i) * 0.785398; // π/4
                vec2 rayDir = vec2(cos(angle), sin(angle));
                float rayAlignment = max(0.0, dot(dir, rayDir));
                float rayIntensity = pow(rayAlignment, 4.0) * exp(-dist * 2.0);
                rays += rayIntensity;
            }
            
            // Apply sunrays based on audio intensity
            float audioIntensity = (u_bassLevel + u_midLevel + u_trebleLevel) / 3.0;
            rays *= weight * audioIntensity * 0.5;
            
            return color + vec3(rays) * color;
        }
        
        void main() {
            vec2 uv = (v_position + 1.0) * 0.5;
            vec2 center = vec2(0.5, 0.5);
            vec2 pos = uv - center;
            
            // Correct for aspect ratio to make blob circular
            float aspectRatio = u_resolution.x / u_resolution.y;
            pos.x *= aspectRatio;
            
            float dist = length(pos);
            float angle = atan(pos.y, pos.x);
            
            // Enhanced audio-reactive blob parameters
            float time = u_time * 0.5;
            
            // Bass: Controls overall size and slow organic movement
            float baseSize = 0.12 + u_bassLevel * 0.35;
            float bassWave = fbm(vec2(angle * 2.0 + time * 0.8, time * 0.3)) * u_bassLevel * 0.08;
            
            // Mid frequencies: Control medium-scale organic deformation
            float midNoise1 = fbm(vec2(angle * 4.0 + time * 1.5, time * 0.7)) * u_midLevel * 0.06;
            float midNoise2 = noise(vec2(angle * 6.0 - time * 2.0, time)) * u_midLevel * 0.04;
            float midDeform = midNoise1 + midNoise2;
            
            // Treble: Creates sharp, fast-moving details and spikes
            float trebleSpikes = 0.0;
            for(int i = 0; i < 3; i++) {
                float freq = 8.0 + float(i) * 4.0;
                float speed = 3.0 + float(i) * 2.0;
                trebleSpikes += sin(angle * freq + time * speed) * u_trebleLevel * (0.02 - float(i) * 0.005);
            }
            
            // High-frequency turbulence for organic chaos
            float organicChaos = turbulence(vec2(angle * 8.0 + time * 1.2, time * 2.5)) * 0.03;
            float audioIntensity = (u_bassLevel + u_midLevel + u_trebleLevel) / 3.0;
            organicChaos *= audioIntensity;
            
            // Breathing effect based on overall audio energy
            float breathe = sin(time * 1.5) * audioIntensity * 0.02;
            
            // Combine all deformations
            float blobRadius = baseSize + bassWave + midDeform + trebleSpikes + organicChaos + breathe;
            
            // Create soft blob edge with adjustable softness
            float edge = smoothstep(blobRadius + u_edgeSoftness, blobRadius - u_edgeSoftness, dist);
            
            // Enhanced audio-reactive colors with time-based cycling control
            vec3 baseColor = u_baseColor;
            
            // Create color variations based on frequency bands
            vec3 bassColor = vec3(1.0, 0.3, 0.1) * u_bassLevel; // Warm red/orange for bass
            vec3 midColor = vec3(0.1, 1.0, 0.3) * u_midLevel;   // Green for mids
            vec3 trebleColor = vec3(0.3, 0.1, 1.0) * u_trebleLevel; // Blue for treble
            vec3 audioColor = bassColor + midColor + trebleColor;
            
            // Use base color (will be animated by JavaScript)
            vec3 finalColor = baseColor;
            
            // Create pulsing effect synchronized with audio
            float colorPulse = sin(time * 4.0) * audioIntensity * 0.3 + 0.7;
            
            // Apply final color with audio effects
            vec3 color = finalColor * colorPulse;
            color += audioColor * 0.3; // Audio-reactive colors (constant influence)
            
            // Enhanced glow effects
            float innerGlow = exp(-dist * 4.0) * 0.4 * audioIntensity;
            float outerGlow = exp(-dist * 1.5) * 0.2 * u_bassLevel;
            color += vec3(innerGlow) * (baseColor + audioColor * 0.5);
            color += vec3(outerGlow) * bassColor;
            
            // Apply bloom effect if enabled
            if (u_bloom) {
                color = applyBloom(color, u_bloomIntensity);
            }
            
            // Apply sunrays effect if enabled
            if (u_sunrays) {
                color = applySunrays(color, pos, u_sunraysWeight);
            }
            
            // No background (the layers below show), premultiplied for the canvas
            float blobAlpha = edge * u_opacity;
            gl_FragColor = vec4(color * blobAlpha, blobAlpha);
        }
    `;
    
    // Create and compile shaders
    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
    
    // Create shader program
    audioBlobState.shaderProgram = createAudioBlobProgram(gl, vertexShader, fragmentShader);
    
    // Get uniform locations
    audioBlobState.uniforms = {
        time: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_time'),
        bassLevel: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_bassLevel'),
        midLevel: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_midLevel'),
        trebleLevel: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_trebleLevel'),
        resolution: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_resolution'),
        baseColor: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_baseColor'),
        opacity: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_opacity'),
        colorful: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_colorful'),
        edgeSoftness: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_edgeSoftness'),
        bloom: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_bloom'),
        sunrays: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_sunrays'),
        bloomIntensity: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_bloomIntensity'),
        sunraysWeight: gl.getUniformLocation(audioBlobState.shaderProgram, 'u_sunraysWeight')
    };
    
    // Create vertex buffer for full-screen quad
    const positions = new Float32Array([
        -1, -1,
         1, -1,
        -1,  1,
         1,  1
    ]);
    
    audioBlobState.positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, audioBlobState.positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    
    // Get attribute location
    audioBlobState.positionAttributeLocation = gl.getAttribLocation(audioBlobState.shaderProgram, 'a_position');
}

function createShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader compilation error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    
    return shader;
}

function createAudioBlobProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program linking error:', gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        return null;
    }
    
    return program;
}

function analyzeAudio() {
    if (!audioBlobState.analyser) return;
    
    audioBlobState.analyser.getByteFrequencyData(audioBlobState.frequencyData);
    
    // Analyze frequency bands
    const bufferLength = audioBlobState.frequencyData.length;
    const bassEnd = Math.floor(bufferLength * 0.1);
    const midEnd = Math.floor(bufferLength * 0.4);
    
    // Calculate average levels for different frequency ranges
    let bassSum = 0, midSum = 0, trebleSum = 0;
    
    for (let i = 0; i < bassEnd; i++) {
        bassSum += audioBlobState.frequencyData[i];
    }
    for (let i = bassEnd; i < midEnd; i++) {
        midSum += audioBlobState.frequencyData[i];
    }
    for (let i = midEnd; i < bufferLength; i++) {
        trebleSum += audioBlobState.frequencyData[i];
    }
    
    // Normalize levels (0-1) and apply reactivity
    let bassLevel = ((bassSum / bassEnd) / 255) * audioBlobState.reactivity;
    let midLevel = ((midSum / (midEnd - bassEnd)) / 255) * audioBlobState.reactivity;
    let trebleLevel = ((trebleSum / (bufferLength - midEnd)) / 255) * audioBlobState.reactivity;
    
    // Clamp values to 0-1
    bassLevel = Math.min(1, bassLevel);
    midLevel = Math.min(1, midLevel);
    trebleLevel = Math.min(1, trebleLevel);
    
    // Apply delay if enabled
    if (audioBlobState.delay > 0 && audioBlobState.delayBuffer.length > 0) {
        // Add current values to delay buffer
        audioBlobState.delayBuffer[audioBlobState.delayIndex] = {
            bassLevel,
            midLevel,
            trebleLevel
        };
        
        // Get delayed values
        const delayedIndex = (audioBlobState.delayIndex + 1) % audioBlobState.delayBuffer.length;
        const delayed = audioBlobState.delayBuffer[delayedIndex];
        
        audioBlobState.bassLevel = delayed.bassLevel;
        audioBlobState.midLevel = delayed.midLevel;
        audioBlobState.trebleLevel = delayed.trebleLevel;
        
        // Update delay buffer index
        audioBlobState.delayIndex = (audioBlobState.delayIndex + 1) % audioBlobState.delayBuffer.length;
    } else {
        // No delay - use current values
        audioBlobState.bassLevel = bassLevel;
        audioBlobState.midLevel = midLevel;
        audioBlobState.trebleLevel = trebleLevel;
    }
}

function animateAudioBlobColor() {
    if (audioBlobState.colorful === 0.0) {
        // When colorful is 0, use the base color
        audioBlobState.color = { ...audioBlobState.baseColor };
    } else {
        // Animate color based on time and colorful slider
        const time = Date.now() * 0.001;
        const speed = audioBlobState.colorful * 6.0; // Speed multiplier (faster cycling)
        const hue = (time * speed) % (Math.PI * 2); // Full rotation every 2π/speed seconds
        
        // Generate vibrant colors using HSV-like approach
        const r = Math.sin(hue) * 0.5 + 0.5;
        const g = Math.sin(hue + (Math.PI * 2 / 3)) * 0.5 + 0.5;
        const b = Math.sin(hue + (Math.PI * 4 / 3)) * 0.5 + 0.5;
        
        audioBlobState.color = { r, g, b };
        
        // Update the color picker display
        updateColorPickerDisplay();
    }
}

function updateColorPickerDisplay() {
    const colorPicker = document.getElementById('audioBlobColorPicker');
    if (colorPicker) {
        const r = Math.round(audioBlobState.color.r * 255);
        const g = Math.round(audioBlobState.color.g * 255);
        const b = Math.round(audioBlobState.color.b * 255);
        const hexColor = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
        
        colorPicker.value = hexColor;
        colorPicker.style.backgroundColor = hexColor;
    }
}

function renderAudioBlob() {
    if (!audioBlobState.active || !audioBlobState.gl) return;
    // It only needs the output canvas's rate (30 fps with the camera)
    if (!frameDue(audioBlobState.pacing, layerFps())) {
        audioBlobState.animationId = requestAnimationFrame(renderAudioBlob);
        return;
    }
    
    const gl = audioBlobState.gl;
    
    // Animate color based on colorful slider
    animateAudioBlobColor();
    
    // Analyze audio
    analyzeAudio();
    
    // Clear canvas
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
    // Use shader program
    gl.useProgram(audioBlobState.shaderProgram);
    
    // Set uniforms
    gl.uniform1f(audioBlobState.uniforms.time, Date.now() * 0.001);
    gl.uniform1f(audioBlobState.uniforms.bassLevel, audioBlobState.bassLevel);
    gl.uniform1f(audioBlobState.uniforms.midLevel, audioBlobState.midLevel);
    gl.uniform1f(audioBlobState.uniforms.trebleLevel, audioBlobState.trebleLevel);
    gl.uniform2f(audioBlobState.uniforms.resolution, audioBlobState.canvas.width, audioBlobState.canvas.height);
    gl.uniform3f(audioBlobState.uniforms.baseColor, audioBlobState.color.r, audioBlobState.color.g, audioBlobState.color.b);
    gl.uniform1f(audioBlobState.uniforms.opacity, audioBlobState.opacity);
    gl.uniform1f(audioBlobState.uniforms.colorful, audioBlobState.colorful);
    // Map 0-1 range to shader range: 0 = sharp (0.001), 1 = soft (0.2)
    const shaderEdgeSoftness = 0.001 + (audioBlobState.edgeSoftness * 0.199);
    gl.uniform1f(audioBlobState.uniforms.edgeSoftness, shaderEdgeSoftness);
    
    // Set bloom and sunrays uniforms based on global config
    gl.uniform1i(audioBlobState.uniforms.bloom, config.BLOOM ? 1 : 0);
    gl.uniform1i(audioBlobState.uniforms.sunrays, config.SUNRAYS ? 1 : 0);
    gl.uniform1f(audioBlobState.uniforms.bloomIntensity, config.BLOOM_INTENSITY);
    gl.uniform1f(audioBlobState.uniforms.sunraysWeight, config.SUNRAYS_WEIGHT);

    
    // Set up vertex attributes
    gl.bindBuffer(gl.ARRAY_BUFFER, audioBlobState.positionBuffer);
    gl.enableVertexAttribArray(audioBlobState.positionAttributeLocation);
    gl.vertexAttribPointer(audioBlobState.positionAttributeLocation, 2, gl.FLOAT, false, 0, 0);
    
    // Draw
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Copy the frame now: the WebGL buffer is cleared once it's displayed
    copyCameraBackgroundFrame(audioBlobState.canvas, 'audioFrame');
    
    // Continue animation
    audioBlobState.animationId = requestAnimationFrame(renderAudioBlob);
}

// The output canvas resizes itself (initLayerOutput)
window.addEventListener('resize', () => {
    if (audioBlobState.active) resizeAudioCanvas();
});

// Audio input device management
async function populateAudioInputs() {
    try {
        // Request permissions first on iOS
        if (navigator.userAgent.match(/iPad|iPhone|iPod/)) {
            await navigator.mediaDevices.getUserMedia({ audio: true });
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter(device => device.kind === 'audioinput');
        
        const select = document.getElementById('audioInputSelect');
        if (!select) return;
        
        // Store current selection to preserve it
        const currentSelection = select.value;
        
        // Group devices by type
        const deviceGroups = {
            default: [{ id: '', label: 'Default Microphone', icon: '🎤' }],
            builtin: [],
            usb: [],
            other: []
        };

        // Categorize devices
        audioInputs.forEach(device => {
            const label = device.label || `Microphone ${device.deviceId.slice(0, 8)}`;
            const deviceInfo = {
                id: device.deviceId,
                label: label,
                icon: '🎤'
            };

            // Categorize based on label (case-insensitive)
            const lowerLabel = label.toLowerCase();
            if (lowerLabel.includes('usb') || lowerLabel.includes('external')) {
                deviceInfo.icon = '🔌';
                deviceGroups.usb.push(deviceInfo);
            } else if (lowerLabel.includes('built') || lowerLabel.includes('internal') || 
                      lowerLabel.includes('macbook') || lowerLabel.includes('iphone') || 
                      lowerLabel.includes('ipad')) {
                deviceInfo.icon = '💻';
                deviceGroups.builtin.push(deviceInfo);
            } else {
                deviceGroups.other.push(deviceInfo);
            }
        });

        // Clear and rebuild select element
        select.innerHTML = '';

        // Add devices by group
        const addDeviceGroup = (devices, groupLabel) => {
            if (devices.length > 0) {
                const group = document.createElement('optgroup');
                group.label = groupLabel;
                devices.forEach(device => {
            const option = document.createElement('option');
                    option.value = device.id;
                    option.textContent = `${device.icon} ${device.label}`;
                    group.appendChild(option);
                });
                select.appendChild(group);
            }
        };

        // Add groups in specific order
        addDeviceGroup(deviceGroups.default, 'System Default');
        addDeviceGroup(deviceGroups.builtin, 'Built-in Devices');
        addDeviceGroup(deviceGroups.usb, 'USB Devices');
        addDeviceGroup(deviceGroups.other, 'Other Devices');
        
        // Restore previous selection if it still exists
        if (audioBlobState.selectedDeviceId) {
            select.value = audioBlobState.selectedDeviceId;
        } else if (currentSelection) {
            select.value = currentSelection;
        }
        
        // Only add event listeners once
        if (!select.hasAttribute('data-listener-added')) {
            select.addEventListener('change', switchAudioDevice);
            
            // Add device change monitoring
            navigator.mediaDevices.addEventListener('devicechange', async () => {
                await populateAudioInputs();
                console.log('🔄 Audio devices updated');
            });
            
            select.setAttribute('data-listener-added', 'true');
        }
        
    } catch (error) {
        console.warn('Could not enumerate audio devices:', error);
        // Show user-friendly error message
        const errorMessage = error.name === 'NotAllowedError' 
            ? 'Please allow microphone access to use audio features.'
            : 'Could not access audio devices. Please check your browser settings.';
        alert(errorMessage);
    }
}

// Separate function to handle device switching without full restart
async function switchAudioDevice(e) {
    const newDeviceId = e.target.value || null;
    config.AUDIO_DEVICE_ID = newDeviceId; // remembered for the next visit
    saveConfig();
    
    if (!audioBlobState.active) {
        // Just store the selection if not active
        audioBlobState.selectedDeviceId = newDeviceId;
        return;
    }
    
    try {
        // Store current state
        const wasActive = audioBlobState.active;
        audioBlobState.selectedDeviceId = newDeviceId;
        
        // Get new audio stream with selected device
        const constraints = {
            audio: newDeviceId ? { deviceId: { exact: newDeviceId } } : true
        };
        
        const newStream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // Clean up old audio stream
        if (audioBlobState.audioStream) {
            audioBlobState.audioStream.getTracks().forEach(track => track.stop());
        }
        
        // Store current preview state before cleanup
        const wasPreviewOn = audioBlobState.previewGain && audioBlobState.previewGain.gain.value > 0;
        
        // Clean up old audio context connections
        if (audioBlobState.microphone) {
            audioBlobState.microphone.disconnect();
        }
        if (audioBlobState.previewGain) {
            audioBlobState.previewGain.disconnect();
        }
        
        // Update with new stream
        audioBlobState.audioStream = newStream;
        audioBlobState.microphone = audioBlobState.audioContext.createMediaStreamSource(newStream);
        
        // Reconnect audio graph
        audioBlobState.microphone.connect(audioBlobState.analyser);
        audioBlobState.microphone.connect(audioBlobState.delayNode);
        audioBlobState.delayNode.connect(audioBlobState.previewGain);
        audioBlobState.previewGain.connect(audioBlobState.audioContext.destination);
        
        // Restore preview state if it was on
        if (wasPreviewOn) {
            audioBlobState.previewGain.gain.value = 1;
            const previewButton = document.getElementById('previewAudioButton');
            if (previewButton) {
                previewButton.textContent = '🔇 Stop Preview';
                previewButton.classList.add('streaming');
            }
        }
        
        console.log('🔄 Audio device switch complete:', {
            deviceId: newDeviceId || 'default',
            streamActive: newStream.active,
            audioTracks: newStream.getAudioTracks().length,
            previewState: wasPreviewOn ? 'restored' : 'muted',
            connections: {
                microphone: true,
                analyser: true,
                previewGain: true,
                destination: true
            }
        });
        
        // Update streaming if active
        await integrateAudioWithStream();
        
        console.log(`✅ Switched to audio device: ${newDeviceId || 'default'}`);
        
    } catch (error) {
        console.error('Failed to switch audio device:', error);
        
        // Handle specific error cases
        let errorMessage = 'Failed to switch audio device.';
        let shouldRestart = false;
        
        if (error.name === 'NotAllowedError') {
            errorMessage = 'Microphone access was denied. Please allow access in your browser settings.';
        } else if (error.name === 'NotFoundError') {
            errorMessage = 'The selected audio device is no longer available.';
            shouldRestart = true;
        } else if (error.name === 'NotReadableError') {
            errorMessage = 'Cannot access the audio device. It might be in use by another application.';
            shouldRestart = true;
        }
        
        // Special handling for iOS/iPadOS
        if (navigator.userAgent.match(/iPad|iPhone|iPod/)) {
            errorMessage += ' On iOS, you may need to reload the page to switch audio devices.';
            shouldRestart = true;
        }
        
        // Alert user about the error
        alert(errorMessage);
        
        if (shouldRestart) {
            console.log('🔄 Attempting to restart audio with default device...');
            
            // Stop current audio
            await stopAudioBlob();
            
            // Clear device selection
            audioBlobState.selectedDeviceId = null;
            e.target.value = '';
            
            try {
                // Restart with default device
                await startAudioBlob();
                console.log('✅ Successfully restarted audio with default device');
            } catch (restartError) {
                console.error('Failed to restart audio:', restartError);
                alert('Could not restart audio. Please refresh the page and try again.');
            }
        } else {
            // Just revert selection if no restart needed
        e.target.value = audioBlobState.selectedDeviceId || '';
        }
        
        // Refresh device list
        await populateAudioInputs();
    }
}

// Audio preview functionality
function toggleAudioPreview() {
    if (!audioBlobState.previewGain) return;
    
    const button = document.getElementById('previewAudioButton');
    const isPreviewOn = audioBlobState.previewGain.gain.value > 0;
    
    if (isPreviewOn) {
        // Turn off preview
        audioBlobState.previewGain.gain.value = 0;
        button.classList.remove('active');
    } else {
        // Turn on preview
        audioBlobState.previewGain.gain.value = 1;
        button.classList.add('active');
    }
}

// Audio streaming integration
async function integrateAudioWithStream() {
    if (!streamState.isStreaming || !audioBlobState.audioStream) return;
    
    try {
        // Get current video tracks from canvas stream
        const videoTracks = streamState.mediaStream.getVideoTracks();
        
                 // Get raw audio tracks from the microphone stream
        const audioTracks = audioBlobState.audioStream.getAudioTracks();
        
        if (audioTracks.length > 0) {
            // Create new stream with both video and audio
            const combinedStream = new MediaStream([...videoTracks, ...audioTracks]);
            
            // Update WebRTC connection with new stream
            if (streamState.peerConnection) {
                // Remove old audio tracks
                const senders = streamState.peerConnection.getSenders();
                senders.forEach(sender => {
                    if (sender.track && sender.track.kind === 'audio') {
                        streamState.peerConnection.removeTrack(sender);
                    }
                });
                
                // Add new audio track
                audioTracks.forEach(track => {
                    streamState.peerConnection.addTrack(track, combinedStream);
                });
                
                console.log('✅ Audio integrated with stream');
            }
        }
    } catch (error) {
        console.warn('Failed to integrate audio with stream:', error);
    }
}

function removeAudioFromStream() {
    if (!streamState.peerConnection) return;
    
    try {
        // Remove audio tracks from WebRTC connection
        const senders = streamState.peerConnection.getSenders();
        senders.forEach(sender => {
            if (sender.track && sender.track.kind === 'audio') {
                streamState.peerConnection.removeTrack(sender);
            }
        });
        
        console.log('✅ Audio removed from stream');
    } catch (error) {
        console.warn('Failed to remove audio from stream:', error);
    }
}

// Square stream input
// The AI processes a square, so the stream gets the square around the stream frame
// (side = the frame's longer side, same center) instead of the whole screen. The
// overlay crops that square back to the frame (object-fit: cover), so every output
// pixel lands on the background pixel it was made from, at any frame aspect ratio.

function getStreamInputStream(sourceCanvas) {
    ensureStreamInputCanvas();
    streamInput.source = sourceCanvas;
    renderStreamInput();
    startStreamInputLoop();
    return streamInput.canvas.captureStream(30);
}

// The input square matches the output resolution, so the AI gets full detail
function ensureStreamInputCanvas() {
    if (!streamInput.canvas) {
        streamInput.canvas = document.createElement('canvas');
        streamInput.ctx = streamInput.canvas.getContext('2d');
    }
    const size = getStreamResolution();
    if (streamInput.canvas.width !== size) {
        streamInput.canvas.width = size;
        streamInput.canvas.height = size;
    }
}

// The input is kept up to date while streaming, and in debug mode for the preview
function isStreamInputActive() {
    return !!streamState.mediaStream || config.DEBUG_MODE;
}

function startStreamInputLoop() {
    if (!streamInput.loopId) streamInput.loopId = requestAnimationFrame(streamInputLoop);
}

// 2D sources (media, camera) are copied here. The WebGL fluid and audio blob canvases are
// copied right after they render (update(), renderAudioBlob()), since their buffers are
// cleared once displayed.
function streamInputLoop() {
    if (!isStreamInputActive()) {
        streamInput.loopId = null;
        return;
    }
    // The fluid canvas pushes its frames itself (update), right after drawing them
    if (streamInput.source !== canvas && frameDue(streamInput.pacing, CAMERA_FPS)) renderStreamInput();
    streamInput.loopId = requestAnimationFrame(streamInputLoop);
}

// Debug preview (top right): what the stream sends, with the part the frame shows outlined
function updateStreamInputPreview() {
    const preview = document.getElementById('streamInputPreview');
    if (!preview) return;
    preview.classList.toggle('visible', config.DEBUG_MODE);
    if (!config.DEBUG_MODE) return;

    ensureStreamInputCanvas();
    if (!streamState.mediaStream) streamInput.source = getStreamingCanvas();
    renderStreamInput();
    startStreamInputLoop();
}

function drawStreamInputPreview() {
    const previewCanvas = document.getElementById('streamInputPreviewCanvas');
    if (!previewCanvas) return;
    const ctx = previewCanvas.getContext('2d');
    const size = previewCanvas.width;
    ctx.drawImage(streamInput.canvas, 0, 0, size, size);

    const frame = getOverlayScreenRect();
    const side = Math.max(frame.w, frame.h);
    const w = frame.w / side * size;
    const h = frame.h / side * size;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    ctx.strokeRect((size - w) / 2 + 0.5, (size - h) / 2 + 0.5, w - 1, h - 1);
    ctx.restore();
}

// The stream frame in screen pixels, matching .stream-overlay's default when unedited
function getOverlayScreenRect() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (overlayLayout?.fullscreen) {
        return { cx: W / 2, cy: H / 2, w: W, h: H };
    }
    if (overlayLayout) {
        return { cx: overlayLayout.x * W, cy: overlayLayout.y * H, w: overlayLayout.w * H, h: overlayLayout.h * H };
    }
    const side = H - 40;
    return { cx: W / 2, cy: 20 + side / 2, w: side, h: side };
}

function renderStreamInput() {
    const src = streamInput.source;
    if (!src || !src.width || !src.height || !streamInput.ctx) return;

    const frame = getOverlayScreenRect();
    const side = Math.max(frame.w, frame.h);
    const left = frame.cx - side / 2;
    const top = frame.cy - side / 2;

    // Screen pixels -> source canvas pixels (canvases may render at another resolution)
    const box = src.getBoundingClientRect();
    const view = box.width > 0 ? box : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const kx = src.width / view.width;
    const ky = src.height / view.height;

    drawEdgeExtended(streamInput.ctx, src,
        (left - view.left) * kx, (top - view.top) * ky, side * kx, side * ky, streamInput.canvas.width);

    if (config.DEBUG_MODE) drawStreamInputPreview();
}

// Draws the source region into a size x size square. Parts outside the source repeat
// its edge pixels, so ControlNets see no hard border next to the visible area.
function drawEdgeExtended(ctx, src, sx, sy, sw, sh, size) {
    const bands = (start, length, limit) => {
        const k = size / length;
        const end = start + length;
        const a = Math.max(start, 0);
        const b = Math.min(end, limit);
        if (b <= a) return [{ s: end <= 0 ? 0 : limit - 1, sLen: 1, d: 0, dLen: size }];

        const out = [];
        if (start < 0) out.push({ s: 0, sLen: 1, d: 0, dLen: (a - start) * k });
        out.push({ s: a, sLen: b - a, d: (a - start) * k, dLen: (b - a) * k });
        if (end > limit) out.push({ s: limit - 1, sLen: 1, d: (b - start) * k, dLen: (end - b) * k });
        return out;
    };

    const cols = bands(sx, sw, src.width);
    const rows = bands(sy, sh, src.height);
    rows.forEach(r => cols.forEach(c => {
        ctx.drawImage(src, c.s, r.s, c.sLen, r.sLen, c.d, r.d, c.dLen, r.dLen);
    }));
}

// What's streamed: the output canvas, or the fluid canvas while it's shown directly
function getStreamingCanvas() {
    return layerOutput.direct ? canvas : layerOutput.canvas;
}

function switchStreamingCanvas() {
    // Switch whenever the stream input is in use: while streaming, also while the stream is
    // still connecting (it captures from the start), and in debug mode for the preview
    if (!isStreamInputActive()) return;
    // The stream always sends the square input canvas; only its source changes
    streamInput.source = getStreamingCanvas();
}

// Audio control handlers
function updateAudioReactivity(value, updateInput = true) {
    audioBlobState.reactivity = value;
    if (updateInput) {
        document.getElementById('audioReactivityValue').value = value.toFixed(1);
    }
}

function updateAudioDelay(value, updateInput = true) {
    // Store delay value in ms
    audioBlobState.delay = Math.round(value);
    
    // Update input field if this update came from the slider
    if (updateInput) {
        document.getElementById('audioDelayValue').value = audioBlobState.delay;
    }
    
    // Update audio delay node if it exists
    if (audioBlobState.delayNode) {
        audioBlobState.delayNode.delayTime.value = audioBlobState.delay / 1000; // Convert ms to seconds
        console.log(`🕒 Audio delay updated: ${audioBlobState.delay}ms`);
    }
    
    // Update slider fill - cap at 100% for values over 500
    const percentage = Math.min(100, (audioBlobState.delay / 500) * 100);
    document.getElementById('audioDelayFill').style.width = `${percentage}%`;
}


// Initialize numeric input fields
function initializeNumericInput(id, min, max, updateFn, precision = 1) {
    const input = document.getElementById(id);
    if (!input) return;
    
    // Extract slider name from id (remove 'Value' suffix)
    const sliderName = id.replace('Value', '');
    
    function updateSliderFromInput(value, targetSlider = null) {
        const actualSlider = targetSlider || sliderName;
        
        // For denoise inputs, just update the slider position and call the update function
        if (actualSlider.startsWith('denoise')) {
            // Calculate percentage for slider
            const range = max - min;
            const percentage = range !== 0 ? ((value - min) / range) * 100 : 0;
            
            // Update slider fill directly
            const fill = document.getElementById(`${actualSlider}Fill`);
            if (fill) {
                const displayPercentage = SLIDER_HANDLE_PADDING * 100 + ((percentage / 100) * (100 - 2 * SLIDER_HANDLE_PADDING * 100));
                fill.style.width = displayPercentage + '%';
            }
            
            // Call the update function only if it's the original slider
            if (!targetSlider && updateFn) {
                updateFn(value, false);
            }
        } else if (actualSlider === 'audioDelay') {
            // Special handling for audio delay - unlimited range but slider caps at 500
            const sliderMax = 500;
            const percentage = Math.min(100, (value / sliderMax) * 100);
            
            // Update slider fill directly
            const fill = document.getElementById(`${actualSlider}Fill`);
            if (fill) {
                const displayPercentage = SLIDER_HANDLE_PADDING * 100 + ((percentage / 100) * (100 - 2 * SLIDER_HANDLE_PADDING * 100));
                fill.style.width = displayPercentage + '%';
            }
            
            // Call the update function only if it's the original slider
            if (!targetSlider && updateFn) {
                updateFn(value, false);
            }
        } else {
            // For other inputs, use the regular slider update
            const range = max - min;
            const percentage = range !== 0 ? ((value - min) / range) * 100 : 0;
            
            updateSliderValue(actualSlider, percentage / 100, false, false);
            
            if (!targetSlider && updateFn) {
                updateFn(value, false);
            }
        }
    }
    
    input.addEventListener('input', (e) => {
        // Allow any input while typing
        let value = e.target.value;
        
        // Only validate that we have at most one decimal point
        const parts = value.split('.');
        if (parts.length > 2) {
            value = parts[0] + '.' + parts.slice(1).join('');
            e.target.value = value;
        }
    });
    
    function applyValue(e) {
        const rawValue = e.target.value.trim();
        
        // Handle empty or invalid input
        if (rawValue === '' || rawValue === '.' || rawValue === '-' || isNaN(parseFloat(rawValue))) {
            const defaultValue = min < 0 ? min : 0;
            e.target.value = defaultValue.toFixed(precision);
            updateSliderFromInput(defaultValue);
            applyDenoiseRules(sliderName, defaultValue);
            return;
        }
        
        // Parse and validate value
        let value = parseFloat(rawValue);
        
        // Clamp value if min/max provided
        if (min !== undefined) value = Math.max(min, value);
        if (max !== undefined) value = Math.min(max, value);
        
        // Format value based on precision
        value = parseFloat(value.toFixed(precision));
        
        // Update the input with the cleaned value
        e.target.value = value.toFixed(precision);
        
        // Update slider and state
        updateSliderFromInput(value);
        
        // Apply denoise rules if this is a denoise input
        applyDenoiseRules(sliderName, value);
    }
    
    function applyDenoiseRules(changedSlider, value) {
        if (!changedSlider.startsWith('denoise')) return;
        
        // Update the config value first
        if (changedSlider === 'denoiseX') config.DENOISE_X = value;
        else if (changedSlider === 'denoiseY') config.DENOISE_Y = value;
        else if (changedSlider === 'denoiseZ') config.DENOISE_Z = value;
        
        const x = config.DENOISE_X;
        const y = config.DENOISE_Y;
        const z = config.DENOISE_Z;
        
        if (changedSlider === 'denoiseX' || changedSlider === 'denoiseY') {
            // Z should sync to max(X, Y)
            const newZ = Math.max(x, y);
            if (newZ !== z) {
                config.DENOISE_Z = newZ;
                const zInput = document.getElementById('denoiseZValue');
                if (zInput) {
                    zInput.value = newZ.toFixed(0);
                    updateSliderFromInput(newZ, 'denoiseZ');
                }
            }
        } else if (changedSlider === 'denoiseZ') {
            // X and Y should not exceed Z
            let updated = false;
            if (x > z) {
                config.DENOISE_X = z;
                const xInput = document.getElementById('denoiseXValue');
                if (xInput) {
                    xInput.value = z.toFixed(0);
                    updateSliderFromInput(z, 'denoiseX');
                }
                updated = true;
            }
            if (y > z) {
                config.DENOISE_Y = z;
                const yInput = document.getElementById('denoiseYValue');
                if (yInput) {
                    yInput.value = z.toFixed(0);
                    updateSliderFromInput(z, 'denoiseY');
                }
                updated = true;
            }
        }
        
        // Save config after all updates
        saveConfig();
    }
    
    // Apply value on blur or when Enter is pressed
    input.addEventListener('blur', applyValue);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.target.blur(); // This will trigger the blur event
        }
    });
}

// Initialize all input fields when page loads
document.addEventListener('DOMContentLoaded', () => {
    // Create a map of all numeric inputs with their configurations
    const inputConfigs = {
        // Audio controls
        audioDelay: { min: 0, max: undefined, updateFn: updateAudioDelay, precision: 0 },
        audioReactivity: { min: 0.1, max: 3.0, updateFn: updateAudioReactivity, precision: 1 },
        audioOpacity: { min: 0, max: 1, updateFn: updateAudioOpacity, precision: 2 },
        audioColorful: { min: 0, max: 1, updateFn: updateAudioColorful, precision: 1 },
        audioEdgeSoftness: { min: 0, max: 1, updateFn: updateAudioEdgeSoftness, precision: 2 },
        
        // Animation controls
        animationInterval: { min: 0, max: 1, updateFn: (v) => updateSliderValue('animationInterval', v/1, false, false), precision: 2 },
        chaos: { min: 0, max: 1, updateFn: (v) => updateSliderValue('chaos', v/1, false, false), precision: 2 },
        breathing: { min: 0, max: 1, updateFn: (v) => updateSliderValue('breathing', v/1, false, false), precision: 2 },
        colorLife: { min: 0, max: 1, updateFn: (v) => updateSliderValue('colorLife', v/1, false, false), precision: 2 },
        
        // Fluid simulation controls
        density: { min: 0, max: 4, updateFn: (v) => updateSliderValue('density', v/4, false, false), precision: 2 },
        velocity: { min: 0, max: 4, updateFn: (v) => updateSliderValue('velocity', v/4, false, false), precision: 2 },
        pressure: { min: 0, max: 1, updateFn: (v) => updateSliderValue('pressure', v/1, false, false), precision: 2 },
        vorticity: { min: 0, max: 50, updateFn: (v) => updateSliderValue('vorticity', v/50, false, false), precision: 0 },
        splat: { min: 0.01, max: 1, updateFn: (v) => updateSliderValue('splat', (v-0.01)/0.99, false, false), precision: 2 },
        
        // Visual effects
        bloomIntensity: { min: 0.1, max: 2, updateFn: (v) => updateSliderValue('bloomIntensity', (v-0.1)/1.9, false, false), precision: 2 },
        sunray: { min: 0.3, max: 1, updateFn: (v) => updateSliderValue('sunray', (v-0.3)/0.7, false, false), precision: 2 },
        backgroundImageScale: { min: 0.1, max: 5, updateFn: (v) => updateSliderValue('backgroundImageScale', (v-0.1)/4.9, false, false), precision: 2 },
        
        // Media controls
        mediaScale: { min: 0.1, max: 2.0, updateFn: (v) => updateSliderValue('mediaScale', (v-0.1)/1.9, false, false), precision: 2 },
        videoInputScale: { min: 0.1, max: 2.0, updateFn: (v) => updateSliderValue('videoInputScale', (v-0.1)/1.9, false, false), precision: 2 },
        
        // Fluid background controls
        fluidMediaScale: { min: 0.1, max: 2.0, updateFn: updateFluidMediaScale, precision: 2 },
        fluidCameraScale: { min: 0.1, max: 2.0, updateFn: updateFluidCameraScale, precision: 2 },
        
        // Style Transfer
        styleStrength: { min: 0, max: 1, updateFn: (v) => updateSliderValue('styleStrength', v/1, false, false), precision: 2 },
        
        // ControlNet weights
        controlnetPose: { min: 0, max: 1, updateFn: (v) => updateSliderValue('controlnetPose', v/1, false, false), precision: 2 },
        controlnetHed: { min: 0, max: 1, updateFn: (v) => updateSliderValue('controlnetHed', v/1, false, false), precision: 2 },
        controlnetCanny: { min: 0, max: 1, updateFn: (v) => updateSliderValue('controlnetCanny', v/1, false, false), precision: 2 },
        controlnetDepth: { min: 0, max: 1, updateFn: (v) => updateSliderValue('controlnetDepth', v/1, false, false), precision: 2 },
        controlnetColor: { min: 0, max: 1, updateFn: (v) => updateSliderValue('controlnetColor', v/1, false, false), precision: 2 },
        
        // Denoise XYZ - simple direct config updates
        denoiseX: { min: 1, max: 45, updateFn: (v) => { config.DENOISE_X = v; saveConfig(); }, precision: 0 },
        denoiseY: { min: 1, max: 45, updateFn: (v) => { config.DENOISE_Y = v; saveConfig(); }, precision: 0 },
        denoiseZ: { min: 1, max: 45, updateFn: (v) => { config.DENOISE_Z = v; saveConfig(); }, precision: 0 },
        
        // Generation parameters
        inferenceSteps: { min: 1, max: 150, updateFn: (v) => updateSliderValue('inferenceSteps', (v-1)/149, false, false), precision: 0 },
        seed: { min: -1, max: 2147483647, updateFn: (v) => updateSliderValue('seed', (v+1)/2147483648, false, false), precision: 0 },
        guidanceScale: { min: 1, max: 20, updateFn: (v) => updateSliderValue('guidanceScale', (v-1)/19, false, false), precision: 1 },
        delta: { min: 0, max: 1, updateFn: (v) => updateSliderValue('delta', v/1, false, false), precision: 2 },
        styleStrength: { min: 0, max: 1, updateFn: (v) => { config.STYLE_STRENGTH = v; updateSliderValue('styleStrength', v/1, false, false); saveConfig(); }, precision: 2 }
    };
    
    // Initialize all inputs
    Object.entries(inputConfigs).forEach(([name, config]) => {
        initializeNumericInput(
            `${name}Value`,
            config.min,
            config.max,
            config.updateFn,
            config.precision
        );
    });
});

function updateAudioOpacity(value, updateInput = true) {
    audioBlobState.opacity = value;
    if (updateInput) {
        document.getElementById('audioOpacityValue').value = value.toFixed(2);
    }
}

function updateStreamOpacity(value, updateInput = true) {
    const video = document.getElementById('streamOverlayVideo');
    if (video) {
        video.style.opacity = value;
    }
    const upscaled = document.getElementById('streamOverlayFsr');
    if (upscaled) {
        upscaled.style.opacity = value;
    }
    if (updateInput) {
        document.getElementById('streamOpacityValue').value = value.toFixed(2);
    }
}

function updateAudioColorful(value, updateInput = true) {
    audioBlobState.colorful = value;
    if (updateInput) {
        document.getElementById('audioColorfulValue').value = value.toFixed(1);
    }
}

function updateAudioEdgeSoftness(value, updateInput = true) {
    audioBlobState.edgeSoftness = value;
    if (updateInput) {
        document.getElementById('audioEdgeSoftnessValue').value = value.toFixed(2);
    }
}

function updateMediaScale(value, updateInput = true) {
    config.MEDIA_SCALE = value;
    if (updateInput) {
        const inputElement = document.getElementById('mediaScaleValue');
        if (inputElement) {
            inputElement.value = value.toFixed(2);
        }
    }
    console.log(`🎬 Media scale updated: ${value.toFixed(2)}`);
}

function updateFluidMediaScale(value, updateInput = true) {
    fluidBackgroundMedia.scale = value;
    config.FLUID_MEDIA_SCALE = value;
    if (updateInput) {
        const inputElement = document.getElementById('fluidMediaScaleValue');
        if (inputElement) {
            inputElement.value = value.toFixed(2);
        }
    }
    console.log(`🖼️ Fluid media scale updated: ${value.toFixed(2)}`);
}

function updateFluidCameraScale(value, updateInput = true) {
    fluidBackgroundCamera.scale = value;
    config.FLUID_CAMERA_SCALE = value;
    if (updateInput) {
        const inputElement = document.getElementById('fluidCameraScaleValue');
        if (inputElement) {
            inputElement.value = value.toFixed(2);
        }
    }
    console.log(`📷 Fluid camera scale updated: ${value.toFixed(2)}`);
}

function updateAudioBlobColor(color, save = true) {
    // Parse hex color to RGB
    const hex = color.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16) / 255;
    const g = parseInt(hex.substr(2, 2), 16) / 255;
    const b = parseInt(hex.substr(4, 2), 16) / 255;
    
    // Update both current color and base color
    const newColor = { r, g, b };
    audioBlobState.color = newColor;
    audioBlobState.baseColor = { ...newColor }; // Store as new base color
    if (save) {
        config.AUDIO_BLOB_COLOR = color;
        saveConfig();
    }
}

// Add parameter change listeners with debouncing
function initializeStreamParameterListeners() {
    const promptInput = document.getElementById('promptInput');
    const negativePromptInput = document.getElementById('negativePromptInput');
    
    // Debounce function to prevent excessive API calls
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
    
    // Create debounced version of updateStreamParameters
    const debouncedUpdate = debounce(updateStreamParameters, 500);
    
    if (promptInput) {
        // Use debounced input for real-time feel, but not overwhelming
        promptInput.addEventListener('input', debouncedUpdate);
        // Also update on blur/enter for immediate response
        promptInput.addEventListener('blur', updateStreamParameters);
        promptInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                updateStreamParameters();
            }
        });
    }
    
    if (negativePromptInput) {
        negativePromptInput.addEventListener('input', debouncedUpdate);
        negativePromptInput.addEventListener('blur', updateStreamParameters);
        negativePromptInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                updateStreamParameters();
            }
        });
    }
}

// Override the existing updateSliderValue to trigger parameter updates
const originalUpdateSliderValue = updateSliderValue;

// Create a debounced version for slider updates
let sliderUpdateTimeout;
function debouncedSliderParameterUpdate() {
    clearTimeout(sliderUpdateTimeout);
    sliderUpdateTimeout = setTimeout(updateStreamParameters, 200);
}

// Create a global debounced version for parameter updates
let parameterUpdateTimeout;
function debouncedParameterUpdate() {
    clearTimeout(parameterUpdateTimeout);
    parameterUpdateTimeout = setTimeout(updateStreamParameters, 300);
}

updateSliderValue = function(sliderName, percentage, skipSave = false) {
    // Pass skipSave through, or syncing sliders on load saves defaults over the stored config
    originalUpdateSliderValue(sliderName, percentage, skipSave);
    
    // Handle denoise slider synchronization
    if (['denoiseX', 'denoiseY', 'denoiseZ'].includes(sliderName)) {
        syncDenoiseSliders(sliderName, true);
    }
    
    // Trigger parameter update for StreamDiffusion sliders with debouncing
    if (['denoiseX', 'denoiseY', 'denoiseZ', 'inferenceSteps', 'seed', 'controlnetPose', 'controlnetHed', 'controlnetCanny', 'controlnetDepth', 'controlnetColor', 'guidanceScale', 'delta'].includes(sliderName)) {
        debouncedSliderParameterUpdate();
    }
};



function syncDenoiseSliders(changedSlider, fromSlider = true) {
    // Skip sync if not from slider interaction
    if (!fromSlider) return;

    const x = config.DENOISE_X;
    const y = config.DENOISE_Y;
    const z = config.DENOISE_Z;
    
    if (changedSlider === 'denoiseX' || changedSlider === 'denoiseY') {
        // Z should sync to max(X, Y)
        const newZ = Math.max(x, y);
        if (newZ !== z) {
            config.DENOISE_Z = newZ;
            updateSliderPosition('denoiseZ');
        }
    } else if (changedSlider === 'denoiseZ') {
        // If Z goes below X or Y, they should follow Z down
        let updated = false;
        if (z < x) {
            config.DENOISE_X = z;
            updateSliderPosition('denoiseX');
            updated = true;
        }
        if (z < y) {
            config.DENOISE_Y = z;
            updateSliderPosition('denoiseY');
            updated = true;
        }
    }
}

function updateSliderPosition(sliderName) {
    const sliderMap = {
        'denoiseX': { prop: 'DENOISE_X', min: 0, max: 45 },
        'denoiseY': { prop: 'DENOISE_Y', min: 0, max: 45 },
        'denoiseZ': { prop: 'DENOISE_Z', min: 0, max: 45 }
    };
    
    const slider = sliderMap[sliderName];
    if (!slider) return;
    
    const percentage = (config[slider.prop] - slider.min) / (slider.max - slider.min);
    const fill = document.getElementById(sliderName + 'Fill');
    const valueDisplay = document.getElementById(sliderName + 'Value');
    
    if (fill) fill.style.width = (percentage * 100) + '%';
    if (valueDisplay) valueDisplay.textContent = Math.round(config[slider.prop]);
}

// Local Storage Management
const STORAGE_PREFIX = 'fluidSim_';
const STORAGE_KEYS = {
    CONFIG: STORAGE_PREFIX + 'config',
    PROMPTS: STORAGE_PREFIX + 'prompts',
    TELEGRAM_SETTINGS: STORAGE_PREFIX + 'telegramSettings',
    TELEGRAM_TOKEN: STORAGE_PREFIX + 'telegramToken',
    TELEGRAM_TOKEN_CONSENT: STORAGE_PREFIX + 'telegramTokenConsent',
    STYLE_IMAGE: STORAGE_PREFIX + 'styleImage',
    OVERLAY_LAYOUT: STORAGE_PREFIX + 'overlayLayout',
    CAMERA_LAYERS: STORAGE_PREFIX + 'cameraLayers',
    CAMERA_CHOICE: STORAGE_PREFIX + 'cameraChoice',  // 'yes' / 'no', asked once on the first start
    REMOTE_CONTROL: STORAGE_PREFIX + 'remoteControl', // true = connect to the local helper app (Telegram / TouchOSC)
    REMOTE_CHOICE: STORAGE_PREFIX + 'remoteChoice',   // legacy 'yes' from the old popup; counts as on
    POD_SESSION: STORAGE_PREFIX + 'podSession'       // this browser's id at api/runpod.php
};

// Left over from the Daydream backend (including a visitor's own Daydream API key): remove
['apiKey', 'apiKeyConsent', 'streamState', 'welcomeSkipped'].forEach(key => {
    try { localStorage.removeItem(STORAGE_PREFIX + key); } catch (error) { /* storage blocked */ }
});

function isLocalStorageAvailable() {
    try {
        const test = 'test';
        localStorage.setItem(test, test);
        localStorage.removeItem(test);
        return true;
    } catch (e) {
        return false;
    }
}

function saveToLocalStorage(key, value) {
    if (!isLocalStorageAvailable()) return false;
    
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (e) {
        console.warn('Failed to save to localStorage:', e);
        return false;
    }
}

function loadFromLocalStorage(key, defaultValue = null) {
    if (!isLocalStorageAvailable()) return defaultValue;
    
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
    } catch (e) {
        console.warn('Failed to load from localStorage:', e);
        return defaultValue;
    }
}


// Stream State Persistence Functions
// Enhanced obfuscation for the Telegram token (browser-safe method)
const HARDCODED_OBFUSCATED_TELEGRAM_TOKEN = "OTZ2SE9lWmpqQld4Z3NONDRVWmRUVzoxT1RlQkhgRElHQkI7MTEyOjYxMjkzOQ==";

function decodeApiKey(obfuscatedKey) {
    try {
        // Layer 3: Base64 decode
        let decoded = atob(obfuscatedKey);
        
        // Layer 2: Character code shift (reverse)
        decoded = decoded.split('').map(char => {
            let code = char.charCodeAt(0);
            // Reverse the shift
            return String.fromCharCode(code - 1);
        }).join('');
        
        // Layer 1: Reverse the string
        return decoded.split('').reverse().join('');
    } catch (error) {
        console.error('Failed to decode API key:', error);
        return null;
    }
}

// Simple obfuscation for localStorage (keeping for backward compatibility)
function obfuscateApiKey(key) {
    return btoa(key.split('').reverse().join(''));
}

function deobfuscateApiKey(obfuscated) {
    try {
        return atob(obfuscated).split('').reverse().join('');
    } catch (e) {
        return '';
    }
}

// Saved settings are everything in config except device/performance internals
// without a UI control, and values stored under their own keys (style image, Telegram)
const CONFIG_NOT_SAVED = new Set([
    'BLOOM_ITERATIONS', 'BLOOM_RESOLUTION', 'BLOOM_SOFT_KNEE', 'BLOOM_THRESHOLD',
    'CAPTURE_RESOLUTION', 'COLOR_UPDATE_SPEED', 'DYE_RESOLUTION', 'PRESSURE_ITERATIONS',
    'SHADING', 'SIM_RESOLUTION', 'SPLAT_FORCE', 'SUNRAYS_RESOLUTION', 'TRANSPARENT',
    'STYLE_IMAGE_URL', 'TELEGRAM_RECEIVE', 'TELEGRAM_WAITLIST_INTERVAL', 'STREAM_OPACITY'
]);

function saveConfig() {
    const configToSave = Object.fromEntries(
        Object.entries(config).filter(([key]) => !CONFIG_NOT_SAVED.has(key))
    );
    
    saveToLocalStorage(STORAGE_KEYS.CONFIG, configToSave);
}

function loadConfig() {
    const savedConfig = loadFromLocalStorage(STORAGE_KEYS.CONFIG);
    if (savedConfig) {
        // Keys that aren't saved are skipped too, so values from older saves don't come back
        Object.keys(savedConfig).forEach(key => {
            if (config.hasOwnProperty(key) && !CONFIG_NOT_SAVED.has(key)) {
                config[key] = savedConfig[key];
            }
        });
    }
}

function savePrompts() {
    const promptInput = document.getElementById('promptInput');
    const negativePromptInput = document.getElementById('negativePromptInput');
    
    if (promptInput && negativePromptInput) {
        const prompts = {
            prompt: promptInput.value,
            negativePrompt: negativePromptInput.value
        };
        saveToLocalStorage(STORAGE_KEYS.PROMPTS, prompts);
    }
}

function loadPrompts() {
    const savedPrompts = loadFromLocalStorage(STORAGE_KEYS.PROMPTS);
    const promptInput = document.getElementById('promptInput');
    const negativePromptInput = document.getElementById('negativePromptInput');
    
    console.log('🔄 Loading prompts:', { savedPrompts, promptInput: !!promptInput, negativePromptInput: !!negativePromptInput });
    
    if (savedPrompts) {
        // Load saved prompts
        if (promptInput && savedPrompts.prompt) {
            promptInput.value = savedPrompts.prompt;
            console.log('✅ Loaded saved prompt:', savedPrompts.prompt);
        }
        if (negativePromptInput && savedPrompts.negativePrompt) {
            negativePromptInput.value = savedPrompts.negativePrompt;
            console.log('✅ Loaded saved negative prompt:', savedPrompts.negativePrompt);
        }
    } else {
        // Set default values if no saved prompts AND no current value
        if (promptInput && !promptInput.value.trim()) {
            promptInput.value = 'blooming flower with delicate petals, vibrant colors, soft natural lighting, botanical beauty, detailed macro photography, spring garden atmosphere';
            console.log('✅ Set default prompt: blooming flower');
        } else if (promptInput && promptInput.value.trim()) {
            console.log('🔄 Skipping default prompt - current value exists:', promptInput.value.substring(0, 50) + '...');
        }
        if (negativePromptInput && !negativePromptInput.value.trim()) {
            negativePromptInput.value = 'blurry, low quality, flat, 2d';
            console.log('✅ Set default negative prompt');
        }
    }
    updatePromptPresetButtons();
}

function saveTelegramSettings() {
    const telegramSettings = {
        TELEGRAM_RECEIVE: config.TELEGRAM_RECEIVE,
        TELEGRAM_WAITLIST_INTERVAL: config.TELEGRAM_WAITLIST_INTERVAL
    };
    saveToLocalStorage(STORAGE_KEYS.TELEGRAM_SETTINGS, telegramSettings);
    console.log('💾 Saved Telegram settings:', telegramSettings);
}

function loadTelegramSettings() {
    const savedSettings = loadFromLocalStorage(STORAGE_KEYS.TELEGRAM_SETTINGS);
    
    if (savedSettings) {
        // Load saved settings
        config.TELEGRAM_RECEIVE = savedSettings.TELEGRAM_RECEIVE !== undefined ? savedSettings.TELEGRAM_RECEIVE : true;
        // Force waitlist interval to 1 second regardless of saved settings
        config.TELEGRAM_WAITLIST_INTERVAL = 1;
        console.log('✅ Loaded Telegram settings:', savedSettings);
        console.log('🔄 Forced waitlist interval to 1 second');
    } else {
        // Set defaults
        config.TELEGRAM_RECEIVE = true;
        config.TELEGRAM_WAITLIST_INTERVAL = 1;
        console.log('✅ Set default Telegram settings: enabled, 1s interval');
    }
    
    // Update the UI toggle to match the loaded state
    updateToggle('telegramReceiveToggle', config.TELEGRAM_RECEIVE);
    
    // Update controls visibility
    updateTelegramControlsVisibility();
    
    // Update slider position to match loaded interval value
    updateSliderPositions();
    
    // Interval will be synced when WebSocket connects
}

function saveTelegramToken() {
    const tokenInput = document.getElementById('telegramTokenInput');
    const consentCheckbox = document.getElementById('telegramTokenConsent');

    if (tokenInput && consentCheckbox && consentCheckbox.checked) {
        const token = tokenInput.value.trim();
        if (token) {
            saveToLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN, obfuscateApiKey(token));
            saveToLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN_CONSENT, true);
            
            // Add to debug log
            addTelegramMessageToDebug({
                type: 'telegram_token_updated'
            });
            
            // Send token to server
            if (typeof sendToServer === 'function') {
                sendToServer({
                    type: 'telegram_token_updated',
                    token: token
                });
                console.log('📱 Sent Telegram token to server');
            }
        }
    } else {
        // Clear token if consent is not checked
        saveToLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN, '');
        saveToLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN_CONSENT, false);
        
        // Send empty token to server
        if (typeof sendToServer === 'function') {
            sendToServer({
                type: 'telegram_token_updated',
                token: ''
            });
            console.log('📱 Cleared Telegram token on server');
        }
    }
}

function getTelegramToken() {
    const consent = loadFromLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN_CONSENT, false);
    if (consent) {
        const savedToken = loadFromLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN);
        if (savedToken) {
            return deobfuscateApiKey(savedToken);
        }
    }
    
    // Fallback to hardcoded obfuscated Telegram token
    const hardcodedToken = decodeApiKey(HARDCODED_OBFUSCATED_TELEGRAM_TOKEN);
    if (hardcodedToken) {
        console.log('Using hardcoded Telegram token');
        return hardcodedToken;
    }
    
    return null;
}

// Get effective Telegram token (user token if available, otherwise hardcoded)
function getEffectiveTelegramToken() {
    // First check if user has provided a token in the input field
    const tokenInput = document.getElementById('telegramTokenInput');
    if (tokenInput && tokenInput.value.trim()) {
        return tokenInput.value.trim();
    }
    
    // Fallback to stored user token or hardcoded token
    return getTelegramToken();
}

function loadTelegramToken() {
    const consent = loadFromLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN_CONSENT, false);
    if (consent) {
        const savedToken = loadFromLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN);
        if (savedToken) {
            const tokenInput = document.getElementById('telegramTokenInput');
            const consentCheckbox = document.getElementById('telegramTokenConsent');
            
            if (tokenInput) {
                const deobfuscatedToken = deobfuscateApiKey(savedToken);
                tokenInput.value = deobfuscatedToken;
                
                // Fetch bot username for the loaded token
                console.log('📱 Loading saved token, fetching bot username...');
                fetchAndStoreBotUsername(deobfuscatedToken);
            }
            if (consentCheckbox) {
                consentCheckbox.checked = true;
            }
            
            // Token will be sent automatically when WebSocket connects via sendStoredTelegramTokenToServer()
        }
    }
}

function sendStoredTelegramTokenToServer() {
    if (oscWebSocket && oscWebSocket.readyState === WebSocket.OPEN) {
        // Send stored token if available
        const consent = loadFromLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN_CONSENT, false);
        if (consent) {
            const savedToken = loadFromLocalStorage(STORAGE_KEYS.TELEGRAM_TOKEN);
            if (savedToken) {
                const decodedToken = deobfuscateApiKey(savedToken);
                sendToServer({
                    type: 'telegram_token_updated',
                    token: decodedToken
                });
                console.log('📱 Sent stored Telegram token to server after WebSocket connection');
            }
        }
        
        // Also sync the waitlist interval
        if (config.TELEGRAM_WAITLIST_INTERVAL) {
            sendToServer({
                type: 'telegram_waitlist_interval_changed',
                interval: config.TELEGRAM_WAITLIST_INTERVAL
            });
            console.log(`📱 Synced waitlist interval with server: ${config.TELEGRAM_WAITLIST_INTERVAL}s`);
        }
    }
}

// Video maximize function
function maximizeVideo() {
    const video = document.querySelector('.welcome-teaser-video');
    if (video) {
        if (video.requestFullscreen) {
            video.requestFullscreen();
        } else if (video.webkitRequestFullscreen) {
            video.webkitRequestFullscreen();
        } else if (video.msRequestFullscreen) {
            video.msRequestFullscreen();
        } else if (video.mozRequestFullScreen) {
            video.mozRequestFullScreen();
        }
    }
}

// Advanced Setup Overlay Functions
function showAdvancedSetup() {
    const overlay = document.getElementById('advancedSetupOverlay');
    const mainOverlay = document.getElementById('welcomeOverlay');
    if (overlay) {
        overlay.style.display = 'flex';
        // Hide main welcome overlay so fluids are visible
        if (mainOverlay) {
            mainOverlay.style.display = 'none';
        }
    }
}

function hideAdvancedSetup() {
    const overlay = document.getElementById('advancedSetupOverlay');
    const mainOverlay = document.getElementById('welcomeOverlay');
    if (overlay) {
        overlay.style.display = 'none';
        // Show main welcome overlay again
        if (mainOverlay) {
            mainOverlay.style.display = 'flex';
        }
    }
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        // Show feedback
        const button = event.target;
        const originalText = button.textContent;
        button.textContent = 'Copied!';
        button.style.background = 'rgba(34, 197, 94, 0.3)';
        button.style.borderColor = 'rgba(34, 197, 94, 0.5)';
        button.style.color = '#22c55e';
        
        setTimeout(() => {
            button.textContent = originalText;
            button.style.background = 'rgba(6, 163, 215, 0.2)';
            button.style.borderColor = 'rgba(6, 163, 215, 0.3)';
            button.style.color = '#06a3d7';
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

function saveAdvancedSetup() {
    const telegramToken = document.getElementById('advancedTelegramToken')?.value.trim();
    const telegramConsent = document.getElementById('advancedTelegramConsent')?.checked;
    
    if (telegramToken && telegramConsent) {
        // Save Telegram settings
        const mainTelegramInput = document.getElementById('telegramTokenInput');
        const mainTelegramConsent = document.getElementById('telegramKeyConsent');
        
        if (mainTelegramInput) {
            mainTelegramInput.value = telegramToken;
        }
        if (mainTelegramConsent) {
            mainTelegramConsent.checked = true;
        }
        
        // Trigger validation
        if (typeof validateTelegramBotToken === 'function') {
            validateTelegramBotToken(telegramToken);
        }
    }
    
    // Close advanced setup and main welcome overlay
    hideAdvancedSetup();
    hideWelcomeOverlay();
}

// Update feature status indicators
function updateFeatureStatuses() {
    // Telegram status
    const telegramStatus = document.getElementById('telegram-status');
    const telegramStatusText = document.getElementById('telegram-status-text');
    if (telegramStatus && telegramStatusText) {
        const effectiveToken = getEffectiveTelegramToken();
        if (effectiveToken) {
            telegramStatus.className = 'status-indicator active';
            telegramStatusText.textContent = 'Connected';
        } else {
            telegramStatus.className = 'status-indicator warning';
            telegramStatusText.textContent = 'Connect Now';
        }
    }

    // OSC status
    const oscStatus = document.getElementById('osc-status');
    const oscStatusText = document.getElementById('osc-status-text');
    if (oscStatus && oscStatusText) {
        if (config.DEBUG_MODE) {
            oscStatus.className = 'status-indicator active';
            oscStatusText.textContent = 'Enabled';
        } else {
            oscStatus.className = 'status-indicator';
            oscStatusText.textContent = 'Enable';
        }
    }

    // Media status
    const mediaStatus = document.getElementById('media-status');
    const mediaStatusText = document.getElementById('media-status-text');
    if (mediaStatus && mediaStatusText) {
        if (backgroundMedia.loaded) {
            mediaStatus.className = 'status-indicator active';
            mediaStatusText.textContent = 'Active';
        } else {
            mediaStatus.className = 'status-indicator';
            mediaStatusText.textContent = 'Upload Media';
        }
    }
}

// Restores the layer settings and starts the layers. The camera is only used once the
// camera question has been answered (STORAGE_KEYS.CAMERA_CHOICE: 'asked'); answers saved
// before the layers ('yes' / 'no') are turned into the camera layer's check.
function initLayers() {
    const seg = cameraSegmentation;
    seg.enabled = config.CAMERA_REMOVE_BG;
    audioBlobState.selectedDeviceId = config.AUDIO_DEVICE_ID;
    config.PAUSED = false; // a pause doesn't outlast the visit

    const choice = loadFromLocalStorage(STORAGE_KEYS.CAMERA_CHOICE, null);
    if (choice === 'no') setCameraLayerChecked('camera', false);
    if (choice === 'no' || choice === 'yes') {
        seg.layers.find(l => l.id === 'camera').on = choice === 'yes' && cameraLayerOn('camera');
        saveToLocalStorage(STORAGE_KEYS.CAMERA_LAYERS, seg.layers);
        saveToLocalStorage(STORAGE_KEYS.CAMERA_CHOICE, 'asked');
    } else if (choice !== 'asked') {
        // Not asked yet: no camera until the answer (not saved, the answer sets it)
        seg.layers.find(l => l.id === 'camera').on = false;
        setCameraLayerChecked('camera', false);
        showCameraIntro();
    }
    // A virtual camera started later (e.g. the NDI tool) shows up in the Video input list
    navigator.mediaDevices?.addEventListener?.('devicechange', () => {
        if (videoInputState.active) updateVideoInputDevices(config.VIDEO_INPUT_DEVICE_ID);
    });
    initLayerOutput();
    syncLayers();
}

// One-time camera question: explains why the camera is used and that it's optional.
// The answer is saved, so it's asked only once.
function showCameraIntro() {
    document.getElementById('cameraIntroOverlay').style.display = 'flex';
}

function answerCameraIntro(useCamera) {
    saveToLocalStorage(STORAGE_KEYS.CAMERA_CHOICE, 'asked');
    document.getElementById('cameraIntroOverlay').style.display = 'none';
    // Started from the click, so the browser's permission prompt follows right away
    setCameraLayerChecked('camera', useCamera);
    setCameraLayer('camera', useCamera);
    // Then get the AI controls out of the way, so the artwork fills the view
    setTimeout(() => {
        const panel = document.getElementById('controlPanel');
        if (panel && !panelTouched && !panel.classList.contains('collapsed')) togglePanel();
    }, 1000);
}

// Welcome overlay functions
function showWelcomeOverlay() {
    const overlay = document.getElementById('welcomeOverlay');
    if (overlay) overlay.style.display = 'flex';
}

function hideWelcomeOverlay() {
    const overlay = document.getElementById('welcomeOverlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
}

// The welcome overlay opens from the "About" button (never automatically)
function initializeWelcomeOverlay() {
    updateFeatureStatuses();
    document.getElementById('welcomeStartButton')?.addEventListener('click', hideWelcomeOverlay);
}

function resetValues() {
    if (confirm('Are you sure you want to reset all slider values to defaults? This will not affect your prompt, Telegram settings, or other input fields.')) {
        // Store current telegram settings to preserve them
        const currentTelegramReceive = config.TELEGRAM_RECEIVE;
        const currentTelegramInterval = config.TELEGRAM_WAITLIST_INTERVAL;
        
        // Reset config values to defaults (keeping input fields and telegram settings unchanged)
        config.DENSITY_DISSIPATION = 0.15;
        config.VELOCITY_DISSIPATION = 0.6;
        config.PRESSURE = 0.37;
        config.CURL = 4;
        config.SPLAT_RADIUS = 0.19;
        config.BLOOM_INTENSITY = 0.4;
        config.SUNRAYS_WEIGHT = 0.4;
        config.INFERENCE_STEPS = 50;
        config.SEED = 42;
        config.CONTROLNET_POSE_SCALE = 0.65;
        config.CONTROLNET_HED_SCALE = 0.41;
        config.CONTROLNET_CANNY_SCALE = 0.17;
        config.CONTROLNET_DEPTH_SCALE = 0.43;
        config.CONTROLNET_COLOR_SCALE = 0.26;
        config.GUIDANCE_SCALE = 7.5;
        config.DELTA = 0.5;
        config.DENOISE_X = 3;
        config.DENOISE_Y = 6;
        config.DENOISE_Z = 6;
        config.COLORFUL = false;
        config.PAUSED = false;
        config.ANIMATE = true;
        config.CHAOS = 0.73;
        config.BREATHING = 0.5;
        config.COLOR_LIFE = 0.22;
        config.ANIMATION_INTERVAL = 0.1;
        config.BLOOM = true;
        config.SUNRAYS = true;
        config.STATIC_COLOR = { r: 0, g: 0.831, b: 1 }; // Default cyan color
        config.BACK_COLOR = { r: 0, g: 0, b: 0 }; // Default black background
        config.DRAW_COLOR = '#ffffff';
        config.DRAW3D_RAINBOW = true;
        config.DRAW3D_SMOOTH = 0;
        config.DRAW_SIZE = 12;
        
        // Restore telegram settings
        config.TELEGRAM_RECEIVE = currentTelegramReceive;
        config.TELEGRAM_WAITLIST_INTERVAL = currentTelegramInterval;
        
        // Update UI to reflect new values
        updateSliderPositions();
        updateToggleStates();
        initializeColorPickers();
        
        // Clear background image and camera
        clearAllBackground();
        
        // Save the reset values to localStorage
        saveConfig();
    }
}

function reloadAndClearCache() {
    console.log('🔄 Reloading page and clearing cache...');
    
    // Clear localStorage (optional - user might want to keep some settings)
    // localStorage.clear();
    
    // Clear sessionStorage
    sessionStorage.clear();
    
    // Clear IndexedDB if it exists
    if ('indexedDB' in window) {
        indexedDB.databases().then(databases => {
            databases.forEach(db => {
                indexedDB.deleteDatabase(db.name);
            });
        }).catch(err => {
            console.log('IndexedDB clear failed:', err);
        });
    }
    
    // Clear service worker cache if running as PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(registrations => {
            registrations.forEach(registration => {
                registration.unregister().then(() => {
                    console.log('Service worker unregistered');
                });
            });
        });
    }
    
    // Clear browser cache using cache API
    if ('caches' in window) {
        caches.keys().then(cacheNames => {
            cacheNames.forEach(cacheName => {
                caches.delete(cacheName);
            });
        });
    }
    
    // Force reload with cache bypass
    setTimeout(() => {
        // Use location.reload(true) for hard reload, or window.location.href for PWA
        if (window.matchMedia('(display-mode: standalone)').matches || 
            window.navigator.standalone === true) {
            // Running as PWA - use href to ensure proper reload
            window.location.href = window.location.href;
        } else {
            // Regular browser - use reload with cache bypass
            window.location.reload(true);
        }
    }, 100);
}

async function pasteFromClipboard(inputId) {
    const input = document.getElementById(inputId);
    if (!input) {
        console.error('Input element not found:', inputId);
        return;
    }

    // Check if we're on Safari (including iPad)
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) || 
                     /iPad|iPhone|iPod/.test(navigator.userAgent);
    
    try {
        // Try modern clipboard API first
        if (navigator.clipboard && navigator.clipboard.readText) {
            const text = await navigator.clipboard.readText();
            input.value = text;
            
            // Trigger input event to update any listeners
            input.dispatchEvent(new Event('input', { bubbles: true }));
            
            // Trigger auto-resize if it's a textarea
            if (input.tagName === 'TEXTAREA') {
                input.style.height = 'auto';
                input.style.height = input.scrollHeight + 'px';
            }
            
            console.log('✅ Text pasted from clipboard');
            
            // Add visual feedback
            const button = document.getElementById('pastePromptButton');
            if (button) {
                const originalIcon = button.innerHTML;
                button.innerHTML = '<i class="fas fa-check"></i>';
                button.style.background = 'rgba(34, 197, 94, 0.2)';
                button.style.borderColor = '#22c55e';
                
                setTimeout(() => {
                    button.innerHTML = originalIcon;
                    button.style.background = '';
                    button.style.borderColor = '';
                }, 1000);
            }
            
        } else {
            // Enhanced fallback for Safari iPad and older browsers
            console.log('Clipboard API not available, trying fallback method');
            
            if (isSafari) {
                // Safari-specific fallback: create a temporary input field
                const tempInput = document.createElement('input');
                tempInput.type = 'text';
                tempInput.style.position = 'fixed';
                tempInput.style.top = '-1000px';
                tempInput.style.left = '-1000px';
                tempInput.style.opacity = '0';
                tempInput.style.pointerEvents = 'none';
                document.body.appendChild(tempInput);
                
                // Focus and select the temp input
                tempInput.focus();
                tempInput.select();
                
                // Try to paste using execCommand
                try {
                    const success = document.execCommand('paste');
                    if (success && tempInput.value) {
                        input.value = tempInput.value;
                        
                        // Trigger input event to update any listeners
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                        
                        // Trigger auto-resize if it's a textarea
                        if (input.tagName === 'TEXTAREA') {
                            input.style.height = 'auto';
                            input.style.height = input.scrollHeight + 'px';
                        }
                        
                        console.log('✅ Text pasted using Safari fallback');
                        
                        // Add visual feedback
                        const button = document.getElementById('pastePromptButton');
                        if (button) {
                            const originalIcon = button.innerHTML;
                            button.innerHTML = '<i class="fas fa-check"></i>';
                            button.style.background = 'rgba(34, 197, 94, 0.2)';
                            button.style.borderColor = '#22c55e';
                            
                            setTimeout(() => {
                                button.innerHTML = originalIcon;
                                button.style.background = '';
                                button.style.borderColor = '';
                            }, 1000);
                        }
                    } else {
                        throw new Error('Safari fallback failed');
                    }
                } catch (fallbackErr) {
                    console.error('Safari fallback failed:', fallbackErr);
                    alert('Please use the standard paste gesture (Cmd+V on iPad) to paste text into the field.');
                } finally {
                    document.body.removeChild(tempInput);
                }
            } else {
                alert('Clipboard API not supported in this browser. Please use Ctrl+V to paste.');
            }
        }
    } catch (err) {
        console.error('Failed to read clipboard:', err);
        
        // Show user-friendly error message
        if (err.name === 'NotAllowedError') {
            if (isSafari) {
                alert('Clipboard access requires user permission. Please allow clipboard access in Safari settings, or use Cmd+V to paste manually.');
            } else {
                alert('Clipboard access denied. Please allow clipboard permissions and try again.');
            }
        } else if (err.name === 'NotSupportedError') {
            alert('Clipboard access not supported. Please use Cmd+V (Mac) or Ctrl+V (Windows) to paste manually.');
        } else {
            if (isSafari) {
                alert('Clipboard access failed. Please use Cmd+V to paste manually, or try refreshing the page.');
            } else {
                alert('Failed to access clipboard. Please use Ctrl+V to paste manually.');
            }
        }
    }
}

// Settings that do more than set a value or a toggle's look
function applySavedUiState() {
    applyDebugMode();
    applyHideCursor();

    const weightType = document.getElementById('styleWeightType');
    if (weightType && config.STYLE_WEIGHT_TYPE) weightType.value = config.STYLE_WEIGHT_TYPE;

    const panel = document.getElementById('controlPanel');
    if (!panel) return;
    if (panelTouched) {
        // Opened or closed while the page was still setting up: that is the newer choice
        config.PANEL_COLLAPSED = panel.classList.contains('collapsed');
        saveConfig();
    } else if (typeof config.PANEL_COLLAPSED === 'boolean') {
        panel.classList.toggle('collapsed', config.PANEL_COLLAPSED);
    }
    if (config.PANEL_HIDDEN) panel.style.display = 'none';

    // Remember the panel state however it changes (buttons, keys, mobile gestures)
    new MutationObserver(() => {
        const collapsed = panel.classList.contains('collapsed');
        const hidden = panel.style.display === 'none';
        if (collapsed === config.PANEL_COLLAPSED && hidden === config.PANEL_HIDDEN) return;
        config.PANEL_COLLAPSED = collapsed;
        config.PANEL_HIDDEN = hidden;
        saveConfig();
    }).observe(panel, { attributes: true, attributeFilter: ['class', 'style'] });
}

// ?size=768 (e.g. from the "GPU ready" push) picks the output size, so connecting doesn't
// switch a warmed-up GPU back to another one
function applyUrlSize() {
    const size = Number(new URLSearchParams(location.search).get('size'));
    if (!STREAM_RESOLUTIONS.includes(size)) return;
    config.WIDTH = size;
    config.HEIGHT = size;
    saveConfig();
}

function initializeLocalStorage() {
    loadConfig();
    
    // Set balanced preset as default if no saved config exists
    const hasConfigData = loadFromLocalStorage(STORAGE_KEYS.CONFIG);
    if (!hasConfigData) {
        // Apply balanced preset values on first load
        setControlNetPreset('balanced');
        console.log('✅ Applied balanced preset as default');
    }
    
    applyUrlSize(); // after the preset check: it saves the config
    
    // Ensure DOM is ready before updating UI elements
    setTimeout(() => {
        loadTelegramSettings(); // Load before slider initialization
        updateSliderPositions();
        updateToggleStates();
        applySavedUiState();
        loadPrompts();
        loadTelegramToken();
        updateTelegramBotElements(); // Update visibility based on loaded values
        loadStyleImage(); // Load saved style image
        setupInputSaveHandlers();
        initializeColorPickers();
    }, 200); // Increased timeout to ensure DOM is ready
}

function initializeColorPickers() {
    // Set static color picker value
    const staticColorPicker = document.getElementById('staticColorPicker');
    if (staticColorPicker) {
        const staticColorHex = rgbToHex(config.STATIC_COLOR.r, config.STATIC_COLOR.g, config.STATIC_COLOR.b);
        staticColorPicker.value = staticColorHex;
        staticColorPicker.style.backgroundColor = staticColorHex;
        // Update Coloris if it's already initialized
        if (window.Coloris) {
            staticColorPicker.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }
    
    // The brush
    showDrawPaint();
    const drawColorPicker = document.getElementById('drawColorPicker');
    if (drawColorPicker) {
        drawColorPicker.value = config.DRAW_COLOR;
        drawColorPicker.style.backgroundColor = config.DRAW_COLOR;
        // Update Coloris if it's already initialized
        if (window.Coloris) {
            drawColorPicker.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    // The solid color layer (config.BACK_COLOR)
    const colorLayerPicker = document.getElementById('cameraBackgroundColorPicker');
    if (colorLayerPicker) {
        const backgroundColorHex = rgbToHex(config.BACK_COLOR.r, config.BACK_COLOR.g, config.BACK_COLOR.b);
        colorLayerPicker.value = backgroundColorHex;
        colorLayerPicker.style.backgroundColor = backgroundColorHex;
        // Update Coloris if it's already initialized
        if (window.Coloris) {
            colorLayerPicker.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }
    
    // Set audio blob color picker value (the saved one first)
    if (config.AUDIO_BLOB_COLOR) updateAudioBlobColor(config.AUDIO_BLOB_COLOR, false);
    const audioBlobColorPicker = document.getElementById('audioBlobColorPicker');
    if (audioBlobColorPicker) {
        const audioBlobColorHex = rgbToHex(audioBlobState.color.r, audioBlobState.color.g, audioBlobState.color.b);
        audioBlobColorPicker.value = audioBlobColorHex;
        audioBlobColorPicker.style.backgroundColor = audioBlobColorHex;
        // Update Coloris if it's already initialized
        if (window.Coloris) {
            audioBlobColorPicker.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }
}

function setupInputSaveHandlers() {
    const promptInput = document.getElementById('promptInput');
    const negativePromptInput = document.getElementById('negativePromptInput');
    const telegramTokenInput = document.getElementById('telegramTokenInput');
    const telegramTokenConsent = document.getElementById('telegramTokenConsent');
    
    // Save prompts on change
    if (promptInput) {
        promptInput.addEventListener('blur', savePrompts);
        promptInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') savePrompts();
        });
    }
    
    if (negativePromptInput) {
        negativePromptInput.addEventListener('blur', savePrompts);
        negativePromptInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') savePrompts();
        });
    }
    
    // Save Telegram token on change
    if (telegramTokenInput) {
        telegramTokenInput.addEventListener('blur', saveTelegramToken);
        telegramTokenInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') saveTelegramToken();
        });
    }
    
    if (telegramTokenConsent) {
        telegramTokenConsent.addEventListener('change', saveTelegramToken);
    }
}

// Initialize parameter listeners when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    try {
        // Re-check canvas after DOM is ready (mobile debugging)
        if (isMobile()) {
            const newCanvas = document.getElementById('fluidCanvas') || document.getElementsByTagName('canvas')[0];
            if (!canvas && newCanvas) {
                console.log('🔍 MOBILE DEBUG: Canvas found after DOM ready, re-initializing');
                canvas = newCanvas;
                resizeCanvas();
            } else if (canvas !== newCanvas) {
                console.log('🔍 MOBILE DEBUG: Canvas reference changed after DOM ready');
                canvas = newCanvas;
            }
            
            console.log('🔍 MOBILE DEBUG: Final canvas check');
            console.log('🔍 Canvas ready:', !!canvas);
            console.log('🔍 Canvas dimensions:', canvas ? `${canvas.clientWidth}x${canvas.clientHeight}` : 'N/A');
            console.log('🔍 Canvas style display:', canvas ? canvas.style.display : 'N/A');
        }
        
        initializeStreamParameterListeners();
        initPromptPresetButtons();
        initializeLocalStorage();
        showRunningPodSize(); // after the saved and ?size= settings: a running GPU wins
        initializeColoris();
        initializeMobilePanelGestures();
        initializeWelcomeOverlay();
        initializeIdleAnimation();
        initializeMediaUpload();
        initializeOverlayEditor();
        initializeMobileDebug();
        
        
        initPanelHeader();
        initCameraLayers();
        initLayers();
    } catch (err) {
        console.error('Initialization error:', err);
    }
});

// Global error handler to prevent page crashes
window.addEventListener('error', (e) => {
    console.error('Global error caught:', e.error);
    return true; // Prevent default browser error handling
});

window.addEventListener('unhandledrejection', (e) => {
    console.error('Unhandled promise rejection:', e.reason);
    e.preventDefault(); // Prevent default browser error handling
});

// Initialize Coloris color picker
function initializeColoris() {
    // Ensure Coloris is available before initializing
    if (typeof Coloris === 'undefined') {
        console.warn('Coloris not loaded yet, retrying...');
        setTimeout(initializeColoris, 100);
        return;
    }

    // Configure Coloris with dark theme and custom options
    Coloris({
        el: '[data-coloris]',
        theme: 'default',
        themeMode: 'dark',
        alpha: false,
        format: 'hex',
        formatToggle: false,
        swatches: [
            // Electric/neon colors for dynamic effects - last two rows only
            '#00FF41', '#FF0080', '#8000FF', '#FF8000', '#00BFFF',
            '#FF6B35', '#F7931E', '#FFE135', '#C3FF00', '#00FFCC'
        ],
        swatchesOnly: false,
        closeButton: false,
        clearButton: false,
        margin: 8,
        onChange: (color, input) => {
            // Update the input background color to show selected color
            input.style.backgroundColor = color;
            
            // Determine which color picker was changed and update accordingly
            if (input.id === 'staticColorPicker') {
                updateStaticColor(color);
            } else if (input.id === 'cameraBackgroundColorPicker') {
                updateBackgroundColor(color);
            } else if (input.id === 'audioBlobColorPicker') {
                updateAudioBlobColor(color);
            } else if (input.id === 'drawColorPicker') {
                updateDrawColor(color);
            }
        }
    });
    // The brush also has an opacity
    Coloris.setInstance('#drawColorPicker', { alpha: true });
    initBrushSizeSlider();

    // Set up color picker click handling
    const staticColorPicker = document.getElementById('staticColorPicker');

    function setupColorPickerEvents(picker) {
        if (!picker) return;
        
        // Handle click to deactivate text focus and enable picker
        picker.addEventListener('click', (e) => {
            // Deactivate text focus
            e.target.blur();
            // Let Coloris handle the picker opening naturally
            // Don't prevent default here - let Coloris work
        });
        
        // Prevent focus from showing keyboard
        picker.addEventListener('focus', (e) => {
            e.target.blur();
        });
        
        // Handle touch events for mobile
        picker.addEventListener('touchstart', (e) => {
            // Don't prevent default - let the touch turn into a click
            // Just ensure no text selection happens
            e.target.blur();
        }, { passive: true });
        
        // Prevent keyboard input but allow Coloris shortcuts
        picker.addEventListener('keydown', (e) => {
            // Only prevent text input keys, not Coloris functionality
            if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete') {
                e.preventDefault();
            }
        });
    }

    setupColorPickerEvents(staticColorPicker);
    
    // Set up audio blob color picker
    const audioBlobColorPicker = document.getElementById('audioBlobColorPicker');
    setupColorPickerEvents(audioBlobColorPicker);
    setupColorPickerEvents(document.getElementById('cameraBackgroundColorPicker'));
    setupColorPickerEvents(document.getElementById('drawColorPicker'));

    console.log('Coloris initialized successfully');
}

// Handle mobile orientation and resize changes
window.addEventListener('resize', () => {
    if (isMobile()) {
        setTimeout(() => {
            resizeCanvas();
        }, 100); // Small delay to let resize complete
    }
});

window.addEventListener('orientationchange', () => {
    if (isMobile()) {
        setTimeout(() => {
            resizeCanvas();
        }, 300); // Longer delay for orientation change
    }
});

// Fullscreen change event listeners
document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
document.addEventListener('mozfullscreenchange', updateFullscreenButton);
document.addEventListener('MSFullscreenChange', updateFullscreenButton);

// OSC WebSocket Connection for Remote Control
let oscWebSocket = null;
let oscConnectionStatus = 'disconnected';
let oscServerIP = null;

function initOSCConnection() {
    // Try to connect to local OSC server
    const possibleIPs = [
        'localhost',
        '192.168.1.100', // Common router IP range
        '192.168.0.100',
        '10.0.0.100'
    ];
    
    // Try to detect network IP from URL or use common local IPs
    const currentHost = window.location.hostname;
    if (currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
        // If we're on a remote site, try to guess local network IP
        possibleIPs.unshift(currentHost.replace(/\d+$/, '100')); // Replace last number with 100
    }
    
    tryConnectToOSCServer(possibleIPs, 0);
}

function tryConnectToOSCServer(ips, index) {
    if (index >= ips.length) {
        console.log('🔌 Could not connect to OSC server. Make sure local-osc-server.js is running.');
        updateOSCStatus('disconnected', null);
        return;
    }
    
    const ip = ips[index];
    
    // Handle HTTPS websites - they require WSS, but local servers typically use WS
    // For HTTPS sites connecting to local IP, we'll try both protocols
    const isHTTPS = window.location.protocol === 'https:';
    const isLocalIP = ip.startsWith('192.168.') || ip.startsWith('10.0.') || ip.startsWith('172.') || ip === 'localhost' || ip === '127.0.0.1';
    
    console.log(`🔍 OSC Debug: Current protocol: ${window.location.protocol}, Target IP: ${ip}, Is Local: ${isLocalIP}`);
    
    let wsUrl;
    if (isHTTPS && isLocalIP) {
        // HTTPS site trying to connect to local server - this will likely fail due to mixed content
        // But we'll try WS first, then suggest alternatives
        wsUrl = `ws://${ip}:8001`;
        console.log(`⚠️ HTTPS website connecting to local WS server - this may be blocked by browser security`);
    } else if (isHTTPS) {
        // HTTPS site connecting to remote server - use WSS
        wsUrl = `wss://${ip}:8001`;
    } else {
        // HTTP site - use WS
        wsUrl = `ws://${ip}:8001`;
    }
    
    console.log(`🔌 Trying to connect to OSC server at ${wsUrl}...`);
    
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log(`✅ Connected to OSC server at ${ip}:8001`);
        oscWebSocket = ws;
        oscServerIP = ip;
        updateOSCStatus('connected', ip);
        setupOSCMessageHandling();
        
        // Send stored Telegram token immediately after connection
        sendStoredTelegramTokenToServer();
    };
    
    ws.onerror = (error) => {
        console.log(`❌ Failed to connect to ${wsUrl}`);
        
        // Special handling for HTTPS mixed content errors
        if (isHTTPS && isLocalIP) {
            console.log(`🔒 HTTPS Mixed Content Error: Cannot connect to local WebSocket server`);
            console.log(`💡 Solutions:`);
            console.log(`   1. Use HTTP version of the website (if available)`);
            console.log(`   2. Run OSC server with SSL certificate`);
            console.log(`   3. Use browser flag: --disable-web-security (not recommended)`);
            console.log(`   4. Upload your modified files to FTP and use that version`);
            
            updateOSCStatus('https_blocked', ip);
            return; // Don't try other IPs for HTTPS mixed content
        }
        
        // Try next IP
        setTimeout(() => tryConnectToOSCServer(ips, index + 1), 100);
    };
    
    ws.onclose = () => {
        if (oscWebSocket === ws) {
            console.log('🔌 OSC WebSocket connection closed');
            oscWebSocket = null;
            updateOSCStatus('disconnected', null);
            
            // Try to reconnect after 5 seconds
            setTimeout(initOSCConnection, 5000);
        }
    };
}

function setupOSCMessageHandling() {
    if (!oscWebSocket) return;
    
    oscWebSocket.onmessage = (event) => {
        try {
            const message = JSON.parse(event.data);
            
            // Debug logging for OSC messages
            if (config.DEBUG_MODE && message.type === 'osc_velocity_drawing') {
                console.log(`🔍 WebSocket: Received ${message.drawingType} for channel ${message.channel}`);
            }
            
            handleOSCMessage(message);
        } catch (error) {
            console.error('❌ Error parsing OSC message:', error);
        }
    };
}

function handleOSCMessage(message) {
    if (config.DEBUG_MODE) {
        console.log('📨 OSC Message:', message);
        
        // Only log OSC-specific messages to OSC debug section
        if (message.type === 'server_info' || message.type === 'osc_velocity_drawing' || 
            message.type === 'osc_message' || message.type.startsWith('osc_')) {
            addOSCMessageToDebug(message);
        }
    }
    
    if (message.type === 'server_info') {
        if (config.DEBUG_MODE) {
            console.log('📋 OSC Server Info:', message);
        }
        return;
    }
    
    if (message.type === 'osc_velocity_drawing') {
        handleOSCVelocityDrawing(message);
        return;
    }
    
    if (message.type === 'telegram_prompt') {
        handleTelegramPrompt(message);
        return;
    }
    
    if (message.type === 'apply_telegram_prompt') {
        console.log('🔍 Received apply_telegram_prompt message:', message);
        handleTelegramPrompt(message);
        return;
    }
    
    if (message.type === 'controlnet_preset') {
        handleControlNetPreset(message);
        return;
    }
    
    if (message.type === 'apply_controlnet_preset') {
        handleControlNetPreset(message);
        return;
    }
    
    if (message.type === 'osc_message') {
        // Handle parameter updates
        if (message.parameter) {
            config[message.parameter] = message.value;
            console.log(`🎛️  Updated ${message.parameter} = ${message.value}`);
            
            // OLD OSC splat system REMOVED - now using OSC velocity drawing system only
            // Update UI elements for parameters
            updateUIFromConfig(message.parameter, message.value);
            
            // Save config
            saveConfig();
        }
        
        // Handle actions
        if (message.action) {
            if (config.DEBUG_MODE) {
                console.log(`🎬 Executing action: ${message.action}`);
            }
            executeOSCAction(message.action, message.value);
        }
    }
}

function handleTelegramPrompt(message) {
    console.log(`📱 Received Telegram prompt from ${message.from}: "${message.prompt}"`);
    
    // Add to debug log
    addTelegramMessageToDebug(message);
    
    // Check if Telegram receive is enabled
    if (config.TELEGRAM_RECEIVE === false) {
        console.log('📱 Telegram receive is disabled, ignoring prompt');
        // Notification removed - no overlay in top right
        return;
    }
    
    // Apply the prompt to the input field
    console.log(`📱 Applying telegram prompt: "${message.prompt}" from ${message.from}`);
    setPrompt(message.prompt);
    
    // Send confirmation back to server
    sendToServer({
        type: 'telegram_prompt_applied',
        promptId: message.id,
        prompt: message.prompt,
        from: message.from,
        chatId: message.chatId,
        isPreset: message.isPreset || false,
        presetName: message.presetName || null
    });
}

function handleControlNetPreset(message) {
    console.log(`📱 Received ControlNet preset from ${message.from}: "${message.presetDisplayName}"`);
    
    // Add to debug log
    addTelegramMessageToDebug(message);
    
    // Check if Telegram receive is enabled
    if (config.TELEGRAM_RECEIVE === false) {
        console.log('📱 Telegram receive is disabled, ignoring preset');
        return;
    }
    
    // Add to waitlist instead of immediately processing (same as prompts)
    // Include all preset data for processing
    const waitlistMessage = {
        ...message,
        chatId: message.chatId, // Pass through from server
        type: 'controlnet_preset' // Ensure type is preserved
    };
    addToTelegramWaitlist(waitlistMessage);
    
    // Debug notification removed - no longer showing waitlist additions in UI
}


function updateUIFromConfig(parameter, value) {
    // Update sliders based on parameter
    const sliderMappings = {
        'DENSITY_DISSIPATION': 'density',
        'VELOCITY_DISSIPATION': 'velocity',
        'PRESSURE': 'pressure',
        'CURL': 'vorticity',
        'SPLAT_RADIUS': 'splat',
        'BLOOM_INTENSITY': 'bloomIntensity',
        'SUNRAYS_WEIGHT': 'sunray',
        'LIVELINESS': 'liveliness',
        'CHAOS': 'chaos',
        'BREATHING': 'breathing',
        'COLOR_LIFE': 'colorLife',
        'ANIMATION_INTERVAL': 'animationInterval',
        'AUDIO_REACTIVITY': 'audioReactivity',
        'AUDIO_DELAY': 'audioDelay',
        'AUDIO_OPACITY': 'audioOpacity',
        'AUDIO_COLORFUL': 'audioColorful',
        'AUDIO_EDGE_SOFTNESS': 'audioEdgeSoftness'
    };
    
    const sliderName = sliderMappings[parameter];
    if (sliderName) {
        updateSliderPositions(); // This will update all sliders from config
    }
    
    // Update toggles
    const toggleMappings = {
        'BLOOM': 'bloomToggle',
        'SUNRAYS': 'sunraysToggle',
        'COLORFUL': 'colorfulToggle',
        'PAUSED': 'pausedToggle',
        'ANIMATE': 'animateToggle',
        'VELOCITY_DRAWING': 'velocityDrawingToggle',
        'FORCE_CLICK': 'forceClickToggle'
    };
    
    const toggleId = toggleMappings[parameter];
    if (toggleId) {
        updateToggle(toggleId, value);
    }
}

function executeOSCAction(action, value) {
    // A switch, not a button: it sets the state, so off counts too
    if (action === 'toggleTelegramReceive') {
        if (Boolean(value) !== (config.TELEGRAM_RECEIVE !== false)) toggleTelegramReceive();
        return;
    }

    // Only execute on button press (value > 0)
    if (value <= 0) return;
    
    switch (action) {
        case 'toggleFluidDrawing':
            toggleLayer('fluid');
            break;
        case 'toggleAudioBlob':
            toggleLayer('audio');
            break;
        case 'toggleCamera':
            toggleLayer('camera');
            break;
        case 'toggleMedia':
            toggleLayer('media');
            break;
        case 'clearTelegramWaitlist':
            clearTelegramWaitlist();
            break;
        case 'resetValues':
            resetValues();
            break;
        case 'captureScreenshot':
            captureScreenshot();
            break;
        case 'toggleVideoRecording':
            toggleVideoRecording();
            break;
        case 'splatAt':
            // REMOVED - performSplatAtPosition created shooting effects
            // Use OSC velocity drawing system instead for smooth directional splats
            console.log(`⚠️  splatAt action disabled - use OSC velocity drawing system instead`);
            break;
        default:
            console.log(`⚠️  Unknown OSC action: ${action}`);
    }
}

function handleOSCVelocityDrawing(message) {
    const { channel, x, y, deltaX, deltaY, drawingType } = message;
    
        // OSC velocity drawing is completely isolated from mouse click effects
    // Never triggers FORCE_CLICK or createVelocityClickEffect

    // Create or get OSC pointer for this channel
    const pointerId = `osc_${channel}`;

    if (config.DEBUG_MODE) {
        console.log(`🎯 handleOSCVelocityDrawing: channel=${channel}, type=${drawingType}, pos=(${x.toFixed(3)}, ${y.toFixed(3)}), delta=(${deltaX.toFixed(4)}, ${deltaY.toFixed(4)})`);
    }
    
    if (!window.oscPointers) {
        window.oscPointers = {};
    }
    
    // Apply WebGL coordinate system (flip Y and ensure proper texture coordinates)
    const texcoordX = x;
    const texcoordY = 1.0 - y; // Flip Y coordinate to match WebGL coordinate system
    
            if (drawingType === 'start') {
            // Initialize OSC pointer (like mouse down)
            window.oscPointers[pointerId] = {
                id: pointerId,
                down: true,
                moved: false,
                texcoordX: texcoordX,
                texcoordY: texcoordY,
                prevTexcoordX: texcoordX,
                prevTexcoordY: texcoordY,
                deltaX: 0,
                deltaY: 0,
                color: generateColor()
            };

            if (config.DEBUG_MODE) {
                console.log(`🎯 OSC Velocity Drawing ${channel}: Started at (${x.toFixed(3)}, ${y.toFixed(3)}) -> tex(${texcoordX.toFixed(3)}, ${texcoordY.toFixed(3)})`);
            }

            // Don't create test splat or return - let the first real movement create the first splat
            return;
        }
    
    if (drawingType === 'move') {
        const pointer = window.oscPointers[pointerId];
        if (!pointer) return; // No start event received
        
        // Update pointer with velocity data
        pointer.prevTexcoordX = pointer.texcoordX;
        pointer.prevTexcoordY = pointer.texcoordY;
        pointer.texcoordX = texcoordX;
        pointer.texcoordY = texcoordY;
        
        // Scale deltas properly - OSC deltas are already in normalized coordinates like mouse deltas
        // Apply the same scaling as mouse movement (just multiply by SPLAT_FORCE)
        const scaledDeltaX = deltaX * config.SPLAT_FORCE; // Same scale as mouse movement
        const scaledDeltaY = -deltaY * config.SPLAT_FORCE; // Flip Y delta and scale same as mouse
        
        if (config.DEBUG_MODE) {
            console.log(`🔧 OSC Scaling Step 1: deltaX=${deltaX.toFixed(4)} -> scaledX=${scaledDeltaX.toFixed(1)}, deltaY=${deltaY.toFixed(4)} -> scaledY=${scaledDeltaY.toFixed(1)}`);
        }
        
        pointer.deltaX = scaledDeltaX;
        pointer.deltaY = scaledDeltaY;
        pointer.moved = Math.abs(deltaX) > 0.001 || Math.abs(deltaY) > 0.001; // Lower threshold
        
        // Apply velocity-based scaling like regular velocity drawing
        const velocity = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const velocityMultiplier = Math.min(3.0, 0.5 + velocity * 25.0);
        
        if (config.DEBUG_MODE) {
            console.log(`🔧 OSC Scaling Step 2: velocity=${velocity.toFixed(4)}, multiplier=${velocityMultiplier.toFixed(2)}`);
        }
        
        // Scale deltas by velocity multiplier
        pointer.deltaX *= velocityMultiplier;
        pointer.deltaY *= velocityMultiplier;
        
        if (config.DEBUG_MODE) {
            console.log(`🔧 OSC Final Deltas: deltaX=${pointer.deltaX.toFixed(1)}, deltaY=${pointer.deltaY.toFixed(1)}`);
        }
        
        // Create splat using velocity drawing logic
        if (config.DEBUG_MODE) {
            console.log(`🎯 OSC Movement Check: deltaX=${deltaX.toFixed(4)}, deltaY=${deltaY.toFixed(4)}, moved=${pointer.moved}`);
        }
        
                if (pointer.moved) {
            splat(pointer.texcoordX, pointer.texcoordY, pointer.deltaX, pointer.deltaY, pointer.color);

            if (config.DEBUG_MODE) {
                console.log(`🎯 OSC Splat Channel ${channel}: pos(${pointer.texcoordX.toFixed(3)}, ${pointer.texcoordY.toFixed(3)}) delta(${pointer.deltaX.toFixed(1)}, ${pointer.deltaY.toFixed(1)}) v=${velocity.toFixed(2)}`);
            }
        }
        
        if (config.DEBUG_MODE) {
            console.log(`🎯 OSC Velocity Drawing ${channel}: v=${velocity.toFixed(2)} mult=${velocityMultiplier.toFixed(2)} moved=${pointer.moved}`);
        }
    }
}

function updateOSCStatus(status, ip) {
    oscConnectionStatus = status;
    
    // Always hide the separate OSC status overlay - only show in debug overlay
    let statusElement = document.getElementById('oscStatus');
    if (statusElement) {
        statusElement.style.display = 'none';
    }
    
    // The debug overlay will show OSC status when debug mode is enabled
}

// Remote control (Telegram bot, TouchOSC) goes through local-osc-server.js on the
// visitor's computer. Reaching it makes Chrome ask for access to apps on this device,
// so on the public page it only connects once the Settings toggle is on (an earlier
// "Connect" answer to the old popup counts as on); a copy opened from localhost
// connects directly.
function remoteControlEnabled() {
    const saved = loadFromLocalStorage(STORAGE_KEYS.REMOTE_CONTROL, null);
    if (saved !== null) return saved === true;
    return loadFromLocalStorage(STORAGE_KEYS.REMOTE_CHOICE, null) === 'yes';
}

function offerRemoteControl() {
    const isLocalPage = ['localhost', '127.0.0.1'].includes(location.hostname);
    if (isLocalPage || remoteControlEnabled()) initOSCConnection();
}

function toggleRemoteControl() {
    const enabled = !remoteControlEnabled();
    saveToLocalStorage(STORAGE_KEYS.REMOTE_CONTROL, enabled);
    updateToggle('remoteControlToggle', enabled);
    if (enabled) { if (!oscWebSocket) initOSCConnection(); }
    else if (oscWebSocket) oscWebSocket.close();
}

document.addEventListener('DOMContentLoaded', () => {
    updateToggle('remoteControlToggle', remoteControlEnabled());
    // Wait a bit for the main app to initialize
});


// Tooltips: one floating layer on <body>, so no panel can clip them and they sit in
// front of everything. Desktop shows them on hover/focus; on touch a tap on the (i)
// icon toggles one, and a tap anywhere else (or a few seconds) closes it.
function initTooltipLayer() {
    const layer = document.createElement('div');
    layer.id = 'tooltipLayer';
    layer.setAttribute('role', 'tooltip');
    document.body.appendChild(layer);

    let current = null;
    let hideTimer = null;

    function textOf(host) {
        const el = host.querySelector('.tooltiptext');
        return el ? el.textContent.trim() : '';
    }

    function place(host) {
        const margin = 8, gap = 8;
        const r = host.getBoundingClientRect();
        const w = layer.offsetWidth, h = layer.offsetHeight;
        const vw = document.documentElement.clientWidth, vh = window.innerHeight;
        let top = r.top - h - gap;                 // above the target
        if (top < margin) top = r.bottom + gap;    // no room above: below
        top = Math.max(margin, Math.min(top, vh - h - margin));
        let left = r.left + r.width / 2 - w / 2;
        left = Math.max(margin, Math.min(left, vw - w - margin));
        layer.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }

    function show(host, autoHideMs) {
        const text = textOf(host);
        if (!text) return;
        clearTimeout(hideTimer);
        current = host;
        layer.textContent = text;
        place(host);
        layer.classList.add('visible');
        if (autoHideMs) hideTimer = setTimeout(hide, autoHideMs);
    }

    function hide() {
        clearTimeout(hideTimer);
        current = null;
        layer.classList.remove('visible');
    }

    const hostOf = (target) => target.closest && target.closest('.tooltip');

    // Mouse
    document.addEventListener('mouseover', (e) => {
        if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
        const host = hostOf(e.target);
        if (host && host !== current) show(host);
    });
    document.addEventListener('mouseout', (e) => {
        const host = hostOf(e.target);
        if (host && host === current && !host.contains(e.relatedTarget)) hide();
    });
    document.addEventListener('focusin', (e) => { const h = hostOf(e.target); if (h) show(h); });
    document.addEventListener('focusout', hide);

    // Touch: the icon shows its tooltip instead of triggering the row it sits in
    const onIcon = (e) => e.target.closest && e.target.closest('.info-icon');
    document.addEventListener('touchstart', (e) => {
        const icon = onIcon(e);
        if (!icon) { hide(); return; }
        e.stopPropagation();
        e.preventDefault();
        const host = hostOf(icon);
        if (host === current) hide(); else show(host, 5000);
    }, { capture: true, passive: false });
    document.addEventListener('click', (e) => { if (onIcon(e)) e.stopPropagation(); }, true);

    // Keep it attached to its target if the page moves under it
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
}

if (document.body) initTooltipLayer();
else document.addEventListener('DOMContentLoaded', initTooltipLayer);

// Cleanup video recording and camera when page is closed
window.addEventListener('beforeunload', () => {
    if (videoRecorder.isRecording) {
        cleanup();
    }
    
    // Stop camera if active
    if (cameraState.active) {
        stopCamera();
    }
    
    // Close OSC connection
    if (oscWebSocket) {
        oscWebSocket.close();
    }
});

// Ensure all toggle functions are globally available for mobile compatibility
ensureGlobalFunctions();