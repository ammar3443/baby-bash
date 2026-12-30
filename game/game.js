// Baby Smash. The Windows program (launcher) opens this page full screen, filters the keyboard,
// and reads the page title for saved settings and the quit signal.
const { LOOKS, SHAPES } = Art;
const stage = document.getElementById('stage'), ctx = stage.getContext('2d'), menu = document.getElementById('menu');
const pick = a => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- settings ---------- */
const CHOICES = { look: Object.keys(LOOKS), voice: ['off', 'say', 'turns'], sound: ['off', 'quiet', 'normal'], visitors: ['off', 'on'] };
const set = { look: 'cartoon', voice: 'off', sound: 'quiet', visitors: 'on' };
for (const [k, v] of new URLSearchParams(location.hash.slice(1))) if (CHOICES[k]?.includes(v)) set[k] = v;
const publish = () => { document.title = `Baby Smash [${new URLSearchParams(set)}]`; };
publish();

/* ---------- sound: soft marimba notes from one scale, so any smash sounds nice ---------- */
let ac, master;
function audio() {
  if (!ac) {
    ac = new AudioContext(); master = ac.createGain();
    const soft = ac.createBiquadFilter(), limit = ac.createDynamicsCompressor(); soft.type = 'lowpass'; soft.frequency.value = 2400;
    master.connect(soft).connect(limit).connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  master.gain.value = { off: 0, quiet: .16, normal: .38 }[set.sound];
  return ac;
}
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
function note(i, delay = 0) {
  if (set.sound === 'off') return;
  const a = audio(), t = a.currentTime + delay, f = SCALE[((i % 8) + 8) % 8];
  for (const [mult, vol, len] of [[1, .6, .9], [4, .1, .18]]) {
    const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * mult;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len);
  }
}
const tune = (...n) => n.forEach((v, i) => note(v, i * .16));

/* ---------- voice ---------- */
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
let voices = [], lastSaid = 0;
const loadVoices = () => { voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); };
loadVoices(); speechSynthesis.onvoiceschanged = loadVoices;
function bestVoice() {
  const order = [...(navigator.onLine ? [/Jenny.*Natural/i, /Aria.*Natural/i, /Natural/i] : []), /Zira/i];
  for (const r of order) { const v = voices.find(v => r.test(v.name) && (navigator.onLine || v.localService)); if (v) return v; }
  return voices.find(v => v.localService) || voices[0];
}
function say(text, urgent) {
  const now = performance.now();
  if (set.voice === 'off' || (!urgent && now - lastSaid < 900)) return;
  lastSaid = now;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), v = bestVoice();
  if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = .8; u.pitch = 1.1; u.volume = set.sound === 'quiet' ? .7 : 1;
  speechSynthesis.speak(u);
}
const spoken = ch => ch === 'A' ? 'ay' : ch >= '0' && ch <= '9' ? WORDS[ch] : ch;

/* ---------- stage ---------- */
let W, H, U, dpr, bg, clouds = [];
function layout() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; U = Math.min(W / 1.5, H) / 1080;
  stage.width = W * dpr; stage.height = H * dpr;
  bg = Art.background(set.look, W * dpr, H * dpr);
  clouds = [[.12, .13, 1.2], [.5, .08, .8], [.8, .24, 1]].map(([x, y, z]) => ({ x: x * W, y: y * H, z: z * 1.5 * U }));
  document.documentElement.style.cursor = Art.cursor(set.look);
}
const SIZE = 2.7;               // letter height = 140 * SIZE on a 1080 screen
let items = [], stars = [], visitor = null, turn = null, now = 0, latest = null;
const glyphScale = z => Math.ceil(z * U * dpr * 4) / 4;

function freeSpot() {
  const mx = 190 * U, my = 230 * U; let best, far = -1;
  for (let i = 0; i < 16; i++) {
    const x = mx + Math.random() * (W - 2 * mx), y = my + Math.random() * (H - 2 * my - 90 * U);
    const d = Math.min(1e9, ...items.filter(o => !o.bye).map(o => Math.hypot(o.x - x, o.y - y)));
    if (d > far) { far = d; best = [x, y]; }
  }
  return best;
}
let recent = [];
function add(ch, o = {}) {
  const col = pick(LOOKS[set.look].colors.filter(c => !recent.includes(c))); recent = [col, ...recent].slice(0, 4);
  const [x, y] = o.x === undefined ? freeSpot() : [o.x, o.y];
  const it = { ch, col, x, y, z: SIZE, born: now, life: 7, tilt: (Math.random() - .5) * .22, blink: now + 1 + Math.random() * 3, ...o };
  items.push(it); latest = it;
  const live = items.filter(i => !i.bye && !i.keep);
  if (live.length > 6) live[0].bye = now;         // never more than six at once, so it stays calm
  return it;
}
const clearStage = () => items.forEach(i => { i.bye ||= now; });

function burst(x, y) {
  if (stars.length > 24) return;
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + Math.random() * .5; stars.push({ x, y, vx: Math.cos(a) * 230 * U, vy: Math.sin(a) * 230 * U - 90 * U, col: LOOKS[set.look].colors[i], z: .45 + Math.random() * .4, born: now, r: Math.random() * 6 }); }
}

/* ---------- take turns: the game says "one", leaves a gap for the child to say "two", then says it too ---------- */
function startTurn(n) {
  clearStage(); show(n);
  turn = { n, at: now + 1.4, reveal: now + 6 };
}
function show(n, x = W * .3) {
  const y = H * .42;
  if (n === 10) { add('1', { x: x - 125 * U, y, life: 9, keep: true, tilt: 0 }); add('0', { x: x + 125 * U, y, life: 9, keep: true, tilt: 0 }); }
  else add(String(n), { x, y, z: 3.4, life: 9, keep: true, tilt: 0 });
  const per = n > 5 ? 5 : n, gap = 92 * U;
  for (let i = 0; i < n; i++) items.push({ ch: 'star', col: LOOKS[set.look].colors[1], plain: true, keep: true, z: .6, born: now + .25 + i * .12, life: 9, tilt: 0, blink: 1e9,
    x: x + ((i % per) - ((i < 5 ? per : n - 5) - 1) / 2) * gap, y: y + (300 + (i / 5 | 0) * 92) * U });
  say(WORDS[n], true); note(n - 1);
}
function finishTurn(byKey) {
  const n = turn.n + 1; turn = null;
  show(n, W * .7);
  if (byKey && n < 10) { items.forEach(i => { if (i.born < now) i.bye ||= now + 2.2; }); turn = { n, at: now + 2.6, reveal: now + 7.5, flip: true }; }
}

/* ---------- keys and mouse ---------- */
let queue = [], nextOut = 0, smashes = 0, nextVisit = 14, visitAfter = 18, started = false;
function smash(ch, spoke) {
  started = true; smashes++;
  if (turn) {                                      // during a turn other keys only sparkle, so the number stays the focus
    if (ch === String(turn.n + 1) || (turn.n === 9 && ch === '0')) return finishTurn(true);
    if (ch >= '1' && ch <= '9') return startTurn(+ch);
    if (now > nextOut) { burst(W * (.15 + Math.random() * .7), H * .85); nextOut = now + .5; } return;
  }
  if (set.voice === 'turns' && ch >= '1' && ch <= '9') { queue = []; return startTurn(+ch); }
  if (queue.length < 2) queue.push(ch);            // a whole-palm smash becomes a few letters, not twenty
}
function release() {
  if (!queue.length || now < nextOut) return;
  const ch = queue.shift(); nextOut = now + (items.filter(i => !i.bye).length < 4 ? .16 : .5);   // nonstop smashing settles to two a second
  if (items.some(i => i.title)) items.forEach((i, k) => { if (i.title) i.bye ||= now + k * .03; });
  add(ch); note(ch.length > 1 ? SHAPES.indexOf(ch) : ch.charCodeAt(0));
  if (!visitor) say(spoken(ch));
}
addEventListener('keydown', e => {
  e.preventDefault();
  if (e.repeat) return;
  if (e.key === 'Escape') return toggleMenu();
  if (!menu.hidden) return;
  smash(/^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : pick(SHAPES));
});
addEventListener('keyup', e => e.preventDefault());
stage.addEventListener('pointerdown', e => {
  if (!menu.hidden) return;
  burst(e.clientX, e.clientY); const n = Math.random() * 5 | 0; tune(n, n + 2); smashes++;
  if (!turn) { clearTitle(); }
});
const clearTitle = () => { started = true; items.forEach(i => { if (i.title) i.bye ||= now; }); };
for (const ev of ['contextmenu', 'dragstart', 'selectstart']) addEventListener(ev, e => e.preventDefault());
addEventListener('wheel', e => { if (!e.target.closest?.('.card')) e.preventDefault(); }, { passive: false });

/* ---------- surprise visitors: one at a time, at least 25 seconds apart ---------- */
const VISITS = ['ducks', 'peekaboo', 'balloons', 'rainbow'];
let visitNo = Math.random() * 4 | 0;
function visit(kind) {
  visitor = { kind, t0: now, side: Math.random() < .5 ? .25 : .72 };
  if (kind === 'ducks') tune(2, 4, 2); if (kind === 'balloons') tune(0, 2, 4, 5); if (kind === 'rainbow') tune(0, 1, 2, 3, 4, 5);
}
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function drawVisitor(front) {
  const v = visitor; if (!v) return; const t = now - v.t0, look = set.look, sc = z => glyphScale(z);
  let over = false;
  if (v.kind === 'ducks' && front) {
    const x = -260 * U + t * 190 * U;
    [[0, 1.35], [230, .72], [370, .72]].forEach(([back, z], i) => {
      const hop = Math.abs(Math.sin(t * 5 + i)) * 12 * U;
      Art.put(ctx, Art.friend('duck', look, sc(z)), x - back * U, H - (60 + 86 * z) * U - hop, z * U, Math.sin(t * 5 + i) * .05);
    });
    over = x - 520 * U > W;
  } else if (v.kind === 'peekaboo' && front) {
    const z = 1.5 * U, x = W * v.side, up = ease(t / 1.2) * (1 - ease((t - 7.5) / 1.2)), y = H + 260 * U - up * 420 * U;
    Art.put(ctx, Art.friend('bear', look, sc(1.5)), x, y, z);
    const open = ease((t - 2.4) / .35) * (1 - ease((t - 4.4) / .35)) + ease((t - 5.6) / .35);
    for (const s of [-1, 1]) Art.put(ctx, Art.friend('paw', look, sc(1.5)), x + s * (46 + open * 92) * z, y + (22 + open * 120) * z, z, s * (-.12 + open * .3));
    if (!v.said && t > 2.4) { v.said = 1; tune(3, 5); say('Peekaboo!', true); }
    if (v.said === 1 && t > 5.6) { v.said = 2; tune(3, 5); }
    over = t > 9;
  } else if (v.kind === 'balloons' && !front) {
    for (let i = 0; i < 5; i++) {
      const y = H + 200 * U - Math.max(0, t - i * .7) * 130 * U;
      Art.put(ctx, Art.friend('balloon', look, sc(1.3), LOOKS[look].colors[i]), W * (.14 + i * .18) + Math.sin(t * .9 + i * 2) * 26 * U, y, 1.3 * U, Math.sin(t * .9 + i * 2) * .06);
      over = y < -200 * U;
    }
  } else if (v.kind === 'rainbow' && !front) {
    ctx.save(); ctx.globalAlpha = .8 * (1 - ease((t - 8) / 2)); ctx.lineCap = 'butt'; ctx.lineWidth = 45 * U;
    [0, 1, 2, 3, 5].forEach((c, i) => { ctx.strokeStyle = LOOKS[look].colors[c]; ctx.beginPath(); ctx.arc(W / 2, H * .92, (760 - i * 44) * U, Math.PI, Math.PI * (1 + ease(t / 3.5))); ctx.stroke(); });
    ctx.restore(); over = t > 10;
  }
  if (over) { visitor = null; visitAfter = now + 25; nextVisit = smashes + 14; }
}

/* ---------- drawing ---------- */
function drawItem(i) {
  const age = now - i.born; if (age < 0) return true;
  if (i.tx !== undefined) i.x += (i.tx - i.x) * .08;
  if (!i.bye && !i.title && age > i.life) i.bye = now;
  let s = 1 - Math.exp(-7 * age) * Math.cos(11 * age), sq = Math.exp(-5 * age) * Math.sin(14 * age) * .16, a = 1, y = i.y + Math.sin(age * 1.5 + i.x) * 7 * U;
  if (i.bye && now > i.bye) { const q = (now - i.bye) / .7; if (q >= 1) return false; s *= 1 - ease(q); a = 1 - q * q; }
  const rot = i.tilt + Math.sin(age * 1.2 + i.y) * .025, z = i.z * U;
  Art.put(ctx, Art.glyph(i.ch, i.col, glyphScale(i.z), set.look), i.x, y, z * s, rot, 1 + sq, 1 - sq, a);
  if (!i.plain) {
    if (now > i.blink + .14) i.blink = now + 2 + Math.random() * 4;
    const t = latest && latest !== i ? latest : null, dx = t ? t.x - i.x : 0, dy = t ? t.y - i.y : 0, d = Math.hypot(dx, dy) || 1;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(i.x, y); ctx.rotate(rot); ctx.scale(z * s * (1 + sq), z * s * (1 - sq)); ctx.translate(-50, -70);
    Art.face(ctx, i.ch, set.look, now > i.blink, dx / d, dy / d); ctx.restore();
  }
  return true;
}
function drawStars(dt) {
  stars = stars.filter(s => {
    const q = (now - s.born) / 1.5; if (q >= 1) return false;
    s.vx *= 1 - 1.6 * dt; s.vy += 210 * U * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    Art.put(ctx, Art.glyph('star', s.col, glyphScale(1), set.look), s.x, s.y, s.z * U * Math.min(1, q * 9) * 1.3, s.r + q * 1.5, 1, 1, 1 - ease((q - .6) / .4));
    return true;
  });
}
function drawGhost() {                              // dotted outline of the number that comes next
  if (!turn || now < turn.at) return;
  const n = turn.n + 1, z = (n === 10 ? 2.4 : 3.4) * U * (1 + Math.sin(now * 2.4) * .02);
  ctx.save(); ctx.globalAlpha = Math.min(1, now - turn.at) * .75; ctx.strokeStyle = set.look === 'bedtime' ? '#dfe8f5' : LOOKS[set.look].ink;
  ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.setLineDash([1, 13]);
  String(n).split('').forEach((ch, i, all) => { ctx.save(); ctx.translate(W * .7 + (i - (all.length - 1) / 2) * 250 * U, H * .42); ctx.scale(z, z); ctx.translate(-50, -70); ctx.stroke(new Path2D(Art.glyphOf(ch)[0])); ctx.restore(); });
  ctx.restore();
}
function step(dt) {
  now += dt;
  if (turn?.flip && now > turn.at) { const n = turn.n; turn = { n, at: now, reveal: now + 5 }; items.forEach(i => { if (!i.bye) { i.tx = i.x - W * .4; } }); }
  if (turn && now > turn.reveal) finishTurn(false);
  if (!turn) release();
  if (set.visitors === 'on' && !visitor && !turn && smashes >= nextVisit && now > visitAfter) visit(VISITS[visitNo++ % 4]);
}
function draw(dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const c of clouds) { c.x += 7 * U * dt; if (c.x > W + 180 * c.z) c.x = -180 * c.z; Art.put(ctx, Art.friend('cloud', set.look, glyphScale(2)), c.x, c.y, c.z, 0, 1, 1, .9); }
  drawVisitor(false); drawGhost();
  items = items.filter(drawItem);
  drawVisitor(true); drawStars(dt);
}
let last = 0;
function frame(t) {
  const dt = clamp((t - last) / 1000, 0, .05); last = t;
  if (menu.hidden) { step(dt); draw(dt); }
  requestAnimationFrame(frame);
}
function title() {
  const put = (word, y, z) => [...word].forEach((ch, i) => items.push({ ch, col: LOOKS[set.look].colors[(i + word.length) % 6], z, title: true, keep: true, born: now + .15 + i * .1, life: 1e9, tilt: (i % 2 ? .07 : -.07), blink: now + 2 + i * .7,
    x: W / 2 + (i - (word.length - 1) / 2) * 122 * z * U, y }));
  put('BABY', H * .27, 2.4); put('SMASH', H * .64, 2.4);
}

/* ---------- menu ---------- */
const HINT = {
  off: 'Letters and numbers appear without being spoken.',
  say: 'The game says each letter and number as it pops up.',
  turns: 'Press 1: the game says "one", leaves about five seconds for "two", then says "two" itself. Letters are spoken too.',
};
let idle;
const stayOpen = () => { clearTimeout(idle); idle = setTimeout(() => { if (!menu.hidden) toggleMenu(); }, 20000); };
function toggleMenu() {
  menu.hidden = !menu.hidden; clearTimeout(idle); release_();
  if (!menu.hidden) { speechSynthesis.cancel(); drawLogo(); refresh(); stayOpen(); }
}
menu.addEventListener('pointermove', stayOpen); menu.addEventListener('pointerdown', stayOpen);
function drawLogo() {
  const c = document.getElementById('logo'), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
  [...'BABY SMASH'].forEach((ch, i) => { if (ch === ' ') return; const px = 58 + i * 102.5; Art.put(x, Art.glyph(ch, LOOKS.cartoon.colors[i % 6], 1.25, 'cartoon'), px, 96, 1, i % 2 ? .05 : -.05); });
}
function buildLooks() {
  for (const id of CHOICES.look) {
    const b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('span'); c.width = 320; c.height = 240;
    const x = c.getContext('2d'); x.drawImage(Art.background(id, 320, 240), 0, 0);
    Art.put(x, Art.glyph('B', LOOKS[id].colors[0], 1.25, id), 160, 112, 1.2); x.translate(160, 112); x.scale(1.2, 1.2); x.translate(-50, -70); Art.face(x, 'B', id, false, 0, 0);
    s.textContent = LOOKS[id].name; b.append(c, s); b.dataset.v = id; document.getElementById('looks').append(b);
  }
  document.getElementById('looks').dataset.key = 'look';
}
function refresh() {
  menu.querySelectorAll('[data-key]').forEach(g => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', set[g.dataset.key] === b.dataset.v)));
  document.getElementById('voiceHint').textContent = HINT[set.voice];
}
menu.addEventListener('click', e => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  const key = b.closest('[data-key]').dataset.key; set[key] = b.dataset.v; publish(); refresh();
  if (key === 'look') { items = []; stars = []; turn = null; layout(); if (!started) title(); draw(0); }
  if (key === 'sound') { audio(); note(4); }
  if (key === 'voice') { turn = null; say(set.voice === 'turns' ? 'one' : 'hello', true); }
});
document.getElementById('back').onclick = toggleMenu;
// Quit needs a one second press, so a stray baby click cannot close the game
const quit = document.getElementById('quit'); let holding;
const release_ = () => { clearTimeout(holding); quit.classList.remove('holding'); };
quit.addEventListener('pointerdown', e => { quit.setPointerCapture(e.pointerId); quit.classList.add('holding'); holding = setTimeout(() => { document.title = 'Baby Smash [quit]'; window.close(); }, 1000); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) quit.addEventListener(ev, release_);

let resizing; addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { items = items.filter(i => !i.title); layout(); if (!started) title(); }, 150); });
layout(); buildLooks(); refresh(); title(); requestAnimationFrame(frame);
