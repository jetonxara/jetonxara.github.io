/* Checks everything the helper can write.  Run:  node test.js */
const Helper = require('./helper.js'), Brain = require('./brain.js'), { R } = require('./recipes.js'), ToPython = require('../python.js'), Fillo = require('../fillo.js');
const model = Brain.load(require('./model.js')); let good = 0, bad = 0;
const check = (name, ok, more = '') => { if (ok) good++; else { bad++; console.log('FAILED', name, more); } };
const colours = [undefined, 'kuqe', 'verdhë'];
for (const topic of Object.keys(R)) for (const n of [undefined, 1, 5, 30]) for (const colour of colours) for (const size of [undefined, 40, 300]) {
  const code = Helper.write(topic, { nums: n ? [n] : [], n, colour, size }); let why = '';
  try { new Fillo.Machine(code, {}); ToPython.convert(code); } catch (e) { why = e.stack; }
  check(`${topic} ${n} ${colour} ${size}`, !why && Helper.works(code), why || code); if (bad > 3) process.exit(1);
}
const ask = (q, now) => Helper.answer(model, q, 'en', now), has = (q, bits, now) => { const a = ask(q, now), all = `${a.text}\n${a.code || ''}`; check(q, bits.every(b => all.includes(b)), `\n   needed ${bits}\n   got ${all}`); return a; };
let last = has('vizato një shtëpi blu', ['ngjyra("blu")', 'Muret']); last = has('bëje më të madhe', ['225'], { last }); last = has('now in green', ['gjelbër', '225'], { last });
has('draw 5 yellow circles', ['rangu(5)', 'verdhë']); has('dua një shtëpi dhe një pemë', ['Shtëpi', 'Pemë', 'degë']); has('a red heart and a sun', ['Zemër', 'Diell']); has('count from 5 to 12', ['rangu(5, 13)']); has('shkruaj mirëmëngjes 3 herë', ['Mirëmëngjes', '3 herë']);
has('print "I love Tirana" 4 times', ['I love Tirana', '4 herë']); has('hexagon', ['përsërit 6 herë', 'majtas(60)']); has('shape with 9 sides', ['përsërit 9 herë']); has('what does përsërit do', ['as many times']); has('çfarë është një listë', ['fruta']); has('how do i use rangu', ['0, 1, 2']); has('si përdoret trashësia', ['trashësia(12)']); has('what does print do', ['shows what you put']);
has('why does my code not work', ['fixed', 'nëse x == 3:', '    printo("po")'], { source: 'x = 3\nnese x = 3\nprnto("po")' }); has('fix my code', ['printo("Tung")', 'përsërit 3 herë:'], { source: 'perserit 3:\n  printo("Tung)' }); has('fix my code', ['can\'t find'], { source: 'printo(1)' }); has('fix my code', ['printo("Tirana")'], { source: 'printo(Tirana)' });
has('fix my code', ['can\'t find'], { source: 'përderisa koha() < 5:\n    prit(0.1)' });
has('make it blue', ['Ask me to draw']); has('who won the football game', ['only know about Fillo']);
console.log(`${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
