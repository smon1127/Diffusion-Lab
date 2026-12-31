// Draw 3D layer: strokes become raymarched 3D pieces (ported from Scribble_Shader.html).
// It renders into its own WebGL2 canvas, transparent where there is nothing, which
// drawLayer() in script.js composites like any other layer.
//
// Coordinates: the object lives in a [-1, 1] space. Each stroke is painted into a square
// mask, turned into a signed distance field and stored as one texture layer. The view
// spans the window's longer side over [-1, 1] at depth 0, so every point of the screen
// is inside the field and strokes land under the finger at any aspect ratio.
//
// The shape can be moved and zoomed on screen: the view shows object point u at
// shift + zoom * u. Each piece's field is placed (win: center, size) over what the screen
// showed when it was drawn, so drawing works anywhere at any position and zoom.
const draw3d = (() => {
    const FIELD = 256;          // distance field resolution
    const MAX_SIDE = 512;       // rendered canvas, longer side in px
    const MAX_PIECES = 8;       // must match the shader's arrays
    const LINE = 26;            // stroke width on the 512 x 512 mask
    const THICKNESS = 0.16;
    const VIEW = 0.75;          // screen uv at the edge of the longer side (camera: z 3.2, focal 2.4)
    const ANIMATION_MS = 100;   // the rainbow moves at 10 fps while nothing else changes
    const SPIN_SPEED = 0.5;     // radians per second
    const SPIN_RESUME_MS = 1000; // spinning waits this long after the last touch
    const SAME_PLANE = 0.02;    // strokes this close in depth, seen from the same angle, are one piece
    const MIN_ZOOM = 0.3, MAX_ZOOM = 4;
    const SMOOTH_RADIUS = 8;    // field px at full Smooth; much more would erase thin lines
    const BLEND = 0.08, SMOOTH_BLEND = 0.3; // how far pieces melt into each other, plus this at full Smooth

    const VERTEX = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

    const FRAGMENT = `#version 300 es
precision highp float;
uniform highp sampler2DArray sdf;
uniform int count;
uniform mat3 M[8];
uniform vec2 info[8]; // depth, spin axis
uniform float t,thick;
uniform int mode;
uniform vec2 rot;
uniform vec2 res;
uniform vec4 tint[8]; // each piece's color and opacity
uniform vec3 lamp;
uniform float rainbow,power,ambient,view,zoom,blend;
uniform vec2 shift;
uniform vec3 win[8]; // each field's center and size
out vec4 col;
float shape(vec2 p,int i){
  vec2 q=(p-win[i].xy)/win[i].z;
  vec2 c=clamp(q,-.99,.99);
  return (texture(sdf,vec3(vec2(c.x,-c.y)*.5+.5,float(i))).r+length(q-c))*win[i].z;
}
float piece(vec3 p,int i){
  p.z-=info[i].x;
  if(mode==0){float d=shape(p.xy,i);return length(vec2(max(d+thick,0.),p.z))-thick;}
  float ax=info[i].y;
  float d=mode==1?shape(p.xy,i):shape(vec2(ax+length(vec2(p.x-ax,p.z)),p.y),i);
  if(mode==2) return d;
  vec2 q=vec2(d,abs(p.z)-thick);
  return min(max(q.x,q.y),0.)+length(max(q,0.));
}
float map(vec3 p){
  float d=9.;
  for(int i=0;i<count;i++){
    float e=piece(p*M[i],i);
    float h=clamp(.5+.5*(d-e)/blend,0.,1.);
    d=mix(d,e,h)-blend*h*(1.-h);
  }
  return d;
}
// the pieces' colors, blended where they meet like their shapes are in map()
vec4 paint(vec3 p){
  vec4 c=vec4(0);
  float d=9.;
  for(int i=0;i<count;i++){
    float e=piece(p*M[i],i);
    float h=clamp(.5+.5*(d-e)/blend,0.,1.);
    c=mix(c,tint[i],h);
    d=mix(d,e,h)-blend*h*(1.-h);
  }
  return c;
}
mat3 turn(vec2 a){
  float c=cos(a.x),s=sin(a.x),C=cos(a.y),S=sin(a.y);
  return mat3(c,0,-s,0,1,0,s,0,c)*mat3(1,0,0,0,C,S,0,-S,C);
}
void main(){
  vec2 uv=((gl_FragCoord.xy*2.-res)/max(res.x,res.y)*view-shift)/zoom;
  mat3 m=turn(rot);
  vec3 ro=m*vec3(0,0,3.2),rd=m*normalize(vec3(uv,-2.4));
  col=vec4(0); // a miss is transparent
  float far=0.;
  for(int i=0;i<128;i++){
    vec3 p=ro+rd*far;
    float d=map(p);
    if(d<.001){
      vec2 e=vec2(.008,0);
      vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
      vec3 ld=m*lamp;
      float l=max(dot(n,ld),0.);
      float shine=pow(max(dot(reflect(-ld,n),-rd),0.),32.);
      vec3 base=.55+.45*cos(vec3(0,2.1,4.2)+p.y*2.+n.x+t*.6);
      vec4 own=rainbow>.5?vec4(base,1):paint(p);
      // premultiplied, as the canvas expects
      col=vec4(min(own.rgb*(ambient+power*l)+(shine*.5+pow(1.-max(dot(n,-rd),0.),3.)*.3)*power,1.)*own.a,own.a);
      return;
    }
    far+=d*.7;
    if(far>6.) break;
  }
}`;

    let canvas = null;
    let gl = null;
    let uniforms = {};
    let failed = false;
    let dirty = true;
    let lastRender = 0;
    let renders = 0;

    let drawing = true;         // a drag draws (off: it goes to the fluid)
    let spin = false;           // rotates by itself while left alone
    let lastTouch = -Infinity;
    let mode = 0;               // 0 puffy, 1 extruded, 2 spun
    let brush = '#ffffff';      // the brush color shared with Draw, #rrggbb or #rrggbbaa
    let rainbow = true;         // moving colors over the whole shape, instead of the strokes' own
    let rotation = [0.5, -0.25];
    let smooth = 0;             // 0 to 1
    let zoom = 1;
    let shift = [0, 0];         // of the shape on screen, in screen uv
    let pieces = [];            // {lines, raw, field, matrix, depth, axis, color, shift, win}; lines are mask points
    let history = [];           // the piece each stroke went into, for undo
    let example = true;         // still showing the starter heart
    let pending = null;         // stroke in progress, in window pixels

    let mask = null;            // 2D context the strokes are painted on

    // Exact 1D squared distance transform
    function edt1(f, n) {
        const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
        let k = 0;
        z[0] = -Infinity;
        z[1] = Infinity;
        for (let q = 1; q < n; q++) {
            let s;
            while (true) {
                s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
                if (s <= z[k]) k--;
                else break;
            }
            k++;
            v[k] = q;
            z[k] = s;
            z[k + 1] = Infinity;
        }
        k = 0;
        for (let q = 0; q < n; q++) {
            while (z[k + 1] < q) k++;
            d[q] = (q - v[k]) ** 2 + f[v[k]];
        }
        return d;
    }

    function edt(bits, target) {
        const a = new Float64Array(FIELD * FIELD);
        for (let i = 0; i < FIELD * FIELD; i++) a[i] = bits[i] === target ? 0 : 1e9;
        const column = new Float64Array(FIELD);
        for (let x = 0; x < FIELD; x++) {
            for (let y = 0; y < FIELD; y++) column[y] = a[y * FIELD + x];
            const d = edt1(column, FIELD);
            for (let y = 0; y < FIELD; y++) a[y * FIELD + x] = d[y];
        }
        for (let y = 0; y < FIELD; y++) a.set(edt1(a.slice(y * FIELD, y * FIELD + FIELD), FIELD), y * FIELD);
        return a;
    }

    // Signed distance field of the lines; a line that ends near its start is filled
    function field(lines) {
        if (!mask) {
            const c = document.createElement('canvas');
            c.width = c.height = FIELD;
            mask = c.getContext('2d', { willReadFrequently: true });
        }
        mask.setTransform(1, 0, 0, 1, 0, 0);
        mask.clearRect(0, 0, FIELD, FIELD);
        mask.setTransform(FIELD / 512, 0, 0, FIELD / 512, 0, 0);
        mask.lineWidth = LINE;
        mask.lineCap = mask.lineJoin = 'round';
        for (const line of lines) {
            mask.beginPath();
            line.forEach((p, i) => (i ? mask.lineTo(...p) : mask.moveTo(...p)));
            if (line.length === 1) mask.lineTo(line[0][0] + 0.1, line[0][1]);
            const first = line[0], last = line[line.length - 1];
            if (line.length > 8 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 70) {
                mask.closePath();
                mask.fill();
            }
            mask.stroke();
        }
        const pixels = mask.getImageData(0, 0, FIELD, FIELD).data;
        const bits = new Uint8Array(FIELD * FIELD);
        for (let i = 0; i < FIELD * FIELD; i++) bits[i] = pixels[i * 4 + 3] > 127 ? 1 : 0;
        const outside = edt(bits, 1), inside = edt(bits, 0);
        const result = new Float32Array(FIELD * FIELD);
        for (let i = 0; i < FIELD * FIELD; i++) {
            result[i] = Math.min(4, (Math.sqrt(outside[i]) - Math.sqrt(inside[i])) * 2 / FIELD);
        }
        return result;
    }

    // The field averaged over a square around each point (rows, then columns), which rounds
    // off wobbles and corners
    function blur(source) {
        const radius = Math.round(smooth * SMOOTH_RADIUS);
        if (!radius) return source;
        const pass = (from, step, across) => {
            const to = new Float32Array(from.length);
            for (let line = 0; line < FIELD; line++) {
                const at = i => from[line * across + Math.max(0, Math.min(FIELD - 1, i)) * step];
                let sum = 0;
                for (let i = -radius; i <= radius; i++) sum += at(i);
                for (let i = 0; i < FIELD; i++) {
                    to[line * across + i * step] = sum / (2 * radius + 1);
                    sum += at(i + radius + 1) - at(i - radius);
                }
            }
            return to;
        };
        return pass(pass(source, 1, FIELD), FIELD, 1);
    }

    // The rotation as a column-major mat3, matching turn() in the shader
    const basis = ([y, x]) => {
        const c = Math.cos(y), s = Math.sin(y), C = Math.cos(x), S = Math.sin(x);
        return [c, 0, -s, s * S, C, c * S, s * C, -S, c * C];
    };

    function upload() {
        dirty = true;
        if (!gl) return;
        gl.uniform1i(uniforms.count, pieces.length);
        if (!pieces.length) return;
        pieces.forEach((p, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, FIELD, FIELD, 1, gl.RED, gl.FLOAT, p.field));
        gl.uniformMatrix3fv(uniforms.M, false, pieces.flatMap(p => p.matrix));
        gl.uniform2fv(uniforms.info, pieces.flatMap(p => [p.depth, p.axis]));
        gl.uniform3fv(uniforms.win, pieces.flatMap(p => p.win));
        uploadColors();
    }

    const rgba = color => [1, 3, 5, 7].map(i => (i < color.length ? parseInt(color.slice(i, i + 2), 16) / 255 : 1));

    // A piece without a color of its own (drawn in rainbow) takes the brush's
    function uploadColors() {
        dirty = true;
        if (gl && pieces.length) gl.uniform4fv(uniforms.tint, pieces.flatMap(p => rgba(p.color || brush)));
    }

    // A piece's distance field and spin axis, after its lines changed
    function bake(piece) {
        const points = piece.lines.flat();
        piece.raw = field(piece.lines);
        piece.field = blur(piece.raw);
        const [x, , size] = piece.win;
        piece.axis = x + size * points.reduce((sum, p) => sum + p[0] / 256 - 1, 0) / points.length;
        return piece;
    }

    // The shader's distance function on the CPU, to find the surface under the finger
    function distance(p) {
        let best = 9;
        for (const k of pieces) {
            const m = k.matrix;
            const q = [0, 1, 2].map(i => p[0] * m[i * 3] + p[1] * m[i * 3 + 1] + p[2] * m[i * 3 + 2]);
            q[2] -= k.depth;
            const at = (px, py) => {
                const [wx, wy, size] = k.win;
                const x = (px - wx) / size, y = (py - wy) / size;
                const cx = Math.max(-0.99, Math.min(0.99, x)), cy = Math.max(-0.99, Math.min(0.99, y));
                const index = Math.floor((1 - cy) / 2 * FIELD) * FIELD + Math.floor((cx + 1) / 2 * FIELD);
                return (k.field[index] + Math.hypot(x - cx, y - cy)) * size;
            };
            let e;
            if (mode === 0) e = Math.hypot(Math.max(at(q[0], q[1]) + THICKNESS, 0), q[2]) - THICKNESS;
            else if (mode === 2) e = at(k.axis + Math.hypot(q[0] - k.axis, q[2]), q[1]);
            else {
                const a = at(q[0], q[1]), b = Math.abs(q[2]) - THICKNESS;
                e = Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0));
            }
            best = Math.min(best, e);
        }
        return best;
    }

    // Window pixels to the shader's screen uv (y up)
    function toUv({ x, y }) {
        const side = Math.max(window.innerWidth, window.innerHeight);
        return [(2 * x - window.innerWidth) / side * VIEW, (window.innerHeight - 2 * y) / side * VIEW];
    }

    // Object coordinates in [-1, 1] to mask pixels
    const toMask = ([x, y]) => [(x + 1) * 256, (1 - y) * 256];

    // A stroke lands on the surface under its first point, facing the viewer (on empty
    // space, on the middle plane). Strokes in the same plane seen from the same view and in
    // the same color join into one piece. False when there's no room for more.
    function addLine(screenLine) {
        const matrix = basis(rotation);
        const color = rainbow ? null : brush;
        const line = screenLine.map(([a, b]) => [(a - shift[0]) / zoom, (b - shift[1]) / zoom]);
        const [x, y] = line[0];
        const world = v => [0, 1, 2].map(i => matrix[i] * v[0] + matrix[3 + i] * v[1] + matrix[6 + i] * v[2]);
        const length = Math.hypot(x, y, 2.4), origin = [0, 0, 3.2], direction = [x / length, y / length, -2.4 / length];
        let depth = 0;
        for (let far = 0, i = 0; i < 128 && far < 6; i++) {
            const local = origin.map((v, j) => v + direction[j] * far), d = distance(world(local));
            if (d < 0.004) {
                depth = local[2];
                break;
            }
            far += d * 0.7;
        }
        // screen uv to object units in the plane at a depth
        const scale = z => (3.2 - z) / 2.4;
        const toField = ({ win: [wx, wy, size], depth: z }) =>
            line.map(([a, b]) => toMask([(a * scale(z) - wx) / size, (b * scale(z) - wy) / size]));
        const sameView = p => p.win[2] === 1 / zoom && p.shift[0] === shift[0] && p.shift[1] === shift[1];
        // the closest in depth of the pieces drawn from this angle, this view's first
        const distanceTo = p => Math.abs(p.depth - depth);
        let piece = pieces.filter(p => p.color === color && p.matrix.every((v, i) => v === matrix[i]))
            .sort((a, b) => sameView(b) - sameView(a) || distanceTo(a) - distanceTo(b))[0];
        // a new plane or view gets its own piece while there's room, then joins the closest one
        if (!piece || ((!sameView(piece) || distanceTo(piece) >= SAME_PLANE) && pieces.length < MAX_PIECES)) {
            if (pieces.length >= MAX_PIECES) return false;
            const center = shift.map(v => -v * scale(depth) / zoom);
            piece = { lines: [], matrix, depth, color, shift: [...shift], win: [...center, 1 / zoom] };
            pieces.push(piece);
        }
        const points = toField(piece);
        // another view's field may not reach here
        if (!sameView(piece) && points.some(p => p.some(v => v < 0 || v > 512))) return false;
        piece.lines.push(points);
        history.push(piece);
        bake(piece);
        upload();
        return true;
    }

    // The starter shape, sized to the window's shorter side so a phone shows all of it
    function heart() {
        const fit = Math.min(window.innerWidth, window.innerHeight) / Math.max(window.innerWidth, window.innerHeight);
        const scale = Math.min(1, fit * 1.2);
        const line = [];
        for (let i = 0; i <= 60; i++) {
            const a = i / 60 * Math.PI * 2;
            const x = 16 * Math.sin(a) ** 3;
            const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
            line.push(toMask([x * 11 / 256 * scale, y * 11 / 256 * scale]));
        }
        return line;
    }

    function initProgram() {
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            if (!gl.isContextLost()) console.error('Draw 3D shader:', gl.getProgramInfoLog(program));
            return false;
        }
        gl.useProgram(program);
        uniforms = {};
        for (const name of ['t', 'thick', 'mode', 'rot', 'res', 'count', 'M', 'info', 'tint', 'lamp', 'rainbow', 'power', 'ambient', 'view', 'zoom', 'shift', 'win', 'blend']) {
            uniforms[name] = gl.getUniformLocation(program, name);
        }
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R16F, FIELD, FIELD, MAX_PIECES, 0, gl.RED, gl.FLOAT, null);
        // The demo's light: from the side 32 degrees, 37 degrees high
        const az = 32 * Math.PI / 180, el = 37 * Math.PI / 180;
        gl.uniform3f(uniforms.lamp, Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
        gl.uniform1f(uniforms.power, 0.75);
        gl.uniform1f(uniforms.ambient, 0.3);
        gl.uniform1f(uniforms.thick, THICKNESS);
        gl.uniform1f(uniforms.view, VIEW);
        return true;
    }

    // Created when the layer is first shown, so it costs nothing while off
    function init() {
        canvas = document.createElement('canvas');
        // preserveDrawingBuffer: the picture is copied again on frames that don't re-render
        gl = canvas.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: true });
        if (!gl || !initProgram()) {
            failed = true;
            console.warn('Draw 3D needs WebGL 2');
            return;
        }
        // iOS drops contexts under memory pressure; the pieces are kept here, so re-upload them
        canvas.addEventListener('webglcontextlost', e => e.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => {
            if (initProgram()) upload();
        });
        if (example) pieces = [bake({ lines: [heart()], matrix: basis([0, 0]), depth: 0, shift: [0, 0], win: [0, 0, 1] })];
        upload();
    }

    // Returns the layer's canvas, re-rendered if it changed. paused: hold the animation.
    function render(paused) {
        if (failed) return null;
        if (!canvas) init();
        if (failed || gl.isContextLost()) return null;

        const scale = Math.min(1, MAX_SIDE / Math.max(window.innerWidth, window.innerHeight));
        const width = Math.round(window.innerWidth * scale), height = Math.round(window.innerHeight * scale);
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            dirty = true;
        }

        const now = performance.now();
        const spinning = spin && !paused && !pending && now - lastTouch > SPIN_RESUME_MS;
        if (spinning) rotation[0] += SPIN_SPEED * Math.min(now - lastRender, 100) / 1000;
        if (!dirty && !spinning && (paused || !rainbow || now - lastRender < ANIMATION_MS)) return canvas;

        gl.viewport(0, 0, width, height);
        gl.uniform1f(uniforms.t, now / 1000);
        gl.uniform1i(uniforms.mode, mode);
        gl.uniform1f(uniforms.rainbow, rainbow ? 1 : 0);
        gl.uniform2f(uniforms.rot, rotation[0], rotation[1]);
        gl.uniform2f(uniforms.res, width, height);
        gl.uniform1f(uniforms.zoom, zoom);
        gl.uniform1f(uniforms.blend, BLEND + smooth * SMOOTH_BLEND);
        gl.uniform2f(uniforms.shift, shift[0], shift[1]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        dirty = false;
        lastRender = now;
        renders++;
        return canvas;
    }

    // Draws the layer, and the line being sketched, onto the composited picture
    function composite(ctx, paused) {
        const picture = render(paused);
        if (picture) ctx.drawImage(picture, 0, 0, ctx.canvas.width, ctx.canvas.height);
        if (!pending) return;
        ctx.save();
        ctx.strokeStyle = rainbow ? '#fff' : brush;
        ctx.lineWidth = 6;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        pending.forEach(({ x, y }) => ctx.lineTo(x, y));
        ctx.stroke();
        ctx.restore();
    }

    // One stroke (finger or mouse drag) in window pixels
    function start(point) {
        pending = [point];
        lastTouch = performance.now();
    }

    function move(point) {
        if (!pending) return;
        pending.push(point);
        lastTouch = performance.now();
    }

    // False when the stroke didn't fit any more
    function end() {
        const line = pending;
        pending = null;
        lastTouch = performance.now();
        if (!line) return true;
        if (example) {
            // the first stroke replaces the starter shape
            pieces = [];
            example = false;
        }
        return addLine(line.map(toUv));
    }

    const cancel = () => { pending = null; };

    // Rotates by a drag of dx, dy pixels
    function turn(dx, dy) {
        rotation[0] -= dx * 0.01;
        rotation[1] = Math.max(-1.4, Math.min(1.4, rotation[1] - dy * 0.01));
        lastTouch = performance.now();
        dirty = true;
    }

    // Moves the shape on screen by a drag of dx, dy pixels, no further than a screen edge
    function pan(dx, dy) {
        const perPixel = 2 * VIEW / Math.max(window.innerWidth, window.innerHeight);
        shift = [shift[0] + dx * perPixel, shift[1] - dy * perPixel].map(v => Math.max(-VIEW, Math.min(VIEW, v)));
        lastTouch = performance.now();
        dirty = true;
    }

    // Nearer (factor over 1) or farther
    function scale(factor) {
        zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
        lastTouch = performance.now();
        dirty = true;
    }

    function setSmooth(amount) {
        if (amount === smooth) return;
        smooth = amount;
        for (const piece of pieces) piece.field = blur(piece.raw);
        upload();
    }

    function setDrawing(on) {
        drawing = on;
        pending = null;
    }

    function setSpin(on) {
        spin = on;
        lastTouch = -Infinity; // starts at once
    }

    function setMode(next) {
        mode = next;
        dirty = true;
    }

    // The brush color, and whether the shape shows rainbow colors instead
    function setPaint(color, asRainbow) {
        if (color === brush && asRainbow === rainbow) return;
        brush = color;
        rainbow = asRainbow;
        uploadColors();
    }

    // The last stroke
    function undo() {
        const piece = history.pop();
        if (!piece) return;
        piece.lines.pop();
        if (piece.lines.length) bake(piece);
        else pieces.splice(pieces.indexOf(piece), 1);
        upload();
    }

    function clear() {
        pieces = [];
        history = [];
        pending = null;
        example = false;
        zoom = 1;
        shift = [0, 0];
        upload();
    }

    return {
        composite, render, start, move, end, cancel, turn, pan, scale, setDrawing, setSpin, setMode, setPaint, setSmooth, undo, clear,
        get colors() { return pieces.map(p => p.color || null); },
        get drawing() { return drawing; },
        get spin() { return spin; },
        get rotation() { return [...rotation]; },
        get view() { return { zoom, shift: [...shift] }; },
        get strokes() { return history.length; },
        get renders() { return renders; }
    };
})();
