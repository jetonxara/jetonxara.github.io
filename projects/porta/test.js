// node test.js : checks the gates against a plain emulator, instruction by instruction, and measures the speed
const { build, Machine, Reference, Memory, assemble, SCREEN, KEY, CLOCK, RANDOM } = require('./cpu.js').Porta, { PROGRAMS } = require('./programs.js'), { FirstPorta } = require('./first-version.js');
let passed = 0; const check = (ok, what) => { if (!ok) { console.error('FAILED: ' + what); process.exit(1); } passed++; };
const chip = build();
let seed = 1; const rnd = n => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (seed >>> 1) % n; };
const pair = fill => {
  const make = () => { const m = new Memory(); let k = 7; m.random = () => (k = k * 77 + 31 & 65535); m.start(); return m; };
  const x = make(), y = make(); fill(x.words); y.words.set(x.words);
  return [new Machine(chip, x), new Reference(y)];
};
const slowest = { ticks: 0 };
// Runs both and compares every finished instruction: which one it was, what it kept and what it wrote
function race(g, r, steps, what, each = () => {}) {
  let quiet = 0;
  for (let n = 0; n < steps && !r.halted;) {
    each(n); g.settle();
    // An instruction must not overwrite one of the next few, because those are already inside the processor
    const at = r.pc, before = r.memory.words[at], store = before >> 12 === 6 ? r.r[before >> 6 & 7] + ((before & 63) << 26 >> 26) & 65535 : -1;
    if (store >= 0) { const peek = new Reference(r.memory), words = r.memory.words, write = r.memory.write, taken = r.memory.taken; let near = false; peek.r.set(r.r); peek.pc = r.pc; const old = []; for (let k = 0; k < 4 && !near; k++) { const w = words[peek.pc]; if (w >> 12 === 6) { const p = peek.r[w >> 6 & 7] + (w << 26 >> 26) & 65535; old.push([p, words[p]]); if (p >= KEY && k) break; } peek.instruction(); if (!peek.halted && peek.pc === store) near = true; } for (const [p, w] of old.reverse()) words[p] = w; if (near) return n; }
    r.instruction(); n++; if (r.halted) break;
    do { slowest.ticks = Math.max(slowest.ticks, g.cycle()); if (++quiet > 12) check(false, `${what}: stuck at ${at}`); } while (g.last < 0); quiet = 0;
    check(g.last === at, `${what}, step ${n}: finished ${g.last}, expected ${at}`);
    const d = before >> 9 & 7; for (let i = 1; i < 8; i++) if (i === d || n % 16 === 0) check(g.register(i) === r.r[i], `${what}, step ${n}, word ${before.toString(16)}: r${i} is ${g.register(i)}, expected ${r.r[i]}`);
    if (store >= 0) check(g.memory.words[store] === r.memory.words[store], `${what}, step ${n}: place ${store}`);
  }
  if (r.halted) { for (let k = 0; k < 8; k++) g.cycle(); check(g.halted, what + ': halt'); }
  for (let i = 1; i < 8; i++) check(g.register(i) === r.r[i], `${what}: r${i} at the end`);
  check(g.memory.words.every((w, i) => w === r.memory.words[i]), what + ': memory'); return steps;
}
// 1. Random programs. In half of them only r1 to r3 are used, so instructions keep needing each other's answers
let random = 0;
for (let p = 0; p < 500; p++) {
  const near = p % 2, reg = () => near ? 1 + rnd(3) : rnd(8);
  const [g, r] = pair(w => { for (let i = 0; i < 65536; i++) { const op = rnd(15); w[i] = op << 12 | reg() << 9 | (op < 3 || op === 5 || op === 6 || op === 10 || op === 12 ? reg() << 6 | (op < 2 || op === 12 ? reg() << 3 | rnd(8) : rnd(64)) : op > 6 ? rnd(24) - 12 & 511 : rnd(512)); } });
  random += race(g, r, 150, `random program ${p}`);
}
// 2. Every calculation with difficult numbers
const hard = [0, 1, 2, 15, 0x7FFF, 0x8000, 0x8001, 0xFFFF, 0x5555, 0xAAAA];
for (const op of ['add', 'sub', 'and', 'or', 'xor', 'nand', 'less', 'lessu', 'shl', 'shr', 'sar', 'mul', 'mulh']) for (const x of hard) for (const y of hard) {
  const [g, r] = pair(w => w.set(assemble(`la r1, ${x}\nla r2, ${y}\n${op} r3, r1, r2\nhalt`).words)); race(g, r, 9, `${x} ${op} ${y}`);
}
// 3. The programs on the page
const keys = [1, 32, -1, -32], stats = {};
for (const { id, text } of PROGRAMS) {
  const [g, r] = pair(w => w.set(assemble(text).words));
  race(g, r, 40000, id, n => { if (id === 'snake' && n % 40 === 0) for (const m of [g.memory, r.memory]) { m.words[CLOCK]++; m.words[KEY] = keys[(n / 2600 | 0) % 4]; } });
  stats[id] = g;
  if (process.argv[2] === '--show' && id !== 'sum') for (let y = 0; y < 32; y += 4) console.log([...g.memory.words.slice(SCREEN + y * 32, SCREEN + y * 32 + 32)].map(c => ' .o#+x%'[c] || '?').join(''));
}
console.log(`${passed} checks passed on ${chip.out.length} NAND gates. ${random} random instructions.`);
// 4. Handing a running program from the fast processor to the gates and back, again and again
{ const [g, r] = pair(w => w.set(assemble(PROGRAMS[1].text).words)), plain = new Reference(new Memory()); plain.memory.words.set(assemble(PROGRAMS[1].text).words);
  while (!r.halted) { r.run(1 + rnd(400)); if (r.halted) break; g.memory.words.set(r.memory.words); g.adopt(r.state()); for (let k = rnd(30); k > 0; k--) g.cycle(); if (g.halted) break; r.memory.words.set(g.memory.words); r.adopt(g.state()); }
  plain.run(1e6); check(r.memory.words.slice(0, KEY).every((w, i) => w === plain.memory.words[i]), 'handing over'); }
// 5. How much faster is it than the first version? Time is counted in gate delays, and the memory is taken to answer at once
const old = new FirstPorta.Machine(FirstPorta.build()); old.memory.words.set(FirstPorta.assemble(PROGRAMS[1].text).words); old.settle();
let ticks = 0, count = 0, slow = 0; while (!old.halted) { old.rise(); let n = old.settle(); old.fall(); n += old.settle(); slow = Math.max(slow, n); ticks++; if (!old.doing) count++; }
for (const x of hard) for (const y of hard) { const m = new FirstPorta.Machine(old.chip); m.memory.words.set(assemble(`la r1, ${x}\nla r2, ${y}\nless r3, r1, r2\nhalt`).words); m.settle(); for (let i = 0; i < 12; i++) { m.rise(); let n = m.settle(); m.fall(); n += m.settle(); slow = Math.max(slow, n); } }
const k = stats.kilim, was = ticks / count * slow, is = k.ticks / k.done * slowest.ticks;
console.log(`Rug, first version: ${(ticks / count).toFixed(2)} ticks per instruction, slowest tick ${slow} gate delays`);
console.log(`Rug, this version:  ${(k.ticks / k.done).toFixed(2)} ticks per instruction, slowest tick ${slowest.ticks} gate delays, ${(100 - k.misses / k.jumps * 100).toFixed(1)}% of jumps guessed right, ${k.waits} waits`);
console.log(`That makes it ${(was / is).toFixed(1)} times faster.`);
const g = pair(w => w.set(assemble(PROGRAMS[1].text).words))[0], t = Date.now(); while (Date.now() - t < 1000 && !g.halted) g.cycle(); console.log(`Here it runs about ${Math.round(g.done / (Date.now() - t) * 1000)} instructions a second.`);
