// The first version of Porta, kept to measure how much faster the new one is.
// Porta: a 16-bit processor built only from two-input NAND gates.
// build()    makes the list of gates and wires
// Machine    runs them, one gate delay at a time
// Reference  is a plain emulator of the same instructions, used only to test the gates
// assemble() turns program text into machine words
(function (root) {
'use strict';

const BLOCKS = [
  ['pc', 'Program counter'], ['ir', 'Instruction'], ['regs', 'Registers'], ['read', 'Register readers'],
  ['add', 'Adder'], ['shift', 'Shifter'], ['result', 'Result picker'], ['ctrl', 'Control'],
];
const CONTROL_ROWS = 2;
const LOW = 0, HIGH = 1; // two wires that never change

function build() {
  const a = [], b = [], out = [], gateCell = [], cells = [];
  let nets = 2, block = 'ctrl', row = 16, open = -1;
  const wire = () => nets++;
  const wires = n => Array.from({ length: n }, wire);
  const place = (name, bit) => { block = name; row = bit === undefined ? 16 : 15 - bit; };
  // Everything made inside cell() is drawn together under one name
  const cell = (name, fn) => {
    if (open >= 0) return fn();
    open = cells.length; cells.push({ name, block, row, gates: [] });
    const r = fn(); open = -1; return r;
  };

  const nand = (x, y, o = wire()) => {
    if (open < 0) return cell('NAND gate', () => nand(x, y, o));
    cells[open].gates.push(out.length);
    a.push(x); b.push(y); out.push(o); gateCell.push(open);
    return o;
  };
  const not = x => cell('NOT', () => nand(x, x));
  const and = (x, y) => cell('AND', () => not(nand(x, y)));
  const or = (x, y) => cell('OR', () => nand(not(x), not(y)));
  const xor = (x, y) => cell('XOR', () => { const n = nand(x, y); return nand(nand(x, n), nand(y, n)); });
  const any = l => { while (l.length > 1) l = l.flatMap((x, i) => i % 2 ? [] : i + 1 < l.length ? [or(x, l[i + 1])] : [x]); return l[0]; };
  const choose = (s, ns, x, y) => cell('Chooser', () => nand(nand(x, ns), nand(y, s))); // s ? y : x
  // A latch follows d while en is 1 and remembers it while en is 0
  const latch = (d, en, q = wire()) => {
    const n = nand(d, en), m = nand(n, en), qn = wire();
    nand(m, q, qn); nand(n, qn, q); return q; // this order makes it wake up holding 0
  };
  // Two latches in a row make a memory cell that changes only when the clock rises
  const remember = (d, q) => latch(latch(d, nclk), clk, q);
  const store = (load, nload, d, q) => cell('Memory cell', () => remember(choose(load, nload, q, d), q));

  const clk = wire(), data = wires(16);                       // from outside
  const pc = wires(16), ir = wires(16), ex = wire();          // memory cells
  const regs = [Array(8 * 2).fill(LOW), ...Array.from({ length: 7 }, () => wires(16))];

  // Control: work out what the instruction asks for
  place('ctrl');
  const nclk = cell('Clock, reversed', () => nand(clk, clk)), nex = not(ex);
  const nir = ir.map((w, i) => i < 3 || i > 11 ? not(w) : -1);
  const pair = (h, l) => [[nir[h], nir[l]], [nir[h], ir[l]], [ir[h], nir[l]], [ir[h], ir[l]]].map(p => and(...p));
  const hi = pair(15, 14), lo = pair(13, 12);
  const [alu, shf, addi, li, lui, lw, sw, bz, bnz, jal, jr, bneg] = Array.from({ length: 12 }, (_, i) => and(hi[i >> 2], lo[i & 3]));
  const halt = and(hi[3], lo[3]);
  const mid = pair(2, 1), fn = Array.from({ length: 8 }, (_, i) => and(mid[i >> 1], i & 1 ? ir[0] : nir[0]));
  const pick = Array.from({ length: 8 }, (_, i) => i ? and(alu, fn[i]) : -1);
  const sub = and(alu, any([fn[1], fn[6], fn[7]]));
  const useImm = any([addi, lw, sw]), nuseImm = not(useImm);
  const useRb = or(alu, shf), nuseRb = not(useRb);
  const pickAdd = any([and(alu, or(fn[0], fn[1])), addi]), pickPc = or(jal, jr);

  // Register readers: two of the eight registers at a time
  const bAddr = [0, 1, 2].map(i => choose(useRb, nuseRb, ir[9 + i], ir[3 + i]));
  const aAddr = [6, 7, 8].map(i => ir[i]), naAddr = aAddr.map(not), nbAddr = bAddr.map(not);
  const reader = (s, ns, i) => cell('Register reader', () => {
    let l = regs.map(r => r[i]);
    for (let k = 0; k < 3; k++) l = l.flatMap((x, j) => j % 2 ? [] : [x === LOW ? and(l[j + 1], s[k]) : choose(s[k], ns[k], x, l[j + 1])]);
    return l[0];
  });
  const A = [], B = [];
  for (let i = 0; i < 16; i++) { place('read', i); A[i] = reader(aAddr, naAddr, i); B[i] = reader(bAddr, nbAddr, i); }

  // Adder: the carry walks from bit 0 up to bit 15
  const fullAdder = (x, y, c) => cell('Full adder', () => {
    const n = nand(x, y), half = nand(nand(x, n), nand(y, n)), m = nand(half, c);
    return { n, half, sum: nand(nand(half, m), nand(c, m)), carry: nand(n, m) };
  });
  const sum = [], carry = [sub], logic = [];
  for (let i = 0; i < 16; i++) {
    place('add', i);
    const y = cell('Second number', () => xor(choose(useImm, nuseImm, B[i], ir[Math.min(i, 5)]), sub));
    const f = fullAdder(A[i], y, carry[i]);
    sum[i] = f.sum; carry[i + 1] = f.carry;
    logic[i] = { and: not(f.n), or: or(A[i], y), xor: f.half, nand: f.n };
  }
  place('add', 15);
  const less = xor(sum[15], xor(carry[15], carry[16])), lessu = not(carry[16]);

  // Shifter: moves by 1, 2, 4 and 8 places. Left is right, seen in a mirror
  place('ctrl');
  const left = fn[0], nleft = not(left), fill = and(fn[2], A[15]), nb = [0, 1, 2, 3].map(k => not(B[k]));
  let sh = [];
  for (let i = 0; i < 16; i++) { place('shift', i); sh[i] = choose(left, nleft, A[i], A[15 - i]); }
  for (let k = 0; k < 4; k++) {
    const prev = sh; sh = [];
    for (let i = 0; i < 16; i++) { place('shift', i); sh[i] = choose(B[k], nb[k], prev[i], i + (1 << k) < 16 ? prev[i + (1 << k)] : fill); }
  }
  const mirrored = sh; sh = [];
  for (let i = 0; i < 16; i++) { place('shift', i); sh[i] = choose(left, nleft, mirrored[i], mirrored[15 - i]); }

  // Result picker: exactly one source is let through
  const result = [];
  for (let i = 0; i < 16; i++) {
    place('result', i);
    const src = [[sum[i], pickAdd], [logic[i].and, pick[2]], [logic[i].or, pick[3]], [logic[i].xor, pick[4]], [logic[i].nand, pick[5]],
      [sh[i], shf], [ir[Math.min(i, 8)], li], [i < 9 ? B[i] : ir[i - 9], lui], [data[i], lw], [pc[i], pickPc]];
    if (!i) src.push([less, pick[6]], [lessu, pick[7]]);
    result[i] = cell('Result picker', () => {
      const n = src.map(s => nand(...s)), pairs = [];
      for (let k = 0; k < n.length; k += 2) pairs.push(nand(n[k], n[k + 1]));
      return any(pairs);
    });
  }

  // Decide whether to jump
  place('ctrl');
  const bSet = any(B.slice()), bZero = not(bSet);
  const taken = any([and(bz, bZero), and(bnz, bSet), and(bneg, B[15]), jal, jr]);
  const pcLoad = cell('Move on or jump', () => nand(ex, not(taken))), npcLoad = not(pcLoad);
  const jrNow = and(ex, jr), njr = not(jrNow); // only while doing, or the old jump would happen twice
  cell('Fetch or do', () => remember(nand(ex, not(halt)), ex));

  // Which register keeps the result
  const write = and(ex, any([alu, shf, addi, li, lui, lw, jal, jr]));
  const nrd = [9, 10, 11].map(i => not(ir[i]));
  const load = Array.from({ length: 8 }, (_, r) => r ? and(and(r & 4 ? ir[11] : nrd[2], r & 2 ? ir[10] : nrd[1]), and(r & 1 ? ir[9] : nrd[0], write)) : -1);
  const nload = load.map((w, r) => r ? not(w) : -1);
  const memWrite = and(ex, sw);

  let c = LOW; const addr = [];
  for (let i = 0; i < 16; i++) {
    place('pc', i);
    // While fetching add 1, while jumping add the distance
    const step = cell('Step size', () => i ? and(ex, ir[Math.min(i, 8)]) : nand(ex, not(ir[0])));
    const f = fullAdder(pc[i], step, c); c = f.carry;
    store(pcLoad, npcLoad, choose(jrNow, njr, f.sum, A[i]), pc[i]);
    place('ir', i); store(nex, ex, data[i], ir[i]);
    place('regs', i); for (let r = 1; r < 8; r++) store(load[r], nload[r], result[i], regs[r][i]);
    place('result', i); addr[i] = cell('Address', () => choose(ex, nex, pc[i], sum[i]));
  }

  // Spread the control gates over its rows
  const ctrl = cells.filter(q => q.block === 'ctrl'), total = ctrl.reduce((n, q) => n + q.gates.length, 0);
  let seen = 0;
  for (const q of ctrl) { q.row = 16 + Math.min(CONTROL_ROWS - 1, Math.floor(seen / total * CONTROL_ROWS)); seen += q.gates.length; }

  return { a: Int32Array.from(a), b: Int32Array.from(b), out: Int32Array.from(out), gateCell, cells, nets, clk, data, pc, ir, ex, regs, A, B, sum, carry, result, addr, memWrite, rows: 16 + CONTROL_ROWS };
}

const MEM = 4096, SCREEN = 0xC00, KEY = 0xBFF, RANDOM = 0xBFE, CLOCK = 0xBFD;

class Memory {
  constructor() { this.words = new Uint16Array(MEM); this.random = () => Math.random() * 1024 | 0; }
  read(x) { x &= MEM - 1; if (x === RANDOM && !this.roll) { this.words[x] = this.random(); this.roll = true; } return this.words[x]; }
  write(x, v) { this.words[x & (MEM - 1)] = v; }
  nextCycle() { this.roll = false; } // a new random number each cycle
}

class Machine {
  constructor(chip, memory = new Memory()) {
    this.chip = chip; this.memory = memory;
    const { a, b, nets } = chip, n = a.length, count = new Int32Array(nets + 1);
    for (let g = 0; g < n; g++) { count[a[g] + 1]++; if (b[g] !== a[g]) count[b[g] + 1]++; }
    for (let i = 0; i < nets; i++) count[i + 1] += count[i];
    this.start = count; this.fan = new Int32Array(count[nets]);
    const at = count.slice();
    for (let g = 0; g < n; g++) { this.fan[at[a[g]]++] = g; if (b[g] !== a[g]) this.fan[at[b[g]]++] = g; }
    this.v = new Uint8Array(nets); this.queue = new Int32Array(n); this.changed = new Int32Array(nets); this.mark = new Uint8Array(n);
    this.reset();
  }
  reset() {
    const { a, b, out, nets } = this.chip, v = this.v;
    v.fill(0); v[HIGH] = 1; this.length = 0; this.changes = 0; this.cycles = 0; this.mark.fill(0);
    // Power on: every memory cell holds 0, then the rest settles
    for (let pass = 0, moved = true; moved && pass < nets; pass++) {
      moved = false;
      for (let g = 0; g < out.length; g++) { const x = v[a[g]] & v[b[g]] ^ 1; if (x !== v[out[g]]) { v[out[g]] = x; moved = true; } }
    }
    this.settle();
  }
  touch(net) { for (let i = this.start[net], e = this.start[net + 1]; i < e; i++) { const g = this.fan[i]; if (!this.mark[g]) { this.mark[g] = 1; this.queue[this.length++] = g; } } }
  set(net, x) { if (this.v[net] !== x) { this.v[net] = x; this.touch(net); return true; } return false; }
  number(bits) { let x = 0; for (let i = 0; i < 16; i++) x |= this.v[bits[i]] << i; return x; }
  // One gate delay: every gate whose inputs moved gets its new output at the same moment
  delay() {
    const { a, b, out } = this.chip, { v, queue, changed, mark } = this; let n = 0;
    for (let i = 0; i < this.length; i++) { const g = queue[i]; mark[g] = 0; if ((v[a[g]] & v[b[g]]) === v[out[g]]) changed[n++] = out[g]; }
    this.length = 0; this.changes = n;
    for (let i = 0; i < n; i++) v[changed[i]] ^= 1;
    for (let i = 0; i < n; i++) this.touch(changed[i]);
  }
  // Moves one gate delay on. Returns false when nothing is left to change
  advance() {
    const place = this.number(this.chip.addr);
    if (!this.length || (place & MEM - 1) !== RANDOM) { const word = this.memory.read(place); for (let i = 0; i < 16; i++) this.set(this.chip.data[i], word >> i & 1); }
    if (!this.length) { this.changes = 0; return false; } this.delay(); return true;
  }
  settle() { let n = 0; while (this.advance()) if (++n > 5000) throw Error('The gates never settle'); return n; }
  rise() {
    if (this.v[this.chip.memWrite]) this.pending = [this.number(this.chip.addr), this.number(this.chip.B)];
    this.set(this.chip.clk, 1);
    if (this.pending) { this.memory.write(...this.pending); this.pending = null; }
    this.memory.nextCycle(); this.cycles++;
  }
  fall() { this.set(this.chip.clk, 0); }
  cycle() { this.rise(); this.settle(); this.fall(); this.settle(); }
  instruction() { do this.cycle(); while (this.doing && !this.halted); }
  get doing() { return this.v[this.chip.ex] === 1; }
  get pc() { return this.number(this.chip.pc); }
  get ir() { return this.number(this.chip.ir); }
  get halted() { return this.doing && this.ir >> 12 === 15; }
  register(r) { return r ? this.number(this.chip.regs[r]) : 0; }
}

class Reference {
  constructor(memory = new Memory()) { this.memory = memory; this.r = new Uint16Array(8); this.pc = 0; this.halted = false; }
  instruction() {
    if (this.halted) return;
    const m = this.memory, r = this.r; m.nextCycle();
    const w = m.read(this.pc); this.pc = this.pc + 1 & 65535; m.nextCycle();
    const op = w >> 12, d = w >> 9 & 7, x = r[w >> 6 & 7], y = r[w >> 3 & 7], f = w & 7, i6 = (w & 63) << 26 >> 26, i9 = (w & 511) << 23 >> 23, s = v => v << 16 >> 16;
    const v = r[d]; let res;
    if (op === 0) res = [x + y, x - y, x & y, x | y, x ^ y, ~(x & y), s(x) < s(y), x < y][f];
    else if (op === 1) res = f === 0 ? x << (y & 15) : f === 2 ? s(x) >> (y & 15) : x >> (y & 15);
    else if (op === 2) res = x + i6;
    else if (op === 3) res = i9;
    else if (op === 4) res = v & 511 | w << 9;
    else if (op === 5) res = m.read(x + i6 & 65535);
    else if (op === 6) m.write(x + i6 & 65535, v);
    else if (op === 7) { if (!v) this.pc += i9; }
    else if (op === 8) { if (v) this.pc += i9; }
    else if (op === 9) { res = this.pc; this.pc += i9; }
    else if (op === 10) { res = this.pc; this.pc = x; }
    else if (op === 11) { if (v >> 15) this.pc += i9; }
    else if (op === 15) this.halted = true;
    this.pc &= 65535;
    if (res !== undefined && d) r[d] = res;
  }
}

const ALU = ['add', 'sub', 'and', 'or', 'xor', 'nand', 'less', 'lessu'], SHIFT = ['shl', 'shr', 'sar'];
const NUM = { SCREEN, KEY, RANDOM, CLOCK };

function assemble(text) {
  const names = Object.assign({}, NUM), lines = [], fix = []; let at = 0;
  const bad = (i, why) => { throw Error(`Line ${i + 1}: ${why}`); };
  text.replace(/\s+$/, '').split('\n').forEach((raw, i) => {
    let [code, note = ''] = raw.split(';'), label = /^\s*(\w+):/.exec(code);
    if (label) { if (label[1] in names) bad(i, `"${label[1]}" is used twice`); names[label[1]] = at; code = code.slice(label[0].length); }
    const [op, ...args] = code.trim().split(/[\s,]+/).filter(Boolean), line = { label: label && label[1], code: code.trim(), note: note.trim(), at, size: 0 };
    lines.push(line);
    if (!op) return;
    if (op === 'const') { names[args[0]] = Number(args[1]); return; }
    line.size = op === 'la' ? 2 : op === 'words' ? args.length : 1;
    fix.push({ i, op, args, at }); at += line.size;
  });
  const words = new Uint16Array(at);
  for (const { i, op, args, at: here } of fix) {
    const reg = s => /^r[0-7]$/.test(s) ? +s[1] : bad(i, `"${s}" is not a register`);
    const num = s => s in names ? names[s] : /^-?(0x[\da-f]+|\d+)$/i.test(s) ? (s[0] === '-' ? -Number(s.slice(1)) : Number(s)) : bad(i, `I don't know "${s}"`);
    const fit = (v, bits) => v >= -(1 << bits - 1) && v < 1 << bits - 1 ? v & (1 << bits) - 1 : bad(i, `${v} is too big here`);
    const jump = s => fit(num(s) - here - 1, 9), put = (o, d, rest) => { words[here] = o << 12 | d << 9 | rest; };
    const place = s => { const [r, o = '0'] = s.split('+'); return reg(r) << 6 | fit(num(o), 6); };
    const [x, y, z] = args;
    if (ALU.includes(op)) put(0, reg(x), reg(y) << 6 | reg(z) << 3 | ALU.indexOf(op));
    else if (SHIFT.includes(op)) put(1, reg(x), reg(y) << 6 | reg(z) << 3 | SHIFT.indexOf(op));
    else if (op === 'addi') put(2, reg(x), reg(y) << 6 | fit(num(z), 6));
    else if (op === 'copy') put(2, reg(x), reg(y) << 6);
    else if (op === 'li') put(3, reg(x), fit(num(y), 9));
    else if (op === 'la') { const v = num(y) & 65535; put(3, reg(x), v & 511); words[here + 1] = 4 << 12 | reg(x) << 9 | v >> 9; }
    else if (op === 'load') put(5, reg(x), place(y));
    else if (op === 'store') put(6, reg(x), place(y));
    else if (op === 'bz') put(7, reg(x), jump(y));
    else if (op === 'bnz') put(8, reg(x), jump(y));
    else if (op === 'bneg') put(11, reg(x), jump(y));
    else if (op === 'jump') put(9, 0, jump(x));
    else if (op === 'call') put(9, 7, jump(x));
    else if (op === 'return') put(10, 0, 7 << 6);
    else if (op === 'halt') words[here] = 0xF000;
    else if (op === 'words') args.forEach((s, k) => { words[here + k] = num(s); });
    else bad(i, `I don't know the instruction "${op}"`);
  }
  return { words, lines };
}

root.FirstPorta = { build, Machine, Reference, Memory, assemble, BLOCKS, ALU, SHIFT, MEM, SCREEN, KEY, RANDOM, CLOCK };
})(typeof module === 'object' ? module.exports : window);
