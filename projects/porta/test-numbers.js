// node test-numbers.js : checks Vatra's numbers against JavaScript's own
const { VATRA_NUMBERS, threeWords, fromWords, numberTables } = require('./vatra-numbers.js'), { compileLow } = require('./low.js'), { Reference } = require('./cpu.js').Porta;
let passed = 0; const check = (ok, what) => { if (!ok) { console.error('FAILED: ' + what); process.exit(1); } passed++; };
const system = compileLow(VATRA_NUMBERS + `
NDAL = 0
RES = 0
GAB = 0
funksioni gabim(k):
    GAB = k
    kthe 0
funksioni fillimi():
    kalo
funksioni gjithcka():
    kthe n_heresi(0,0,0) + n_shkalle(0,0) + n_cos(0,0) + n_asin(0,0) + n_fuqi(0,0,0) + n_lexo(0,0,0) + vendos_numer(0,0,0)
` + numberTables(), {});
const cpu = new Reference(), m = cpu.memory.words; m.set(system.words); cpu.run(1000);
const start = system.end + 100, A = start, B = start + 3, R = start + 6; let steps = 0;
function call(name, ...args) { m[system.at('GAB')] = 0; m[start + 20] = 0xF000; args.forEach((a, i) => { cpu.r[i + 1] = a; }); cpu.r[5] = 64; cpu.r[6] = start + 1000; cpu.r[7] = start + 20; cpu.pc = system.at(name); cpu.halted = false; steps = cpu.run(1e7); check(cpu.halted, name + ' ends'); return cpu.r[1] << 16 >> 16; }
const put = (at, v) => m.set(threeWords(v), at), get = at => fromWords([...m.subarray(at, at + 3)]), near = (a, b, e = 2 ** -31) => Math.abs(a - b) <= Math.abs(b) * e;
let seed = 3; const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (seed >>> 0) / 2 ** 32; };
const some = () => { const k = rnd(); return k < 0.1 ? 0 : k < 0.5 ? Math.floor(rnd() * 2000 - 1000) : (rnd() - 0.5) * 10 ** Math.floor(rnd() * 24 - 12); }, count = {};
for (let i = 0; i < 6000; i++) {
  put(A, some()); put(B, some()); const a = get(A), b = get(B), two = (f, want, e) => { call(f, A, B, R); count[f] = Math.max(count[f] || 0, steps); check(near(get(R), want, e) || Math.abs(get(R) - want) < 1e-300, `${f} ${a} ${b}: ${get(R)}, expected ${want}`); };
  if (a + b === 0 || Math.abs(a + b) > Math.max(Math.abs(a), Math.abs(b)) * 1e-5) { two('n_mbledh', a + b, 2 ** -30); } if (a !== b && Math.abs(a - b) > Math.max(Math.abs(a), Math.abs(b)) * 1e-5) two('n_zbrit', a - b, 2 ** -30);
  two('n_shumezo', a * b); if (b) two('n_pjesto', a / b); check(call('n_krahaso', A, B) === Math.sign(a - b), `compare ${a} ${b}`);
  if (b && Math.abs(a / b) < 1e8) { const near1 = Math.abs(a / b - Math.round(a / b)) <= Math.abs(a / b) * 2 ** -30; if (near1 && a % b) continue; two('n_heresi', Math.floor(a / b)); const rest = a - Math.floor(a / b) * b; call('n_mbetje', A, B, R); check(Math.abs(get(R) - rest) <= Math.abs(b) * 1e-1 && Math.abs(get(R) - rest) <= Math.max(Math.abs(a), Math.abs(b)) * 1e-8, `rest ${a} ${b} ${get(R)} ${rest}`); }
  if (Math.abs(a) < 4e9) { call('n_dysheme', A, R); check(get(R) === Math.floor(a), `floor ${a}: ${get(R)}`); }
  if (Math.abs(a) < 32767) { check(call('n_plote', A) === Math.trunc(a) + 0, `whole ${a}`); check(m[system.at('mbetja')] === +(a % 1 !== 0), `fraction ${a}`); if (Math.abs(a) < 4000) { const s = call('n_shkalle', A, 3); check(Math.abs(s - a * 8) <= 0.5001, `eighths ${a} ${s}`); } }
}
for (let i = 0; i < 1500; i++) { const one = (f, x, want, e = 1e-9, near0 = 1e-9) => { put(A, x); call(f, A, R); count[f] = Math.max(count[f] || 0, steps); const have = get(R); check(Math.abs(have - want(get(A))) <= Math.max(near0, Math.abs(want(get(A))) * e), `${f} ${x}: ${have}, expected ${want(get(A))}`); }, d = Math.PI / 180;
  const deg = rnd() * 1440 - 720; one('n_sin', deg, x => Math.sin(x * d), 1e-9, 3e-9); one('n_cos', deg, x => Math.cos(x * d), 1e-9, 3e-9); const p = Math.abs(some()) + 1e-6; one('n_rrenje', p, Math.sqrt); one('n_ln', p, Math.log); one('n_exp', rnd() * 40 - 20, Math.exp, 2e-8); one('n_atan', some(), x => Math.atan(x) / d, 1e-9, 2e-7 / 100); one('n_asin', rnd() * 1.98 - 0.99, x => Math.asin(x) / d, 1e-8, 1e-6);
  const base = rnd() * 20 + 0.1, up = Math.round(rnd() * 20 - 10) / (i % 2 ? 1 : 4); put(A, base); put(B, up); call('n_fuqi', A, B, R); check(near(get(R), base ** up, 1e-7), `power ${base} ${up} ${get(R)}`); }
for (const [f, x, want] of [['n_sin', 30, 0.5], ['n_sin', 90, 1], ['n_sin', 180, 0], ['n_sin', -45, null], ['n_cos', 60, 0.5], ['n_cos', 90, 0], ['n_rrenje', 1e6, 1000], ['n_rrenje', 9, 3], ['n_atan', 1, 45], ['n_ln', 1, 0]]) if (want !== null) { put(A, x); call(f, A, R); check(get(R) === want, `${f}(${x}) is exactly ${want}: ${get(R)}`); }
// Writing and reading
const write = (v, digits, after) => { put(A, v); m[system.at('TG')] = 0; call('vendos_numer', A, digits, after); return String.fromCharCode(...m.subarray(system.at('TB'), system.at('TB') + m[system.at('TG')])); };
for (const [v, d, p, t] of [[0, 9, 6, '0'], [1, 9, 6, '1'], [-1, 9, 6, '-1'], [4294967295, 9, 6, '4294967295'], [1 / 3, 9, 6, '0.333333'], [-2 / 3, 9, 6, '-0.666667'], [0.1, 9, 6, '0.1'], [1e-9, 9, 6, '0'], [-1e-9, 9, 6, '0'], [123.456, 9, 6, '123.456'], [999.9999999, 9, 6, '1000'], [Math.PI, 10, 9, '3.141592654'], [2.5e20, 10, 9, '2.5e20'], [1.5e-9, 10, 9, '1.5e-9'], [6.02214076e23, 10, 9, '6.02214076e23'], [65536, 9, 6, '65536'], [0.5, 9, 6, '0.5']]) check(write(v, d, p) === t, `writes ${t}: ${write(v, d, p)}`);
for (let i = 0; i < 2000; i++) { const v = +(rnd() * 10 ** Math.floor(rnd() * 6) * (i % 2 ? 1 : -1)).toFixed(Math.floor(rnd() * 5)); const t = write(v, 9, 6); check(+t === v, `writes ${v}: ${t}`); if (v >= 0) { const s = String(v); [...s].forEach((c, k) => { m[start + 30 + k] = c.charCodeAt(0); }); check(call('n_lexo', start + 30, s.length, R) === s.length && get(R) === fromWords(threeWords(v)), `reads ${s}: ${get(R)}`); } }
console.log(`${passed} checks passed.`, 'Most instructions needed:', JSON.stringify(count), 'Size:', system.code);
