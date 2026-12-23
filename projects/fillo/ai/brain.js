/* The helper's brain: turns a question into numbers, and the numbers into a guess about what is wanted.
   Used by train.js (to learn) and by the page (to answer), so both always see the same thing. */
const Brain = (() => {
  const norm = s => s.toLowerCase().normalize('NFC').replaceAll('ë', 'e').replaceAll('ç', 'c');
  const numbers = { dy: 2, tre: 3, tri: 3, kater: 4, pese: 5, gjashte: 6, shtate: 7, tete: 8, nente: 9, dhjete: 10, njezet: 20, pesedhjete: 50, njeqind: 100, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20, fifty: 50, hundred: 100 };
  const colours = {}; // every form of a colour name -> the Fillo word
  Object.entries({ kuqe: 'kuq kuqe red', zi: 'zi zeze zeza black', 'bardhë': 'bardhe bardha bardh white', blu: 'blu kalter blue', 'gjelbër': 'gjelber gjelbert jeshil jeshile green', 'verdhë': 'verdhe verdha yellow', portokalli: 'portokalli orange', 'vjollcë': 'vjollce lejla purple violet', 'rozë': 'roze rozë pink', kafe: 'kafe brown', gri: 'gri grey gray' }).forEach(([w, f]) => f.split(' ').forEach(x => colours[x] = w));
  const split = text => norm(text).replace(/["“”„][^"“”]*["“”]/g, ' <text> ').match(/<text>|\d+(?:[.,]\d+)?|[\p{L}]+/gu) || [];

  // "Vizato 5 rrathë blu" -> vizato, <number>, rrathe, <colour> + the 3-letter pieces of each word + pairs of words
  function pieces(text) {
    const words = split(text).map(w => /^\d/.test(w) || w in numbers ? '<number>' : w in colours ? '<colour>' : w), out = [];
    words.forEach((w, i) => {
      out.push('w:' + w); if (i) out.push(`p:${words[i - 1]} ${w}`);
      if (w[0] !== '<') { const x = `^${w}$`; for (let k = 0; k < x.length - 2; k++) out.push(x.slice(k, k + 3)); }
    });
    return out;
  }
  function inputs(text, vocab) {                                            // [which input, how strong]
    const count = new Map(); for (const p of pieces(text)) { const i = vocab.get(p); if (i !== undefined) count.set(i, (count.get(i) || 0) + 1); }
    const size = Math.hypot(...count.values()) || 1;
    return [...count].map(([i, c]) => [i, c / size]);
  }
  // Two layers: inputs -> neurons -> one score for every topic, then scores become chances
  function forward(m, x) {
    const H = m.hidden, T = m.topics.length, h = Float64Array.from(m.b1), z = Float64Array.from(m.b2);
    for (const [i, v] of x) for (let n = 0; n < H; n++) h[n] += m.W1[i * H + n] * v;
    for (let n = 0; n < H; n++) { if (h[n] < 0) h[n] = 0; else for (let t = 0; t < T; t++) z[t] += h[n] * m.W2[n * T + t]; }
    const top = Math.max(...z); let sum = 0; for (let t = 0; t < T; t++) sum += z[t] = Math.exp(z[t] - top); for (let t = 0; t < T; t++) z[t] /= sum;
    return { h, p: z };
  }
  function think(m, text) { const { p } = forward(m, inputs(text, m.vocab)); return [...p].map((chance, t) => ({ topic: m.topics[t], chance })).sort((a, b) => b.chance - a.chance); }

  // Numbers, colours, sizes and texts that were mentioned
  function details(text) {
    const words = split(text), d = { nums: [] }, plain = norm(text);
    words.forEach((w, i) => {
      const v = /^\d/.test(w) ? +w.replace(',', '.') : numbers[w];
      if (v !== undefined) {
        const near = [words[i - 1], words[i - 2], words[i + 1]].join(' ');
        if (/\b(madhesi|madhesia|size|gjatesi|gjatesia|rreze|radius|gjere|pixel|piksel)/.test(near)) d.size = Math.max(10, Math.min(360, v));
        else { d.nums.push(v); if (/^(ane|anesh|brinje|kende|sides|corners)/.test(words[i + 1] ?? '')) d.sides = v; }
      }
      if (w in colours) d.colour = colours[w];
    });
    if (d.nums.length) d.n = Math.round(d.nums[0]);
    for (const [k, s] of Object.entries({ pesekendesh: 5, gjashtekendesh: 6, tetekendesh: 8, pentagon: 5, hexagon: 6, octagon: 8 })) if (plain.includes(k)) d.sides = s;
    if (/me (te|i|e) madh|bigger|larger|huge/.test(plain)) d.grow = 1.5; if (/me (te|i|e) vog|smaller|tiny/.test(plain)) d.grow = .6;
    if (/\b(mbush|plot|fill|solid)/.test(plain)) d.filled = true;
    const quoted = /["“”„]([^"“”]+)["“”]/.exec(text); if (quoted) d.text = quoted[1];
    return d;
  }
  // The text after "write...", when it is not in quotes
  function sayWhat(text) {
    const m = /(?:^|\s)(?:printo|shkruaj|shkruan|shfaq|shfaqë|thuaj|thotë|say|says|write|print|show)\s+(?:fjalën|fjalen|tekstin|mesazhin|the word|the text|the message)?\s*(.+)/iu.exec(text); if (!m) return null;
    const t = m[1].replace(/\s*(?:\d+|\p{L}+)\s+(?:herë|here|times)\b.*$/iu, '').replace(/[?.]+$/, '').trim();
    return !t || /^(një|nje|a|some|my|emrin|the|diçka|something)\b/iu.test(t) ? null : t[0].toUpperCase() + t.slice(1);
  }
  function unpack({ scale, data }) { const s = atob(data), out = new Float32Array(s.length); for (let i = 0; i < s.length; i++) out[i] = (s.charCodeAt(i) << 24 >> 24) * scale; return out; }
  const load = m => ({ ...m, vocab: new Map(m.vocab.map((p, i) => [p, i])), W1: unpack(m.W1), W2: unpack(m.W2) });
  return { norm, pieces, inputs, forward, think, details, sayWhat, load };
})();
if (typeof module !== 'undefined') module.exports = Brain;
