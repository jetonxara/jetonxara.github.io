// Low-level Fillo: turns the system, written in Fillo, into Porta's machine code.
// It uses the same parser as Fillo itself. The differences: every value is one 16-bit word, and a program can reach the memory:
//   kujtesa[a]       one place in the memory              bdhe, bose, bxor (a, b)   and, or, xor of the bits
//   majt, djat(a, n) move the bits n places left, right   nen(a, b)                 a < b, without a minus sign
//   lart(a, b)       the high half of a * b, without signs
//   hapesire(n)      n empty places                       vend(f), thirr(f, ...)    the address of a function, and a call to it
(function (root) {
'use strict';
const node = typeof module === 'object';
const Language = node ? require('../fillo/fillo.js') : Fillo;

// Written by hand: the multiplier's two halves, division, and moving many words quickly
const HAND = `
shumezo32: mul r3, r1, r2 ; r1 * r2 without signs: high half in r1, low half in MBETJA
mulh r1, r1, r2
store r3, r0+MBETJA
return
pjeso: li r3, 0          ; r1 / r2 without signs: the rest goes into MBETJA
li r4, 16
pj1: add r3, r3, r3
bneg r1, pj2
jump pj3
pj2: addi r3, r3, 1
pj3: add r1, r1, r1
lessu r5, r3, r2
bnz r5, pj4
sub r3, r3, r2
addi r1, r1, 1
pj4: addi r4, r4, -1
bnz r4, pj1
store r3, r0+MBETJA
li r5, 64
return
kopjo: li r4, 8          ; copy r3 words from r1 to r2
ko1: less r5, r3, r4
bnz r5, ko2
load r5, r1
store r5, r2
load r5, r1+1
store r5, r2+1
load r5, r1+2
store r5, r2+2
load r5, r1+3
store r5, r2+3
load r5, r1+4
store r5, r2+4
load r5, r1+5
store r5, r2+5
load r5, r1+6
store r5, r2+6
load r5, r1+7
store r5, r2+7
addi r1, r1, 8
addi r2, r2, 8
addi r3, r3, -8
jump ko1
ko2: bz r3, ko3
load r5, r1
store r5, r2
addi r1, r1, 1
addi r2, r2, 1
addi r3, r3, -1
jump ko2
ko3: li r5, 64
return
mbush: li r4, 8          ; write r3 into r2 words from r1
mb1: less r5, r2, r4
bnz r5, mb2
store r3, r1
store r3, r1+1
store r3, r1+2
store r3, r1+3
store r3, r1+4
store r3, r1+5
store r3, r1+6
store r3, r1+7
addi r1, r1, 8
addi r2, r2, -8
jump mb1
mb2: bz r2, ko3
store r3, r1
addi r1, r1, 1
addi r2, r2, -1
jump mb2`;
const HAND_ARGS = { shumezo32: 2, pjeso: 2, kopjo: 3, mbush: 3 };
const INLINE = { bdhe: 2, bose: 3, bxor: 4, majt: 8, djat: 9, nen: 7, lart: 32 };
// r5 always holds 64, so one instruction can reach the shared names at places 32 to 95. Together with r0 that covers most of them
const SP = 6, LINK = 7, BASE = 5;

function compileLow(source, constants = {}, encode = c => c.charCodeAt(0), shared = []) {
  const tree = Language.parse(source);
  // Here, unlike in Fillo, big and small letters make different names
  (function names(e) { if (!e || typeof e !== 'object') return; if (typeof e.name === 'string') e.key = e.name.replaceAll('ë', 'e').replaceAll('ç', 'c'); for (const k in e) names(e[k]); })(tree);
  const code = [], labels = new Map(), data = [], globals = new Map(), consts = new Map(Object.entries(constants)), functions = new Map(), uses = new Map(), lines = [];
  const bad = (line, why) => { throw Error(`Line ${line}: ${why}`); };
  let labelCount = 0, line = 0;
  const label = () => 'L' + labelCount++, here = l => code.push({ label: l });
  const op = (o, d, rest) => code.push({ w: o << 12 | d << 9 | rest, line });
  const alu = (f, d, a, b) => op(0, d, a << 6 | b << 3 | f), shift = (f, d, a, b) => op(1, d, a << 6 | b << 3 | f), addi = (d, a, n) => op(2, d, a << 6 | n & 63), copy = (d, a) => d !== a && addi(d, a, 0);
  const load = (d, a, n) => { // a value that was put away just now is still in its register
    const last = code.at(-1), same = d => last.w === (6 << 12 | d << 9 | a << 6 | n & 63); if (last?.w !== undefined && last.w >> 12 === 6 && a === 6) for (let r = 1; r < 5; r++) if (same(r)) return copy(d, r);
    op(5, d, a << 6 | n & 63);
  }, store = (d, a, n) => op(6, d, a << 6 | n & 63);
  const number = (d, n) => { n &= 65535; const s = n << 16 >> 16; if (s >= -256 && s < 256) op(3, d, s & 511); else { op(3, d, n & 511); op(4, d, n >> 9); } };
  const address = (d, l) => code.push({ la: l, d, line }), branch = (o, d, l) => code.push({ branch: o, d, to: l, line }), jump = l => branch(9, 0, l), call = l => code.push({ call: l, line, slot: vector.get(l) });
  const vector = new Map(), texts = new Map(), text = s => { if (!texts.has(s)) { const l = 'T' + texts.size; texts.set(s, l); data.push({ label: l, words: [1 << 13 | s.length, ...[...s].map(encode), ...(s.length ? [] : [0])] }); } return texts.get(s); };

  // Names given a value at the top are shared. Those that never change become plain numbers
  const walk = (list, visit) => list?.forEach(s => { visit(s); ['body', 'yes', 'no'].forEach(k => walk(s[k], visit)); });
  const changed = new Set(); tree.forEach(s => { if (s.type === 'function') { functions.set(s.key, s); walk(s.body, x => { if (x.type === 'set') changed.add(x.key); }); } });
  const fixed = e => { // the value of a calculation that is known already
    if (e.type === 'value') return typeof e.value === 'number' ? e.value : typeof e.value === 'string' ? undefined : e.value ? 1 : 0;
    if (e.type === 'name') return consts.get(e.key);
    if (e.type === 'minus') { const v = fixed(e.value); return v === undefined ? v : -v; }
    if (e.type === 'binary') { const a = fixed(e.left), b = fixed(e.right); if (a === undefined || b === undefined) return; return { '+': a + b, '-': a - b, '*': a * b, '//': Math.floor(a / b), '%': ((a % b) + b) % b }[e.op]; }
  };
  const arrays = [];
  for (const s of tree) {
    if (s.type === 'function') continue; if (s.type !== 'set') bad(s.line, 'only names and functions can be at the top');
    const e = s.value, v = fixed(e);
    if (e.type === 'call' && e.key === 'hapesire') { arrays.push([s.key, fixed(e.args[0])]); globals.set(s.key, { array: 'G' + s.key }); }
    else if (e.type === 'list') { const l = 'G' + s.key; data.push({ label: l, words: e.items.map(x => fixed(x) ?? (x.type === 'value' ? { ref: text(x.value) } : x.key === 'vend' ? { ref: 'F' + x.args[0].key } : x.type === 'name' && globals.get(x.key)?.array ? { ref: 'G' + x.key } : bad(x.line, 'this can\'t be in a table'))) }); globals.set(s.key, { array: l }); }
    else if (v !== undefined && !changed.has(s.key) && !shared.includes(s.key)) consts.set(s.key, v);
    else globals.set(s.key, { start: v ?? bad(s.line, 'a starting value must be a number') });
  }
  // The names used most get the places that one instruction can reach
  const count = e => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) return e.forEach(count); if ((e.type === 'name' || e.type === 'set') && globals.has(e.key)) uses.set(e.key, (uses.get(e.key) || 0) + 1); for (const k in e) if (k !== 'line') count(e[k]); };
  // So do the addresses of functions that are called often: then a far call takes two instructions, not three
  const calls = new Map(), called = l => calls.set(l, (calls.get(l) || 0) + 1);
  (function look(e) { if (!e || typeof e !== 'object') return; if ((e.type === 'call' || e.type === 'do') && (functions.has(e.key) || e.key in HAND_ARGS)) called((e.key in HAND_ARGS ? 'H' : 'F') + e.key);  for (const k in e) look(e[k]); })(tree);
  count(tree);
  const cells = [...[...globals].filter(([, g]) => !g.array).map(([k, g]) => [k, g, uses.get(k) || 0]), ...[...calls].filter(([l, n]) => n > 3 && !(functions.get(l.slice(1))?.params.length > 4)).map(([l, n]) => [l, { call: l }, n - 1])].sort((a, b) => b[2] - a[2]); let place = 4; 
  globals.set('mbetja', { at: 4, start: 0 }); place = 5; for (const [k, g] of cells) if (k !== 'mbetja' && (!g.call || place < 96)) { g.at = place++; if (g.call) vector.set(k, g.at); }
  if (place > 900) bad(0, 'too many shared names');
  const first = place;

  const heavy = e => { // does it call something? then the registers are lost
    if (!e || typeof e !== 'object') return false; if (Array.isArray(e)) return e.some(heavy);
    if (fixed(e) !== undefined) return false;
    if (e.type === 'call' && !(e.key in INLINE) && e.key !== 'vend' && e.key !== 'sar') return true;
    if (e.type === 'binary' && (e.op === '//' || e.op === '%')) { const k = fixed(e.right); if (!(k > 0 && Number.isInteger(Math.log2(k)))) return true; }
    return ['left', 'right', 'value', 'args', 'index', 'items'].some(k => heavy(e[k]));
  };

  // How many registers a calculation needs
  const need = e => {
    if (fixed(e) !== undefined || ['value', 'name'].includes(e.type)) return 1;
    if (e.type === 'index') return need(e.index); if (e.type === 'minus' || e.type === 'not') return need(e.value);
    if (e.type === 'call') return e.key in INLINE || e.key === 'sar' ? Math.max(need(e.args[0]), need(e.args[1]) + 1) : 1;
    if (e.type === 'logic') return Math.max(need(e.left), need(e.right)); return Math.max(2, need(e.left), need(e.right) + 1, e.op === '*' ? need(e.right) : 0);
  };

  function build(name, params, body) {
    const slots = new Map(), at = code.length; let temps = 0, most = 0; line = 0;
    params.forEach(p => slots.set(p.key, slots.size + 1));
    walk(body, s => { if ((s.type === 'set' && !globals.has(s.key) || s.type === 'each') && !slots.has(s.key)) slots.set(s.key, slots.size + 1); if (s.type === 'set' && consts.has(s.key)) bad(s.line, `${s.name} never changes`); });
    let extra = 0; const hold = () => { const t = slots.size + 1 + temps++; most = Math.max(most, temps); return t; }, free = () => temps--;
    here('F' + name); const frame = { frame: true }; code.push(frame); store(LINK, SP, 0); params.forEach((p, i) => store(i + 1, SP, i + 1)); if (params.length === 5) number(BASE, 64);
    const loops = [], out = label();
    const element = e => { if (e.list.type !== 'name' || e.list.key !== 'kujtesa') bad(e.line, 'only kujtesa[...] can be used'); return e.index; };
    // An address is a register and a small distance
    function spot(e, t) {
      const k = fixed(e); if (k !== undefined && k >= 0 && k < 32) return [0, k];
      if (e.type === 'binary' && e.op === '+') { const n = fixed(e.right); if (n !== undefined && n > -33 && n < 32) { value(e.left, t); return [t, n]; } }
      value(e, t); return [t, 0];
    }
    function value(e, t) { // the answer goes into register t. Registers from t up may be used
      line = e.line || line; if (t > 5 || t === 5 && need(e) > 1) bad(line, 'this calculation is too deep');
      const k = fixed(e); if (k !== undefined) return number(t, k);
      if (heavy(e) && t !== 1) { bad(line, 'internal: a call needs register 1'); }
      if (e.type === 'value') return address(t, text(e.value));
      if (e.type === 'name') { if (slots.has(e.key)) return load(t, SP, slots.get(e.key)); const g = globals.get(e.key); if (!g) bad(line, `I don't know ${e.name}`); if (g.array) return address(t, g.array); if (g.at < 32) return load(t, 0, g.at); if (g.at < 96) return load(t, BASE, g.at - 64); number(t, g.at); return load(t, t, 0); }
      if (e.type === 'index') { const [r, n] = spot(element(e), t); return load(t, r, n); }
      if (e.type === 'minus') { value(e.value, t); return alu(1, t, 0, t); }
      if (e.type === 'not' || e.type === 'logic' || e.type === 'binary' && ['==', '!='].includes(e.op)) { const no = label(), end = label(); test(e, no, t); number(t, 1); jump(end); here(no); number(t, 0); here(end); return; }
      if (e.type === 'call') return calling(e, t);
      if (e.type !== 'binary') bad(line, `${e.type} can't be used here`);
      const o = e.op, right = fixed(e.right);
      if (right !== undefined) {
        if ((o === '+' || o === '-') && Math.abs(right) < 32) { value(e.left, t); return addi(t, t, o === '+' ? right : -right); }
        const p = Math.log2(right); if (['*', '//', '%'].includes(o) && Number.isInteger(p)) { value(e.left, t); if (!p) return o === '%' ? number(t, 0) : 0; number(t + 1, o === '%' ? right - 1 : p); return o === '%' ? alu(2, t, t, t + 1) : shift(o === '*' ? 0 : 2, t, t, t + 1); }
      }
      if (o === '*' && fixed(e.left) !== undefined && Number.isInteger(Math.log2(fixed(e.left)))) return value({ ...e, left: e.right, right: e.left }, t);
      both(e.left, e.right, t);
      if (o === '+') alu(0, t, t, t + 1); else if (o === '-') alu(1, t, t, t + 1); else if (o === '<') alu(6, t, t, t + 1); else if (o === '>') alu(6, t, t + 1, t);
      else if (o === '<=' || o === '>=') { o === '<=' ? alu(6, t, t + 1, t) : alu(6, t, t, t + 1); number(t + 1, 1); alu(4, t, t, t + 1); }
      else if (o === '*') op(12, t, t << 6 | t + 1 << 3); else if (o === '//') call('Fpjestim'); else if (o === '%') call('Fmbetje'); else bad(line, `${o} can't be used here`);
    }
    function both(a, b, t) { // a into t, b into t + 1
      if (heavy(b)) { value(a, 1); const s = hold(); store(1, SP, s); value(b, 1); copy(2, 1); load(1, SP, s); free(); } else { value(a, t); value(b, t + 1); }
    }
    function calling(e, t) {
      const n = e.key, args = e.args;
      if (n in INLINE) { both(args[0], args[1], t); const f = INLINE[n]; return f === 32 ? op(12, t, t << 6 | t + 1 << 3 | 1) : f < 8 ? alu(f, t, t, t + 1) : shift(f - 8, t, t, t + 1); }
      if (n === 'sar') { both(args[0], args[1], t); return shift(2, t, t, t + 1); }
      if (n === 'vend') return address(t, 'F' + args[0].key);
      const list = n === 'thirr' ? args.slice(1) : args, f = functions.get(n), want = HAND_ARGS[n] ?? f?.params.length;
      if (n !== 'thirr') { if (want === undefined) bad(line, `I don't know the function ${e.name}`); if (want !== args.length) bad(line, `${e.name} needs ${want} values`); }
      let target = 0; if (n === 'thirr') { value(args[0], 1); target = hold(); store(1, SP, target); }
      if (list.slice(1).some(heavy) || list.some((x, i) => i + need(x) > (i === 4 ? 5 : 4))) { const s = list.map(x => { value(x, 1); const h = hold(); store(1, SP, h); return h; }); s.forEach((h, i) => load(i + 1, SP, h)); s.forEach(free); } else list.forEach((x, i) => value(x, i + 1));
      if (target) { load(LINK, SP, target); free(); op(10, LINK, LINK << 6); } else call((n in HAND_ARGS ? 'H' : 'F') + n);
    }
    function test(e, no, t = 1) { // jumps to "no" when e is not true
      line = e.line || line; const k = fixed(e); if (k !== undefined) { if (!k) jump(no); return; }
      if (e.type === 'not') { const yes = label(); test(e.value, yes, t); jump(no); return here(yes); }
      if (e.type === 'logic' && e.op === 'dhe') { test(e.left, no, t); return test(e.right, no, t); }
      if (e.type === 'logic') { const next = label(), yes = label(); test(e.left, next, t); jump(yes); here(next); test(e.right, no, t); return here(yes); }
      if (e.type === 'binary' && (e.op === '==' || e.op === '!=')) { const z = fixed(e.right); if (z !== undefined && Math.abs(z) < 32) { value(e.left, t); if (z) addi(t, t, -z); } else { both(e.left, e.right, t); alu(1, t, t, t + 1); } return branch(e.op === '==' ? 8 : 7, t, no); }
      if (e.type === 'binary' && (e.op === '<=' || e.op === '>=')) { both(e.left, e.right, t); e.op === '<=' ? alu(6, t, t + 1, t) : alu(6, t, t, t + 1); return branch(8, t, no); }
      value(e, t); branch(7, t, no);
    }
    const put = key => { if (slots.has(key)) return store(1, SP, slots.get(key)); const g = globals.get(key); if (g.at < 32) return store(1, 0, g.at); if (g.at < 96) return store(1, BASE, g.at - 64); number(2, g.at); store(1, 2, 0); };
    function loop(check, body, step) { const top = label(), end = label(), skip = label(); here(top); check(end); loops.push([end, skip]); lines_(body); loops.pop(); here(skip); step(); jump(top); here(end); }
    function lines_(list) {
      for (const s of list) {
        line = s.line;
        if (s.type === 'set') { value(s.value, 1); put(s.key); }
        else if (s.type === 'setIndex') { const where = element(s); if (heavy(where)) { value(where, 1); const h = hold(); store(1, SP, h); value(s.value, 1); load(2, SP, h); free(); store(1, 2, 0); } else { value(s.value, 1); const [r, n] = spot(where, 2); store(1, r, n); } }
        else if (s.type === 'do') calling(s, 1);
        else if (s.type === 'if') { const no = label(); test(s.test, no); lines_(s.yes); if (s.no) { const end = label(); jump(end); here(no); lines_(s.no); here(end); } else here(no); }
        else if (s.type === 'while') loop(end => test(s.test, end), s.body, () => {});
        else if (s.type === 'repeat') { const h = hold(); value(s.count, 1); store(1, SP, h); loop(end => { load(1, SP, h); alu(6, 1, 0, 1); branch(7, 1, end); }, s.body, () => { load(1, SP, h); addi(1, 1, -1); store(1, SP, h); }); free(); }
        else if (s.type === 'each') {
          if (s.list.key !== 'rangu') bad(line, 'only rangu(...) can be used here');
          const a = s.list.args, from = a.length > 1 ? a[0] : { type: 'value', value: 0 }, to = a.length > 1 ? a[1] : a[0], by = a[2] ? fixed(a[2]) : 1, me = { type: 'name', key: s.key, name: s.name, line };
          value(from, 1); put(s.key); let end = to, h = 0; if (fixed(to) === undefined) { h = hold(); value(to, 1); store(1, SP, h); }
          loop(no => { load(1, SP, slots.get(s.key)); h ? load(2, SP, h) : value(end, 2); by > 0 ? alu(6, 1, 1, 2) : alu(6, 1, 2, 1); branch(7, 1, no); }, s.body, () => { load(1, SP, slots.get(s.key)); addi(1, 1, by); store(1, SP, slots.get(s.key)); }); if (h) free();
        }
        else if (s.type === 'return') { if (s.value) value(s.value, 1); if (s !== list.at(-1) || list !== body) jump(out); }
        else if (s.type === 'stop') jump(loops.at(-1)[0]); else if (s.type === 'skip') jump(loops.at(-1)[1]);
        else if (s.type !== 'pass') bad(line, `${s.type} can't be used here`);
      }
    }
    lines_(body);
    const size = slots.size + 1 + most; if (size > 31) bad(line, `${name} has too many names (${size})`);
    here(out); load(LINK, SP, 0); addi(SP, SP, size); op(10, 0, LINK << 6); frame.w = 2 << 12 | SP << 9 | SP << 6 | -size & 63; frame.line = 0;
  }

  // Start here
  jump('START'); // place 0 to 2
  here('START'); code[0].long = true;
  address(SP, 'STACK'); number(BASE, 64); call('Ffillimi'); code.push({ w: 0xF000 });
  for (const [k, f] of functions) { if (f.params.length > 5) bad(f.line, 'at most 5 values'); build(k, f.params, f.body); }
  // The parts written by hand
  const hand = root.Porta ? root.Porta.assemble : require('./cpu.js').Porta.assemble;
  const handSource = HAND.replace(/MBETJA/g, '4').trim();

  // Short jumps reach 256 places. Longer ones need three instructions, so sizes are worked out again until nothing changes
  const HANDLE = ['shumezo32', 'pjeso', 'kopjo', 'mbush'];
  let end = 0;
  const layout = () => { let at = 0; for (const c of code) { if (c === code[2 - 1 + 0] && false) at = at; if (c.label !== undefined) { if (c.label === 'START') at = first; labels.set(c.label, at); continue; } c.at = at; at += c.w !== undefined ? 1 : c.la !== undefined ? 2 : c.call !== undefined ? (c.long ? (c.slot ? 2 : 3) : 1) : c.long ? (c.branch === 9 ? 3 : c.branch === 11 ? 5 : 4) : 1; } return at; };
  const handText = handSource;
  const handAt = {}; let handWords = null;
  const placeHand = at => { const r = hand(handText); let k = 0; for (const l of r.lines) if (l.label && HANDLE.includes(l.label)) handAt[l.label] = l.at; for (const n of HANDLE) labels.set('H' + n, at + handAt[n]); handWords = r.words; return at + r.words.length; };
  for (let again = true; again;) {
    again = false; end = placeHand(layout()); for (const d of data) { labels.set(d.label, end); d.at = end; end += d.words.length; } 
    for (const c of code) { const to = c.call ?? c.to; if (to === undefined || c.long) continue; if (!labels.has(to)) bad(c.line, `I can't find ${to.slice(1)}`); const far = labels.get(to) - c.at - 1; if (far < -256 || far > 255) { c.long = true; again = true; } }
  }
  const image = end; for (const [k, n] of arrays) { labels.set('G' + k, end); end += n; } labels.set('STACK', end + 700); end += 700;
  const words = new Uint16Array(image), where = [];
  for (const c of code) {
    if (c.label !== undefined) { if (c.label[0] === 'F') where.push([labels.get(c.label), c.label.slice(1)]); continue; }
    let at = c.at; const w = x => { words[at++] = x; }, big = (d, n) => { w(3 << 12 | d << 9 | n & 511); w(4 << 12 | d << 9 | n >> 9); }; lines[at] = c.line;
    if (c.w !== undefined) w(c.w); else if (c.la !== undefined) { if (!labels.has(c.la)) bad(c.line, `I can't find ${c.la.slice(1)}`); big(c.d, labels.get(c.la)); }
    else if (c.call !== undefined) { const to = labels.get(c.call); if (c.long) { if (c.slot) w(5 << 12 | LINK << 9 | (c.slot < 32 ? c.slot : BASE << 6 | c.slot - 64 & 63)); else big(LINK, to); w(10 << 12 | LINK << 9 | LINK << 6); } else w(9 << 12 | LINK << 9 | to - at - 1 & 511); }
    else { const to = labels.get(c.to); if (!c.long) w(c.branch << 12 | c.d << 9 | to - at - 1 & 511); else { if (c.branch === 11) { w(11 << 12 | c.d << 9 | 1); w(9 << 12 | 3); } else if (c.branch !== 9) w((c.branch === 7 ? 8 : 7) << 12 | c.d << 9 | 3); big(LINK, to); w(10 << 12 | LINK << 6); } }
  }
  const handStart = labels.get('Hshumezo32') - handAt.shumezo32; words.set(handWords, handStart); for (const n of HANDLE) where.push([labels.get('H' + n), n]);
  for (const d of data) words.set(d.words.map(w => w.ref ? labels.get(w.ref) : w), d.at);
  for (const [, g] of globals) if (g.at) words[g.at] = g.start;
  for (const [l, at] of vector) words[at] = labels.get(l);
  return { source, words, image, end, where: where.sort((a, b) => a[0] - b[0]), lines, at: k => globals.get(k)?.at ?? labels.get('G' + k) ?? labels.get('F' + k), code: handStart };
}
root.compileLow = compileLow;
})(typeof module === 'object' ? module.exports : window);
