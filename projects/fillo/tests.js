/* Checks that the language does what it promises.  Run:  node tests.js
   With --python every program is also turned into Python and run there. Both must print the same. */
const Fillo = require('./fillo.js'), ToPython = require('./python.js'), { spawnSync } = require('child_process');
const compare = process.argv.includes('--python');
let passed = 0, failed = 0;
function run(source, answers = []) {
  const out = [], left = [...answers], m = new Fillo.Machine(source, { printo: t => { out.push(t); } });
  for (let i = 0; i < 200; i++) { const r = m.run(); if (r.state === 'done') return out.join('|'); if (r.state === 'ask') m.answer(left.shift()); }
  return out.join('|') + '|...';
}
function same(name, got, want) { if (got === want) passed++; else { failed++; console.log(`FAILED ${name}\n  wanted ${want}\n  got    ${got}`); } }
const gives = (name, source, want, answers = [], python = want) => {
  let got; try { got = run(source, answers); } catch (e) { got = 'error ' + e.key + ' line ' + e.line; } same(name, got, want);
  if (compare && python !== null) {
    const r = spawnSync('python3', ['-c', ToPython.convert(source)], { input: answers.join('\n'), encoding: 'utf8' });
    let out = r.stdout; answers.length && (out = out.replace(/[^?\n]*\? /g, '')); same(name + ' (Python)', r.stderr.split('\n').at(-2) || out.trim().split('\n').join('|').replaceAll('True', 'Vërtetë').replaceAll('False', 'Gabuar').replaceAll('None', 'Asgjë').replaceAll("'", '"'), want);
  }
};
const fails = (name, source, key, line, hint) => { let got = 'no error'; try { run(source); } catch (e) { got = `${e.key} ${e.line} ${e.hint}`; } same(name, got, `${key} ${line} ${hint ?? null}`); };

gives('text', 'printo("Përshëndetje")', 'Përshëndetje');
gives('several values', 'printo("a", 2, Vërtetë, Asgjë)', 'a 2 Vërtetë Asgjë');
gives('order of operations', 'printo(2 + 3 * 4 ** 2 - 1)', '49');
gives('brackets first', 'printo((2 + 3) * 2, 10 - (3 - 2), -(2 + 1))', '10 9 -3');
gives('minus and power', 'printo(-2 ** 2, (-2) ** 2, 2 ** 3 ** 2)', '-4 4 512');
gives('dividing', 'printo(7 / 2, 7 // 2, -7 // 2, 7 % 3, -1 % 5)', '3.5 3 -4 1 4');
gives('decimals look clean', 'printo(0.1 + 0.2)', '0.3', [], null);
gives('works without ë and ç', 'perserit 2 here:\n    printo("po")', 'po|po');
gives('names ignore ë', 'ngjyrë1 = 2\nprinto(ngjyre1)', '2');
gives('if', 'x = 5\nnëse x > 3:\n    printo("madh")\npërndryshe:\n    printo("vogël")', 'madh');
gives('elif', 'x = 2\nnëse x == 1:\n    printo("një")\npërndryshe nëse x == 2:\n    printo("dy")\npërndryshe:\n    printo("tjetër")\nprinto("mbaroi")', 'dy|mbaroi');
gives('if on one line', 'nëse 1 < 2: printo("po")\nprinto("fund")', 'po|fund');
gives('if inside if', 'nëse Vërtetë:\n    nëse Gabuar:\n        printo(1)\n    përndryshe:\n        printo(2)\nprinto(3)', '2|3');
gives('and or not', 'printo(1 < 2 dhe jo 3 < 2, Gabuar ose Gabuar)', 'Vërtetë Gabuar');
gives('and stops early', 'l = []\nnëse gjatësia(l) > 0 dhe l[0] == 5:\n    printo("po")\npërndryshe:\n    printo("jo")', 'jo');
gives('while and +=', 'x = 0\npërderisa x < 3:\n    x += 1\nprinto(x)', '3');
gives('range', 'për i në rangu(3):\n    printo(i)', '0|1|2');
gives('range from to', 'për i në rangu(1, 4):\n    printo(i)', '1|2|3');
gives('range with step', 'për i në rangu(10, -1, -5):\n    printo(i)', '10|5|0');
gives('changing the counter is safe', 'për i në rangu(3):\n    printo(i)\n    i = 9', '0|1|2');
gives('loop zero times', 'përsërit 0 herë:\n    printo(1)\nprinto(2)', '2');
gives('break leaves one loop', 'përsërit 2 herë:\n    për i në rangu(9):\n        nëse i == 2:\n            ndalo\n        printo(i)', '0|1|0|1');
gives('continue', 'për i në rangu(4):\n    nëse i == 1:\n        vazhdo\n    printo(i)', '0|2|3');
gives('continue in while', 'x = 0\npërderisa x < 4:\n    x += 1\n    nëse x % 2 == 0: vazhdo\n    printo(x)', '1|3');
gives('pass', 'për i në rangu(2):\n    kalo\nprinto(1)', '1');
gives('for in list', 'për f në ["a", "b"]:\n    printo(f)', 'a|b');
gives('for in empty list', 'për f në []:\n    printo(f)\nprinto("ok")', 'ok');
gives('lists start at 0', 'l = [1, 2]\nl.shto(7)\nl[0] = 9\nprinto(l, gjatësia(l), l[2], l[-1])\nl.hiq(0)\nl[1] += 3\nprinto(l)', '[9, 2, 7] 3 7 7|[2, 10]');
gives('list as function', 'l = []\nshto(l, 4)\nprinto(l + [5], 4 në l, 9 në l)', '[4, 5] Vërtetë Gabuar');
gives('list over lines', 'l = [\n  1,\n  2\n]\nprinto(l)', '[1, 2]');
gives('letters of a text', 'printo("abc"[1], "b" në "abc", "ab" * 2)', 'b Vërtetë abab');
gives('f text', 'emri = "Ana"\nx = 3\nprinto(f"Tung {emri}, {x * 2 + 1}!")', 'Tung Ana, 7!');
gives('text and number', 'printo("ke " + tekst(3), numër("4") + 1)', 'ke 3 5');
gives('function', 'funksioni katror(n):\n    kthe n * n\nprinto(katror(5) + 1)', '26');
gives('function without return', 'funksioni f():\n    kalo\nprinto(f())', 'Asgjë');
gives('recursion', 'funksioni f(n):\n    nëse n < 2:\n        kthe 1\n    kthe n * f(n - 1)\nprinto(f(10))', '3628800');
gives('two calls keep own values', 'funksioni fib(n):\n    nëse n < 3:\n        kthe 1\n    a = fib(n - 1)\n    b = fib(n - 2)\n    kthe a + b\nprinto(fib(15))', '610');
gives('loops inside recursion', 'funksioni f(n):\n    nëse n == 0:\n        kthe\n    përsërit 2 herë:\n        f(n - 1)\n    printo(n)\nf(2)', '1|1|2');
gives('counters in functions stay private', 'funksioni f():\n    për i në rangu(5):\n        kalo\npër i në rangu(3):\n    f()\n    printo(i)', '0|1|2');
gives('function changes shared name', 'pikë = 0\nfunksioni fito():\n    pikë += 1\nfito()\nfito()\nprinto(pikë)', '2');
gives('question', 'emri = pyet("Si quhesh?")\nmosha = numër(pyet("Sa vjeç?"))\nprinto("Tung", emri, mosha + 1)', 'Tung Jeton 22', ['Jeton', '21']);
gives('comments and empty lines', '# shënim\n\nnëse Vërtetë:\n\n  # brenda\n    # tjetër\n  printo(1) # këtu\n\nprinto(2)', '1|2');
gives('brackets may be left out', 'printo "Tung", 2', 'Tung 2');
gives('names that Python keeps', 'list = 3\nprint_ = 4\nprinto(list + print_)', '7');
gives('colour without quotes', 'ngjyra(kuqe)\nngjyra("BLU")\nngjyra(200)\nprinto(1)', '1', [], null);
fails('missing colon', 'nëse 1 < 2\n    printo(1)', 'needColon', 1);
fails('missing spaces', 'përsërit 3 herë:\nprinto(1)', 'needBlock', 1);
fails('extra spaces', 'printo(1)\n  printo(2)', 'extraIndent', 2);
fails('crooked spaces', 'nëse Vërtetë:\n    printo(1)\n  printo(2)', 'badIndent', 3);
fails('else alone', 'përndryshe:\n    printo(1)', 'elseAlone', 1);
fails('one equals sign', 'x = 1\nnëse x = 1:\n    printo(1)', 'doubleEquals', 2);
fails('open bracket', 'printo("a"\nprinto("b")', 'needSymbol', 1);
fails('typing mistake in command', 'prnto("a")', 'unknownCommand', 1, 'printo');
fails('Python word', 'print("a")', 'unknownCommand', 1, 'printo');
fails('old word', 'shkruaj("a")', 'unknownCommand', 1, 'printo');
fails('typing mistake in name', 'numri = 1\nprinto(numrri)', 'unknownName', 2, 'numri');
fails('forgotten quotes', 'printo(Tirana)', 'unknownName', 1);
fails('open text', 'printo("a', 'openText', 1);
fails('forgotten herë', 'përsërit 3:\n    printo(1)', 'needWord', 1);
fails('zero', 'x = 0\nprinto(5 / x)', 'divideZero', 2);
fails('text is not a number', 'ec("pesë")', 'needNumber', 1);
fails('text plus number', 'printo("a" + 1)', 'joinText', 1);
fails('comparing an answer', 'nëse "5" < 18:\n    printo(1)', 'compareText', 1);
fails('letters into number', 'numër("abc")', 'notNumberText', 1);
fails('outside the list', 'l = [1]\nprinto(l[1])', 'outOfList', 2);
fails('endless recursion', 'funksioni f():\n    f()\nf()', 'tooDeep', 2);
fails('command used as name', 'printo = 3', 'reserved', 1);
fails('missing values', 'rreth(1, 2)', 'argCount', 1);
fails('unused calculation', 'x = 1\nx + 1', 'notCommand', 2);
fails('break outside', 'ndalo', 'stopOutside', 1);
same('tidy up', Fillo.tidyUp('perserit 2 here:\n  printo "perserit"\n  nese vertete:\n     ec(5)\nec(1)'), 'përsërit 2 herë:\n    printo("perserit")\n    nëse Vërtetë:\n        ec(5)\nec(1)');
same('explain', Fillo.explain('përsërit 4 herë:\n    ec(50)', 'en').get(2), 'The turtle walks 50 steps forward and leaves a line.');
same('to Python', ToPython.convert('funksioni f(n):\n    përsërit 2 herë:\n        kthe (n + 1) * 2\nprinto(f(1))'), 'def f(n):\n    for _ in range(2):\n        return (n + 1) * 2\n\nprint(f(1))\n');
{ const m = new Fillo.Machine('përderisa Vërtetë:\n    x = 1'); same('endless loop can be paused', m.run({ limit: 1000 }).state, 'more'); }
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
