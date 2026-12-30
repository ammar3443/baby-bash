// Firefox and Safari can be slow at drawing many tilted pictures on a 2D canvas. This stands in for the
// small part of the 2D canvas API that the game uses (pictures, ellipses and arcs) and draws it with the
// graphics card instead. Returns null when there is none, and the game uses the normal canvas.
function glContext(stage) {
  const gl = stage.getContext('webgl2', { alpha: false, antialias: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const N = 24, MAX = 1024, data = new Float32Array(N * MAX);
  let count = 0, texture = null, textures, uSize;

  const VERTEX = `#version 300 es
    layout(location=0) in vec4 m; layout(location=1) in vec4 mt; layout(location=2) in vec4 box; layout(location=3) in vec4 col; layout(location=4) in vec4 shape; layout(location=5) in vec4 arc;
    uniform vec2 size; out vec2 p, uv; flat out vec4 vCol, vShape, vArc; flat out float px;
    void main() {
      uv = vec2(gl_VertexID & 1, gl_VertexID >> 1); p = box.xy + uv * box.zw;
      vec2 at = vec2(m.x * p.x + m.z * p.y, m.y * p.x + m.w * p.y) + mt.xy;
      gl_Position = vec4(at / size * 2. - 1., 0, 1); gl_Position.y *= -1.;
      vCol = col; vShape = shape; vArc = arc; px = mt.z;
    }`;
  // shape: radius x, radius y, half line width, kind (0 picture, 1 filled, 2 lower half filled, 3 outline, 4 arc with round ends, 5 arc with flat ends)
  // arc: cos and sin of its middle, half its length
  const FRAGMENT = `#version 300 es
    precision highp float; in vec2 p, uv; flat in vec4 vCol, vShape, vArc; flat in float px; uniform sampler2D tex; out vec4 o;
    void main() {
      int kind = int(vShape.w + .5);
      if (kind == 0) { o = texture(tex, uv) * vCol.a; return; }
      vec2 r = vShape.xy; float hw = vShape.z, k = length(p / r), d = k < .001 ? -min(r.x, r.y) : (k - 1.) * k / length(p / (r * r));
      if (kind == 2) d = max(d, -p.y);
      if (kind >= 3) d = abs(d) - hw;
      if (kind >= 4) {
        vec2 q = vec2(dot(p, vArc.xy), abs(dot(p, vec2(-vArc.y, vArc.x)))), e = vec2(cos(vArc.z), sin(vArc.z));
        if (atan(q.y, q.x) > vArc.z) d = kind == 4 ? length(q - e * r.x) - hw : max(d, dot(q - e * r.x, vec2(-e.y, e.x)));
      }
      o = vec4(vCol.rgb, 1) * vCol.a * clamp(.5 - d / px, 0., 1.);
    }`;

  function setup() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.linkProgram(program); gl.useProgram(program); uSize = gl.getUniformLocation(program, 'size');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < N / 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, N * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    textures = new WeakMap(); texture = null; count = 0;
  }
  function flush() {
    if (!count) return;
    gl.viewport(0, 0, stage.width, stage.height); gl.uniform2f(uSize, stage.width, stage.height);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * N); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); count = 0;
  }
  function use(img) {
    let t = textures.get(img);
    if (t && t === texture) return;
    flush();
    if (t) gl.bindTexture(gl.TEXTURE_2D, t);
    else {
      textures.set(img, t = gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    texture = t;
  }

  // any CSS colour to numbers
  const reader = document.createElement('canvas').getContext('2d'), seen = new Map();
  function color(css) {
    let c = seen.get(css);
    if (!c) {
      reader.fillStyle = css; const v = reader.fillStyle;
      c = v[0] === '#' ? [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255).concat(1) : v.match(/[\d.]+/g).map((n, i) => i < 3 ? n / 255 : +n);
      seen.set(css, c);
    }
    return c;
  }

  const state = () => ({ m: [1, 0, 0, 1, 0, 0], globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt' });
  const stack = []; let path = null;
  function push(x, y, w, h, c, alpha, shape, arc) {
    if (count === MAX) flush();
    const m = ctx.m, area = Math.abs(m[0] * m[3] - m[1] * m[2]);
    data.set([m[0], m[1], m[2], m[3], m[4], m[5], 1 / Math.sqrt(area || 1e-9), 0, x, y, w, h, c[0], c[1], c[2], alpha, ...shape, ...arc], count++ * N);
  }
  function drawShape(kind, css, hw) {
    const s = path, c = color(css), mid = (s.a + s.b) / 2, half = Math.min(Math.PI, (s.b - s.a) / 2);
    ctx.save(); ctx.translate(s.x, s.y);
    const px = 1 / Math.sqrt(Math.abs(ctx.m[0] * ctx.m[3] - ctx.m[1] * ctx.m[2]) || 1e-9), rx = s.rx + hw + px, ry = s.ry + hw + px;
    push(-rx, -ry, rx * 2, ry * 2, c, c[3] * ctx.globalAlpha, [s.rx, s.ry, hw, kind], [Math.cos(mid), Math.sin(mid), half, 0]);
    ctx.restore();
  }
  const full = () => path.b - path.a >= Math.PI * 2 - .001;
  const ctx = Object.assign(state(), {
    flush,
    save() { const { m, globalAlpha, fillStyle, strokeStyle, lineWidth, lineCap } = ctx; stack.push({ m: m.slice(), globalAlpha, fillStyle, strokeStyle, lineWidth, lineCap }); },
    restore() { if (stack.length) Object.assign(ctx, stack.pop()); },
    setTransform(...m) { ctx.m = m; },
    translate(x, y) { const m = ctx.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; },
    scale(x, y) { const m = ctx.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; },
    rotate(r) { const [a, b, c, d, e, f] = ctx.m, k = Math.cos(r), s = Math.sin(r); ctx.m = [a * k + c * s, b * k + d * s, c * k - a * s, d * k - b * s, e, f]; },
    drawImage(img, x, y, w = img.width, h = img.height) { use(img); push(x, y, w, h, [1, 1, 1], ctx.globalAlpha, [1, 1, 0, 0], [1, 0, 0, 0]); },
    beginPath() { path = null; }, moveTo() {}, lineTo() {},       // only ever the flat top of the open mouth
    ellipse(x, y, rx, ry, _, a, b) { path = { x, y, rx, ry, a, b }; },
    arc(x, y, r, a, b) { path = { x, y, rx: r, ry: r, a, b }; },
    fill() { if (path && path.rx > 0) drawShape(full() ? 1 : 2, ctx.fillStyle, 0); },
    stroke() { if (path && path.rx > 0) drawShape(full() ? 3 : ctx.lineCap === 'round' ? 4 : 5, ctx.strokeStyle, ctx.lineWidth / 2); },
  });
  setup();
  stage.addEventListener('webglcontextlost', e => e.preventDefault());
  stage.addEventListener('webglcontextrestored', setup);
  return ctx;
}
