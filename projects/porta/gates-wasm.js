// Turns the list of gates into one WebAssembly function. Every NAND gate becomes "and, then reverse", in an order
// where each gate comes after the gates it listens to. Where 16 gates do the same for the 16 bits of a number, they are
// computed side by side in one step. The gates inside a memory cell are the exception: they only pass a bit on when the
// clock ticks, so a cell simply takes its new bit there.
(function (root) {
'use strict';
const WORDS = 0, BITS = 131072, INFO = 135168, KEY = 0xFF00; // bytes: the memory of Porta, the memory cells, and some counters

function compileGates(chip) {
  const { a, b, out, inside, flops, groups, word, data } = chip, gates = []; for (let g = 0; g < out.length; g++) if (!inside.has(g)) gates.push(g);
  // Find the groups of 16. "team" says for a wire which group it is in, and which bit of it
  const team = new Map(), teams = [], add = (wires, how) => { const t = teams.push({ wires, ...how }) - 1; wires.forEach((n, i) => team.set(n, [t, i])); return t; };
  groups.cells.forEach(w => add(w, { cell: true })); groups.inputs.forEach(w => add(w, { input: true })); groups.made.forEach(w => add(w, { pack: true }));
  // Blocks that are quiet while they are not used, like the multiplier: all their outputs are 0 then, so they can be skipped
  const quiet = groups.quiet.map(q => ({ ...q, gates: gates.filter(g => g >= q.from && g < q.to) })), hushed = new Map(); quiet.forEach(q => q.gates.forEach(g => hushed.set(g, q)));
  const single = new Set(gates.filter(g => !hushed.has(g)));
  for (let found = true; found;) {
    found = false; const same = new Map();
    for (const g of single) {
      if (team.has(out[g])) continue; const x = team.get(a[g]), y = team.get(b[g]); if (!x && !y || x && y && x[1] !== y[1]) continue;
      const key = (x ? 'g' + x[0] : a[g]) + '|' + (y ? 'g' + y[0] : b[g]), i = (x || y)[1]; if (!same.has(key)) same.set(key, Array.from({ length: 16 }, () => [])); same.get(key)[i].push(g);
    }
    for (const list of same.values()) for (let k = 0; list.every(l => l.length > k); k++) { const row = list.map(l => l[k]); add(row.map(g => out[g]), { gates: row }); row.forEach(g => single.delete(g)); found = true; }
  }
  const maker = new Map(); for (const g of single) maker.set(out[g], g); for (const g of hushed.keys()) maker.set(out[g], g);

  const bytes = [], leb = n => { const o = []; do { let x = n & 127; n >>>= 7; if (n) x |= 128; o.push(x); } while (n); return o; }, sleb = n => { const o = []; for (;;) { const x = n & 127; n >>= 7; if (n === 0 && !(x & 64) || n === -1 && x & 64) { o.push(x); return o; } o.push(x | 128); } };
  let c = []; const p = (...x) => { for (const y of x) c.push(y); }, get = i => p(0x20, ...leb(i)), set = i => p(0x21, ...leb(i)), num = n => p(0x41, ...sleb(n)), AND = 0x71, OR = 0x72, XOR = 0x73, ADD = 0x6A, SUB = 0x6B, SHL = 0x74, SHR = 0x76;
  let locals = 1; const helper = () => locals++, ticks = helper(), done = helper(), place = helper(), here = helper(), read = helper(), work = helper(), keep = helper(), dd = helper(), stopNow = helper(), jumps = helper(), misses = helper();
  const bit = new Map(), group = new Map(), wide = new Map(), cellBit = new Map(); flops.forEach(([, q]) => { if (!team.has(q)) cellBit.set(q, helper()); }); teams.forEach((t, i) => { if (t.cell) group.set(i, helper()); });
  let steps = 0;
  // Each of these makes sure that a value has been worked out, and says in which local it is
  function wire(n) { // one wire, 0 or 1
    if (n < 2) return { fixed: n }; if (cellBit.has(n)) return cellBit.get(n); if (bit.has(n)) return bit.get(n);
    const t = team.get(n), l = helper(); if (t && !teams[t[0]].pack) { const v = many(t[0]); get(v); if (t[1]) { num(t[1]); p(SHR); } num(1); p(AND); set(l); bit.set(n, l); return l; }
    if (hushed.has(maker.get(n)) && !awake) { wake(hushed.get(maker.get(n))); return bit.get(n); }
    const g = maker.get(n), x = wire(a[g]), y = a[g] === b[g] ? x : wire(b[g]); put(x); if (x !== y) { put(y); p(AND); } num(1); p(XOR); set(l); steps++; bit.set(n, l); return l;
  }
  let awake = false;
  function wake(q) {
    const own = new Set(q.gates.map(g => out[g])), outs = [...new Set(q.out)].filter(n => own.has(n)), need = new Set(q.gates.flatMap(g => [a[g], b[g]]).filter(n => !own.has(n) && n > 1));
    for (const n of need) { const t = team.get(n); if (t) many(t[0]); else wire(n); } // everything from outside must be ready first
    const on = wire(q.on), kept = new Map(bit), wasWide = new Map(wide), locals = outs.map(() => helper()); outs.forEach((n, i) => { num(0); set(locals[i]); });
    put(on); p(0x04, 0x40); awake = true; outs.forEach((n, i) => { put(wire(n)); set(locals[i]); }); awake = false; p(0x0B);
    bit.clear(); kept.forEach((l, n) => bit.set(n, l)); wide.clear(); wasWide.forEach((l, n) => wide.set(n, l)); outs.forEach((n, i) => bit.set(n, locals[i]));
  }
  function many(t) { // 16 wires in one number
    if (group.has(t)) return group.get(t); const T = teams[t], l = helper();
    if (T.pack) { pack(T.wires); set(l); } else { const g = T.gates[0], x = side(a[g]), y = a[g] === b[g] ? x : side(b[g]); get(x); if (x !== y) { get(y); p(AND); } num(65535); p(XOR); set(l); steps++; }
    group.set(t, l); return l;
  }
  function side(n) { const t = team.get(n); if (t) return many(t[0]); if (wide.has(n)) return wide.get(n); const x = wire(n), l = helper(); num(0); put(x); p(SUB); set(l); wide.set(n, l); return l; } // one wire, shown to all 16
  const put = x => typeof x === 'object' ? num(x.fixed) : get(x);
  function pack(wires) { const xs = wires.map(wire); xs.forEach((x, i) => { put(x); if (i) { num(i); p(SHL, OR); } }); }
  const together = wires => { const t = team.get(wires[0]); if (t && t[1] === 0 && wires.every((n, i) => { const q = team.get(n); return q && q[0] === t[0] && q[1] === i; })) return many(t[0]); const l = helper(); pack(wires); set(l); return l; };
  const load16 = l => { get(l); num(1); p(SHL); p(0x2F, 1, ...leb(WORDS)); };

  // The body of the loop is written first, because it decides how many locals there are
  const g0 = i => group.get(team.get(i[0])[0]);
  get(g0(chip.pc)); set(here); load16(here); { const l = helper(); set(l); group.set(team.get(word[0])[0], l); }
  get(g0(chip.addr)); set(place); load16(place); { const l = helper(); set(l); group.set(team.get(data[0])[0], l); }
  const f = {}; for (const k of ['memWrite', 'memRead', 'isBranch', 'wrong', 'go', 'wait', 'kill', 'stop']) f[k] = wire(chip[k]);
  const cells = [...group].filter(([t]) => teams[t].cell), from = new Map(flops.map(([d, q]) => [q, d])), next = cells.map(([t]) => together(teams[t].wires.map(q => from.get(q)))), alone = [...cellBit].map(([q]) => wire(from.get(q)));
  // The memory: a program may write, and some devices want to know that they were read
  get(f.memWrite); p(0x04, 0x40); get(g0(chip.store)); set(dd); get(place); num(KEY); p(0x49, 0x04, 0x40); get(place); num(1); p(SHL); get(dd); p(0x3B, 1, ...leb(WORDS)); p(0x05); get(place); get(dd); p(0x10, 0); set(stopNow); p(0x0B, 0x0B);
  get(f.memRead); p(0x04, 0x40); get(place); num(KEY); p(0x4F, 0x04, 0x40); get(place); p(0x10, 1); p(0x0B, 0x0B);
  // Only for the picture: which address is in which stage
  get(keep); num(0); p(0x4E); get(done); p(ADD); set(done); get(f.isBranch); get(jumps); p(ADD); set(jumps); get(f.wrong); get(f.isBranch); p(AND); get(misses); p(ADD); set(misses);
  get(work); set(keep); get(read); num(-1); get(f.go); p(0x1B); set(work); get(f.wait); p(0x45, 0x04, 0x40); num(-1); get(here); get(f.kill); p(0x1B); set(read); p(0x0B);
  // The clock ticks: all memory cells take their new bit at the same moment
  next.forEach(l => get(l)); alone.forEach(put); [...cellBit.values()].reverse().forEach(set); cells.map(([, l]) => l).reverse().forEach(set);
  get(ticks); num(1); p(ADD); set(ticks);
  get(ticks); get(0); p(0x48); get(stopNow); p(0x45, AND); get(f.stop); p(0x45, AND, 0x0D, 0); // go on?
  const loop = c; c = [];
  const where = new Map(flops.map(([, q], i) => [q, i]));
  for (const [t, l] of cells) { teams[t].wires.forEach((q, i) => { num(0); p(0x2D, 0, ...leb(BITS + where.get(q))); if (i) { num(i); p(SHL, OR); } }); set(l); } for (const [q, l] of cellBit) { num(0); p(0x2D, 0, ...leb(BITS + where.get(q))); set(l); }
  [read, work, keep].forEach((l, i) => { num(0); p(0x28, 2, ...leb(INFO + 16 + i * 4)); set(l); });
  p(0x03, 0x40); for (const x of loop) c.push(x); p(0x0B);
  for (const [t, l] of cells) teams[t].wires.forEach((q, i) => { num(0); get(l); if (i) { num(i); p(SHR); } num(1); p(AND); p(0x3A, 0, ...leb(BITS + where.get(q))); }); for (const [q, l] of cellBit) { num(0); get(l); p(0x3A, 0, ...leb(BITS + where.get(q))); }
  [done, stopNow, jumps, misses, read, work, keep].forEach((l, i) => { num(0); get(l); p(0x36, 2, ...leb(INFO + i * 4)); });
  get(ticks); p(0x0B);

  const section = (id, body) => { bytes.push(id, ...leb(body.length)); for (const x of body) bytes.push(x); }, str = s => [s.length, ...[...s].map(x => x.charCodeAt(0))];
  bytes.push(0, 97, 115, 109, 1, 0, 0, 0);
  section(1, [3, 0x60, 1, 0x7F, 1, 0x7F, 0x60, 2, 0x7F, 0x7F, 1, 0x7F, 0x60, 1, 0x7F, 0]);
  section(2, [3, ...str('m'), ...str('m'), 2, 0, 3, ...str('m'), ...str('w'), 0, 1, ...str('m'), ...str('t'), 0, 2]);
  section(3, [1, 0]); section(7, [1, ...str('run'), 0, 2]);
  const body = [1, ...leb(locals - 1), 0x7F, ...c]; section(10, [1, ...leb(body.length), ...body]);
  return { bytes: Uint8Array.from(bytes), gates: gates.length, steps };
}

// Runs Porta on its gates. "memory" must live inside the WebAssembly memory made by sharedMemory()
function sharedMemory() { const memory = new WebAssembly.Memory({ initial: 3 }); return { memory, words: new Uint16Array(memory.buffer, WORDS, 65536) }; }
class GateRunner {
  constructor(chip, memory, shared) {
    const { bytes, gates, steps } = compileGates(chip); Object.assign(this, { chip, memory, gates, steps, size: bytes.length });
    this.bits = new Uint8Array(shared.memory.buffer, BITS, chip.flops.length); this.info = new Int32Array(shared.memory.buffer, INFO, 8);
    this.module = new WebAssembly.Module(bytes);
    this.go = new WebAssembly.Instance(this.module, { m: { m: shared.memory, w: (p, v) => { memory.write(p, v); return memory.shown ? 1 : 0; }, t: p => { memory.taken(p); } } }).exports.run;
    this.count = this.ticks = this.jumps = this.misses = 0; this.stage = { read: -1, work: -1, keep: -1 };
  }
  // Starts from where the drawn chip is, and gives it back
  adopt(machine) { this.bits.set(machine.bits); this.stage = { ...machine.stage }; }
  hand(machine) { machine.take(this.bits, this.stage); }
  run(n) {
    this.memory.shown = false; const { info, stage } = this; info[4] = stage.read; info[5] = stage.work; info[6] = stage.keep;
    const t = this.go(n); this.count += info[0]; this.ticks += t; this.jumps += info[2]; this.misses += info[3]; this.stage = { read: info[4], work: info[5], keep: info[6] }; return t;
  }
}
Object.assign(root, { compileGates, sharedMemory, GateRunner });
})(typeof module === 'object' ? module.exports : window);
