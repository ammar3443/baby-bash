// Baby Bonk. The Windows program (launcher) opens this page full screen, filters the keyboard,
// and reads the page title for saved settings and the quit signal.
const { LOOKS, SHAPES } = Art;
// The Windows launcher opens this page from disk; anything else is the website
const WEB = location.protocol !== 'file:', TOUCH = WEB && matchMedia('(hover: none) and (pointer: coarse)').matches;
// Where Escape cannot be locked (Firefox, Safari, tablets) it always leaves full screen, so there you hold the corner label for the menu
const HOLD = TOUCH || (WEB && !navigator.keyboard?.lock);
const stage = document.getElementById('stage'), ctx = (WEB && !navigator.userAgentData && glContext(stage)) || stage.getContext('2d'), menu = document.getElementById('menu'), start = document.getElementById('start'), hint = document.getElementById('hint');
const pick = a => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

if (!window.speechSynthesis) { window.speechSynthesis = { getVoices: () => [], cancel() {}, speak() {} }; window.SpeechSynthesisUtterance = function () {}; }

/* ---------- settings ---------- */
const CHOICES = { look: Object.keys(LOOKS), voice: ['off', 'say', 'turns'], speaker: ['emma', 'ava', 'ana'], sound: ['off', 'quiet', 'normal'], visitors: ['off', 'on'], others: ['show', 'cover'] };
const set = { look: 'cartoon', voice: 'off', speaker: 'emma', chaos: 0, sound: 'quiet', visitors: 'on', others: 'show' };
let stored = ''; try { if (WEB) stored = localStorage.getItem('baby-bonk') || ''; } catch { }
for (const [k, v] of new URLSearchParams(location.hash.slice(1) || stored)) { if (CHOICES[k]?.includes(v)) set[k] = v; if (k === 'chaos') set.chaos = clamp(+v || 0, 0, 10); }
// the word after the brackets tells the launcher that the menu is open, so the page is alive and well
const publish = () => {
  if (WEB) { try { localStorage.setItem('baby-bonk', new URLSearchParams(set)); } catch { } return; }
  document.title = `Baby Bonk [${new URLSearchParams(set)}]${menu.hidden ? '' : ' menu'}`;
};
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
// Edge's natural voices need internet; without it the plain Windows voice steps in
let online = true;
const natural = () => online && navigator.onLine && voices.find(v => new RegExp(`\\b${set.speaker}(Multilingual)? Online.*Natural`, 'i').test(v.name));
const plain = () => voices.find(v => /Zira/i.test(v.name)) || voices.find(v => v.localService) || voices[0];
function say(text, urgent) {
  const at = performance.now();
  if (set.voice === 'off' || (!urgent && at - lastSaid < 900)) return;
  lastSaid = at; speechSynthesis.cancel();
  const speak = (v, retry) => {
    const u = new SpeechSynthesisUtterance(text);
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = .78; u.pitch = 1.18; u.volume = set.sound === 'quiet' ? .75 : 1;      // only the plain Windows voice obeys rate; the natural ones ignore it
    u.onerror = e => { if (retry && !/cancel|interrupt/.test(e.error)) { online = false; setTimeout(() => { online = true; }, 60000); speak(plain(), false); } };
    speechSynthesis.speak(u);
  };
  const best = natural(); speak(best || plain(), !!best);
}

/* ---------- stage ---------- */
let W, H, U, dpr, bg, clouds = [];
function layout() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; U = Math.min(W / 1.5, H) / 1080;
  stage.width = W * dpr; stage.height = H * dpr;
  bg = Art.background(set.look, W * dpr, H * dpr);
  clouds = [[.12, .13, 1.2], [.5, .08, .8], [.8, .24, 1]].map(([x, y, z]) => ({ x: x * W, y: y * H, z: z * 1.5 * U }));
  document.documentElement.style.cursor = Art.cursor(set.look);
}
const SIZE = 2.7;               // calm letter size: height = 140 * SIZE on a 1080 screen
const room = () => Math.round(6 + 74 * wild() ** 1.6);        // letters allowed at once: six when calm, eighty at full chaos
const size = () => SIZE * (6 / room()) ** .29;                // more letters means smaller ones, but still big enough to pile up
const wild = () => set.chaos / 10;  // 0 is calm, 1 is everything at once
let items = [], stars = [], puffs = [], visitor = null, turn = null, now = 0, latest = null;
const glyphScale = z => Math.ceil(z * U * dpr * 4) / 4;

function freeSpot() {
  const z = size() * U, mx = 72 * z, top = 88 * z, low = 88 * z + 90 * U * (1 - wild()); let best, far = -1;
  // calm letters look for the emptiest spot; the wilder it gets, the less they look and the more they land on each other
  const tries = Math.max(1, Math.round((16 + items.length) * (1 - wild()) ** 3));
  for (let i = 0; i < tries; i++) {
    const x = mx + Math.random() * (W - 2 * mx), y = top + Math.random() * (H - top - low);
    const d = Math.min(1e9, ...items.filter(o => !o.bye).map(o => Math.hypot(o.x - x, o.y - y)));
    if (d > far) { far = d; best = [x, y]; }
  }
  return best;
}
let recent = [];
// About two in three letters pop in and shrink away; the rest do something else
const ARRIVE = ['drop', 'roll', 'spin'], LEAVE = ['fall', 'burst', 'float'];
const mostly = (usual, others) => Math.random() < .64 ? usual : pick(others);
function add(ch, o = {}) {
  const col = pick(LOOKS[set.look].colors.filter(c => !recent.includes(c))); recent = [col, ...recent].slice(0, 4);
  const [x, y] = o.x === undefined ? freeSpot() : [o.x, o.y];
  const it = { ch, col, x, y, z: size() * (1 + (Math.random() - .5) * .6 * wild()), born: now, life: 7, tilt: (Math.random() - .5) * (.22 + .9 * wild()), blink: now + 1 + Math.random() * 3,
    arrive: o.keep ? 'pop' : mostly('pop', ARRIVE), leave: o.keep ? 'shrink' : mostly('shrink', LEAVE), dir: Math.random() < .5 ? -1 : 1, ...o };
  items.push(it); latest = it;
  const live = items.filter(i => !i.bye && !i.keep);
  if (live.length > room()) live[0].bye = now;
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
function show(n, x = W * .3, yay) {
  const y = H * .42;
  if (n === 10) { add('1', { x: x - 145 * U, y, life: 9, keep: true, tilt: 0 }); add('0', { x: x + 145 * U, y, life: 9, keep: true, tilt: 0 }); }
  else add(String(n), { x, y, z: 3.4, life: 9, keep: true, tilt: 0 });
  const per = n > 5 ? 5 : n, gap = 92 * U;
  for (let i = 0; i < n; i++) items.push({ ch: 'star', col: LOOKS[set.look].colors[1], plain: true, keep: true, z: .6, born: now + .25 + i * .12, life: 9, tilt: 0, blink: 1e9,
    x: x + ((i % per) - ((i < 5 ? per : n - 5) - 1) / 2) * gap, y: y + (300 + (i / 5 | 0) * 92) * U });
  say(WORDS[n] + '!' + (yay ? ' Yay!' : ''), true); note(n - 1);
}
function finishTurn(byKey) {
  const n = turn.n + 1; turn = null;
  show(n, W * .7, true);
  if (byKey && n < 10) { items.forEach(i => { if (i.born < now) i.bye ||= now + 2.2; }); turn = { n, at: now + 2.6, reveal: now + 7.5, flip: true }; }
}

/* ---------- keys and mouse ---------- */
let queue = [], nextOut = 0, smashes = 0, nextVisit = 14, visitAfter = 18, started = false;
// Keys less than a second apart are one string of smashing. Only its first number counts (spoken, or
// starting a turn); after that the voice stays quiet until the keys have been still for a second.
let lastKey = -9, counted = false;
const still = () => performance.now() / 1000 - lastKey > 1;
function begin() {
  if (!started && !HOLD) fading = setTimeout(() => { if (!hint.classList.contains('holding')) hint.classList.remove('show'); }, 6000);   // read on the first screen, gone soon after play starts
  started = true;
}
function smash(ch) {
  begin(); smashes++;
  if (still()) counted = false;
  lastKey = performance.now() / 1000;
  const first = !!WORDS[ch] && !counted; if (first) counted = true;
  if (turn) {                                      // during a turn other keys only sparkle, so the number stays the focus
    if (first && (ch === String(turn.n + 1) || (turn.n === 9 && ch === '0'))) return finishTurn(true);
    if (first && ch >= '1') return startTurn(+ch);
    if (wild() <= .5 && now > nextOut) { burst(W * (.15 + Math.random() * .7), H * .85); nextOut = now + .5; }
    if (wild() <= .5) return;
  } else if (first) {
    if (set.voice === 'turns' && ch >= '1') { queue = []; return startTurn(+ch); }
    if (set.voice !== 'off') { say(WORDS[ch] + '!', true); queue = [ch, ...queue].slice(0, wild() === 1 ? 1e9 : 2 + 20 * wild() ** 2); nextOut = now; return; }   // seen and heard together
  }
  // calm: a whole-palm smash becomes a few letters. Full chaos: every single key shows up
  if (wild() === 1 || queue.length < 2 + 20 * wild() ** 2) queue.push(ch);
}
function release() {
  while (queue.length && now >= nextOut) {
    const ch = queue.shift(), calm = 1 - wild();
    nextOut = calm ? now + (items.filter(i => !i.bye).length < 4 ? .16 : .5) * calm ** 1.5 : 0;   // calm settles to two letters a second
    if (items.some(i => i.title)) items.forEach((i, k) => { if (i.title) i.bye ||= now + k * .03; });
    add(ch); note(ch.length > 1 ? SHAPES.indexOf(ch) : ch.charCodeAt(0));
  }
}
addEventListener('keydown', e => {
  if (!start.hidden) { if (e.key === 'Escape' && !menu.hidden) toggleMenu(); return; }
  e.preventDefault();
  if (e.repeat) return;
  if (e.key === 'Escape') {
    if (!menu.hidden) return toggleMenu();
    holdEscape();
    return smash(pick(SHAPES));                      // for a baby, Escape is a key like any other
  }
  if (!menu.hidden) return;
  smash(/^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : pick(SHAPES));
});
addEventListener('keyup', e => { e.preventDefault(); if (e.key === 'Escape') letGo(); });
addEventListener('blur', () => letGo());

/* The menu needs Escape held for one second. A tap only shows the hint. */
let holding, fading;
function holdEscape() {
  clearTimeout(fading); clearTimeout(holding);
  hint.classList.add('show', 'holding');
  holding = setTimeout(() => { letGo(); if (!HOLD) hint.classList.remove('show'); if (menu.hidden) toggleMenu(); }, 1000);
}
function letGo() {
  clearTimeout(holding); if (!hint.classList.contains('holding')) return;
  hint.classList.remove('holding'); if (!HOLD) fading = setTimeout(() => hint.classList.remove('show'), 2500);
}
stage.addEventListener('pointerdown', e => {
  if (!menu.hidden || !start.hidden) return;
  if (e.pointerType === 'touch' && !turn) {        // no keyboard on a tablet, so every tap brings a letter or number
    begin(); clearTitle(); smashes++;
    const ch = pick(TAPS); add(ch, { x: e.clientX, y: e.clientY }); note(ch.charCodeAt(0));
    if (still()) counted = false; lastKey = performance.now() / 1000;
    if (WORDS[ch] && !counted) { counted = true; if (set.voice === 'turns' && ch >= '1') startTurn(+ch); else say(WORDS[ch] + '!', true); }
    return;
  }
  burst(e.clientX, e.clientY); const n = Math.random() * 5 | 0; tune(n, n + 2); smashes++;
  if (!turn) { clearTitle(); }
});
const TAPS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789123456789'];
const clearTitle = () => { begin(); items.forEach(i => { if (i.title) i.bye ||= now; }); };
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
  if (over) { visitor = null; visitAfter = now + 25 - 19 * wild(); nextVisit = smashes + 14; }
}

/* ---------- drawing ---------- */
const bounce = t => { t = clamp(t, 0, 1); const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; };
function puff(x, y, col, z) { if (puffs.length < 12) puffs.push({ x, y, col, z, born: now, turn: Math.random() * 6 }); }
function drawPuffs() {                              // a few soft dots where a letter popped
  puffs = puffs.filter(p => {
    const q = (now - p.born) / .5; if (q >= 1) return false;
    ctx.fillStyle = p.col; ctx.globalAlpha = 1 - q * q;
    for (let k = 0; k < 7; k++) { const a = p.turn + k * .898, r = (34 + 62 * (1 - (1 - q) ** 3)) * p.z; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, (k % 2 ? 6 : 9) * p.z * (1 - q), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; return true;
  });
}
function drawItem(i) {
  const age = now - i.born; if (age < 0) return true;
  if (i.tx !== undefined) i.x += (i.tx - i.x) * .08;
  if (!i.bye && !i.title && age > i.life) i.bye = now;
  const z = i.z * U;
  let s = 1, sq = 0, a = 1, x = i.x, y = i.y + Math.sin(age * 1.5 + i.x) * 7 * U, rot = i.tilt + Math.sin(age * 1.2 + i.y) * .025, wow = age < 1.1;
  if (i.arrive === 'drop') {                       // falls in from above and bounces
    y -= (i.y + 110 * z) * (1 - bounce(age / .9)); sq = age > .33 ? Math.exp(-7 * (age - .33)) * Math.sin(16 * (age - .33)) * .2 : -.06;
  } else if (i.arrive === 'roll') {                // rolls in from the nearer side
    const q = (1 - clamp(age / .9, 0, 1)) ** 3, side = i.x < W / 2 ? -1 : 1;
    x += side * ((side < 0 ? i.x : W - i.x) + 100 * z) * q; rot += side * 7 * q;
  } else if (i.arrive === 'spin') {                // twirls up from nothing
    const q = (1 - clamp(age / .7, 0, 1)) ** 3; s = 1 - q; rot += i.dir * 6 * q;
  } else { s = 1 - Math.exp(-7 * age) * Math.cos(11 * age); sq = Math.exp(-5 * age) * Math.sin(14 * age) * .16; }

  const t = i.bye ? now - i.bye : 0;
  if (t > 0) {
    if (i.leave === 'fall') {                      // loses its grip, hangs there wobbling, then drops off the screen
      const f = Math.max(0, t - .65); wow = true;
      rot += i.dir * (ease(t / .25) * .22 + Math.sin(t * 15) * .07 * (f ? 0 : 1) + f * 1.3); y += (ease(t / .25) * 16 + f * f * 1900) * U;
      if (y > H + 110 * z) return false;
    } else if (i.leave === 'burst') {              // swells up and pops
      if (t > .28) { puff(x, y, i.col, z); return false; }
      s *= 1 + ease(t / .28) * .28; rot += Math.sin(t * 60) * .03;
    } else if (i.leave === 'float') {              // drifts up and away like a balloon
      y -= (t * 70 + t * t * 170) * U; x += Math.sin(t * 2.2) * i.dir * 45 * U; rot += Math.sin(t * 2.2) * i.dir * .16;
      if (y < -110 * z) return false;
    } else { const q = t / .7; if (q >= 1) return false; s *= 1 - ease(q); a = 1 - q * q; }
  }
  Art.put(ctx, Art.glyph(i.ch, i.col, glyphScale(i.z), set.look), x, y, z * s, rot, 1 + sq, 1 - sq, a);
  if (!i.plain) {
    if (now > i.blink + .14) i.blink = now + 2 + Math.random() * 4;
    const to = latest && latest !== i ? latest : null, dx = to ? to.x - x : 0, dy = to ? to.y - y : 0, d = Math.hypot(dx, dy) || 1;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(z * s * (1 + sq), z * s * (1 - sq)); ctx.translate(-50, -70);
    Art.face(ctx, i.ch, set.look, now > i.blink, dx / d, dy / d, wow); ctx.restore();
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
  const n = turn.n + 1, z = (n === 10 ? SIZE : 3.4) * U * (1 + Math.sin(now * 2.4) * .02);
  ctx.save(); ctx.globalAlpha = Math.min(1, now - turn.at) * .75; 
  String(n).split('').forEach((ch, i, all) => { Art.put(ctx, Art.dotted(ch, set.look, Math.ceil(z * dpr * 2) / 2), W * .7 + (i - (all.length - 1) / 2) * 290 * U, H * .42, z); });
  ctx.restore();
}
function step(dt) {
  now += dt;
  if (turn?.flip && now > turn.at) { const n = turn.n; turn = { n, at: now, reveal: now + 5 }; items.forEach(i => { if (!i.bye) { i.tx = i.x - W * .4; } }); }
  if (turn && now > turn.reveal && (still() || now > turn.reveal + 5)) finishTurn(false);   // let the smashing settle first
  if (!turn || wild() > .5) release();
  if (set.visitors === 'on' && !visitor && !turn && smashes >= nextVisit && now > visitAfter) visit(VISITS[visitNo++ % 4]);
}
function draw(dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const c of clouds) { c.x += 7 * U * dt; if (c.x > W + 180 * c.z) c.x = -180 * c.z; Art.put(ctx, Art.friend('cloud', set.look, glyphScale(2)), c.x, c.y, c.z, 0, 1, 1, .9); }
  drawVisitor(false); drawGhost();
  items = items.filter(drawItem);
  drawPuffs(); drawVisitor(true); drawStars(dt);
  ctx.flush?.();
}
let last = 0;
function frame(t) {
  const dt = clamp((t - last) / 1000, 0, .05); last = t;
  if (menu.hidden) { step(dt); draw(dt); }
  requestAnimationFrame(frame);
}
function title() {
  const put = (word, y, z) => [...word].forEach((ch, i) => items.push({ ch, col: LOOKS[set.look].colors[(i + (word === 'BABY' ? 4 : 1)) % 6], z, title: true, keep: true, born: now + .15 + i * .1, life: 1e9, tilt: (i % 2 ? .07 : -.07), blink: now + 2 + i * .7,
    x: W / 2 + (i - (word.length - 1) / 2) * 122 * z * U, y }));
  put('BABY', H * .27, 2.4); put('BONK', H * .64, 2.4);
}

/* ---------- menu ---------- */
const HINT = {
  off: 'Nothing is spoken.',
  say: 'Press a number and the game says it. While keys are being smashed, it only says the first one.',
  turns: 'Press 1: the game says "one", leaves about five seconds for "two", then says it too.',
};
let idle;
const stayOpen = (ms = 20000) => { clearTimeout(idle); if (start.hidden) idle = setTimeout(() => { if (!menu.hidden) toggleMenu(); }, ms); };
function toggleMenu() {
  menu.hidden = !menu.hidden; clearTimeout(idle); publish();
  document.getElementById('quit').hidden = !start.hidden; document.getElementById('back').textContent = start.hidden ? 'Keep playing' : 'Done';
  if (!menu.hidden) { speechSynthesis.cancel(); drawLogo(); refresh(); stayOpen(8000); }     // opened by accident and nobody touches the mouse: back to the game
}
for (const ev of ['pointermove', 'pointerdown']) menu.addEventListener(ev, () => stayOpen());
function drawLogo() {
  const c = document.getElementById('logo'), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
  [...'BABY BONK'].forEach((ch, i) => { if (ch === ' ') return; const px = 58 + i * 102.5; Art.put(x, Art.glyph(ch, LOOKS.cartoon.colors[i % 6], 1.25, 'cartoon'), px, 96, 1, i % 2 ? .05 : -.05); });
}
function buildLooks() {
  for (const id of CHOICES.look) {
    const b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('span'); c.width = 320; c.height = 216;
    const x = c.getContext('2d'); x.drawImage(Art.background(id, 320, 216), 0, 0);
    Art.put(x, Art.glyph('B', LOOKS[id].colors[0], 1.25, id), 160, 102, 1.2); x.translate(160, 102); x.scale(1.2, 1.2); x.translate(-50, -70); Art.face(x, 'B', id, false, 0, 0);
    s.textContent = LOOKS[id].name; b.append(c, s); b.dataset.v = id; document.getElementById('looks').append(b);
  }
  document.getElementById('looks').dataset.key = 'look';
}
function refresh() {
  menu.querySelectorAll('[data-key]').forEach(g => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', set[g.dataset.key] === b.dataset.v)));
  document.getElementById('voiceHint').textContent = HINT[set.voice] + (set.voice !== 'off' && !natural() ? (WEB ? ' For warmer voices, open this page in Microsoft Edge.' : ' The warmer voices need internet, so the plain one is on for now.') : '');
  document.getElementById('others').hidden = WEB || screen.isExtended === false;      // only matters with a second screen
  document.getElementById('speakers').hidden = set.voice === 'off' || (WEB && !natural()); drawChaos();
}
menu.addEventListener('click', e => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  const key = b.closest('[data-key]').dataset.key; set[key] = b.dataset.v; publish(); refresh();
  if (key === 'look') { items = []; stars = []; turn = null; layout(); if (!started) title(); draw(0); }
  if (key === 'sound') { audio(); note(4); }
  if (key === 'voice') turn = null;
  if (key === 'voice' || key === 'speaker') say('One! Two! Three!', true);
});
document.getElementById('back').onclick = toggleMenu;
document.getElementById('quit').onclick = () => {
  if (WEB) { toggleMenu(); return stopPlaying(); }
  document.title = 'Baby Bonk [quit]'; window.close(); };

/* The chaos slider: a strip that fills with more and more letters, and a knob whose face shows the mood */
const chaos = document.getElementById('chaos'), strip = document.getElementById('strip');
const crowd = []; { let r = 11; const rn = () => (r = r * 16807 % 2147483647) / 2147483647, all = [...'ABCDEFGHJKLMNPRSTUVWXYZ23456789'];
  for (let x = 0; x < 1; x += .085 - .072 * x ** .6) crowd.push({ x, y: .5 + (rn() - .5) * (.2 + x * .62), ch: all[rn() * all.length | 0], c: rn() * 6 | 0, t: (rn() - .5) * (.2 + x * 1.6), z: .42 + x * .1 }); }
function drawChaos() {
  const c = strip.getContext('2d'), w = strip.width, h = strip.height, v = set.chaos / 10, colors = LOOKS.cartoon.colors, knob = 62 + v * (w - 124);
  c.clearRect(0, 0, w, h);
  for (const p of crowd) Art.put(c, Art.glyph(p.ch, colors[p.c], .75, 'cartoon'), 30 + p.x * (w - 60), p.y * h, p.z * 1.25, p.t, 1, 1, 30 + p.x * (w - 60) <= knob ? 1 : .22);
  Art.put(c, Art.glyph('circle', ['#3f7df0', '#2fb5a0', '#ffb81f', '#ff5a4d'][Math.min(3, v * 4 | 0)], 1.25, 'cartoon'), knob, h / 2 + 6, .98, v > .7 ? .14 : 0);
  c.save(); c.translate(knob, h / 2 - 2); c.scale(1.05, 1.05); c.translate(-50, -62); Art.face(c, 'circle', 'cartoon', v < .15, 0, 0, v > .5); c.restore();
  document.getElementById('chaosWord').textContent = v === 0 ? 'Calm' : v < .4 ? 'A little lively' : v < .7 ? 'Busy' : v < 1 ? 'Wild' : 'Maximum chaos: every key shows up';
}
const setChaos = v => { set.chaos = clamp(v, 0, 10); chaos.value = set.chaos; publish(); drawChaos(); };
chaos.addEventListener('input', () => setChaos(+chaos.value));
document.querySelector('.chaos').addEventListener('wheel', e => { e.preventDefault(); setChaos(set.chaos + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
chaos.value = set.chaos;

let resizing; addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { items = items.filter(i => !i.title); layout(); if (!started) title(); }, 150); });
/* ---------- website: start screen, full screen, and as much of a keyboard lock as the browser gives ---------- */
function stopPlaying() {
  start.hidden = false; hint.classList.remove('show'); speechSynthesis.cancel();
  items = []; stars = []; queue = []; turn = visitor = null; started = false; title();
  if (document.fullscreenElement) document.exitFullscreen();
}
if (WEB) {
  start.hidden = false; hint.classList.remove('show');
  document.getElementById('getApp').hidden = !/Windows/.test(navigator.userAgent);
  document.getElementById('startNote').textContent = TOUCH ? 'Every tap brings out a letter.' : navigator.keyboard?.lock ? 'Bonk any key. It fills the screen and blocks most shortcuts.' : 'Bonk any key. In Chrome or Edge, it can also block most shortcuts.';
  document.getElementById('settings').onclick = () => toggleMenu();
  document.getElementById('play').onclick = async () => {
    start.hidden = true; hint.classList.add('show'); audio();
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.(); } catch { }   // iPhones have no full screen; the game still works
  };
  addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement || !start.hidden) return;
    if (!menu.hidden) toggleMenu(); stopPlaying();
  });
  addEventListener('beforeunload', e => { if (start.hidden) e.preventDefault(); });      // a closed tab asks first
  if (HOLD) {
    hint.classList.add('touch'); hint.querySelector('span').textContent = 'Hold here for the menu';
    hint.addEventListener('pointerdown', e => { e.preventDefault(); holdEscape(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) hint.addEventListener(ev, letGo);
  }
}
layout(); buildLooks(); refresh(); title(); requestAnimationFrame(frame);
