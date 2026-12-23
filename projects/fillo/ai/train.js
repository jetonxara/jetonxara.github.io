/* Teaches the helper what people mean, from zero and without any AI library.
   Run:  node train.js     It reads recipes.js and writes model.js */
const fs = require('fs'), Brain = require('./brain.js'), { R, talk } = require('./recipes.js');
let seed = 5; const random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const any = list => list[Math.floor(random() * list.length)], normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

/* ---------- 1. Make many example questions out of a few ---------- */
const things = [['{}', 'vizato {}', 'më vizato {}', 'bëj {}', 'më bëj {}', 'dua {}', 'si të bëj {}', 'si vizatohet {}', 'kod për {}', 'më jep kodin për {}', 'një program për {}', 'a mund të bësh {}', 'krijo {}', '{} të lutem'],
  ['{}', 'draw {}', 'make {}', 'make me {}', 'i want {}', 'how do i make {}', 'code for {}', 'write code for {}', 'give me a program for {}', 'can you make {}', 'create {}', 'show me {}', '{} please', 'build {}']];
const actions = [['{}', 'dua të {}', 'si të {}', 'një program që {}', 'më ndihmo të {}', 'a mund të {}'], ['{}', 'how do i {}', 'write code to {}', 'a program to {}', 'i want to {}', 'can you {}', 'help me {}']];
const colours = [['të kuqe', 'blu', 'të gjelbër', 'të verdhë', 'të madh', 'të vogël', 'me shumë ngjyra'], ['red', 'blue', 'green', 'yellow', 'big', 'small', 'colourful']];
const topics = [...Object.keys(R), ...Object.keys(talk)], pairs = topics.map(t => R[t] ? { n: R[t].n, v: R[t].v } : { say: talk[t] });
function question(k) {
  const p = pairs[k], kind = any(Object.keys(p).filter(x => p[x])), lang = random() < .5 ? 0 : 1, bits = p[kind].split(';;')[lang].split('|');
  let q = any(bits); if (kind === 'n') { if (random() < .25) q = lang ? `${any(colours[1])} ${q.replace(/^(a|an|the|some) /, '')}` : `${q} ${any(colours[0])}`; if (random() < .15) q = `${2 + Math.floor(random() * 30)} ${q.replace(/^(a|një|some|disa) /, '')}`; q = any(things[lang]).replace('{}', q); }
  if (kind === 'v') q = any(actions[lang]).replace('{}', q);
  const words = q.split(' ');                                               // now and then lose a word or a letter, like real people do
  if (words.length > 3 && random() < .15) words.splice(Math.floor(random() * words.length), 1);
  const w = Math.floor(random() * words.length); if (words[w].length > 4 && random() < .2) { const c = 1 + Math.floor(random() * (words[w].length - 2)); words[w] = words[w].slice(0, c) + words[w].slice(c + 1); }
  return words.join(' ');
}

/* ---------- 2. Learn: guess, measure the mistake, correct every weight a little ---------- */
const H = 48, T = topics.length, ROUNDS = 90000, seen = new Map();
for (let k = 0; k < T; k++) for (let i = 0; i < 260; i++) for (const p of Brain.pieces(question(k))) seen.set(p, (seen.get(p) || 0) + 1);
const vocab = new Map([...seen].filter(([, c]) => c > 5).map(([p], i) => [p, i])), V = vocab.size;
const m = { hidden: H, topics, vocab, W1: Float64Array.from({ length: V * H }, () => normal() * .25), W2: Float64Array.from({ length: H * T }, () => normal() * .2), b1: new Float64Array(H).fill(.1), b2: new Float64Array(T) };
const speed1 = new Float64Array(V * H).fill(1e-6), speed2 = new Float64Array(H * T).fill(1e-6);
for (let round = 0; round < ROUNDS; round++) {
  const k = Math.floor(random() * T), x = Brain.inputs(question(k), vocab), { h, p } = Brain.forward(m, x), rate = .06 * (1 - round / ROUNDS) + .002;
  p[k] -= 1;                                                                // the mistake for every topic
  const back = new Float64Array(H);
  for (let n = 0; n < H; n++) if (h[n] > 0) for (let t = 0; t < T; t++) { const j = n * T + t; back[n] += p[t] * m.W2[j]; const g = p[t] * h[n]; speed2[j] = .999 * speed2[j] + .001 * g * g; m.W2[j] -= rate * .1 * g / (Math.sqrt(speed2[j]) + .03); }
  for (let t = 0; t < T; t++) m.b2[t] -= rate * .3 * p[t];
  for (const [i, v] of x) for (let n = 0; n < H; n++) if (h[n] > 0) { const j = i * H + n, g = back[n] * v; speed1[j] = .99 * speed1[j] + .01 * g * g; m.W1[j] -= rate * .3 * g / (Math.sqrt(speed1[j]) + .03); }
}

/* ---------- 3. An honest test with questions it has never seen ---------- */
const test = Object.entries(JSON.parse(fs.readFileSync(__dirname + '/test.json'))).flatMap(([t, q]) => q.map(x => [x, t])); let right = 0;
for (const [q, t] of test) { const [a] = Brain.think(m, q); if (a.topic === t) right++; else console.log(`  missed: ${q} -> ${a.topic} ${(a.chance * 100).toFixed(0)}% (${t})`); }
console.log(`${T} topics, ${V} word pieces, ${H} neurons. Right on ${right} of ${test.length} new questions (${Math.round(right / test.length * 100)}%)`);
const pack = a => { const scale = a.reduce((x, y) => Math.max(x, Math.abs(y)), 0) / 127; return { scale, data: Buffer.from(Int8Array.from(a, x => Math.round(x / scale)).buffer).toString('base64') }; };
fs.writeFileSync(__dirname + '/model.js', `// Made by train.js\nconst MODEL = ${JSON.stringify({ hidden: H, topics, vocab: [...vocab.keys()], W1: pack(m.W1), W2: pack(m.W2), b1: [...m.b1].map(x => +x.toFixed(4)), b2: [...m.b2].map(x => +x.toFixed(4)), right, tested: test.length })};\nif (typeof module !== 'undefined') module.exports = MODEL;\n`);
