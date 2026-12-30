// Everything on screen is drawn here from plain paths, in one of four looks.
// Letters are my own fat-stroke skeletons in a 100 x 140 box, so no font is needed.
const Art = (() => {
  const LOOKS = {
    cartoon: { name: 'Cartoon', ink: '#2a1d3a', colors: ['#ff5a4d', '#ffb81f', '#2fb5a0', '#3f7df0', '#ff7fb0', '#8a5cf0'] },
    paper:   { name: 'Paper', ink: '#3b2a2a', colors: ['#d8432f', '#e9a21f', '#1f7a78', '#2d4f8f', '#c85a86', '#5f7d3a'] },
    crayon:  { name: 'Crayon', ink: '#3a3140', colors: ['#e23b30', '#f08a12', '#2e9a4b', '#2d6fd2', '#d6469a', '#7a48b8'] },
    bedtime: { name: 'Bedtime', ink: '#1c2a45', colors: ['#f5b8a0', '#f7d98a', '#a8dcc4', '#9cc7f2', '#e9b3d3', '#c7bdf2'] },
  };

  // path, then where the eyes sit
  const O = 'M50 18C4 18 4 122 50 122C96 122 96 18 50 18Z';
  const P = 'M22 122V18H50C90 18 90 78 50 78H22';
  const GLYPHS = {
    A: ['M18 122L50 18L82 122M31 88H69', 50, 30], B: ['M22 122V18H50a24 24.5 0 0 1 0 49H22M50 67H54a27 27.5 0 0 1 0 55H22', 23, 44],
    C: ['M80 40C70 8 18 8 18 70C18 132 70 132 80 100', 23, 62], D: ['M22 18V122H40C98 122 98 18 40 18Z', 23, 60],
    E: ['M78 18H22V122H78M22 70H68', 23, 44], F: ['M78 18H22V122M22 70H66', 23, 44],
    G: ['M80 38C68 8 18 8 18 70C18 132 82 132 82 78H56', 22, 60], H: ['M20 18V122M80 18V122M20 70H80', 50, 70],
    I: ['M50 18V122M28 18H72M28 122H72', 50, 52], J: ['M70 18V88C70 132 22 132 20 94', 70, 44],
    K: ['M22 18V122M78 18L24 76M42 60L80 122', 23, 46], L: ['M24 18V122H78', 24, 46],
    M: ['M16 122V18L50 76L84 18V122', 50, 72], N: ['M20 122V18L80 122V18', 50, 70],
    O: [O, 50, 20], P: [P, 23, 46], Q: [O + 'M58 92L84 126', 50, 20], R: [P + 'M48 78L80 122', 23, 46],
    S: ['M78 36C70 8 22 10 22 42C22 76 80 62 80 98C80 130 26 132 18 102', 50, 69], T: ['M16 18H84M50 18V122', 50, 20],
    U: ['M20 18V80C20 136 80 136 80 80V18', 50, 120], V: ['M18 18L50 122L82 18', 50, 108],
    W: ['M12 18L30 122L50 48L70 122L88 18', 50, 62], X: ['M20 18L80 122M80 18L20 122', 50, 70],
    Y: ['M18 18L50 68L82 18M50 68V122', 50, 68], Z: ['M20 18H80L20 122H80', 50, 19],
    0: ['M50 18C12 18 12 122 50 122C88 122 88 18 50 18Z', 50, 20], 1: ['M30 40L54 18V122M30 122H78', 54, 54],
    2: ['M20 46C24 6 80 10 78 46C77 72 36 90 20 122H80', 50, 20], 3: ['M22 30C40 8 78 14 76 42C75 62 58 67 44 67C62 67 82 74 81 96C80 128 36 130 18 108', 58, 67],
    4: ['M64 122V18L18 88H84', 64, 52], 5: ['M74 18H30L25 64C48 50 80 62 80 90C80 128 34 130 18 108', 52, 19],
    6: ['M70 18C40 30 20 60 20 88C20 134 80 134 80 90C80 56 34 54 22 82', 52, 63], 7: ['M18 18H80L42 122', 50, 19],
    8: ['M50 68C14 62 18 18 50 18C82 18 86 62 50 68C8 74 10 122 50 122C90 122 92 74 50 68Z', 50, 68],
    9: ['M30 122C60 110 80 80 80 52C80 6 20 6 20 50C20 84 66 86 78 58', 50, 20],
  };
  // filled shapes for every key that is not a letter or number
  const SHAPES = {
    circle: ['M50 20A50 50 0 1 1 49.9 20Z', 50, 62], square: ['M8 28H92V112H8Z', 50, 62],
    triangle: ['M50 20L98 112H2Z', 50, 78], heart: ['M50 116C-20 66 6 16 32 22C44 24 50 36 50 40C50 36 56 24 68 22C94 16 120 66 50 116Z', 50, 58],
    star: ['M50 14L65 48L102 52L74 77L82 114L50 95L18 114L26 77L-2 52L35 48Z', 50, 66],
    flower: ['M50 44C28 0 84 0 60 46C98 14 116 68 68 72C112 92 74 134 54 92C44 138 -4 104 36 74C-14 78 -4 18 42 46Z', 51, 66],
  };

  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  // Shadows lean toward violet and stay saturated, so yellow turns orange rather than brown
  const shadow = (col, amount = 1) => {
    const [r, g, b] = hex(col).map(v => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo;
    if (d < .04) return mix(col, '#7f83c0', .28 * amount);
    const s = d / (1 - Math.abs(2 * l - 1)), h = ((hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360;
    const toward = ((265 - h + 540) % 360) - 180;
    return `hsl(${h + Math.sign(toward) * Math.min(Math.abs(toward), 17 * amount)} ${Math.min(100, s * 80)}% ${l * 100 * (1 - .24 * amount)}%)`;
  };
  // where the light catches each filled shape
  const GLOSS = { circle: 'M14 62C16 47 26 36 39 33M50 31h1', square: 'M19 62V44Q19 39 24 39H42M56 39h1', triangle: 'M32 70L43 50M47 41l.5 -1', heart: 'M12 52C11 41 17 34 27 33M37 37l1 1',
    star: 'M41 57L47 38M20 60h12', flower: 'M37 34C36 27 41 21 48 21M15 58C17 54 22 52 27 53' };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const makeGrain = strength => {
    const g = canvas(256, 256), c = g.getContext('2d'), d = c.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = rnd() < strength ? rnd() * 255 : 0;
    c.putImageData(d, 0, 0);
    return g;
  };
  const waxGrain = makeGrain(.42), paperGrain = makeGrain(.5);
  function grain(ctx, img, op, alpha) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = alpha;
    ctx.fillStyle = ctx.createPattern(img, 'repeat'); ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }

  function body(c, p, w, col) {
    c.lineJoin = c.lineCap = 'round'; c.fillStyle = c.strokeStyle = col;
    if (p.fill) c.fill(p.path);
    if (w > 0) { c.lineWidth = w; c.stroke(p.path); }
  }

  // One part, in the chosen look. p: {path, fill, col, lw, out (outline), hero (is a letter), flat}
  function paint(ctx, p, look) {
    const L = LOOKS[look], lw = p.lw ?? (p.fill ? 8 : 32), out = p.out ?? 6, m = ctx.getTransform(), k = m.a;
    const T = canvas(ctx.canvas.width, ctx.canvas.height), t = T.getContext('2d');
    t.setTransform(m);
    const atop = fn => { t.save(); t.globalCompositeOperation = 'source-atop'; fn(); t.restore(); };
    const d = p.shade ?? (p.fill ? 9 : 7);

    if (look === 'cartoon') {
      if (out) body(ctx, p, lw + out * 2, L.ink);
      body(t, p, lw, shadow(p.col, out ? 1 : .45));
      atop(() => { t.translate(-d, -d * 1.1); body(t, p, lw, p.col); });
      if (p.hero) {
        // third tone: a lighter band along the lit edge, then the gloss
        const R = canvas(T.width, T.height), r = R.getContext('2d'); r.setTransform(m);
        body(r, p, lw, mix(p.col, '#ffffff', .3)); r.globalCompositeOperation = 'destination-out'; r.translate(4.5, 5); body(r, p, lw, '#000');
        atop(() => { t.setTransform(1, 0, 0, 1, 0, 0); t.drawImage(R, 0, 0); });
        atop(() => {
          t.lineCap = t.lineJoin = 'round'; t.lineWidth = p.gloss ? 6 : 5; t.strokeStyle = 'rgba(255,255,255,.92)';
          if (p.gloss) return t.stroke(new Path2D(p.gloss));
          t.translate(-7, -7); t.setLineDash([26, 14, 3, 600]); t.stroke(p.path);
        });
      }
    } else if (look === 'paper') {
      if (p.hero) {
        const B = canvas(T.width, T.height), b = B.getContext('2d'); b.setTransform(m); body(b, p, lw + 14, '#fff6e2');
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.shadowColor = 'rgba(50,25,20,.4)'; ctx.shadowBlur = 14 * k; ctx.shadowOffsetY = 7 * k; ctx.drawImage(B, 0, 0); ctx.restore();
      }
      body(t, p, lw, p.col);
      grain(t, paperGrain, 'source-atop', .09);
    } else if (look === 'crayon') {
      body(t, p, lw, mix(p.col, '#fbf7ec', .45));
      atop(() => {
        t.strokeStyle = p.col; t.lineCap = 'round'; t.globalAlpha = .6;
        const W = T.width / k, H = T.height / k, ox = -m.e / k, oy = -m.f / k, gap = p.gap ?? 7;
        for (let x = -H; x < W; x += gap) {
          t.lineWidth = gap * (.45 + rnd() * .5); t.beginPath();
          t.moveTo(ox + x + rnd() * 5, oy + H); t.lineTo(ox + x + H * .8 + rnd() * 9, oy); t.stroke();
        }
      });
      if (out) {
        const R = canvas(T.width, T.height), r = R.getContext('2d'); r.setTransform(m);
        body(r, p, lw + 5, mix(p.col, '#2a1a2a', .28));
        r.globalCompositeOperation = 'destination-out'; r.translate(.8, -.6); body(r, p, lw - 4, '#000');
        t.save(); t.setTransform(1, 0, 0, 1, 0, 0); t.drawImage(R, 0, 0); t.restore();
      }
      grain(t, waxGrain, 'destination-out', .5);
    } else {
      body(t, p, lw, mix(p.col, '#22345c', .25));
      atop(() => { t.translate(-d * .7, -d * .8); body(t, p, lw, p.col); });
      if (p.hero && !p.fill) atop(() => {
        t.lineWidth = 3; t.lineCap = 'round'; t.setLineDash([8, 9]); t.strokeStyle = mix(p.col, '#22345c', .38); t.stroke(p.path);
      });
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (look === 'paper' && !p.flat) { ctx.shadowColor = 'rgba(50,25,20,.32)'; ctx.shadowBlur = 8 * k; ctx.shadowOffsetY = 4 * k; }
    if (look === 'bedtime' && p.hero) { ctx.shadowColor = p.col + '55'; ctx.shadowBlur = 24 * k; }
    ctx.drawImage(T, 0, 0); ctx.restore();
  }

  const part = (d, col, o = {}) => ({ path: new Path2D(d), fill: true, col, ...o });
  const ell = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;

  // A picture made of parts: w x h units drawn at `scale`, with room around it for outlines and shadows
  function sprite(parts, w, h, scale, look, pad = 34) {
    const c = canvas((w + pad * 2) * scale, (h + pad * 2) * scale), x = c.getContext('2d');
    x.setTransform(scale, 0, 0, scale, pad * scale, pad * scale);
    if (look === 'cartoon' && parts[0].hero) { x.save(); x.globalAlpha = .2; x.translate(8, 10); for (const p of parts) body(x, p, (p.lw ?? (p.fill ? 8 : 32)) + 12, LOOKS.cartoon.ink); x.restore(); }
    for (const p of parts) paint(x, p, look);
    return { img: c, w, h, pad, scale };
  }
  // draw centred on x,y; s = size multiplier
  function put(ctx, sp, x, y, s = 1, rot = 0, sx = 1, sy = 1, alpha = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * sx, s * sy); ctx.globalAlpha *= alpha;
    ctx.drawImage(sp.img, -sp.w / 2 - sp.pad, -sp.h / 2 - sp.pad, sp.w + sp.pad * 2, sp.h + sp.pad * 2); ctx.restore();
  }

  const cache = new Map();
  function cached(key, make) {
    if (!cache.has(key)) { if (cache.size > 300) cache.delete(cache.keys().next().value); cache.set(key, make()); }
    return cache.get(key);
  }
  const glyphOf = ch => GLYPHS[ch] || SHAPES[ch];
  const glyph = (ch, col, scale, look) => cached([ch, col, scale.toFixed(2), look].join(), () =>
    sprite([{ path: new Path2D(glyphOf(ch)[0]), fill: !!SHAPES[ch], col, hero: true, gloss: GLOSS[ch] }], 100, 140, scale, look));

  // the dotted outline of a number
  const dotted = (ch, look, scale) => cached(['dotted', ch, look, scale].join(), () => {
    const pad = 10, c = canvas((100 + pad * 2) * scale, (140 + pad * 2) * scale), x = c.getContext('2d');
    x.setTransform(scale, 0, 0, scale, pad * scale, pad * scale); x.strokeStyle = look === 'bedtime' ? '#dfe8f5' : LOOKS[look].ink;
    x.lineWidth = 6; x.lineCap = 'round'; x.setLineDash([1, 13]); x.stroke(new Path2D(glyphOf(ch)[0]));
    return { img: c, w: 100, h: 140, pad, scale };
  });

  // Eyes and smile, drawn live so they can blink and look around. Units are glyph units.
  function face(ctx, ch, look, blink, lx, ly, wow) {
    const [, x, y] = glyphOf(ch), big = SHAPES[ch] ? 1.35 : 1, ink = LOOKS[look].ink;
    ctx.save(); ctx.translate(x, y); ctx.scale(big, big); ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const ex = s * 8.6;
      if (look === 'bedtime' || blink) {
        ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(ex, -1, 4.6, .25, Math.PI - .25); ctx.stroke(); continue;
      }
      ctx.fillStyle = '#fff'; ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(ex, 0, 7.6, 8.8, 0, 0, 7); ctx.fill(); if (look !== 'paper') ctx.stroke();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(ex + lx * 2.6, ly * 3, 4.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + lx * 2.6 - 1.4, ly * 3 - 1.6, 1.3, 0, 7); ctx.fill();
    }
    if (SHAPES[ch]) { ctx.fillStyle = look === 'bedtime' ? 'rgba(214,110,120,.35)' : 'rgba(255,90,110,.38)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 19, 9, 4.6, 3, 0, 0, 7); ctx.fill(); } }
    if (wow && look !== 'bedtime') {               // an open, delighted mouth for the first moment
      ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(6, 10); ctx.arc(0, 10, 6, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#ff7d8a'; ctx.beginPath(); ctx.ellipse(0, 14, 3.4, 2, 0, 0, 7); ctx.fill();
    } else { ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 9, 4.4, .3, Math.PI - .3); ctx.stroke(); }
    ctx.restore();
  }

  const FRIENDS = {
    duck: look => {
      const y = { cartoon: '#ffcf33', paper: '#f0b62c', crayon: '#f5b400', bedtime: '#f3dc97' }[look], o = { cartoon: '#ff8a2b', paper: '#d8632c', crayon: '#ee6a1a', bedtime: '#e9a676' }[look];
      return [[part('M88 146V166H106M112 146V166H130', o, { fill: false, lw: 8, shade: 2, out: 5 }),
        part('M150 40C170 38 188 46 190 53C182 63 166 65 150 60Z', o, { lw: 6, shade: 4, out: 5 }),
        part('M30 78C38 90 74 100 98 80C84 56 92 18 126 18C162 18 172 62 150 82C182 108 158 152 100 152C44 152 18 118 30 78Z', y, { out: 5 }),
        part('M64 104C72 138 116 138 126 104C106 96 84 96 64 104Z', mix(y, '#c06a10', .22), { lw: 5, shade: 4, out: 4 }),
        part(ell(134, 44, 5, 6.5), LOOKS[look].ink, { lw: 1, out: 0, shade: 0, flat: true })], 200, 172];
    },
    bear: look => {
      const b = { cartoon: '#b9713f', paper: '#a8683c', crayon: '#a9612f', bedtime: '#c39a7c' }[look], l = mix(b, '#ffe9c9', .62), ink = LOOKS[look].ink;
      return [[part(ell(66, 66, 36, 36), b, { out: 5 }), part(ell(234, 66, 36, 36), b, { out: 5 }), part(ell(66, 68, 17, 17), l, { out: 0, lw: 2, shade: 3, flat: true }), part(ell(234, 68, 17, 17), l, { out: 0, lw: 2, shade: 3, flat: true }),
        part('M50 330C50 260 90 236 150 236C210 236 250 260 250 330Z', b, { out: 5 }),
        part(ell(150, 150, 114, 104), b, { out: 5, shade: 12 }), part(ell(150, 192, 48, 36), l, { lw: 3, out: 0, shade: 5, flat: true }),
        part(ell(106, 142, 9, 12), ink, { lw: 1, out: 0, shade: 0, flat: true }), part(ell(194, 142, 9, 12), ink, { lw: 1, out: 0, shade: 0, flat: true }),
        part(ell(150, 174, 16, 11), ink, { lw: 2, out: 0, shade: 0, flat: true }),
        part('M150 186V198M130 200C136 214 164 214 170 200', ink, { fill: false, lw: 5, out: 0, shade: 0, flat: true })], 300, 330];
    },
    paw: look => {
      const b = { cartoon: '#b9713f', paper: '#a8683c', crayon: '#a9612f', bedtime: '#c39a7c' }[look], l = mix(b, '#ffe9c9', .62);
      return [[part('M14 60C8 14 92 14 86 60C100 110 92 170 84 200H16C8 170 0 110 14 60Z', b, { out: 5 }),
        part(ell(50, 74, 18, 14), l, { lw: 2, out: 0, shade: 3, flat: true }), part(ell(28, 48, 7, 8) + ell(50, 42, 7, 8) + ell(72, 48, 7, 8), l, { lw: 1, out: 0, shade: 0, flat: true })], 100, 200];
    },
    balloon: (look, col) => [[part('M50 128C40 160 62 180 48 214', LOOKS[look].ink, { fill: false, lw: 3, out: 0, shade: 0, flat: true }),
      part('M50 116L40 130H60Z', col, { lw: 4, out: 4, shade: 2 }), part('M50 8C2 8 2 74 50 116C98 74 98 8 50 8Z', col, { out: 5, shade: 11 }),
      part('M24 50C25 36 32 28 40 25', '#ffffff', { fill: false, lw: 6, out: 0, shade: 0, flat: true })], 100, 216],
    cloud: look => [[part('M36 96C4 94 6 54 40 56C44 16 104 8 120 42C152 20 190 42 180 68C204 76 200 98 178 97Z', { cartoon: '#ffffff', paper: '#fff3df', crayon: '#9cc3ea', bedtime: '#33507c' }[look], { out: 0, shade: 9 })], 204, 100],
  };
  const friend = (name, look, scale, col) => cached([name, look, scale.toFixed(2), col].join(), () => { const [p, w, h] = FRIENDS[name](look, col); return sprite(p, w, h, scale, look, 24); });

  // Backgrounds are laid out on 1920 x 1080 and cover the screen, resting on the bottom edge
  function background(look, W, H) {
    const c = canvas(W, H), x = c.getContext('2d'), s = Math.max(W / 1920, H / 1080);
    const place = () => x.setTransform(s, 0, 0, s, (W - 1920 * s) / 2, H - 1080 * s);
    const add = (d, col, o) => paint(x, part(d, col, { out: 0, ...o }), look);
    const wash = stops => { const g = x.createLinearGradient(0, 0, 0, H); stops.forEach((q, i) => g.addColorStop(i / (stops.length - 1), q)); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = g; x.fillRect(0, 0, W, H); place(); };
    const tree = (tx, ty, z, leaf, trunk, o = {}) => {
      add(`M${tx - 9 * z} ${ty}L${tx - 6 * z} ${ty - 90 * z}H${tx + 6 * z}L${tx + 9 * z} ${ty}Z`, trunk, { lw: 6, shade: 5, ...o });
      add(`M${tx - 62 * z} ${ty - 110 * z}C${tx - 80 * z} ${ty - 170 * z} ${tx - 40 * z} ${ty - 200 * z} ${tx - 20 * z} ${ty - 192 * z}C${tx} ${ty - 235 * z} ${tx + 60 * z} ${ty - 215 * z} ${tx + 52 * z} ${ty - 170 * z}C${tx + 92 * z} ${ty - 140 * z} ${tx + 66 * z} ${ty - 84 * z} ${tx + 30 * z} ${ty - 92 * z}C${tx} ${ty - 70 * z} ${tx - 50 * z} ${ty - 76 * z} ${tx - 62 * z} ${ty - 110 * z}Z`, leaf, { shade: 14 * z, ...o });
    };
    const house = (hx, hy, z, wall, roof, win, door, o = {}) => {
      add(`M${hx} ${hy}V${hy - 90 * z}H${hx + 130 * z}V${hy}Z`, wall, { shade: 8, ...o });
      add(`M${hx - 20 * z} ${hy - 88 * z}L${hx + 65 * z} ${hy - 160 * z}L${hx + 150 * z} ${hy - 88 * z}Z`, roof, { shade: 8, ...o });
      add(`M${hx + 22 * z} ${hy - 66 * z}h${32 * z}v${30 * z}h${-32 * z}Z`, win, { lw: 4, shade: 0, flat: true, ...o });
      add(`M${hx + 78 * z} ${hy}v${-56 * z}h${30 * z}v${56 * z}Z`, door, { lw: 4, shade: 4, flat: true, ...o });
    };

    const smile = (sx, sy, z, ink, asleep) => {
      x.save(); x.translate(sx, sy); x.scale(z, z); x.lineCap = 'round'; x.strokeStyle = x.fillStyle = ink; x.lineWidth = 6;
      for (const s of [-1, 1]) { x.beginPath(); if (asleep) { x.arc(s * 32, -8, 13, .3, Math.PI - .3); x.stroke(); } else { x.ellipse(s * 30, -10, 7, 10, 0, 0, 7); x.fill(); } }
      x.beginPath(); x.arc(0, 8, 17, .35, Math.PI - .35); x.stroke();
      x.fillStyle = 'rgba(240,110,90,.32)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 54, 14, 13, 8, 0, 0, 7); x.fill(); }
      x.restore();
    };
    const tuft = (gx, gy, col, z = 1) => add(`M${gx} ${gy}q${-4 * z} ${-18 * z} ${-13 * z} ${-22 * z}M${gx} ${gy}q0 ${-20 * z} ${2 * z} ${-30 * z}M${gx} ${gy}q${5 * z} ${-16 * z} ${15 * z} ${-20 * z}`, col, { fill: false, lw: 6 * z, shade: 0, flat: true });
    const daisy = (fx, fy, col, z) => { add([0, 1, 2, 3, 4, 5].map(i => ell(fx + Math.cos(i * 1.047) * 15 * z, fy + Math.sin(i * 1.047) * 15 * z, 9 * z, 9 * z)).join(''), col, { lw: 2, shade: 3, out: 3 }); add(ell(fx, fy, 9 * z, 9 * z), '#ffc83a', { lw: 2, shade: 2, out: 2.5 }); };

    if (look === 'cartoon') {
      wash(['#8fd3ee', '#a9def2', '#d9f3f1']);
      add(ell(1580, 220, 150, 150), '#c5eaf0', { shade: 0 }); add(ell(1580, 220, 96, 96), '#ffdf7d', { shade: 10 }); smile(1580, 222, 1, '#b8692a');
      add('M-40 800L190 600Q220 580 250 602L420 740L560 640Q585 622 612 642L900 830V1000H-40Z', '#a5d3e6', { shade: 0 });
      add('M1000 830L1200 668Q1225 650 1250 670L1420 800V1000H1000Z', '#b4dbe8', { shade: 0 });
      add('M-40 830C240 640 520 690 860 790C1200 850 1480 640 1980 760V1120H-40Z', '#a9dcae', { shade: 0 });
      add('M-40 900C300 770 620 850 960 890C1300 930 1600 770 1980 850V1120H-40Z', '#86cb8b', { shade: 14 });
      house(1490, 856, 1, '#fff0cf', '#f2857a', '#8fd3ee', '#8f6a55', { out: 4 });
      tree(1712, 862, 1, '#58b06b', '#8f6a55', { out: 4 }); tree(190, 880, 1.25, '#58b06b', '#8f6a55', { out: 4 }); tree(330, 884, .8, '#6cc07a', '#8f6a55', { out: 4 });
      add('M-40 1000C300 930 700 960 1000 985C1400 1015 1700 930 1980 965V1120H-40Z', '#66b974', { shade: 12 });
      add('M1570 866C1566 905 1420 915 1350 950C1270 992 1250 1040 1290 1120H1590C1500 1060 1450 1012 1500 968C1548 930 1606 905 1598 866Z', '#f4dfae', { shade: 7 });
      for (const [tx, ty] of [[470, 930], [700, 915], [930, 935], [1080, 1030], [560, 1040], [820, 1055], [1660, 1010]]) tuft(tx, ty, ty > 1000 ? '#489e5a' : '#64b372');
      add('M-60 1130C-70 960 60 930 110 985C150 930 250 950 250 1015C320 1010 350 1070 330 1130Z', '#3f9d5c', { out: 5, shade: 16 });
      add('M1980 1130V960C1920 925 1840 950 1830 1010C1760 1000 1710 1060 1730 1130Z', '#3f9d5c', { out: 5, shade: 16 });
      daisy(70, 1032, '#ffffff', 1.25); daisy(212, 1052, '#ffc2d8', 1); daisy(1880, 1026, '#ffffff', 1.25); daisy(1785, 1062, '#ffc2d8', .9); daisy(640, 1030, '#ffffff', .8); daisy(985, 1050, '#ffc2d8', .8);
    } else if (look === 'paper') {
      wash(['#f3c9a4', '#f7d9b8', '#fae6cc']); grain(x, paperGrain, 'source-over', .05);
      add(ell(1480, 420, 300, 300), '#f5bd8c'); add(ell(1480, 420, 220, 220), '#f0a26c'); add(ell(1480, 420, 140, 140), '#ea8050');
      const wave = (y, a, off) => { let p = `M-120 1140V${y}`; for (let i = -1; i < 9; i++) p += `Q${i * 240 + off + 60} ${y - a} ${i * 240 + off + 120} ${y}T${i * 240 + off + 240} ${y}`; return p + 'V1140Z'; };
      add(wave(790, 34, 0), '#8fc1b5'); add(wave(860, 38, 90), '#5fa39c');
      add('M330 848H590L548 912H374Z', '#d8432f', { lw: 4 }); add('M452 836V650L560 822Z', '#fff6e2', { lw: 3 }); add('M436 836V690L356 822Z', '#f7dcae', { lw: 3 });
      add('M1130 960C1120 850 1230 795 1340 825C1420 848 1450 900 1500 880C1480 850 1486 815 1512 792C1530 820 1552 828 1586 816C1586 868 1554 900 1520 915C1490 960 1420 985 1340 985H1150Z', '#2d4f8f', { lw: 4 });
      add('M1136 925C1200 965 1300 965 1360 985H1150Z', '#dfe5e6', { lw: 3 }); add(ell(1200, 885, 8, 9), '#fff6e2', { lw: 2, flat: true }); add(ell(1198, 886, 4, 5), '#2a1d2a', { lw: 1, flat: true });
      add('M1262 800C1262 760 1238 742 1212 748M1262 800C1262 752 1290 736 1314 748', '#fff6e2', { fill: false, lw: 11 });
      add(wave(930, 40, 30), '#3b8583'); add(wave(1005, 36, 140), '#24686b');
    } else if (look === 'crayon') {
      x.fillStyle = '#fbf7ec'; x.fillRect(0, 0, W, H); place(); grain(x, paperGrain, 'source-over', .035);
      add(ell(1800, 110, 120, 120), '#f9c62b', { out: 1 });
      add('M1640 150L1560 176M1668 226L1604 284M1742 282L1712 362M1836 296L1846 376', '#f9c62b', { fill: false, lw: 14 }); smile(1786, 112, 1.05, '#c4701c');
      add('M-40 930C300 880 560 950 960 920C1340 890 1600 950 1980 910V1120H-40Z', '#8cc870', { gap: 13 });
      house(250, 926, 1.35, '#f7dba0', '#e8756a', '#9cc8ee', '#a9754a', { out: 1 }); tree(1640, 930, 1.3, '#79bd6a', '#a9754a', { out: 1 }); tree(1800, 940, .9, '#93c95f', '#a9754a', { out: 1 });
      for (const [fx, q] of [[620, '#e88bb8'], [760, '#f2a24a'], [1330, '#a889d6']]) { add(`M${fx} 985V925`, '#5aa553', { fill: false, lw: 7 }); add([0, 1, 2, 3, 4].map(i => ell(fx + Math.cos(i * 1.257) * 17, 915 + Math.sin(i * 1.257) * 17, 11, 11)).join(''), q, { lw: 3 }); add(ell(fx, 915, 9, 9), '#f9c62b', { lw: 2 }); }
    } else {
      wash(['#15233f', '#203558', '#35557c']);
      x.fillStyle = '#dfe8f5';
      for (let i = 0; i < 46; i++) { x.globalAlpha = .25 + rnd() * .45; x.beginPath(); x.arc(rnd() * 1920, rnd() * 620, 1.6 + rnd() * 2.4, 0, 7); x.fill(); } x.globalAlpha = 1;
      add(ell(1540, 230, 170, 170), '#2a426a', { shade: 0 }); add(ell(1540, 230, 108, 108), '#f4e7bf', { shade: 10 });
      add(ell(1490, 170, 14, 14) + ell(1600, 290, 15, 15) + ell(1578, 158, 8, 8), '#e8d9ab', { lw: 1, shade: 0 }); smile(1540, 232, 1.1, '#8a7350', true);
      add('M-40 830C240 640 520 690 860 790C1200 850 1480 640 1980 760V1120H-40Z', '#29486b', { shade: 0 });
      add('M-40 900C300 770 620 850 960 890C1300 930 1600 770 1980 850V1120H-40Z', '#203b59', { shade: 0 });
      house(1490, 862, 1, '#3c5676', '#2b3f5e', '#f7d98a', '#2b3f5e'); tree(1712, 866, 1, '#2a4d5c', '#1b2f47'); tree(190, 884, 1.25, '#2a4d5c', '#1b2f47'); tree(330, 888, .8, '#2f5563', '#1b2f47');
      add('M-40 1000C300 930 700 960 1000 985C1400 1015 1700 930 1980 965V1120H-40Z', '#182e49', { shade: 0 });
      for (const [tx, ty] of [[470, 935], [820, 1040], [560, 1050], [1100, 1035], [1660, 1010]]) tuft(tx, ty, '#2a4a69');
      add('M-60 1130C-70 960 60 930 110 985C150 930 250 950 250 1015C320 1010 350 1070 330 1130Z', '#11233a', { shade: 0 }); add('M1980 1130V960C1920 925 1840 950 1830 1010C1760 1000 1710 1060 1730 1130Z', '#11233a', { shade: 0 });
      for (const [gx, gy] of [[150, 930], [290, 975], [620, 985], [905, 1010], [1240, 960], [1770, 960], [1400, 1040]]) { const g = x.createRadialGradient(gx, gy, 0, gx, gy, 26); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(.16, 'rgba(255,230,140,.6)'); g.addColorStop(1, 'rgba(255,230,140,0)'); x.fillStyle = g; x.fillRect(gx - 26, gy - 26, 52, 52); }
    }
    return c;
  }

  function cursor(look) {
    const s = sprite([part('M8 6L8 60L22 48L32 70L44 64L34 43L52 41Z', LOOKS[look].colors[1], { lw: 6, out: 4, shade: 4 })], 60, 76, .8, look, 8);
    return `url(${s.img.toDataURL()}) 9 9, auto`;
  }
  return { LOOKS, SHAPES: Object.keys(SHAPES), glyph, glyphOf, dotted, face, friend, put, background, cursor };
})();
