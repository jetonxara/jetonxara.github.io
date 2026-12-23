// node test-vatra.js : checks the operating system
const { buildVatra, makeDisk, toBytes, decodeLetter, encodeLetter } = require('./vatra.js'), { Porta } = require('./cpu.js'), { APPS } = require('./apps.js'), Fillo = require('../fillo/fillo.js'), { Graphics } = require('./gpu.js');
const { Reference, Machine, Memory, build, CLOCK, OPEN, MOUSEX, MOUSEY, MOUSEB, WHEEL } = Porta, blank = '1 0';
let passed = 0; const check = (ok, what) => { if (!ok) { console.error('FAILED: ' + what); process.exit(1); } passed++; };
function computer(apps, wait = 1) {
  const vatra = buildVatra(wait), cpu = new Reference(), m = cpu.memory.words; m.set(vatra.words); cpu.memory.disk.set(makeDisk(apps)); cpu.memory.graphics = new Graphics(m); const c = { vatra, cpu, m, out: '' };
  cpu.memory.log = k => { c.out += decodeLetter(k); };
  c.frame = (n = 1) => { while (n--) { m[CLOCK]++; const k = cpu.run(2e7); check(!cpu.halted && k < 2e7, 'Vatra keeps drawing pictures'); } };
  c.state = i => m[vatra.system.at('PROG') + i * 128]; c.open = i => { m[OPEN] = i + 1; c.frame(2); }; c.type = s => { for (const x of s) cpu.memory.type(x === '\n' ? 13 : encodeLetter(x)); c.frame(2); };
  c.at = n => m[vatra.system.at(n)]; c.own = id => m[OPEN] = 100 + id; c.window = id => { const p = vatra.system.at('PROG') + (4 + id) * 128; return { p, open: m[p] !== 0, x: m[p + 60], y: m[p + 13] + 32, w: m[p + 14], h: m[p + 15] }; };
  c.inside = (id, x, y) => { const q = c.window(id); c.click(q.x + (x < 0 ? q.w + x : x), q.y + (y < 0 ? q.h + y : y)); };
  c.click = (x, y) => { m[MOUSEX] = x; m[MOUSEY] = y; c.frame(); m[MOUSEB] = 1; c.frame(2); m[MOUSEB] = 0; c.frame(); };
  c.frame(wait + 2); return c;
}
// 1. The same program must print the same in Fillo and in Vatra. Vatra keeps about nine digits, so only the last one may differ
const near = (a, b) => { const t = s => s.split(/(-?\d+(?:\.\d+)?)/), x = t(a), y = t(b); return x.length === y.length && x.every((p, i) => i % 2 ? Math.abs(p - y[i]) <= 1.1e-6 + Math.abs(p) * 1e-8 : p === y[i]); };
const same = [
  'printo("Tung", 1/3, [1,"a",2.5])\nprinto(7//2, -7%3, 2**10, 0.1+0.2, -0.5, 100/7, -3//2, 2**-1, 9**0.5)',
  'a=[5,3,9]\nshto(a, 7)\nprinto(a, gjatësia(a), a[-1], hiq(a, 0), a)\na[1]="x"\nprinto(a + [1,2], 9 në a, 4 në a)\nprinto("abc"[1], "ab" * 3, "a" < "b", "ab" në "cab")',
  'funksioni fib(n):\n    nëse n < 2:\n        kthe n\n    kthe fib(n-1)+fib(n-2)\nprinto(fib(15))',
  'për i në rangu(10, 0, -3):\n    printo(i)\nn = 0\npërderisa Vërtetë:\n    n += 1\n    nëse n == 3:\n        vazhdo\n    nëse n > 5:\n        ndalo\n    printo(n)',
  's = ""\nl = []\npërsërit 900 herë:\n    s = s + "ab"\n    nëse gjatësia(s) > 40:\n        s = ""\nprinto(s, gjatësia(s))\npër i në rangu(40):\n    shto(l, [i, tekst(i)])\nprinto(l[39], l[20][1], gjatësia(l))',
  'printo(rrumbullako(2.6), rrënjë(9), rrënjë(2), sin(90), cos(60), sin(30), sin(-45), numër("3.25") + 1, numër(" -7 "))\nprinto(f"Pikë: {3*2} dhe {[1, 2]}", Vërtetë, Asgjë, jo 1, 1 dhe 0, 0 ose "po")',
  'printo(70000 * 60000, 2 ** 31, 123456789 + 1, 1000000 / 7, 0.000123 * 3, 355 / 113, 10 ** 9 // 7, 10 ** 9 % 7, sin(12.5), cos(200), rrënjë(12345), 1.1 ** 10)',
  'printo(1.5 * 2.25, -1.5 * 3, 7.5 / 2.5, 7.5 % 2, -7.5 // 2, 123.456 * 10, 0.76 * 0.76, 5 / 0.3)\nprinto([1,2]==[1,2], [1]==[2], "ë" == "ë", 1 == "1", rangu(5), rangu(2, 9, 3))',
  'për x në ["mollë","dardhë"]:\n    printo(x)\nfunksioni f(a, b):\n    c = a * b\n    kthe [c, a]\nr = f(3, 4)\nprinto(r[0] + r[1])\nprinto(1 < 2, 2.5 <= 2.5, -1 > -2, 3 != 3)',
  ...Array.from({ length: 30 }, (_, k) => { const q = n => ((Math.imul(k * 97 + n * 31 + 7, 2654435761) >>> 8) % 2000 - 1000) / (n % 2 ? 1 : 8), [a, b, c] = [q(1), q(2), q(3)]; return `a = ${a}\nb = ${b}\nprinto(a + b, a - b, a / 10 * (b / 10), a / ${c || 3}, a // 7, a % 7, a < b, a == b, rrumbullako(b))\nprinto([a, b][a > b], tekst(a) + "!", a >= 0 ose b >= 0)`.replace('[a > b]', '[0]'); }),
];
for (const source of same) {
  const c = computer([{ title: 'P', icon: blank, source }]); c.open(0); for (let i = 0; i < 300 && c.state(0) === 1; i++) c.frame();
  let want = ''; const f = new Fillo.Machine(source, { printo: t => { want += t + '\n'; } }); while (f.run().state !== 'done');
  check(near(c.out, want), `${source}\nVatra: ${c.out}Fillo: ${want}`);
}
// 2. The compiler that runs on Porta must give exactly the same code as the one in the browser
{ const more = [
  'x = 3\nx += 1\nx *= 2\nl = [1, 2, [3, 4]]\nl[0] = 5\nl[2][1] += x\nprinto l, x\nprinto(-x ** 2, 2 ** -1, -(3 + 4) * 2)',
  'funksioni a(n):\n    x = n\n    për i në rangu(3):\n        x = x + i\n    kthe x\nfunksioni b():\n    y = 1\n    përderisa y < 5: y += 1\n    kthe\ny = a(2)\nb()\nprinto(f"{y}{a(1)} {{ {[1,2][0]}")',
  '# shënim\n\nnëse 1 < 2 dhe jo 3 == 4 ose Gabuar:   # tjetër\n\n    printo("po")\n    # brenda\npërndryshe nëse 5:\n    kalo\npërndryshe:\n    printo("jo")\npërsërit 3 herë:\n    nëse 1: ndalo\n    vazhdo\nprinto(0.5, 12.25, 0.1, 3.1416)',
  'ngjyra kuqe\nngjyra(blu)\nrreth(0, 0, 10)\nPËRSËRIT 2 herë:\n    Ec(10)\n    djathtas 90\nngri\nul()\nl = []\nl.shto(4)\nprinto(l.hiq(0), "a\'b", \'c"d\', "", 5 në l)\npër x në [1,2] + l:\n    për y në rangu(x, 9, 2):\n        printo(x, y)',
  'printo(\n    1,\n    2)\nx = [\n  1,\n  2,\n]\nprinto(x)\nfunksioni f(x, y): kthe x + y\nprinto(f(1, 2))\n'];
  const programs = [...APPS.map(a => a.source), ...same.slice(0, 20), ...more, ...require('../fillo/lessons.js').LESSONS.map(l => l.code)];
  for (const source of programs) {
    const c = computer([{ title: 'P', icon: blank, source }]); c.m[OPEN] = 1; c.cpu.memory.shown = false; const at = c.vatra.system.at('KODI'); c.frame(1);
    const want = toBytes(source, at), have = [...c.m.subarray(at, at + want.length)], k = want.findIndex((w, i) => w !== have[i]);
    check(k < 0, `same code for:\n${source}\nplace ${k}: browser ${want.slice(Math.max(0, k - 4), k + 6)}, Vatra ${have.slice(Math.max(0, k - 4), k + 6)}, state ${c.state(0)}, error ${c.m[c.vatra.system.at('KERR')]} on line ${c.m[c.vatra.system.at('KRR')]}`);
  }
  console.log(`${programs.length} programs translated on Porta, word for word like in the browser.`); }
// Programs with a spelling mistake must be refused, on the same line as in the browser
for (const bad of ['printo("a")\nnëse 1\n    printo(2)', 'nëse 1:\nprinto(2)', 'printo(1)\n  printo(2)', 'nëse 1:\n        kalo\n    kalo', 'printoo(1)', 'printo("abc)', 'x = 3 $ 4', 'x = ', 'printo(1))', 'shko(1)', 'për = 4', 'printo(1, 2', '3 + 4', 'kthe 5', 'ndalo', 'përndryshe:\n    kalo', 'për x rangu(3):\n    kalo', 'përsërit 3:\n    kalo', 'x = [1, 2', 'funksioni f(a):\n    kthe a\nprinto(f(1, 2))', 'x = 5 5', 'printo(1)\nx + 1\nprinto(2)']) {
  let line = 0; try { Fillo.compile(bad); } catch (e) { line = e.line; } check(line, 'the browser refuses ' + bad);
  const c = computer([{ title: 'P', icon: blank, source: bad }]); c.open(0); const s = c.vatra.system; check(c.state(0) === 5 && c.out.includes('Rreshti') && Math.abs(c.m[s.at('KRR')] - line) <= (/\(1, 2$|\[1, 2$/.test(bad) ? 1 : 0), `refuses ${JSON.stringify(bad)} on line ${line}, Vatra: ${c.out} ${c.m[s.at('KERR')]}`);
}
// The editor: write a new program with the keyboard, run it, break it, mend it, and find it again after a restart
{ const c = computer(APPS), s = c.vatra.system, n0 = APPS.length, text = () => Array.from(c.m.subarray(s.at('EDT'), s.at('EDT') + c.at('EL')), decodeLetter).join('');
  const key = (...k) => { for (const x of k) c.cpu.memory.type(x); c.frame(3); };
  c.own(1); c.frame(3); c.inside(1, 60, 20); check(c.at('SA') === n0 + 1 && c.window(2).open, 'a new program opens in the editor');
  for (const part of ['# Prova ime\n', 'për i në rangu(3):\n', 'printo(i * 2)\n']) for (const x of part) key(x === '\n' ? 13 : encodeLetter(x));
  check(text() === '# Prova ime\npër i në rangu(3):\n    printo(i * 2)\n    ', 'typed text, with spaces added: ' + JSON.stringify(text()));
  c.inside(2, 30, 20); c.frame(20); check(c.out.endsWith('0\n2\n4\n'), 'it runs: ' + c.out); check(c.at('HAPUR') === 3, 'files, editor and the program are open');
  c.own(2); c.frame(3); c.inside(2, 30, 20); c.frame(20); check(c.out.endsWith('0\n2\n4\n0\n2\n4\n') && c.at('HAPUR') === 3, 'Nis starts it again in the same window');
  c.own(2); c.frame(3); key(20, 20, 20, 19, 5, 8); check(!text().includes('2)'), 'arrows, end and backspace: ' + text()); c.inside(2, 30, 20); check(c.at('MESAZHI') && c.at('KERR') === 24, 'the mistake is shown in the editor');
  key(5, 41); c.inside(2, 30, 20); c.frame(10); check(!c.at('MESAZHI') && c.at('HAPUR') === 3, 'mended'); const disk = c.cpu.memory.disk;
  const again = computer(APPS); again.cpu.memory.disk.set(disk); again.m.set(again.vatra.words); again.cpu.pc = 0; again.frame(6); again.open(n0); again.frame(20); check(again.out.endsWith('0\n2\n4\n'), 'still on the disk after a restart');
  const title = again.m.subarray(again.vatra.system.at('DREJ') + n0 * 32 + 2), name = Array.from(title.subarray(1, 1 + (title[0] & 8191)), decodeLetter).join(''); check(name === 'Prova ime', 'the first note became its name: ' + name);
  c.own(1); c.frame(3); c.m[WHEEL] = 30; c.click(c.window(1).x + 200, c.window(1).y + 5); const row = n0 - c.m[c.window(1).p + 127]; c.inside(1, -190, 52 + row * 46 + 20); check(c.at('SA') === n0, 'deleted'); check(!c.window(2).open && c.at('HAPUR') === 1, 'and its windows closed'); }
// 3. Mistakes stop only the program that makes them, on the right line
for (const [bad, line] of [['printo(1)\nprinto(1 / 0)', 2], ['printo([1,2][5])', 1], ['a = 1\nb = "a" + a', 2], ['x = numër("abc")', 1], ['funksioni f(n):\n    kthe f(n+1)\nprinto(f(1))', 2], ['printo(10 ** 700)', 1], ['a = []\npërderisa 1:\n    shto(a, "teksti")', 3], ['ngjyra("abc")', 1], ['printo(x_pa_vlerë)', 1]]) {
  const c = computer([{ title: 'Keq', icon: blank, source: bad }, { title: 'Mirë', icon: blank, source: 'n = 0\npërderisa Vërtetë:\n    n = n + 1\n    prit(0.02)' }]);
  c.open(1); c.open(0); for (let i = 0; i < 200 && c.state(1) !== 5; i++) c.frame();
  check(c.state(1) === 5 && c.out.includes(`Rreshti ${line}`), `stops: ${bad} ${c.out}`); c.frame(60); check([1, 2].includes(c.state(0)), 'the other program goes on');
}
// 4. Every window opens only once, whichever way it is opened
{ const c = computer(APPS), dock = i => c.click(c.at('DX') + i * c.at('DP') + 20, c.at('LAE') - 20), icon = i => { const rows = Math.floor((c.at('LAE') - 54) / 86); c.click(8 + Math.floor(i / rows) * 88 + 40, 10 + (i % rows) * 86 + 30); }, open = () => c.at('HAPUR');
  icon(5); c.frame(5); check(open() === 1 && c.state(0), 'a program opens from the desk'); const first = c.at('AKTIV'); c.m[first + 60] = 500; icon(5); check(open() === 1 && c.at('AKTIV') === first, 'a second click does not open it twice');
  c.click(40, c.at('LAE') - 20); check(c.at('MENU') === 1, 'the menu opens'); c.type('topat\n'); check(open() === 1 && c.at('AKTIV') === first && c.at('MENU') === 0, 'nor does the menu');
  for (let id = 1; id <= 6; id++) { dock(id - 1); check(open() === 1 + id && c.window(id).open, 'window ' + id); } for (let id = 1; id <= 6; id++) { c.own(id); c.frame(3); check(open() === 7, 'still one window of ' + id); }
  dock(6); check(c.at('AKTIV') === first && open() === 7, 'the dock brings it to the front'); dock(6); check(c.m[first + 63] === 1 && open() === 7, 'a click on the front one hides it'); dock(6); check(c.m[first + 63] === 0, 'and shows it again');
  for (let i = 0; i < 4; i++) c.open([0, 1, 2, 3][i]); check(open() === 11, 'five programs next to the six of Vatra'); c.open(6); check(open() === 11 && c.at('LAJMI'), 'a sixth one has to wait');
  c.frame(60); while (open()) { const p = c.at('AKTIV'), n = open(); c.click(c.m[p + 60] + c.m[p + 14] - 16, c.m[p + 13] + 16); check(open() === n - 1, 'the cross closes a window'); } }
APPS.forEach((a, i) => { const c = computer(APPS); c.open(i); c.frame(60); const p = c.at('AKTIV'); check(c.at('HAPUR') === 1, `${a.title} opens`); if (a.title !== 'Rrezik') check(c.m[p] !== 5, `${a.title} runs without mistakes: ${c.out}`); });
{ const c = computer(APPS), p = () => c.window(3); c.own(3); c.frame(3); const x = p().x, y = p().y; c.m[MOUSEX] = x + 90; c.m[MOUSEY] = y - 20; c.frame(); c.m[MOUSEB] = 1; c.frame(2); c.m[MOUSEX] -= 60; c.m[MOUSEY] += 10; c.frame(2); c.m[MOUSEB] = 0; c.frame(); check(p().x === x - 60 && p().y === y + 10, 'a window can be dragged');
  c.inside(3, -43, -486); check(p().h > 480, 'and made as large as the screen'); }
// The calculator, compared with JavaScript
{ const c = computer(APPS), s = c.vatra.system; c.own(3); c.frame(3); const read = () => Array.from(c.m.subarray(s.at('KA_H') + 48, s.at('KA_H') + 48 + c.m[s.at('KA_H') + 63]), decodeLetter).join('');
  const rad = Math.PI / 180, list = [['2+3*4', 14], ['(2+3)*4', 20], ['2(3+4)', 14], ['-2^2', -4], ['2^3^2', 512], ['10/4', 2.5], ['1/3', 1 / 3], ['sin 30', 0.5], ['2 sin(30)+cos(60)', 1.5], ['√16+9', 13], ['√(16+9)', 5], ['5!', 120], ['20!', 2432902008176640000], ['50%', 0.5], ['200*15%', 30], ['ln(e)', 1], ['log(1000)', 3], ['log 0.001', -3], ['exp(1)', Math.E], ['2π', 2 * Math.PI], ['asin(1)', 90], ['acos(0.5)', 60], ['atan(1)', 45], ['tan 45', 1], ['abs(-3.5)', 3.5], ['1.5e', 1.5 * Math.E], ['0.1+0.2', 0.3], ['123456789*987654321', 123456789 * 987654321], ['2^0.5', Math.SQRT2], ['3²+4²', 25], ['1/7*7', 1], ['sin(12)*cos(77)-tan(5)', Math.sin(12 * rad) * Math.cos(77 * rad) - Math.tan(5 * rad)], ['2^-3', 0.125], ['((1+2', 3], ['100-99.9', 0.1], ['9^0.5', 3]];
  for (const [t, want] of list) { c.type(t + '\n'); check(Math.abs(read() - want) <= Math.abs(want) * 3e-8, `${t} = ${read()}, expected ${want}`); } c.type('7*6\n'); c.type('*2\n'); check(read() === '84', 'goes on from the last answer');
  const n = c.at('KA_S'); for (const t of ['1/0', '2+', 'foo(3)', '√(0-4)', '3..4', '(1+2))', 'tan 90', 'ln 0']) { c.type(t + '\n'); check(c.at('LAJMI') && c.at('KA_N') === [...t].length, `${t} is refused, and stays to be mended`); c.cpu.memory.type(27); c.frame(2); }
  for (const [i, t] of [[12, '7'], [27, '−'], [24, '1'], [35, '=']]) { const w = c.window(3), k = Math.floor((w.w - 18) / 6); c.click(w.x + 12 + (i % 6) * k + 20, w.y - 32 + c.at('KA_Y') + Math.floor(i / 6) * c.at('KA_LY') + 15); } check(read() === '6', 'the keys on the screen work: ' + read());
  // The graph: a dot on the line must have the colour of the line
  c.inside(3, 150, 25); check(c.at('KA_M') === 1, 'the graph opens'); c.type('x^2-2'); c.frame(3); const g = c.cpu.memory.graphics.pictures[22], blue = d => (d & 31) > 24 && d >> 11 < 12, at = (vx, vy) => { let hit = false; for (let k = -2; k <= 2; k++) hit ||= blue(g.dots[(Math.round(g.h / 2 - vy * 48) + k) * g.w + Math.round(g.w / 2 + vx * 48)]); return hit; };
  for (const v of [-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2]) check(at(v, v * v - 2), `the curve goes through ${v}, ${v * v - 2}`); check(!at(1.5, 2), 'and not elsewhere'); }
// 5. Vatra on the real gates: from many moments, both processors must do the same
{ const c = computer(APPS), chip = build(); c.open(0); c.open(7); c.own(3); c.frame(3); c.type('sin(20)*3'); let instructions = 0;
  for (let k = 0; k < 150; k++) {
    c.m[CLOCK]++; c.cpu.run(1000 + k * 7919 % 90000); const memory = new Memory(), gates = new Machine(chip, memory); memory.random = c.cpu.memory.random = () => 7; memory.words.set(c.m); gates.adopt(c.cpu.state());
    const twin = new Reference(new Memory()); twin.memory.random = () => 7; twin.memory.words.set(c.m); twin.adopt(c.cpu.state());
    for (let i = 0; i < 120; i++) gates.cycle(); twin.run(gates.done); instructions += gates.done; const s = gates.state();
    check(s.pc === twin.pc && s.r.every((x, i) => x === twin.r[i]) && memory.words.every((w, i) => w === twin.memory.words[i]), `gates and emulator agree, moment ${k}`);
  }
  console.log(`${instructions} instructions of Vatra ran on the gates.`); }
console.log(`${passed} checks passed. Vatra is ${buildVatra().system.code} words of machine code.`);
