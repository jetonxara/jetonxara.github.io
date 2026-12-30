// Draws the chip and connects the buttons. The processor itself is in cpu.js
'use strict';
const { build, Machine, Memory, Reference, assemble, BLOCKS, STAGES, ALU, SHIFT, SCREEN, KEY, CLOCK, HELD, MOUSEX, MOUSEY, MOUSEB, MINUTES, LETTER, OPEN, WHEEL, DAY } = Porta;
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const chip = build(), L = layoutChip(chip, BLOCKS), shared = sharedMemory(), memory = new Memory(shared.words), machine = new Machine(chip, memory), v = machine.v, fast = new Reference(memory), runner = new GateRunner(chip, memory, shared), graphics = memory.graphics = new Graphics(memory.words);
const INK = '#1B2440', ROSE = ['#F3CBD9', '#D9266A'], BLUE = ['#C6D3F2', '#1F4FD8'], GREEN = ['#C3E2D6', '#0F7A57'];
const COLOURS = ['#1B2440', '#F4F1E8', '#E3342F', '#F6B73C', '#2456C7', '#2E9E5B', '#7C89A8', '#F08AA8'];
// Every instruction keeps one of these colours on its way through the chip
const COLOUR = ['#FFDD80', '#D8CAFF', '#B4E6EE', '#FFC7B8'], PALE = ['#FFF8E3', '#F6F2FF', '#ECF8FA', '#FFF3EF'];
$('count').textContent = $('count2').textContent = chip.out.length.toLocaleString('en');
const STAGE_OF = { pc: 0, guess: 0, hold1: 0, regs: 1, read: 1, hold2: 1, add: 2, shift: 2, mul: 2, result: 2, hold3: 3, mulsum: 3 };
let lanes = [0, 1, 2, 3].map(() => ({ at: -1, colour: 0, text: '' }));

// What the picture shows. While a wave plays, this lags behind the machine on purpose
let holder = null; // who runs the program quickly right now
let d = v, waves = null; const shown = new Uint8Array(v.length);
const number = bits => { let x = 0; for (let i = 0; i < 16; i++) x |= d[bits[i]] << i; return x; };

// ---- The board: the chip on top, and under it the memory, the screen and the registers
const lowY = L.height + 32, SIZE = 104, MEMX = 0, SCRX = SIZE + 26, SCRW = SIZE * 1.6, REGX = SCRX + SCRW + 24, BUS = 0.34;
const board = { x: -20, y: -1, w: L.width + 44, h: lowY + SIZE + 28, lanes: true };
const bus = [
  ...[...chip.pc, ...chip.word].map((n, i) => { const x = -6 - (31 - i) * BUS, y = lowY + 8 + (31 - i) * BUS * 2; return { n, p: [-3, L.padY[n], x, L.padY[n], x, y, MEMX, y] }; }),
  ...[...chip.addr, ...chip.store, ...chip.data].map((n, i) => { const k = 47 - i, x = L.width + 6 + k * BUS, y = lowY + SIZE + 7 + k * BUS; return { n, p: [L.width + 3, L.padY[n], x, L.padY[n], x, y, MEMX + SIZE - 6 - k * 1.8, y, MEMX + SIZE - 6 - k * 1.8, lowY + SIZE + 2] }; }),
];
const screen = document.createElement('canvas'), dots = document.createElement('canvas'), grid = document.createElement('canvas');
dots.width = dots.height = 32; grid.width = grid.height = 256;
// The graphics unit's finished picture, turned from 16-bit colours into what a web page wants
const shades = Uint32Array.from({ length: 65536 }, (_, c) => 0xFF000000 | (c & 31) * 255 / 31 << 16 | (c >> 5 & 63) * 255 / 63 << 8 | (c >> 11) * 255 / 31);
let sg = null, pixels = null, solid = null;
function paintScreen() {
  const p = graphics.screen; if (!graphics.fresh) return; graphics.fresh = false;
  if (screen.width !== p.w || screen.height !== p.h || !sg) { screen.width = p.w; screen.height = p.h; sg = screen.getContext('2d'); pixels = sg.createImageData(p.w, p.h); solid = new Uint32Array(pixels.data.buffer); }
  for (let i = 0, n = p.dots.length, d = p.dots; i < n; i++) solid[i] = shades[d[i]]; sg.putImageData(pixels, 0, 0);
}
const rgb = COLOURS.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
const paint = (c, n, colour) => { const g = c.getContext('2d'), m = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const q = colour(i); m.data.set([q[0], q[1], q[2], 255], i * 4); } g.putImageData(m, 0, 0); };

// ---- Camera
const cv = $('view'), g = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, cam = { x: 0, y: 0, s: 1 }, fly = null, level = 'all', wave = false, dirty = true;
// Views of the chip leave room above it for the four lanes
const fit = (r, pad = r.pad ?? 20) => { const top = r.lanes ? W < 600 ? 78 : 96 : pad, s = Math.min((W - pad * 2) / r.w, (H - top - pad) / r.h, 240); return { x: r.x + r.w / 2, y: r.y + r.h / 2 - (top - pad) / 2 / s, s }; };
const adderBit = chip.cells.find(c => c.name === 'Bit adder' && c.block === 'add' && c.bit === 3);
const rectOf = c => ({ x: c.x - 0.6, y: c.y - 5.2, w: c.w + 1.2, h: 7 });
const VIEWS = {
  all: ['Computer', () => board], screen: ['Screen', () => ({ x: SCRX, y: lowY + 2, w: SCRW, h: SIZE, pad: fills() || W < 600 ? 0 : 12 })], chip: ['Chip', () => ({ x: -8, y: -1, w: L.width + 40, h: L.height + 8, lanes: true })],
  add: ['Adder', () => ({ ...L.areas.add, y: L.top[20], h: L.gateY(31) + 2 - L.top[20] })], bit: ['Bit', () => rectOf(adderBit)],
  gate: ['Gate', () => ({ x: L.gx[adderBit.gates[0]] - 0.35, y: L.gy[adderBit.gates[0]] - 0.9, w: 2.6, h: 2.3 })],
};
const fills = () => document.body.classList.contains('big');
const goTo = (r, name) => {
  level = name || ''; document.body.classList.toggle('zoomed', level !== 'screen'); for (const b of document.querySelectorAll('.levels button')) b.setAttribute('aria-pressed', b.dataset.v === level);
  const to = fit(r); if (calm || !W) { cam = to; fly = null; } else fly = { from: { ...cam }, to, t: 0 };
  dirty = true;
};
for (const id in VIEWS) { const b = document.createElement('button'); b.textContent = VIEWS[id][0]; b.dataset.v = id; b.onclick = () => goTo(VIEWS[id][1](), id); document.querySelector('.levels').append(b); }
let resized = 0; const sharpen = () => { if (program?.system && sharp() && playing) memory.words[OPEN] = 200; };
new ResizeObserver(() => {
  dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
  if (level && VIEWS[level] && program) { cam = fit(VIEWS[level][1]()); fly = null; } dirty = true; clearTimeout(resized); resized = setTimeout(sharpen, 250);
}).observe(cv);
const zoom = (k, px, py) => {
  const s = Math.max(0.35, Math.min(240, cam.s * k)), wx = cam.x + (px - W / 2) / cam.s, wy = cam.y + (py - H / 2) / cam.s;
  cam = { s, x: wx - (px - W / 2) / s, y: wy - (py - H / 2) / s }; moved();
};
const moved = () => {
  fly = null; cam.x = Math.max(board.x, Math.min(board.x + board.w, cam.x)); cam.y = Math.max(board.y, Math.min(board.y + board.h, cam.y)); dirty = true;
  if (level) { level = ''; for (const b of document.querySelectorAll('.levels button')) b.setAttribute('aria-pressed', false); }
};
cv.addEventListener('wheel', e => { e.preventDefault(); if (onScreen(e) && !e.ctrlKey) { turned += e.deltaY / (e.deltaMode ? 3 : 100); const n = Math.trunc(turned); if (n) { turned -= n; memory.words[WHEEL] += n; } return; } const r = cv.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
let turned = 0;
// The mouse belongs to Vatra while it is over Vatra's screen
const onScreen = e => {
  if (!program?.system || !playing || SCRW * cam.s < 240) return null; const { lw: sw, lh: sh } = graphics.screen;
  const r = cv.getBoundingClientRect(), x = (cam.x + (e.clientX - r.left - W / 2) / cam.s - SCRX) / SCRW * sw, y = (cam.y + (e.clientY - r.top - H / 2) / cam.s - lowY - 2) / SIZE * sh;
  return x >= 0 && x < sw && y >= 0 && y < sh ? [x | 0, y | 0] : null;
};
let grabbed = false;
const point = p => { memory.words[MOUSEX] = p[0]; memory.words[MOUSEY] = p[1]; };
const fingers = new Map(); let travelled = 0;
cv.addEventListener('pointerdown', e => { const p = onScreen(e); if (p && !fingers.size) { grabbed = true; cv.setPointerCapture(e.pointerId); point(p); setTimeout(() => { memory.words[MOUSEB] = 1; }, 20); return; } cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); travelled = fingers.size > 1 ? 99 : 0; });
cv.addEventListener('pointermove', e => {
  const spot = onScreen(e); cv.style.cursor = spot ? 'none' : ''; if (spot && !fingers.size) point(spot); if (grabbed) return;
  const old = fingers.get(e.pointerId); if (!old) return;
  const now = [e.clientX, e.clientY], other = [...fingers].find(([id]) => id !== e.pointerId), r = cv.getBoundingClientRect();
  if (other) { const o = other[1], d = p => Math.hypot(p[0] - o[0], p[1] - o[1]); zoom(d(now) / Math.max(1, d(old)), (now[0] + o[0]) / 2 - r.left, (now[1] + o[1]) / 2 - r.top); }
  const share = other ? 2 : 1; travelled += Math.hypot(now[0] - old[0], now[1] - old[1]);
  if (travelled > 4) { cam.x -= (now[0] - old[0]) / cam.s / share; cam.y -= (now[1] - old[1]) / cam.s / share; moved(); }
  fingers.set(e.pointerId, now);
});
cv.addEventListener('pointerup', e => { if (grabbed) { grabbed = false; setTimeout(() => { memory.words[MOUSEB] = 0; }, 60); return; } fingers.delete(e.pointerId); if (travelled <= 4) inspect(e); });
cv.addEventListener('pointercancel', e => { grabbed = false; memory.words[MOUSEB] = 0; fingers.delete(e.pointerId); });
cv.addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') zoom(1.4, W / 2, H / 2); if (e.key === '-') zoom(1 / 1.4, W / 2, H / 2); });

const WHAT = {
  'Full adder': 'Counts how many of three bits are 1. The multiplier uses about 200 of these.', 'Half adder': 'Counts how many of two bits are 1.', 'Bit adder': 'Adds two bits, and finds out if they make a carry.', 'Carry shortcut': 'Brings a carry over many bits at once, so the adder does not have to go one by one.', 'Sum': 'Adds the carry to finish one bit of the answer.', 'Borrow': 'Takes a number straight from the instruction ahead, before it has reached its register.', 'Same register?': 'Checks if this instruction needs what the one ahead is making.', 'Number inside': 'Cuts out the number that is written inside the instruction.', 'Guess was wrong': 'Compares the guess with what really happened.', 'Add one': 'Works out the next address when there is no jump.', 'Clock, reversed': 'The clock upside down. Every memory cell needs both.', 'Memory cell': 'Remembers one bit. It listens only at the moment the clock ticks.',
  'Chooser': 'Lets one of two bits through.', 'Register reader': 'Finds one bit of the register the instruction asks for.', 'Result picker': 'Lets exactly one answer through.',
  'NAND gate': 'Gives 0 only when both inputs are 1.', 'NOT': 'Turns 1 into 0 and 0 into 1. It is a NAND gate with both inputs joined.', 'AND': 'Gives 1 only when both inputs are 1.', 'OR': 'Gives 1 when at least one input is 1.', 'XOR': 'Gives 1 when the inputs are different.',
  'Second number': 'Chooses the second number to add, and flips it for subtraction.',
};
function inspect(e) {
  const r = cv.getBoundingClientRect(), x = cam.x + (e.clientX - r.left - W / 2) / cam.s, y = cam.y + (e.clientY - r.top - H / 2) / cam.s;
  const near = 6 / cam.s, c = chip.cells.find(c => x >= c.x - near && x <= c.x + c.w + near && y >= c.y - near - 0.3 && y <= c.y + 1.4 + near);
  if (!c || playing && speed() === 'full') return;
  say(c.name, `${WHAT[c.name] || 'A few gates working together.'} You are in: ${BLOCKS.find(b => b[0] === c.block)[1].toLowerCase()}${c.bit >= 0 && !/guess|hold/.test(c.block) ? `, bit ${c.bit}` : ''}.`);
}

// ---- Drawing
const X = x => (x - cam.x) * cam.s + W / 2, Y = y => (y - cam.y) * cam.s + H / 2;
function lines(list, colours, width, x0, y0, x1, y1) {
  const s = cam.s, ox = W / 2 - cam.x * s, oy = H / 2 - cam.y * s;
  for (let on = 0; on < 2; on++) {
    g.beginPath();
    for (let i = 0; i < list.length; i++) { const q = list[i]; if (d[q[4]] !== on || q[2] < x0 || q[0] > x1 || q[3] < y0 || q[1] > y1) continue; g.moveTo(q[0] * s + ox, q[1] * s + oy); g.lineTo(q[2] * s + ox, q[3] * s + oy); }
    g.strokeStyle = colours[on]; g.lineWidth = width; g.stroke();
  }
}
const type = (px, w = 600) => { g.font = `${w} ${px}px Sofia, system-ui, sans-serif`; };
const mono = px => { g.font = `600 ${px}px Sometype, monospace`; };
let fresh = new Uint8Array(chip.nets);
function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#E6ECF3'; g.fillRect(0, 0, W, H);
  if ((fills() || !fly) && level === 'screen' && program.system) { // this view shows Vatra and nothing else
    paintScreen(); const w = SCRW * cam.s, h = SIZE * cam.s; g.fillStyle = fills() ? '#000' : INK; if (fills()) g.fillRect(0, 0, W, H); else g.fillRect(X(SCRX) - 10, Y(lowY + 2) - 10, w + 20, h + 20); const on = v => Math.round(v * dpr) / dpr; g.imageSmoothingEnabled = Math.abs(w * dpr - screen.width) > 2; g.drawImage(screen, on(X(SCRX)), on(Y(lowY + 2)), w, h); return;
  }
  const s = cam.s, x0 = cam.x - W / 2 / s, x1 = cam.x + W / 2 / s, y0 = cam.y - H / 2 / s, y1 = cam.y + H / 2 / s;
  g.lineCap = s > 4.5 ? 'square' : 'butt'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  // Wires from the chip to the memory
  for (let on = 0; on < 2; on++) { g.beginPath(); for (const { n, p } of bus) if (d[n] === on) { g.moveTo(X(p[0]), Y(p[1])); for (let i = 2; i < p.length; i += 2) g.lineTo(X(p[i]), Y(p[i + 1])); } g.strokeStyle = BLUE[on]; g.lineWidth = Math.max(0.5, 0.1 * s); g.stroke(); }
  const full = playing && speed() === 'full';
  for (const [id] of BLOCKS) { const a = L.areas[id], k = STAGE_OF[id], t = full || k === undefined ? null : lanes[k]; g.fillStyle = t && t.at >= 0 ? PALE[t.colour] : '#fff'; g.fillRect(X(a.x - 2.4), Y(a.y - 1), (a.w + 4.8) * s, (a.h + 2) * s); }
  // Wires, gates
  const w = Math.max(0.75, 0.085 * s);
  lines(L.V, ROSE, w, x0, y0, x1, y1); lines(L.H, BLUE, w, x0, y0, x1, y1);
  if (s > 9) for (let on = 0; on < 2; on++) { g.fillStyle = BLUE[on]; const dot = 0.075 * s; for (const [x, y, n] of L.dots) if (d[n] === on && x > x0 && x < x1 && y > y0 && y < y1) { g.beginPath(); g.arc(X(x), Y(y), dot, 0, 7); g.fill(); } }
  if (waves) for (const list of [L.V, L.H]) { g.beginPath(); for (const q of list) if (fresh[q[4]] && q[2] >= x0 && q[0] <= x1 && q[3] >= y0 && q[1] <= y1) { g.moveTo(X(q[0]), Y(q[1])); g.lineTo(X(q[2]), Y(q[3])); } g.strokeStyle = INK; g.lineWidth = w * 2 + 0.6; g.stroke(); }
  const { a, b, out } = chip, n = out.length;
  for (let on = 0; on < 2; on++) {
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const gx = L.gx[i], gy = L.gy[i]; if (d[out[i]] !== on || gx > x1 || gx + 2 < x0 || gy > y1 || gy + 1.5 < y0) continue;
      const x = X(gx), y = Y(gy);
      if (s < 4.5) g.rect(x + 0.3 * s, y - 0.25 * s, 1.35 * s, 1.5 * s);
      else { const l = x + 0.55 * s, m = x + 0.92 * s, r = 0.5 * s; g.moveTo(l, y); g.lineTo(m, y); g.arc(m, y + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(l, y + s); g.closePath(); g.moveTo(m + r + 0.18 * s, y + r); g.arc(m + r + 0.09 * s, y + r, 0.09 * s, 0, 7); }
    }
    g.fillStyle = GREEN[on]; g.fill();
  }
  if (s >= 4.5) { // the short ends of the wires that enter and leave a gate
    g.lineCap = 'butt';
    for (let i = 0; i < n; i++) {
      const gx = L.gx[i], gy = L.gy[i]; if (gx > x1 || gx + 2 < x0 || gy > y1 || gy + 1.5 < y0) continue;
      g.lineWidth = w;
      const end = (net, xa, xb, y) => { g.strokeStyle = ROSE[d[net]]; g.beginPath(); g.moveTo(X(gx + xa), Y(gy + y)); g.lineTo(X(gx + xb), Y(gy + y)); g.stroke(); };
      if (a[i] === b[i]) { end(a[i], 0.15, 0.55, 0.72); end(a[i], 0.36, 0.55, 0.28); g.beginPath(); g.moveTo(X(gx + 0.36), Y(gy + 0.28)); g.lineTo(X(gx + 0.36), Y(gy + 0.72)); g.stroke(); }
      else { end(a[i], 0.15, 0.55, 0.72); end(b[i], 0.36, 0.55, 0.28); }
      if (s > 34) {
        mono(0.2 * s); g.textAlign = 'center';
        g.fillStyle = d[out[i]] ? '#fff' : GREEN[1]; g.fillText(d[out[i]], X(gx + 0.96), Y(gy + 0.57));
        g.textAlign = 'left'; g.fillStyle = d[out[i]] ? '#fff' : INK; mono(0.13 * s);
        g.fillText(d[b[i]], X(gx + 0.6), Y(gy + 0.32)); g.fillText(d[a[i]], X(gx + 0.6), Y(gy + 0.77));
      }
    }
  }
  // Names of small parts
  if (s > 13) {
    type(Math.min(15, 0.42 * s), 650); g.fillStyle = INK;
    for (const c of chip.cells) if (c.x < x1 && c.x + c.w > x0 && c.y < y1 && c.y + 2 > y0 && g.measureText(c.name).width < c.w * s + 4) g.fillText(c.name, X(c.x + 0.1), Y(c.y + 1.02) + Math.min(16, 0.46 * s));
  }
  // Names of the big parts stay the same size at every zoom
  const big = W < 600 ? 12 : 15; g.fillStyle = INK; type(big, 650);
  if (s < 30) for (const [id, name] of BLOCKS) {
    const q = L.areas[id], low = id === 'ctrl', at = Math.max(X(q.x - 2.4) + 1, 8), y = low ? Y(q.y + q.h + 1) + big : s < 3.4 ? Y(-1) - 5 : Math.max(Y(-1) - 5, 80), room = X(q.x + q.w + 4) - at - 8, tw = g.measureText(name).width;
    if (tw > room || at > W || Y(q.y + q.h) < 90 || y > H || y < 0 || low && s < 1.2) continue;
    if (y === 80) { g.fillStyle = '#fff'; g.fillRect(at - 4, y - 15, tw + 8, 21); g.fillStyle = INK; }
    g.fillText(name, at, y);
  }
  // One lane for each stage, with the instruction that is in it
  if (s < 12) STAGES.forEach(([name, from, to], k) => {
    const tight = s < 1.2, xa = tight ? 8 + k * (W - 16) / 4 : X(L.areas[from].x - 2.4), xb = tight ? xa + (W - 16) / 4 : Math.max(X(L.areas[to].x + L.areas[to].w + 2.4), k === 3 ? xa + 150 : 0), hgt = Math.max(W < 600 ? 34 : 44, 14 * s), y = Y(-1) - big - 14 - hgt, t = full ? null : lanes[k]; if (y + hgt < 0 || xb < 0 || xa > W) return;
    const l = Math.max(xa, 4), w = Math.min(xb, W - 4) - l; if (w < 20) return;
    g.save(); g.beginPath(); g.rect(l, y, w, hgt); g.clip(); g.fillStyle = t && t.at >= 0 ? COLOUR[t.colour] : '#fff'; g.fillRect(l, y, w, hgt);
    g.fillStyle = INK; type(W < 600 ? 11 : 14, 700); g.fillText(name, l + 7, y + (W < 600 ? 13 : 17));
    if (t && t.text) { const px = W < 600 ? 10 : 14; mono(px); let tw = g.measureText(t.text).width; if (tw > w - 12) { mono(Math.max(8.5, px * (w - 12) / tw)); tw = Math.min(tw, w - 12); } g.fillStyle = t.gone ? ROSE[1] : t.at < 0 ? '#55607C' : INK; g.fillText(t.text, l + 7, y + hgt - (W < 600 ? 7 : 10)); if (t.gone) g.fillRect(l + 5, y + hgt - (W < 600 ? 11 : 15), tw + 4, 1.5); }
    if (t && t.gone) { g.strokeStyle = ROSE[1]; g.lineWidth = 3; g.strokeRect(l + 1, y + 1, w - 2, hgt - 2); }
    g.restore();
  });
  if (y1 > lowY - 8) drawLow(s, x0, x1, y0, y1);
}
function drawLow(s, x0, x1, y0, y1) {
  const small = Math.max(11, Math.min(16, 6 * s)), title = (t, x) => { type(small, 700); g.fillStyle = INK; g.fillText(t, X(x), Y(lowY) - 6); };
  title('Register values', REGX); const cw = (L.width - REGX) / 2, rh = SIZE / 4;
  for (let r = 0; r < 8; r++) {
    const x = REGX + (r >> 2) * cw, y = lowY + 2 + (r & 3) * rh; g.fillStyle = '#fff'; g.fillRect(X(x), Y(y), (cw - (r > 3 ? 0 : 3)) * s, (rh - 3) * s);
    const n = r ? number(chip.regs[r]) : number(chip.pc); g.fillStyle = '#55607C'; type(8 * s, 600); g.fillText(r ? 'r' + r : 'next', X(x + 5), Y(y + 14));
    g.fillStyle = INK; mono(12 * s); g.textAlign = 'right'; g.fillText(n, X(x + cw - 9), Y(y + 15)); g.textAlign = 'left';
  }
  g.imageSmoothingEnabled = false; if (level !== 'screen' || !program.system)
  title('Screen', SCRX); title('Memory', MEMX);
  g.fillStyle = COLOURS[0]; g.fillRect(X(SCRX - 2), Y(lowY), (SCRW + 4) * s, (SIZE + 4) * s);
  if (program.system) { paintScreen(); const near = Math.abs(SCRW * s * dpr - screen.width) < 2, at = v => near ? Math.round(v * dpr) / dpr : v; g.imageSmoothingEnabled = !near && SCRW * s < screen.width * 5; g.imageSmoothingQuality = 'high'; g.drawImage(screen, at(X(SCRX)), at(Y(lowY + 2)), near ? screen.width / dpr : SCRW * s, near ? screen.height / dpr : SIZE * s); g.imageSmoothingEnabled = false; }
  else { paint(dots, 32, i => rgb[memory.words[SCREEN + i] & 7]); g.drawImage(dots, X(SCRX + (SCRW - SIZE) / 2), Y(lowY + 2), SIZE * s, SIZE * s); }
  if (x0 > MEMX + SIZE) return;
  const here = number(chip.pc), there = d[chip.memRead] | d[chip.memWrite] ? number(chip.addr) : -1, size = program.words.length, c = SIZE / 256;
  paint(grid, 256, i => memory.words[i] ? i < size ? [31, 79, 216] : i >= SCREEN ? [120, 137, 184] : [70, 92, 160] : i >= SCREEN ? [222, 229, 240] : [255, 255, 255]);
  g.imageSmoothingEnabled = c * s < 1; g.drawImage(grid, X(MEMX), Y(lowY + 2), SIZE * s, SIZE * s);
  for (const p of [there, here]) if (p >= 0) { const m = Math.max(3, c * s / 2 + 1); g.strokeStyle = ROSE[1]; g.lineWidth = 2; g.strokeRect(X(MEMX + (p % 256 + 0.5) * c) - m, Y(lowY + 2 + ((p >> 8) + 0.5) * c) - m, m * 2, m * 2); }
  if (c * s > 26) { mono(c * s * 0.27); g.textAlign = 'center'; const ca = Math.max(0, Math.floor((x0 - MEMX) / c)), cb = Math.min(255, Math.floor((x1 - MEMX) / c)), ra = Math.max(0, Math.floor((y0 - lowY - 2) / c)), rb = Math.min(255, Math.floor((y1 - lowY - 2) / c)); for (let y = ra; y <= rb; y++) for (let x = ca; x <= cb; x++) { const w = memory.words[y * 256 + x]; g.fillStyle = w ? '#fff' : '#6B7690'; g.fillText(w, X(MEMX + (x + 0.5) * c), Y(lowY + 2 + (y + 0.6) * c)); } g.textAlign = 'left'; }
}

// ---- Words for people
let program = null, playing = false, tour = null, lineOf = [], rows = {}, since = 0, doneThen = 0, lastSay = 0;
const speed = () => $('speed').value, signed = x => x << 16 >> 16;
const say = (t, p) => { if ($('title').textContent !== t) $('title').textContent = t; if ($('text').textContent !== p) $('text').textContent = p; };
const sourceOf = at => { if (program.system) return at < 0 ? '' : spell(memory.words[at], at); const l = program.lines[lineOf[at]]; return l ? l.code : ''; };
// Writes a word from the memory as an instruction
function spell(w, at) {
  const r = n => 'r' + n, d = r(w >> 9 & 7), a = r(w >> 6 & 7), b = r(w >> 3 & 7), i6 = w << 26 >> 26, i9 = w << 23 >> 23, place = a + (i6 ? (i6 < 0 ? '' : '+') + i6 : '');
  return [`${ALU[w & 7]} ${d}, ${a}, ${b}`, `${SHIFT[w & 7] || 'shr'} ${d}, ${a}, ${b}`, `addi ${d}, ${a}, ${i6}`, `li ${d}, ${i9}`, `lui ${d}, ${w & 127}`, `load ${d}, ${place}`, `store ${d}, ${place}`, `bz ${d}, ${at + 1 + i9}`, `bnz ${d}, ${at + 1 + i9}`, w >> 9 & 7 ? `call ${at + 1 + i9}` : `jump ${at + 1 + i9}`, `goto ${a}`, `bneg ${d}, ${at + 1 + i9}`, `${w & 1 ? 'mulh' : 'mul'} ${d}, ${a}, ${b}`][w >> 12] || (w >> 12 === 15 ? 'halt' : 'nothing');
}
// Which function of Vatra, and which of its lines, an address belongs to
function whereIs(at) { let name = ''; for (const [a, n] of program.system.where) { if (a > at) break; name = n; } return { name, line: program.system.lines[at] || 0 }; }
const isCode = at => program.system || at < program.words.length;
const nameOf = at => sourceOf(at) || 'an empty word';
// The number a place in the memory will hold once the instruction ahead has written its own
const peek = p => v[chip.memWrite] && machine.number(chip.addr) === p ? machine.number(chip.store) : memory.words[p];
// What one instruction does, using the numbers from before it ran
function explain(word, r, at) {
  const op = word >> 12, d = word >> 9 & 7, x = r[word >> 6 & 7], y = r[word >> 3 & 7], ra = 'r' + (word >> 6 & 7), rb = 'r' + (word >> 3 & 7), rd = 'r' + d, i6 = (word & 63) << 26 >> 26, i9 = (word & 511) << 23 >> 23, S = signed;
  const keep = n => d ? `The answer, ${n}, goes into ${rd}.` : 'Nothing keeps the answer.', jump = (yes, why) => ({ to: 'pc', done: yes ? `${why}, so the program jumps to ${at + 1 + i9}.` : `${why}, so the program just moves on to ${at + 1}.` });
  if (op === 0) { const f = word & 7, n = [x + y, x - y, x & y, x | y, x ^ y, ~(x & y), +(S(x) < S(y)), +(x < y)][f] & 65535; return { unit: 'add', reads: `${ra} is ${x} and ${rb} is ${y}`, to: 'regs', done: (f < 2 ? `${S(x)} ${f ? '−' : '+'} ${S(y)} = ${S(n)}. ` : '') + keep(S(n)) }; }
  if (op === 1) { const k = y & 15, f = word & 7, n = (f === 0 ? x << k : f === 2 ? S(x) >> k : x >> k) & 65535; return { unit: 'shift', reads: `${ra} is ${x} and ${rb} is ${y}`, to: 'regs', done: `The bits of ${x} move ${k} places ${f ? 'right' : 'left'}. ` + keep(S(n)) }; }
  if (op === 12) { const n = word & 1 ? Math.floor(x * y / 65536) : x * y & 65535; return { unit: 'mul', reads: `${ra} is ${x} and ${rb} is ${y}`, to: 'regs', done: `${x} × ${y} = ${x * y}. The ${word & 1 ? 'top' : 'bottom'} half goes into ${rd}.` }; }
  if (op === 2) return { unit: 'add', reads: `${ra} is ${S(x)}`, to: 'regs', done: i6 ? `${S(x)} ${i6 < 0 ? '−' : '+'} ${Math.abs(i6)} = ${S(x + i6)}. ${keep(S(x + i6))}` : `${rd} gets a copy of ${ra}, which is ${S(x)}.` };
  if (op === 3) return { to: 'regs', done: `The number ${i9} is written inside the instruction. It goes into ${rd}.` };
  if (op === 4) { const n = r[d] & 511 | word << 9 & 65535; return { to: 'regs', done: `This fills in the top half of a big number. ${rd} is now ${n}.` }; }
  if (op === 5) { const p = x + i6 & 65535; return { unit: 'add', reads: `${ra} is ${x}, the place to look`, to: 'regs', done: `Place ${p} in the memory holds ${peek(p)}. It goes into ${rd}.` }; }
  if (op === 6) { const p = x + i6 & 65535; return { unit: 'add', reads: `${rd} is ${r[d]} and ${ra} is ${x}, the place to put it`, to: 'mem', done: `${r[d]} goes into place ${p} of the memory${p >= SCREEN ? ', which is a dot on the screen' : ''}.` }; }
  if (op === 7) return { reads: `${rd} is ${S(r[d])}`, ...jump(!r[d], r[d] ? `${rd} is not 0` : `${rd} is 0`) };
  if (op === 8) return { reads: `${rd} is ${S(r[d])}`, ...jump(!!r[d], r[d] ? `${rd} is not 0` : `${rd} is 0`) };
  if (op === 11) return { reads: `${rd} is ${S(r[d])}`, ...jump(r[d] >> 15, r[d] >> 15 ? `${rd} is less than 0` : `${rd} is 0 or more`) };
  if (op === 9) return jump(true, d ? `${rd} remembers the way back` : 'This always jumps');
  if (op === 10) return { reads: `${ra} is ${x}`, to: 'pc', done: `The program jumps to ${x}.` };
  if (op === 15) return { to: 'pc', done: 'The program ends here, and the program counter stops moving.' };
  return { to: 'pc', done: 'This word means nothing, so the processor moves on.' };
}


// The instruction in the Work stage, with the numbers it is really using
function working() {
  const at = machine.stage.work; if (at < 0) return null;
  const word = memory.words[at], op = word >> 12, r = new Array(8).fill(0); r[word >> 6 & 7] = machine.number(chip.A); r[op < 2 || op === 12 ? word >> 3 & 7 : word >> 9 & 7] = machine.number(chip.B); r[0] = 0;
  const e = explain(word, r, at), usesA = op < 3 || op === 5 || op === 6 || op === 10 || op === 12, usesB = op < 2 || op === 12 || op === 4 || op === 6 || op === 7 || op === 8 || op === 11;
  if (usesA && v[chip.borrowA] || usesB && v[chip.borrowB]) e.done += ' It borrowed a number straight from the instruction ahead.';
  if (v[chip.isBranch]) e.done += v[chip.wrong] ? ' The guess was wrong.' : ' The guess was right.';
  return e;
}
function follow(at) { // keep one line of the program in view
  const li = $('code').children[rows[lineOf[at]]], o = $('code'); if (!li) return;
  const y = li.offsetTop - o.offsetTop; if (y < o.scrollTop + 10 || y > o.scrollTop + o.clientHeight - 60) o.scrollTop = y - o.clientHeight / 3;
}
function colourLines() {
  if (program.system) return showSource();
  for (const li of document.querySelectorAll('ol [data-c]')) { li.removeAttribute('data-c'); }
  for (const t of lanes) if (t.at >= 0) { const li = $('code').children[rows[lineOf[t.at]]]; if (li) li.dataset.c = t.colour; }
  const t = lanes[2].at >= 0 ? lanes[2] : lanes.find(q => q.at >= 0); if (t) follow(t.at);
}

// While Vatra is stopped, the list shows the part of its Fillo source that is running
function showSource() {
  if (document.body.classList.contains('live')) return;
  const marks = new Map(); for (const t of lanes) if (t.at >= 0) { const l = whereIs(t.at).line; if (l && !marks.has(l)) marks.set(l, t.colour); }
  const all = program.system.text, middle = [...marks.keys()][0] || 1, from = Math.max(1, middle - 9), list = $('code'); list.textContent = '';
  for (let n = from; n < from + 24 && n <= all.length; n++) { const li = document.createElement('li'), no = document.createElement('i'), code = document.createElement('div'); no.textContent = n; code.textContent = all[n - 1] || ' '; code.style.whiteSpace = 'pre'; li.append(no, code); if (marks.has(n)) li.dataset.c = marks.get(n); list.append(li); }
}

// ---- One tick of the clock
let paintbox = 0;
const lane = (at, colour) => ({ at, colour, text: sourceOf(at) || (at < 0 ? '' : 'empty') });
function showFetch() { lanes = [lane(machine.pc, paintbox), lane(-1, 0), lane(-1, 0), lane(-1, 0)]; colourLines(); }
function tick(record) {
  const wait = v[chip.wait], kill = v[chip.kill], lost = v[chip.redirect], old = lanes, ended = v[chip.stop] === 1; let e = null;
  if (record) shown.set(v);
  machine.rise();
  if (record) {
    // Play the tick at once, but remember every gate delay so it can be shown slowly
    const outside = [chip.clk, ...chip.word, ...chip.data], now = Uint8Array.from(outside, n => shown[n]); waves = [];
    const note = () => { const list = Array.from(machine.changed.subarray(0, machine.changes)); outside.forEach((n, i) => { if (v[n] !== now[i]) { now[i] = v[n]; list.push(n); } }); waves.push(list); };
    while (machine.advance()) note(); machine.fall(); while (machine.advance()) note(); d = shown;
  } else { machine.settle(); machine.fall(); machine.settle(); waves = null; d = v; }
  // Move the colours one stage on
  const s = machine.stage, next = [null, null, null, null];
  next[3] = lane(s.keep, old[2].colour); next[2] = lane(s.work, old[1].colour); next[1] = lane(s.read, wait ? old[1].colour : old[0].colour);
  if (!wait) paintbox = (paintbox + 1) % 4; next[0] = v[chip.stop] ? lane(-1, 0) : lane(machine.pc, paintbox);
  if (wait) next[2].text = 'nothing yet';
  if (lost) for (const k of [1, 2]) if (old[k - 1].at >= 0) next[k] = { at: -1, colour: 0, text: old[k - 1].text, gone: true };
  if (v[chip.stop] && !ended) next[1].text = '';
  lanes = next; colourLines(); dirty = true;
  return { wait, lost, from: old[2], stuck: old[1] };
}
function tell(e) {
  if (e.lost) return say('Wrong guess', `${e.from.text} went the other way${memory.words[e.from.at] >> 12 === 10 ? ', to a place nobody could guess' : ''}. The instructions that came in after it are thrown away.`);
  if (e.wait) return say('Waiting', `${e.stuck.text} needs a number that is not ready yet, so it waits one tick.`);
  const w = working(), inside = program.system && machine.stage.work >= 0 ? ` Vatra is in "${whereIs(machine.stage.work).name}".` : ''; if (w) return say(nameOf(machine.stage.work), w.done + inside);
  say(`Tick ${machine.ticks}`, machine.halted ? '' : 'Nothing is in the Work stage yet.');
}

// ---- Running
let rest = 0, lastStep = 0, lastTick = 0;
const buttons = () => { $('run').textContent = playing ? 'Stop' : machine.halted ? 'Run again' : 'Run'; $('follow').textContent = tour ? 'Next' : 'Follow one'; $('step').disabled = $('follow').disabled = machine.halted; dirty = true; };
const still = () => { waves = null; d = v; fresh.fill(0); dirty = true; };
function load(p, start) {
  if (p.system) return boot(start);
  document.body.classList.remove('system', 'live');
  holder = null; tour = null; still(); program = { ...p, ...assemble(p.text) }; memory.words.fill(0); memory.words.set(program.words); machine.reset(); playing = false; paintbox = 0;
  lineOf = []; rows = {}; let li = 0; const list = $('code'); list.textContent = '';
  program.lines.forEach((l, i) => {
    if (!l.size) return;
    for (let k = 0; k < l.size; k++) lineOf[l.at + k] = i; rows[i] = li++;
    const e = document.createElement('li'), no = document.createElement('i'), code = document.createElement('div'), note = document.createElement('span');
    no.textContent = l.at; code.textContent = (l.label ? l.label + ': ' : '') + l.code; note.textContent = l.note; e.append(no, code); if (l.note) e.append(note); list.append(e);
  });
  list.scrollTop = 0; $('about').textContent = p.about; document.body.classList.toggle('keys', !!p.keys);
  for (const b of document.querySelectorAll('.programs button')) b.setAttribute('aria-pressed', b.dataset.p === p.id);
  showFetch(); say('Ready', 'Press Run, or press One tick to see how instructions move through the four stages.'); if (start) play(); buttons();
}
// Vatra needs a whole computer: the system, the programs and the devices around it
// As many dots as the real display has where the screen is shown, but not more than this computer can move 60 times a second
function sharp() { if (!W) return false; const lw = graphics.screen.lw, k = Math.min(fit(VIEWS.screen[1]()).s * SCRW * dpr / (booted ? lw : wanted()), Math.sqrt(2.4e6 / 0.625) / (booted ? lw : wanted())); return graphics.zoom(Math.max(0.5, k)); }
let booted = false; const wanted = () => [640, 960, 1280][memory.disk[768] === 77 ? memory.disk[772] % 3 : 1];
let vatra = null, buttonsHeld = 0, opened = 0, round = 0;
const saved = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, x) => { try { localStorage.setItem(k, x); } catch { /* nothing to do */ } } };
const DISK_NAME = 'porta-disk-2';
// The disk stays in this browser. Only the parts that are in use are kept
memory.saved = () => { clearTimeout(memory.later); memory.later = setTimeout(() => { let top = 1024; for (let i = 0; i < 24; i++) if (memory.disk[i * 32]) top = Math.max(top, (12 + (memory.disk[i * 32] >> 2) * 8) * 256); const b = new Uint8Array(memory.disk.buffer, 0, top * 2); let t = ''; for (let i = 0; i < b.length; i += 4096) t += String.fromCharCode(...b.subarray(i, i + 4096)); saved.set(DISK_NAME, btoa(t)); }, 400); };
function loadDisk() {
  try { const t = atob(saved.get(DISK_NAME) || ''); if (t.length > 1000) { new Uint8Array(memory.disk.buffer).set(Uint8Array.from(t, x => x.charCodeAt(0))); return; } } catch { /* start with a fresh disk */ }
  // Programs written in the first Vatra move to the new disk
  const mine = []; try { const t = atob(saved.get('porta-disk-1') || ''), w = new Uint16Array(65536); new Uint8Array(w.buffer).set(Uint8Array.from(t, x => x.charCodeAt(0))); const read = (a, n) => Array.from(w.subarray(a, a + n), decodeLetter).join(''); for (let i = 0; i < 24; i++) if (w[i * 32] & 2 && w[i * 32 + 1]) mine.push({ ...MINE, title: read(i * 32 + 3, w[i * 32 + 2] & 8191), source: read((4 + (w[i * 32] >> 2) * 8) * 256, w[i * 32 + 1]) }); } catch { /* there was none */ }
  memory.disk.set(makeDisk(APPS, mine.length ? mine.slice(0, 12) : [MINE], [0, 0, 0, innerWidth < 700 ? 0 : 1]));
}
function boot(start) {
  booted = false;
  if (!vatra) { vatra = buildVatra(); vatra.system.text = vatra.system.source.split('\n'); loadDisk(); }
  holder = null; tour = null; still(); program = { id: 'vatra', name: 'Vatra', system: vatra.system, words: vatra.words.subarray(0, vatra.system.end) };
  memory.words.set(vatra.words); memory.typed.length = 0; memory.start(); graphics.reset(); sharp(); memory.words[MOUSEX] = 900; memory.words[MOUSEY] = 520; machine.reset(); playing = false; paintbox = 0; buttonsHeld = 0; opened = 0;
  document.body.classList.remove('keys'); document.body.classList.add('system'); $('about').textContent = 'This is the part of Vatra that is running, in its own Fillo source.';
  for (const b of document.querySelectorAll('.programs button')) b.setAttribute('aria-pressed', b.dataset.p === 'vatra');
  showFetch(); say('Vatra', 'Press Run to start the computer.'); if (start) play(); buttons();
}
// While a program runs quickly, either the fast processor or the compiled gates hold its state. The drawn chip gets a copy
const quick = () => speed() === 'full' || speed() === 'gates', helped = () => !!program.system && speed() === 'full';
const takeOver = () => { if (helped()) { fast.adopt(machine.state()); fast.count = 0; holder = fast; } else { runner.adopt(machine); runner.count = runner.ticks = runner.jumps = runner.misses = 0; holder = runner; } };
const giveBack = () => { if (holder === fast) { machine.adopt(fast.state()); for (let i = 0; i < 4; i++) machine.cycle(); } else if (holder === runner) runner.hand(machine); holder = null; };
let spent = 0;
function runQuick(t) {
  const start = performance.now(), until = start + (helped() ? 14 : 12);
  if (holder === fast) do fast.run(200000); while (!memory.shown && performance.now() < until);
  else { let left = program.system ? Infinity : program.pace || 4000; do left -= runner.run(Math.min(left, 3000)); while (left > 0 && !memory.shown && !v0stop() && performance.now() < until); }
  spent += performance.now() - start;
  if (cam.y - H / 2 / cam.s < L.height && ++round % 2) { if (holder === fast) { machine.adopt(fast.state()); for (let i = 0; i < 6; i++) machine.cycle(); fast.adopt(machine.state()); } else runner.hand(machine); }
  if (program.system && !booted && graphics.screen.lw === wanted()) { booted = true; }
  if (program.system && opened < 2 && t - born > 2300 + opened * 700) memory.words[OPEN] = [8, 103][opened++];
}
const stopAt = chip.flops.findIndex(f => f[1] === chip.stop), v0stop = () => runner.bits[stopAt] === 1;
for (const p of [{ id: 'vatra', name: 'Vatra', system: true }, ...PROGRAMS]) { const b = document.createElement('button'); b.textContent = p.name; b.dataset.p = p.id; b.onclick = () => { if (p.system || p.keys) $('speed').value = 'full'; load(p, p.keys || p.system); if (p.system) goTo(VIEWS.screen[1](), 'screen'); else if (level === 'screen' || !level) goTo(VIEWS.all[1](), 'all'); if (p.keys && W < 600) goTo(VIEWS.screen[1](), 'screen'); }; document.querySelector('.programs').append(b); }
const live = () => document.body.classList.toggle('live', !!program.system && playing && quick());
let born = 0;
const restart = () => { if (quick()) takeOver(); if (program.system && !opened) born = performance.now(); spent = 0; since = performance.now(); doneThen = machine.done; lastSay = 0; rest = 0; };
function play() { if (machine.halted) load(program); tour = null; still(); playing = true; restart(); live(); buttons(); }
const facts = () => { const q = holder === runner ? { ticks: runner.ticks, done: runner.count, jumps: runner.jumps, misses: runner.misses } : machine; return `It needed ${(q.ticks / Math.max(1, q.done)).toFixed(2)} ticks for each instruction${q.jumps > 9 ? ` and guessed ${Math.round(100 - q.misses / q.jumps * 100)}% of the jumps right` : ''}.`; };
function ended() { const words = facts(); if (holder) giveBack(); playing = false; tour = null; still(); lanes = lanes.map(() => lane(-1, 0)); colourLines(); say('Finished', (program.id === 'sum' ? `The answer is in r3: ${machine.register(3)}. ` : '') + words); buttons(); }
function halt() {
  const was = !!holder; if (was) giveBack(); playing = false; still(); live();
  if (was) { paintbox = 0; lanes = [lane(machine.pc, 0), lane(machine.stage.read, 1), lane(machine.stage.work, 2), lane(machine.stage.keep, 3)]; colourLines(); }
}
$('run').onclick = () => { if (playing) { halt(); say('Stopped', program.system ? `The gates now hold Vatra exactly as it was, inside "${whereIs(machine.pc).name}". Press One tick, or zoom in.` : 'Press One tick to look at what is inside.'); buttons(); } else play(); };
$('speed').onchange = () => {
  if (playing) { still(); if (holder) { giveBack(); lanes = [machine.pc, machine.stage.read, machine.stage.work, machine.stage.keep].map(lane); paintbox = 0; } restart(); live(); if (!quick()) colourLines(); } dirty = true;
};
$('step').onclick = () => { if (playing) halt(); tour = null; still(); const e = tick(); tell(e); if (machine.halted) ended(); else buttons(); };

// Follow one instruction: the camera goes where it goes
const box = (from, to = from) => { const a = L.areas[from], b = L.areas[to]; return { x: a.x - 3, y: a.y - 1, w: b.x + b.w - a.x + 6, h: a.h + 3, lanes: true }; };
$('follow').onclick = () => {
  if (!tour) {
    if (playing) halt(); still();
    if (!isCode(machine.pc)) load(program); // already past the last instruction
    if (program.follow && !machine.ticks) while (machine.pc < program.follow) tick();
    tour = { at: machine.pc, place: 0, ticks: 0 }; stop(); return; }
  const flags = { wait: v[chip.wait], kill: v[chip.kill] }, e = tick(true); tour.ticks++;
  if (tour.place < 2 && flags.kill && !flags.wait) { const late = e.lost; tour = null; goTo(box('pc', 'hold2')); say(late ? 'Thrown away' : 'The end', late ? `${e.from.text} went the other way, so this instruction should never have started. It disappears without a trace.` : 'The program stopped before this one.'); if (machine.halted) return ended(); return buttons(); }
  if (tour.place < 2 && flags.wait) { say('It waits', tour.place === 1 ? 'It needs a number that is still coming from the memory. One tick later the number is there.' : `${e.stuck.text}, just ahead, is waiting for the memory, so everything behind it waits too.`); return buttons(); }
  tour.place++; stop();
};
function stop() {
  const { at, place } = tour, word = memory.words[at], op = word >> 12, name = nameOf(at); tour.hold = calm ? 0 : 45;
  if (place === 0) { goTo(box('pc', 'hold1')); say(`Fetch: ${name}`, `Address ${at} goes out to the memory and the word ${word} comes back.` + (v[chip.maybe] ? ` It might jump, so the guesser decides now: ${v[chip.guess] ? 'it will jump' : 'it will not jump'}.` : op === 9 ? ' It always jumps, so there is nothing to guess.' : ' It is not a jump, so the next address is simply one higher.')); }
  if (place === 1) { goTo(box('regs', 'hold2')); say(`Read: ${name}`, 'The control gates find out what the word means, while the readers look up two registers. Behind it, the next instruction is already coming in.'); }
  if (place === 2) { const w = working(); tour.keeps = w; goTo(w.unit ? box(w.unit) : box('add', 'result')); say(`Work: ${name}`, w.done); }
  if (place === 3) { const to = tour.keeps.to; goTo(to === 'regs' ? box('hold3') : to === 'mem' ? { x: MEMX - 16, y: lowY - 12, w: SIZE + 40, h: SIZE + 34 } : box('hold3')); say(`Keep: ${name}`, to === 'regs' ? 'The answer travels back to its register. The next instruction may already be using it.' : to === 'mem' ? 'The number leaves the chip and goes into the memory.' : 'There is nothing to keep. This instruction only decides where the program goes.'); }
  if (place === 4) { const n = tour.ticks; tour = null; goTo(VIEWS.chip[1](), 'chip'); if (machine.halted) return ended(); say('Finished', `${name} took ${n} ticks from start to end. But other instructions were moving right behind it, so the processor still finishes about one every tick.`); }
  buttons();
}

function frame(t) {
  requestAnimationFrame(frame);
  if (t - lastTick > 1000 / 60) { const n = Math.min(6, Math.floor((t - lastTick) * 60 / 1000)); memory.words[CLOCK] += n; const now = new Date(); memory.words[MINUTES] = now.getHours() * 60 + now.getMinutes(); memory.words[DAY] = now.getDay() * 512 + (now.getMonth() + 1) * 32 + now.getDate(); machine.asked = true; lastTick = t - lastTick > 200 ? t : lastTick + n * 1000 / 60; }
  if (waves && !(tour && tour.hold-- > 0) && !fly) {
    dirty = true; fresh.fill(0); beat = !beat; const w = beat || speed() !== 'slow' && !tour ? waves.shift() : null;
    if (w) for (const n of w) { shown[n] ^= 1; fresh[n] = 1; } if (w === undefined) { still(); rest = 24; }
  } else if (playing && !document.hidden && !waves) {
    const mode = speed(); beat = !beat; dirty = dirty || beat || mode !== 'full'; // at full speed, draw every second frame
    if (program.system && booted && graphics.screen.lw !== lastWide) { lastWide = graphics.screen.lw; sharpen(); }
    if (quick()) {
      dirty = true; runQuick(t);
      if (holder === runner && v0stop() && runner.stage.keep < 0) return ended();
      if (t - lastSay > 700) {
        const now = performance.now(), each = holder.count / (now - since) / 1000, could = holder.count / Math.max(1, spent) / 1000, m = x => x < 0.95 ? `${Math.round(x * 100) * 10},000` : `${x.toFixed(x < 10 ? 1 : 0)} million`;
        if (!program.system) { const at = holder.stage.work; if (at >= 0) { lanes = lanes.map((_, k) => lane(k === 2 ? at : -1, 2)); colourLines(); } }
        if (!lastSay) say(program.system ? 'Vatra' : 'Running', program.keys ? 'Press an arrow to start.' : 'One moment.');
        else if (!program.system) say('Running on the gates', (program.keys ? 'Use the arrows to steer. ' : '') + facts());
        else if (mode === 'gates') say(`Only gates, up to ${m(could)} instructions a second`, 'Nothing helps them now. Vatra is slower this way, but every step is real.');
        else if (level === 'screen') say('Vatra', 'Click an icon, or press the flame for the menu. Then press Computer to see the chip that runs it.');
        else say(`${m(each)} instructions a second`, 'Press Stop at any moment, and the gates hold Vatra exactly as it was.');
        lastSay = t; if (program.system) { holder.count = 0; since = now; spent = 0; }
      }
    } else if (mode === 'steps') { if (t - lastStep > 450) { lastStep = t; tell(tick()); } }
    else if (rest-- <= 0) tell(tick(true));
    if (!holder && machine.halted && !waves) ended();
  }
  if (fly) { fly.t = Math.min(1, fly.t + 1 / 50); const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (2 - 2 * fly.t) ** 3 / 2, { from, to } = fly, s = from.s * (to.s / from.s) ** k, m = Math.abs(to.s - from.s) < 1e-3 * to.s ? k : (1 / from.s - 1 / s) / (1 / from.s - 1 / to.s); cam = { s, x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m }; if (fly.t === 1) fly = null; dirty = true; }
  if (dirty && W) { dirty = false; draw(); }
}
let beat = false, lastWide = 0;
const press = way => { memory.words[KEY] = way & 65535; };
const TYPED_KEYS = { Enter: 13, Backspace: 8, Delete: 127, Home: 1, End: 5, Tab: 9, Escape: 27, ArrowLeft: 17, ArrowRight: 18, ArrowUp: 19, ArrowDown: 20 };
const editing = () => memory.words[memory.words[program.system.at('AKTIV')] + 62] === 2;
const WAYS = { ArrowLeft: [-1, 1], ArrowRight: [1, 2], ArrowUp: [-32, 4], ArrowDown: [32, 8], ' ': [0, 16] };
const hold = (bit, on) => { buttonsHeld = on ? buttonsHeld | bit : buttonsHeld & ~bit; memory.words[HELD] = buttonsHeld; };
addEventListener('keydown', e => {
  if (!playing || /SELECT|TEXTAREA|INPUT/.test(e.target.tagName) || $('help').open || e.ctrlKey || e.metaKey || e.altKey) return;
  const way = WAYS[e.key];
  if (program.keys && way && way[0] && e.target.tagName !== 'OL') { e.preventDefault(); press(way[0]); }
  if (!program.system || e.key === 'Tab' && !(editing() && e.target === cv) || (e.key === 'Enter' || e.key === ' ') && /^(BUTTON|A)$/.test(e.target.tagName)) return;
  if (way) hold(way[1], true); const c = TYPED_KEYS[e.key] || (e.key.length === 1 ? encodeLetter(e.key) : 0);
  if (c) memory.type(c); if (e.key.length === 1) memory.words[LETTER] = c; if (c || way) e.preventDefault();
});
addEventListener('keyup', e => { if (WAYS[e.key]) hold(WAYS[e.key][1], false); if (e.key.length === 1) memory.words[LETTER] = 0; });
addEventListener('blur', () => { buttonsHeld = 0; memory.words[HELD] = memory.words[LETTER] = 0; });
for (const b of document.querySelectorAll('.arrows button')) {
  const way = Object.values(WAYS).find(q => q[0] === +b.dataset.key);
  b.addEventListener('pointerdown', () => { press(way[0]); hold(way[1], true); if (program.system) memory.type({ 1: 17, 2: 18, 4: 19, 8: 20 }[way[1]]); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => hold(way[1], false));
}
// On a phone, this box passes its letters on to Vatra
$('typing').addEventListener('input', e => { if (e.inputType === 'deleteContentBackward') memory.type(8); else for (const c of e.data || '') memory.type(encodeLetter(c)); if (e.target.value.length > 30) e.target.value = ''; });
$('typing').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); memory.type(13); e.target.value = ''; } });
$('how').onclick = () => { $('help').showModal(); $('hh').focus(); $('help').scrollTop = 0; }; $('close').onclick = () => $('help').close();
$('help').addEventListener('click', e => { if (e.target === $('help')) $('help').close(); });
// The screen can fill the whole display. Where a browser has no full screen, it fills the page
const setBig = on => { document.body.classList.toggle('big', on); if (on) { if (!playing) play(); goTo(VIEWS.screen[1](), 'screen'); cv.focus({ preventScroll: true }); } };
$('full').onclick = async () => { if (!program.system) load({ system: true }, true); setBig(true); try { await $('stage').requestFullscreen({ navigationUI: 'hide' }); } catch { /* the page is filled instead */ } };
$('small').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); setBig(false); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setBig(false); });
document.fonts?.ready.then(() => { dirty = true; });
load({ system: true }, true); goTo(VIEWS.screen[1](), 'screen');
requestAnimationFrame(frame);
