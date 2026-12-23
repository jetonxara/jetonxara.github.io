// Porta: a 16-bit processor built only from two-input NAND gates.
// It works on four instructions at the same time, one in each stage:
//   fetch: get the word from the memory, and guess where the program goes next
//   read:  find out what the word means and read two registers
//   work:  add, compare or shift, and check the guess
//   keep:  use the memory and write the answer into a register
// build()    makes the list of gates and wires
// Machine    runs them, one gate delay at a time
// Reference  is a plain emulator of the same instructions, used only to test the gates
// assemble() turns program text into machine words
(function (root) {
'use strict';

const BLOCKS = [
  ['pc', 'Next instruction'], ['guess', 'Jump guesser'], ['hold1', 'Hold'], ['regs', 'Registers'], ['read', 'Register readers'], ['hold2', 'Hold'],
  ['add', 'Adder'], ['shift', 'Shifter'], ['mul', 'Multiplier'], ['result', 'Result picker'], ['hold3', 'Hold'], ['mulsum', 'Product'], ['ctrl', 'Control'],
];
const STAGES = [['Fetch', 'pc', 'hold1'], ['Read', 'regs', 'hold2'], ['Work', 'add', 'result'], ['Keep', 'hold3', 'mulsum']];
const CONTROL_ROWS = 3;
const LOW = 0, HIGH = 1; // two wires that never change

function build() {
  const a = [], b = [], out = [], gateCell = [], cells = [], holders = new Map(), flops = [], inside = new Set();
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
    nand(m, q, qn); nand(n, qn, q); holders.set(q, qn); return q; // this order makes it wake up holding 0
  };
  // Two latches in a row make a memory cell that changes only when the clock rises
  const remember = (d, q) => { const from = out.length; latch(latch(d, nclk), clk, q); for (let g = from; g < out.length; g++) inside.add(g); flops.push([d, q]); return q; };
  const hold = (d, q) => cell('Memory cell', () => remember(d, q)); // takes a new bit every tick
  const store = (load, nload, d, q) => cell('Memory cell', () => remember(choose(load, nload, q, d), q));

  const clk = wire(), word = wires(16), data = wires(16);     // from outside: the clock, the next instruction, a number from the memory
  // Memory cells between the stages
  const pc = wires(16), stop = wire();
  const idValid = wire(), ir = wires(16), idAlt = wires(16), idSlot = wires(4), idGuess = wires(3);
  const exValid = wire(), exA = wires(16), exB = wires(16), exImm = wires(16), exAlt = wires(16), exSlot = wires(4), exGuess = wires(3), exRd = wires(3), borrowA = wire(), borrowB = wire();
  const CONTROL = ['write', 'lw', 'mul', 'high', 'sw', 'bz', 'bnz', 'bneg', 'jr', 'halt', 'add', 'and', 'or', 'xor', 'nand', 'less', 'lessu', 'sub', 'useImm', 'shift', 'left', 'sar', 'li', 'lui', 'link'];
  const X = Object.fromEntries(CONTROL.map(k => [k, wire()]));
  const mValid = wire(), mResult = wires(16), mB = wires(16), mRd = wires(3), mWrite = wire(), mLw = wire(), mSw = wire(), mMul = wire(), mHigh = wire();
  const regs = [Array(16).fill(LOW), ...Array.from({ length: 7 }, () => wires(16))];
  const guesses = Array.from({ length: 16 }, () => wires(2)); // for 16 jumps: how sure are we that it jumps? 0 to 3

  place('ctrl');
  const nclk = cell('Clock, reversed', () => nand(clk, clk));
  const equal = (x, y) => cell('Same register?', () => { const d = x.map((w, i) => not(xor(w, y[i]))); return and(and(d[0], d[1]), d[2]); });
  const lines = w => { // turns a number into one wire for each value
    const n = w.map(not); let l = [HIGH];
    w.forEach((x, k) => { l = [...l.map(o => o === HIGH ? n[k] : and(o, n[k])), ...l.map(o => o === HIGH ? x : and(o, x))]; }); return l;
  };
  // Adds in about 16 gate delays instead of 35. The carries take shortcuts over 1, 2, 4 and 8 bits
  const fastAdd = (id, x, y, carry) => {
    const n = [], p = [], G = [], P = [], sum = [];
    for (let i = 0; i < 16; i++) { place(id, i); cell('Bit adder', () => { n[i] = nand(x[i], y[i]); p[i] = nand(nand(x[i], n[i]), nand(y[i], n[i])); G[i] = i ? not(n[i]) : nand(n[i], nand(p[i], carry)); P[i] = p[i]; }); }
    for (let l = 1; l < 16; l *= 2) for (let i = 0; i < 16; i++) if (i & l) {
      const j = (i & ~(l - 1)) - 1; place(id, i);
      cell('Carry shortcut', () => { const g = nand(not(G[i]), nand(P[i], G[j])); if (i >= 2 * l) P[i] = and(P[i], P[j]); G[i] = g; });
    }
    for (let i = 0; i < 16; i++) { place(id, i); sum[i] = cell('Sum', () => xor(p[i], i ? G[i - 1] : carry)); }
    return { n, p, sum, carry: G };
  };

  // ---- Work
  const nBorrowA = not(borrowA), nBorrowB = not(borrowB), nUseImm = not(X.useImm), A = [], B = [], second = [];
  for (let i = 0; i < 16; i++) {
    place('add', i);
    // If the instruction ahead has only just made this number, borrow it before it reaches its register
    A[i] = cell('Borrow', () => choose(borrowA, nBorrowA, exA[i], mResult[i]));
    B[i] = cell('Borrow', () => choose(borrowB, nBorrowB, exB[i], mResult[i]));
    second[i] = cell('Second number', () => xor(choose(X.useImm, nUseImm, B[i], exImm[i]), X.sub));
  }
  const adder = fastAdd('add', A, second, X.sub), sum = adder.sum;
  place('add', 15);
  const less = xor(sum[15], xor(adder.carry[14], adder.carry[15])), lessu = not(adder.carry[15]);
  // Shifter: moves by 1, 2, 4 and 8 places. Left is right, seen in a mirror
  place('ctrl');
  const nleft = not(X.left), fill = and(X.sar, A[15]), nb = [0, 1, 2, 3].map(k => not(B[k]));
  let sh = [];
  for (let i = 0; i < 16; i++) { place('shift', i); sh[i] = choose(X.left, nleft, A[i], A[15 - i]); }
  for (let k = 0; k < 4; k++) {
    const prev = sh; sh = [];
    for (let i = 0; i < 16; i++) { place('shift', i); sh[i] = choose(B[k], nb[k], prev[i], i + (1 << k) < 16 ? prev[i + (1 << k)] : fill); }
  }
  const mirrored = sh; sh = [];
  for (let i = 0; i < 16; i++) { place('shift', i); sh[i] = choose(X.left, nleft, mirrored[i], mirrored[15 - i]); }
  // Multiplier: every bit of one number times every bit of the other, then added up without waiting for carries.
  // While nothing has to be multiplied its inputs are held at 0, so the whole block stays quiet
  const before = out.length, column = Array.from({ length: 32 }, () => []); place('mul', 0);
  const inA = [], inB = []; for (let i = 0; i < 16; i++) { place('mul', i); inA[i] = and(A[i], X.mul); inB[i] = and(B[i], X.mul); }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { place('mul', i + j >> 1); column[i + j].push(and(inA[i], inB[j])); }
  for (const most of [13, 9, 6, 4, 3, 2]) for (let k = 0; k < 32; k++) {
    const c = column[k]; place('mul', k >> 1);
    while (c.length > most) {
      const x = c.shift(), y = c.shift();
      if (c.length + 1 === most) cell('Half adder', () => { const n = nand(x, y); c.push(nand(nand(x, n), nand(y, n))); if (k < 31) column[k + 1].push(not(n)); });
      else { const z = c.shift(); cell('Full adder', () => { const n = nand(x, y), h = nand(nand(x, n), nand(y, n)), m = nand(h, z); c.push(nand(nand(h, m), nand(z, m))); if (k < 31) column[k + 1].push(nand(n, m)); }); }
    }
  }
  const quietA = { on: X.mul, from: before, to: out.length, out: [] }, rowA = [], rowB = []; // two rows are left. The next stage adds them
  column.forEach((c, k) => { rowA[k] = c[0] ?? LOW; rowB[k] = c[1] ?? LOW; quietA.out.push(...c); });
  // Result picker: exactly one source is let through
  const result = [];
  for (let i = 0; i < 16; i++) {
    place('result', i);
    const src = [[sum[i], X.add], [not(adder.n[i]), X.and], [or(A[i], second[i]), X.or], [adder.p[i], X.xor], [adder.n[i], X.nand], [sh[i], X.shift], [exImm[i], X.li], [i < 9 ? B[i] : exImm[i], X.lui], [exAlt[i], X.link]];
    if (!i) src.push([less, X.less], [lessu, X.lessu]);
    result[i] = cell('Result picker', () => {
      const n = src.map(s => nand(...s)), pairs = [];
      for (let k = 0; k < n.length; k += 2) pairs.push(k + 1 < n.length ? nand(n[k], n[k + 1]) : not(n[k]));
      return any(pairs);
    });
  }
  // Was the guess right?
  place('ctrl');
  const bSet = any(B.slice()), bZero = not(bSet), taken = any([and(X.bz, bZero), and(X.bnz, bSet), and(X.bneg, B[15])]);
  const wrong = cell('Guess was wrong', () => xor(taken, exGuess[2])), redirect = or(wrong, X.jr), nredirect = not(redirect), nxjr = not(X.jr);
  const isBranch = any([X.bz, X.bnz, X.bneg]), kill = any([redirect, X.halt, stop]), nkill = not(kill);
  // Learn from it: one step surer or one step less sure
  const [c0, c1] = exGuess, nc0 = not(c0), ntaken = not(taken);
  const learn1 = choose(taken, ntaken, and(c1, c0), or(c1, c0)), learn0 = choose(taken, ntaken, and(c1, nc0), or(c1, nc0));
  const slot = lines(exSlot);
  for (let e = 0; e < 16; e++) { place('guess', 15 - e); const w = and(slot[e], isBranch), nw = not(w); store(w, nw, learn0, guesses[e][0]); store(w, nw, learn1, guesses[e][1]); }

  // ---- Keep
  place('ctrl');
  const nmLw = not(mLw), nmMul = not(mMul), nmHigh = not(mHigh), keep = [], load = lines(mRd).map((w, r) => r ? and(w, mWrite) : -1), nload = load.map((w, r) => r ? not(w) : -1);
  const heldA = [], heldB = []; for (let k = 0; k < 32; k++) { place('hold3', k >> 1); heldA[k] = rowA[k] === LOW ? LOW : hold(rowA[k], wire()); heldB[k] = rowB[k] === LOW ? LOW : hold(rowB[k], wire()); }
  const start2 = out.length, low = fastAdd('mulsum', heldA.slice(0, 16), heldB.slice(0, 16), LOW), top = fastAdd('mulsum', heldA.slice(16), heldB.slice(16), low.carry[15]), product = [];
  for (let i = 0; i < 16; i++) { place('mulsum', i); product[i] = choose(mHigh, nmHigh, low.sum[i], top.sum[i]); }
  const quietB = { on: mMul, from: start2, to: out.length, out: product };
  for (let i = 0; i < 16; i++) { place('hold3', i); keep[i] = choose(mMul, nmMul, choose(mLw, nmLw, mResult[i], data[i]), product[i]); }

  // ---- Read
  place('ctrl');
  const nir = ir.map((w, i) => i < 3 || i > 11 ? not(w) : -1);
  const pair = (h, l) => [[nir[h], nir[l]], [nir[h], ir[l]], [ir[h], nir[l]], [ir[h], ir[l]]].map(p => and(...p));
  const hi = pair(15, 14), lo = pair(13, 12);
  const [alu, shf, addi, li, lui, lw, sw, bz, bnz, jal, jr, bneg, mul] = Array.from({ length: 13 }, (_, i) => and(hi[i >> 2], lo[i & 3]));
  const halt = and(hi[3], lo[3]), mid = pair(2, 1), fn = Array.from({ length: 8 }, (_, i) => and(mid[i >> 1], i & 1 ? ir[0] : nir[0]));
  const useRb = any([alu, shf, mul]), nuseRb = not(useRb), useImm = any([addi, lw, sw]), rd = [ir[9], ir[10], ir[11]], notR0 = any(rd.slice());
  const pickFn = [2, 3, 4, 5, 6, 7].map(i => and(alu, fn[i])), sub = and(alu, any([fn[1], fn[6], fn[7]]));
  const aAddr = [6, 7, 8].map(i => ir[i]), bAddr = [0, 1, 2].map(i => choose(useRb, nuseRb, rd[i], ir[3 + i]));
  const sameA = and(equal(aAddr, exRd), X.write), sameB = and(equal(bAddr, exRd), X.write);
  // A number from the memory or the multiplier comes one stage later, so an instruction that needs it has to wait one tick
  const usesA = any([alu, shf, addi, lw, sw, jr, mul]), usesB = any([alu, shf, lui, sw, bz, bnz, bneg, mul]);
  const wait = and(and(or(X.lw, X.mul), idValid), or(and(sameA, usesA), and(sameB, usesB))), nwait = not(wait);
  const go = and(and(idValid, nwait), nkill);
  const lateA = and(equal(aAddr, mRd), mWrite), lateB = and(equal(bAddr, mRd), mWrite), nlateA = not(lateA), nlateB = not(lateB);
  const naAddr = aAddr.map(not), nbAddr = bAddr.map(not);
  const reader = (s, ns, i, late, nlate) => cell('Register reader', () => {
    let l = regs.map(r => r[i]);
    for (let k = 0; k < 3; k++) l = l.flatMap((x, j) => j % 2 ? [] : [x === LOW ? and(l[j + 1], s[k]) : choose(s[k], ns[k], x, l[j + 1])]);
    return choose(late, nlate, l[0], keep[i]); // it is being written right now, so take it on the way
  });
  const longImm = or(li, lui), nlongImm = not(longImm), nlui = not(lui);
  for (let i = 0; i < 16; i++) {
    place('regs', i); for (let r = 1; r < 8; r++) store(load[r], nload[r], keep[i], regs[r][i]);
    place('read', i); const a = reader(aAddr, naAddr, i, lateA, nlateA), b = reader(bAddr, nbAddr, i, lateB, nlateB);
    const imm = i < 6 ? ir[i] : cell('Number inside', () => choose(longImm, nlongImm, ir[5], i < 9 ? ir[i] : choose(lui, nlui, ir[8], ir[i - 9])));
    place('hold2', i); hold(a, exA[i]); hold(b, exB[i]); hold(imm, exImm[i]); hold(idAlt[i], exAlt[i]);
  }
  place('ctrl');
  const into = { write: and(any([alu, shf, addi, li, lui, lw, jal, jr, mul]), notR0), lw, mul, sw, bz, bnz, bneg, jr, halt };
  for (const k in into) into[k] = and(into[k], go);
  Object.assign(into, { high: ir[0], add: any([and(alu, or(fn[0], fn[1])), useImm]), and: pickFn[0], or: pickFn[1], xor: pickFn[2], nand: pickFn[3], less: pickFn[4], lessu: pickFn[5], sub, useImm, shift: shf, left: fn[0], sar: fn[2], li, lui, link: or(jal, jr) });
  let at = 0; const spread = id => place(id, at++ % 16);
  for (const k of CONTROL) { spread('hold2'); hold(into[k], X[k]); }
  spread('hold2'); hold(go, exValid); spread('hold2'); hold(sameA, borrowA); spread('hold2'); hold(sameB, borrowB);
  rd.forEach((w, i) => { spread('hold2'); hold(w, exRd[i]); }); idSlot.forEach((w, i) => { spread('hold2'); hold(w, exSlot[i]); });
  place('ctrl'); const guessed = and(idGuess[2], go);
  [idGuess[0], idGuess[1], guessed].forEach((w, i) => { spread('hold2'); hold(w, exGuess[i]); });
  for (let i = 0; i < 16; i++) { place('hold3', i); hold(result[i], mResult[i]); hold(B[i], mB[i]); }
  at = 0; for (const [d, q] of [[exValid, mValid], [X.write, mWrite], [X.lw, mLw], [X.sw, mSw], [X.mul, mMul], [X.high, mHigh], ...exRd.map((w, i) => [w, mRd[i]])]) { spread('hold3'); hold(d, q); }
  place('ctrl'); hold(or(stop, X.halt), stop);

  // ---- Fetch
  const nw = [12, 13, 14, 15].map(i => not(word[i])), jumpNow = and(and(word[15], nw[2]), and(nw[1], word[12]));
  const maybe = or(and(and(nw[3], word[14]), and(word[13], word[12])), and(and(word[15], nw[2]), or(and(nw[1], nw[0]), and(word[13], word[12]))));
  const nslot = [0, 1, 2, 3].map(i => not(pc[i])), sure = [];
  for (const bit of [0, 1]) {
    let l = guesses.map(q => q[bit]);
    for (let k = 0; k < 4; k++) l = l.flatMap((x, j) => { if (j % 2) return []; place('guess', 15 - (j << k)); return [choose(pc[k] , nslot[k], x, l[j + 1])]; });
    sure[bit] = l[0];
  }
  place('ctrl');
  const guess = and(maybe, sure[1]), nguess = not(guess), jump = or(jumpNow, guess), njump = not(jump), keepTarget = and(maybe, nguess), nkeepTarget = not(keepTarget);
  const load1 = nwait, nload1 = wait, move = or(redirect, not(any([wait, X.halt, stop]))), nmove = not(move);
  const far = fastAdd('pc', pc, pc.map((_, i) => word[Math.min(i, 8)]), HIGH).sum; // where the jump would go
  const all = []; // all[i]: every bit up to i is 1, so adding 1 changes the next bit
  for (let i = 0; i < 16; i++) all[i] = pc[i];
  for (let l = 1; l < 16; l *= 2) for (let i = 0; i < 15; i++) if (i & l) { place('pc', i); all[i] = cell('Carry shortcut', () => and(all[i], all[(i & ~(l - 1)) - 1])); }
  for (let i = 0; i < 16; i++) {
    place('pc', i);
    const plus1 = i ? cell('Add one', () => xor(pc[i], all[i - 1])) : not(pc[0]), fix = choose(X.jr, nxjr, exAlt[i], A[i]);
    store(move, nmove, choose(redirect, nredirect, choose(jump, njump, plus1, far[i]), fix), pc[i]);
    place('hold1', i); store(load1, nload1, word[i], ir[i]);
    // The road not taken, in case the guess is wrong
    store(load1, nload1, choose(keepTarget, nkeepTarget, plus1, far[i]), idAlt[i]);
  }
  place('hold1', 15); cell('Memory cell', () => remember(choose(load1, nload1, idValid, nkill), idValid));
  pc.slice(0, 4).forEach((w, i) => { place('hold1', i); store(load1, nload1, w, idSlot[i]); });
  [sure[0], sure[1], guess].forEach((w, i) => { place('hold1', i + 4); store(load1, nload1, w, idGuess[i]); });

  // Spread the control gates over its rows
  const ctrl = cells.filter(q => q.block === 'ctrl'), total = ctrl.reduce((n, q) => n + q.gates.length, 0);
  let seen = 0;
  for (const q of ctrl) { q.row = 16 + Math.min(CONTROL_ROWS - 1, Math.floor(seen / total * CONTROL_ROWS)); seen += q.gates.length; }

  // Groups of 16 wires that belong together, one for each bit
  const groups = { cells: [pc, ir, idAlt, exA, exB, exImm, exAlt, mResult, mB, ...regs.slice(1)], inputs: [word, data], made: [sum, far, sh], quiet: [quietA, quietB] };
  const pads = [];
  for (let i = 0; i < 16; i++) { pads.push([pc[i], 15 - i, 'left'], [word[i], 15 - i, 'left'], [mResult[i], 15 - i, 'right'], [mB[i], 15 - i, 'right'], [data[i], 15 - i, 'right']); }
  pads.push([mSw, 16, 'right'], [clk, 15 + CONTROL_ROWS, 'left']);
  return { a: Int32Array.from(a), b: Int32Array.from(b), out: Int32Array.from(out), gateCell, cells, holders, flops, inside, groups, nets, clk, word, data, pc, ir, regs, A, B, addr: mResult, store: mB, memWrite: mSw, memRead: mLw, guesses,
    wait, kill, go, guess, maybe, wrong, redirect, isBranch, exValid, mValid, stop, borrowA, borrowB, pads, rows: 16 + CONTROL_ROWS };
}

// 65,536 places. The last ones are not memory but devices
const MEM = 65536, SCREEN = 0xD700, KEY = 0xFF00, RANDOM = 0xFF01, CLOCK = 0xFF02, CHANCE = 0xFF03, TYPED = 0xFF04, HELD = 0xFF05, MOUSEX = 0xFF06, MOUSEY = 0xFF07, MOUSEB = 0xFF08, SHOW = 0xFF09, LOG = 0xFF0A, MINUTES = 0xFF0B, LETTER = 0xFF0C, OPEN = 0xFF0D, DISKPART = 0xFF0E, DISKPLACE = 0xFF0F, DISK = 0xFF10, WHEEL = 0xFF11, DAY = 0xFF12, DRAW = 0xFF30;

class Memory {
  constructor(words = new Uint16Array(MEM)) { this.words = words; this.random = () => Math.random() * 65536 | 0; this.typed = []; this.shown = false; this.log = null; this.disk = new Uint16Array(MEM); this.saved = null; this.start(); }
  start() { this.words[RANDOM] = this.random() & 1023; this.words[CHANCE] = this.random(); }
  // Some devices give something new after every reading
  taken(x) { if (x === RANDOM) this.words[x] = this.random() & 1023; else if (x === CHANCE) this.words[x] = this.random(); else if (x === TYPED) this.words[x] = this.typed.shift() || 0; }
  type(c) { if (this.words[TYPED]) { if (this.typed.length < 40) this.typed.push(c); } else this.words[TYPED] = c; }
  write(x, v) { this.words[x] = v; if (x === DRAW) { if (this.graphics) this.graphics.run(v); } else if (x === SHOW) { this.shown = true; if (this.graphics) this.graphics.show(); } else if (x === LOG && this.log) this.log(v); else if (x === DISK) this.spin(v); }
  // The disk moves 256 words at a time: 1 reads a part into the memory, 2 writes it
  spin(way) {
    const at = this.words[DISKPART] % 256 * 256, place = this.words[DISKPLACE]; if (place + 256 > KEY) return;
    if (way === 1) this.words.set(this.disk.subarray(at, at + 256), place); else if (way === 2) { this.disk.set(this.words.subarray(place, place + 256), at); this.saved?.(); }
  }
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
    this.asks = new Uint8Array(nets); for (const w of [...chip.pc, ...chip.addr, chip.memRead]) this.asks[w] = 1; // wires that ask the memory something
    this.v = new Uint8Array(nets); this.queue = new Int32Array(n); this.changed = new Int32Array(nets); this.mark = new Uint8Array(n);
    const words = memory.words[0]; memory.words[0] = 0; this.reset(); this.zero = this.v.slice(); memory.words[0] = words; this.reset();
  }
  reset() {
    const { a, b, out, nets } = this.chip, v = this.v;
    v.fill(0); v[HIGH] = 1; this.length = 0; this.changes = 0; this.mark.fill(0);
    // Only for the picture and the tests: the address of the instruction in each stage, or -1
    this.stage = { read: -1, work: -1, keep: -1 }; this.ticks = this.done = this.jumps = this.misses = this.waits = 0; this.last = -1;
    // Power on: every memory cell holds 0, then the rest settles
    for (let pass = 0, moved = true; moved && pass < nets; pass++) {
      moved = false;
      for (let g = 0; g < out.length; g++) { const x = v[a[g]] & v[b[g]] ^ 1; if (x !== v[out[g]]) { v[out[g]] = x; moved = true; } }
    }
    this.asked = true; this.settle();
  }
  touch(net) { for (let i = this.start[net], e = this.start[net + 1]; i < e; i++) { const g = this.fan[i]; if (!this.mark[g]) { this.mark[g] = 1; this.queue[this.length++] = g; } } }
  set(net, x) { if (this.v[net] !== x) { this.v[net] = x; this.touch(net); return true; } return false; }
  number(bits) { let x = 0; for (let i = 0; i < 16; i++) x |= this.v[bits[i]] << i; return x; }
  // One gate delay: every gate whose inputs moved gets its new output at the same moment
  delay() {
    const { a, b, out } = this.chip, { v, queue, changed, mark } = this; let n = 0;
    for (let i = 0; i < this.length; i++) { const g = queue[i]; mark[g] = 0; if ((v[a[g]] & v[b[g]]) === v[out[g]]) changed[n++] = out[g]; }
    this.length = 0; this.changes = n;
    for (let i = 0; i < n; i++) { v[changed[i]] ^= 1; if (this.asks[changed[i]]) this.asked = true; }
    for (let i = 0; i < n; i++) this.touch(changed[i]);
  }
  // The memory answers as soon as it is asked. It has one door for instructions and one for numbers
  answer() {
    if (!this.asked && this.length) return;
    this.asked = false;
    const { chip } = this, { words } = this.memory, word = words[this.number(chip.pc)], data = words[this.number(chip.addr)];
    for (let i = 0; i < 16; i++) { this.set(chip.word[i], word >> i & 1); this.set(chip.data[i], data >> i & 1); }
  }
  // Moves one gate delay on. Returns false when nothing is left to change
  advance() { this.answer(); if (!this.length) { this.changes = 0; return false; } this.delay(); return true; }
  settle() { let n = 0; while (this.advance()) if (++n > 5000) throw Error('The gates never settle'); return n; }
  rise() {
    const { v, chip, stage } = this;
    const place = this.number(chip.addr), write = v[chip.memWrite], number = this.number(chip.store);
    if (v[chip.memRead] && place >= KEY) this.memory.taken(place);
    this.last = stage.keep; this.ticks++; if (stage.keep >= 0) this.done++; if (v[chip.isBranch]) { this.jumps++; if (v[chip.wrong]) this.misses++; } if (v[chip.wait]) this.waits++;
    this.stage = { keep: stage.work, work: v[chip.go] ? stage.read : -1, read: v[chip.wait] ? stage.read : v[chip.kill] ? -1 : this.pc };
    this.set(chip.clk, 1);
    if (write) this.memory.write(place, number);
  }
  fall() { this.set(this.chip.clk, 0); }
  cycle() { this.rise(); const n = this.settle(); this.fall(); return n + this.settle(); } // returns how many gate delays the tick needed
  // Everything the program can notice: the registers, and the oldest instruction that has not finished yet
  state() { const s = this.stage; return { pc: [s.keep, s.work, s.read].find(x => x >= 0) ?? this.pc, r: Uint16Array.from({ length: 8 }, (_, i) => this.register(i)) }; }
  // Continues from a state that the fast processor reached. The gates that remember get their bits, then the rest settles
  adopt({ pc, r }) {
    const { chip, v } = this, { a, b, out, holders } = chip, keep = chip.guesses.map(g => g.map(w => v[w]));
    v.set(this.zero); this.length = 0; this.mark.fill(0); this.stage = { read: -1, work: -1, keep: -1 }; this.last = -1;
    const force = (w, x) => { const g = holders.get(w); if (v[w] === x) return; v[w] = x; v[g] = x ^ 1; this.touch(w); this.touch(g); };
    for (let i = 0; i < 16; i++) { force(chip.pc[i], pc >> i & 1); for (let k = 1; k < 8; k++) force(chip.regs[k][i], r[k] >> i & 1); }
    chip.guesses.forEach((g, e) => g.forEach((w, i) => force(w, keep[e][i])));
    this.asked = true; this.settle();
  }
  // The same, but with every remembered bit, so the four stages keep their instructions too
  take(bits, stage) {
    const { chip, v } = this; v.set(this.zero); this.length = 0; this.mark.fill(0); this.stage = { ...stage }; this.last = -1;
    chip.flops.forEach(([, q], i) => { const g = chip.holders.get(q); if (v[q] !== bits[i]) { v[q] = bits[i]; v[g] = bits[i] ^ 1; this.touch(q); this.touch(g); } });
    this.asked = true; this.settle();
  }
  get bits() { return Uint8Array.from(this.chip.flops, f => this.v[f[1]]); }
  get pc() { return this.number(this.chip.pc); }
  get halted() { return this.v[this.chip.stop] === 1 && this.stage.keep < 0; }
  register(r) { return r ? this.number(this.chip.regs[r]) : 0; }
}

// The same processor without the gates. The tests use it to check them, and the page uses it when speed matters more than the picture
class Reference {
  constructor(memory = new Memory()) { this.memory = memory; this.r = new Uint16Array(8); this.pc = 0; this.halted = false; this.count = 0; }
  instruction() { this.run(1); }
  // Runs up to n instructions. Stops early when the program ends or shows a new picture
  run(n) {
    if (this.halted) return 0;
    const memory = this.memory, m = memory.words, r = this.r; let pc = this.pc, i = 0; memory.shown = false;
    while (i < n) {
      const w = m[pc], d = w >> 9 & 7, x = r[w >> 6 & 7]; pc = pc + 1 & 65535; i++; let v;
      switch (w >> 12) {
        case 0: { const y = r[w >> 3 & 7]; switch (w & 7) { case 0: v = x + y; break; case 1: v = x - y; break; case 2: v = x & y; break; case 3: v = x | y; break; case 4: v = x ^ y; break; case 5: v = ~(x & y); break; case 6: v = x << 16 < y << 16 ? 1 : 0; break; default: v = x < y ? 1 : 0; } break; }
        case 1: { const y = r[w >> 3 & 7] & 15, f = w & 7; v = f === 0 ? x << y : f === 2 ? x << 16 >> 16 >> y : x >> y; break; }
        case 2: v = x + (w << 26 >> 26); break;
        case 3: v = w << 23 >> 23; break;
        case 4: v = r[d] & 511 | w << 9; break;
        case 5: { const p = x + (w << 26 >> 26) & 65535; v = m[p]; if (p >= KEY) memory.taken(p); break; }
        case 6: { const p = x + (w << 26 >> 26) & 65535; if (p < KEY) m[p] = r[d]; else { memory.write(p, r[d]); if (memory.shown) n = i; } continue; }
        case 7: if (!r[d]) pc = pc + (w << 23 >> 23) & 65535; continue;
        case 8: if (r[d]) pc = pc + (w << 23 >> 23) & 65535; continue;
        case 9: v = pc; pc = pc + (w << 23 >> 23) & 65535; break;
        case 10: v = pc; pc = x; break;
        case 11: if (r[d] & 32768) pc = pc + (w << 23 >> 23) & 65535; continue;
        case 12: { const y = r[w >> 3 & 7]; v = w & 1 ? Math.floor(x * y / 65536) : x * y; break; }
        case 15: this.halted = true; n = i; continue;
        default: continue;
      }
      if (d) r[d] = v;
    }
    this.pc = pc; this.count += i; return i;
  }
  state() { return { pc: this.pc, r: this.r }; }
  adopt({ pc, r }) { this.pc = pc; this.r.set(r); this.halted = false; }
}

const ALU = ['add', 'sub', 'and', 'or', 'xor', 'nand', 'less', 'lessu'], SHIFT = ['shl', 'shr', 'sar'];
const NUM = { SCREEN, KEY, RANDOM, CLOCK, CHANCE, TYPED, HELD, MOUSEX, MOUSEY, MOUSEB, SHOW, LOG, MINUTES, LETTER, OPEN, DISKPART, DISKPLACE, DISK, WHEEL, DAY, DRAW };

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
    else if (op === 'mul' || op === 'mulh') put(12, reg(x), reg(y) << 6 | reg(z) << 3 | +(op === 'mulh'));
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

root.Porta = { STAGES, build, Machine, Reference, Memory, assemble, BLOCKS, ALU, SHIFT, MEM, ...NUM };
})(typeof module === 'object' ? module.exports : window);
