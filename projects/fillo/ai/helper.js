/* The helper: understands a question, writes the program, and tests it before showing it. */
const Helper = (() => {
  const node = typeof require !== 'undefined';
  const W = node ? require('../words.js') : Words, F = node ? require('../fillo.js') : Fillo, B = node ? require('./brain.js') : Brain, { R } = node ? require('./recipes.js') : Recipes;
  const examples = node ? require('../lessons.js').EXAMPLES : EXAMPLES;
  const say = {
    code: ['Ja kodi për: {0}. E provova dhe punon.', 'Here is the code for {0}. I tested it and it works.'], both: ['I vura bashkë: {0}.', 'I put them together: {0}.'],
    more: ['Mund të më thuash edhe "bëje të kuq" ose "më të madh".', 'You can also say "make it red" or "bigger".'], changed: ['E ndryshova.', 'I changed it.'], cannot: ['Këtë program nuk di ta ndryshoj kështu. Provo ta ndryshosh vetë një numër në kod.', 'I can\'t change this program that way. Try changing a number in the code yourself.'],
    nothing: ['Çfarë të ndryshoj? Më kërko më parë të vizatoj diçka.', 'What should I change? Ask me to draw something first.'],
    unsure: ['Nuk jam i sigurt që të kuptova. Mos deshe një nga këto?', 'I\'m not sure I understood. Did you mean one of these?'],
    other: ['Këtë nuk e di. Unë jam i vogël dhe di vetëm për Fillo: vizatime, lojëra, numra dhe si punojnë komandat.', 'I don\'t know that. I\'m small and only know about Fillo: drawings, games, numbers and how the commands work.'],
    tung: ['Tungjatjeta! Çfarë të programojmë sot?', 'Hello! What shall we program today?'], flm: ['Me kënaqësi! Çfarë bëjmë tani?', 'You\'re welcome! What shall we make next?'],
    kush: ['Jam një rrjet i vogël nervor me 48 neurone, i mësuar vetëm për Fillo. Nuk jam ChatGPT dhe nuk di gjithçka. Kuptoj çfarë do, shkruaj programin dhe e provoj para se të ta jap. Punoj brenda shfletuesit, pa dërguar asgjë.', 'I\'m a small neural network with 48 neurons, trained only on Fillo. I\'m not ChatGPT and I don\'t know everything. I work out what you want, write the program and test it before you see it. I run inside your browser and send nothing.'],
    noError: ['Nuk gjej gabim në program. Nëse nuk bën atë që do, përdor "Hap pas hapi" dhe shiko ku ndryshon nga ajo që prisje.', 'I can\'t find a mistake in the program. If it doesn\'t do what you want, use "Step by step" and see where it differs from what you expected.'],
    fixed: ['E gjeta. {0} Ja programi i rregulluar.', 'Found it. {0} Here is the fixed program.'], notFixed: ['Problemi është te rreshti {1}. {0}', 'The problem is on line {1}. {0}'],
    which: ['Për cilën fjalë do të dish? Shkruaje, për shembull: "çfarë bën përsërit".', 'Which word do you want to know about? For example: "what does përsërit do".'], empty: ['Fleta është bosh. Shkruaj diçka ose më kërko një program.', 'The page is empty. Write something or ask me for a program.']
  };
  // Ideas, and the word that shows each one best
  const ideas = [[/ndryshor|variab|kuti/, 'ndryshore'], [/list|array/, 'lista'], [/cikl|loop|perserit/, 'përsërit'], [/funksion|function/, 'funksioni'], [/kusht|condition|vendim/, 'nëse'], [/tekst|string|\btext\b/, 'tekst'], [/ngjyr|colou?r/, 'ngjyra'], [/komente?|comment/, 'koment']];
  const lessons = {
    'ndryshore': ['Një ndryshore është si një kuti me emër, ku ruan një vlerë. Mund ta ndryshosh kur të duash.', 'A variable is like a box with a name, where you keep a value. You can change it whenever you want.', 'pikë = 10\npikë = pikë + 5\nprinto("Pikët:", pikë)'],
    'lista': ['Një listë mban shumë gjëra me radhë. Numërimi fillon nga 0, prandaj lista[0] është e para.', 'A list keeps many things in order. Counting starts at 0, so lista[0] is the first one.', 'fruta = ["mollë", "dardhë"]\nfruta.shto("rrush")\nprinto(fruta[0])\npër f në fruta:\n    printo("Kam", f)'],
    'koment': ['Çdo gjë pas # është shënim për njerëzit. Kompjuteri e kalon.', 'Everything after # is a note for people. The computer skips it.', '# Ky është një shënim\nprinto("Kjo bëhet")'],
    'përsërit': ['"përsërit" i bën rreshtat brenda aq herë sa i thua. Rreshtat brenda shtyhen djathtas me 4 hapësira.', '"përsërit" does the lines inside as many times as you say. The lines inside are moved right by 4 spaces.', 'përsërit 3 herë:\n    printo("Tung")'],
    'nëse': ['Me "nëse" programi zgjedh. Rreshtat brenda bëhen vetëm kur kushti është i vërtetë. "përndryshe" është për rastin tjetër.', 'With "nëse" (if) the program chooses. The lines inside only run when the condition is true. "përndryshe" (else) is for the other case.', 'x = 7\nnëse x > 5:\n    printo("i madh")\npërndryshe:\n    printo("i vogël")'],
    'përndryshe': ['"përndryshe" bëhet kur kushti i "nëse" nuk është i vërtetë.', '"përndryshe" (else) runs when the condition of "nëse" is not true.', 'x = 2\nnëse x > 5:\n    printo("i madh")\npërndryshe:\n    printo("i vogël")'],
    'përderisa': ['"përderisa" përsërit për sa kohë që kushti është i vërtetë. Përdore kur nuk e di sa herë duhet.', '"përderisa" (while) repeats for as long as the condition is true. Use it when you don\'t know how many times you need.', 'x = 1\npërderisa x < 50:\n    printo(x)\n    x = x * 2'],
    'për': ['"për" merr gjërat një nga një: numrat nga rangu ose gjërat e një liste.', '"për" (for) takes things one by one: the numbers from rangu, or the things in a list.', 'për i në rangu(5):\n    printo("Numri", i)'],
    'rangu': ['rangu(5) jep numrat 0, 1, 2, 3, 4. rangu(1, 6) jep 1 deri në 5. Numri i fundit nuk përfshihet, njësoj si në Python.', 'rangu(5) gives the numbers 0, 1, 2, 3, 4. rangu(1, 6) gives 1 to 5. The last number is not included, just like in Python.', 'për i në rangu(1, 6):\n    printo(i)'],
    'funksioni': ['Me "funksioni" shpik një komandë tënden. Në kllapa vihen vlerat që i duhen.', 'With "funksioni" you invent your own command. The values it needs go in the brackets.', 'funksioni përshëndet(emri):\n    printo(f"Tung, {emri}!")\n\npërshëndet("Ana")\npërshëndet("Beni")'],
    'kthe': ['"kthe" mbaron funksionin dhe jep një rezultat.', '"kthe" (return) finishes the function and gives back a result.', 'funksioni dyfish(n):\n    kthe n * 2\n\nprinto(dyfish(21))'],
    'ndalo': ['"ndalo" të nxjerr menjëherë nga përsëritja.', '"ndalo" (break) takes you out of the loop at once.', 'për i në rangu(100):\n    nëse i == 4:\n        ndalo\n    printo(i)'],
    'vazhdo': ['"vazhdo" kalon menjëherë te hera tjetër e përsëritjes.', '"vazhdo" (continue) goes straight to the next round of the loop.', 'për i në rangu(6):\n    nëse i == 3:\n        vazhdo\n    printo(i)'],
    'printo': ['"printo" shfaq në ekran çfarë i vë në kllapa. Teksti vihet në thonjëza.', '"printo" shows what you put in the brackets. Text goes in quotes.', 'printo("Unë jam", 21, "vjeç")'],
    'pyet': ['"pyet" bën një pyetje dhe pret përgjigjen. Përgjigjja është gjithmonë tekst, prandaj për numra përdor numër(pyet(...)).', '"pyet" (input) asks a question and waits. The answer is always text, so for numbers use numër(pyet(...)).', 'emri = pyet("Si quhesh?")\nprinto("Tung", emri)']
  };
  const samples = { ec: 'ec(100)', djathtas: 'ec(80)\ndjathtas(90)\nec(80)', majtas: 'ec(80)\nmajtas(90)\nec(80)', shko: 'shko(-100, 0)\nec(80)\nshko(100, 0)\nec(80)', ngri: 'ec(50)\nngri()\nec(30)\nul()\nec(50)', ul: 'ngri()\nec(50)\nul()\nec(50)', ngjyra: 'ngjyra("kuqe")\nrreth(0, 0, 60)', 'trashësia': 'trashësia(12)\nec(100)', rreth: 'rreth(0, 0, 60)', 'drejtkëndësh': 'drejtkëndësh(0, 0, 150, 80)', 'vijë': 'vijë(-100, -100, 100, 100)', 'etiketë': 'etiketë("Tung!", -60, 0, 40)', pastro: 'rreth(0, 0, 60)\nprit(1)\npastro("qiell")', prit: 'printo("Një")\nprit(1)\nprinto("Dy")', koha: 'prit(1)\nprinto(koha())', shtypur: 'përderisa Vërtetë:\n    pastro("bardhë")\n    nëse shtypur("lart"):\n        rreth(0, 0, 60)\n    prit(0.02)',
    'numër': 'printo(numër("5") + 1)', tekst: 'printo("Kam " + tekst(3) + " mollë")', 'gjatësia': 'printo(gjatësia("shqip"))', shto: 'l = [1, 2]\nl.shto(3)\nprinto(l)', hiq: 'l = ["a", "b", "c"]\nl.hiq(0)\nprinto(l)', 'rastësi': 'printo(rastësi(1, 6))', rrumbullako: 'printo(rrumbullako(3.7))', 'rrënjë': 'printo(rrënjë(81))', sin: 'për i në rangu(0, 361, 5):\n    rreth(i - 180, sin(i) * 80, 3)', cos: 'për i në rangu(0, 361, 5):\n    rreth(i - 180, cos(i) * 80, 3)', 'përsërit': '', kalo: 'për i në rangu(3):\n    kalo\nprinto("Mbaroi")' };

  const quiet = { koha: () => 1, shtypur: () => false };
  // Runs a program without a screen, to be sure that it works
  function works(code) {
    try {
      const m = new F.Machine(code, quiet); for (let left = 60; left--;) { const r = m.run({ limit: 5000 }); if (r.state === 'done') return true; if (r.state === 'ask') m.answer('5'); }
      return true;                                                          // games never end, and that is fine
    } catch { return false; }
  }
  /* ---------- Repairing a program ---------- */
  function fault(code) {
    try { const m = new F.Machine(code, quiet); for (let left = 40; left--;) { const r = m.run({ limit: 5000 }); if (r.state === 'done') break; if (r.state === 'ask') m.answer('5'); } return null; } catch (e) { if (e instanceof F.FilloError) return e; throw e; }
  }
  function repair(source) {
    let code = F.tidyUp(source), first = null;
    for (let tries = 0; tries < 12; tries++) {
      const e = fault(code); if (!e) return { code, first };
      first ??= e;
      const rows = code.split('\n'), i = e.line - 1, bare = (rows[i] ?? '').replace(/\s*#.*$/, ''), before = code; if (rows[i] === undefined) return { first };
      if (['unknownCommand', 'unexpected', 'unknownName'].includes(e.key) && e.hint) rows[i] = rows[i].replace(new RegExp(`(?<![\\p{L}\\p{N}_])${e.args[0]}(?![\\p{L}\\p{N}_])`, 'u'), e.hint);
      else if (e.key === 'unknownName') rows[i] = rows[i].replace(new RegExp(`(?<![\\p{L}\\p{N}_"])${e.args[0]}(?![\\p{L}\\p{N}_"])`, 'u'), `"${e.args[0]}"`);
      else if (e.key === 'needColon') rows[i] = bare + ':';
      else if (e.key === 'needBlock') { let k = i + 1; while (k < rows.length && !rows[k].trim()) k++; if (k >= rows.length) return { first }; rows[k] = ' '.repeat(/^ */.exec(rows[i])[0].length + 4) + rows[k].trim(); }
      else if (e.key === 'extraIndent' || e.key === 'badIndent') { let k = i - 1; while (k > 0 && !rows[k].trim()) k--; rows[i] = (k < 0 ? '' : /^ */.exec(rows[k])[0]) + rows[i].trim(); }
      else if (e.key === 'doubleEquals') rows[i] = rows[i].replace(/(?<![=!<>+*/-])=(?!=)/, '==');
      else if (e.key === 'openText') rows[i] = /\)\s*:?$/.test(bare) ? bare.replace(/(\)+\s*:?)$/, '"$1') : bare + '"';
      else if (e.key === 'needSymbol' && [')', ']'].includes(e.args[0])) rows[i] = bare.endsWith(':') ? bare.slice(0, -1) + e.args[0] + ':' : bare + e.args[0];
      else if (e.key === 'needWord' && e.args[0] === 'herë') rows[i] = bare.replace(/\s*:?$/, ' herë:');
      else if (e.key === 'joinText') rows[i] = rows[i].replace(/ \+ (?=[^"]*$)|(?<=") \+ /, ', ');
      else return { first };
      code = rows.join('\n'); if (code === before) return { first };
    }
    return { first };
  }

  /* ---------- Writing a program ---------- */
  function details(question, topic) {
    const d = B.details(question); if (['thuaj', 'fjalekalim', 'kthefjalen', 'shkronja'].includes(topic) && !d.text) { const t = topic === 'thuaj' ? B.sayWhat(question) : null; if (t) d.text = t; }
    return d;
  }
  function write(topic, d, x = 0, size = 150) {
    const recipe = R[topic]; if (recipe.example !== undefined) return examples[recipe.example].code;
    const wide = Math.max(12, Math.min(topic === 'drejtkendesh' ? 260 : 340, Math.round((d.size || size) * (d.scale || 1))));
    return recipe.code({ ...d, size: wide, x, y: 0 });
  }
  function result(topic, d, i, text = 'code') { return { text: W.fill(say[text][i], [R[topic].t[i]]) + (R[topic].draw && text === 'code' ? ' ' + say.more[i] : ''), code: write(topic, d), topic, details: d }; }

  /* ---------- Answering. now: { last: the last answer with code, source: the program on the page } ---------- */
  function answer(model, question, lang, now = {}) {
    const i = lang === 'en' ? 1 : 0, ranked = B.think(model, question), [best, second] = ranked, d = B.details(question), only = text => ({ text: say[text][i], topic: best.topic });
    // Only a detail, like "blue" or "bigger": change the last drawing
    const words = question.trim().split(/\s+/).length, change = best.topic === 'ndrysho' && best.chance > .4 || now.last && words < 4 && best.chance < .75 && (d.colour || d.grow || d.n);
    if (change) {
      if (!now.last?.details) return only('nothing');
      const { topic, details: old } = now.last, fresh = { ...old, ...d, nums: d.nums.length ? d.nums : old.nums, scale: (old.scale || 1) * (d.grow || 1) };
      if (d.n && !d.sides) fresh.sides = old.sides && d.n;
      const next = result(topic, fresh, i, 'changed'); return next.code === now.last.code ? { ...only('cannot') } : next;
    }
    // Two or three drawings in one wish: "a house and a tree"
    const parts = question.split(/\s*(?:,|\+|\bdhe\b|\bedhe\b|\band\b|\bplus\b|\bnext to\b|\bpranë\b)\s*/iu).filter(p => p.trim());
    if (parts.length > 1 && parts.length < 4) {
      const found = parts.map(p => ({ p, top: B.think(model, p)[0] }));
      if (found.every(f => R[f.top.topic]?.draw && f.top.chance > .45) && new Set(found.map(f => f.top.topic)).size === found.length) {
        const n = found.length, gap = n === 2 ? 190 : 128, codes = found.map((f, k) => write(f.top.topic, details(f.p, f.top.topic), Math.round((k - (n - 1) / 2) * gap), n === 2 ? 140 : 100)), names = found.map(f => R[f.top.topic].t[i]);
        const code = codes.map((c, k) => `# ${R[found[k].top.topic].t[0][0].toUpperCase() + R[found[k].top.topic].t[0].slice(1)}\n${c}`).join('\n\n'); if (works(code)) return { text: W.fill(say.both[i], [names.join(' + ')]), code, topic: 'both' };
      }
    }
    if (best.topic === 'gabim' && best.chance > .4) {
      if (!now.source?.trim()) return only('empty');
      const { code, first } = repair(now.source); if (!first) return only('noError');
      return code ? { text: W.fill(say.fixed[i], [first.say(lang)]), code, topic: 'gabim' } : { text: W.fill(say.notFixed[i], [first.say(lang), first.line]), topic: 'gabim' };
    }
    if (best.topic === 'shpjego' && best.chance > .4) {
      const short = new Set(['ne', 'per', 'jo', 'dhe', 'ose', 'in', 'for', 'and', 'or', 'not', 'if', 'pass', 'left', 'right', 'print', 'tekst', 'ul', 'here']), tokens = (question.match(/[\p{L}\p{M}]+/gu) || []).map(B.norm);
      const known = t => W.commandKeys.get(t) || W.keywordKeys.get(t) || (Object.hasOwn(W.instead, t) ? W.instead[t] : null);
      let word = tokens.filter(t => !short.has(t)).map(known).find(Boolean); const plain = tokens.join(' ');
      const idea = ideas.find(([r]) => r.test(plain)); if (!word || idea && ['lista', 'ndryshore', 'koment'].includes(idea[1])) word = idea?.[1] ?? word;
      word ??= [...tokens].reverse().map(known).find(Boolean);
      if (!word) return only('which');
      if (lessons[word]) return { text: lessons[word][i], code: lessons[word][2], topic: 'shpjego' };
      const c = W.commands[word], code = samples[word]; if (!c) return only('which');
      const line = code?.split('\n').map((l, k) => [B.norm(l).includes(B.norm(word)), k + 1]).find(x => x[0])?.[1];
      return { text: `${word}: ${W.fill(c[1 + i], (/\(([^()]*)\)/.exec(code?.split('\n')[line - 1] ?? '')?.[1] ?? '').split(/,\s*/))}`, code, topic: 'shpjego' };
    }
    if (best.chance < .38) { const near = ranked.filter(r => R[r.topic]).slice(0, 3); return { text: say.unsure[i], choices: near.map(r => R[r.topic].t[i]), topic: 'unsure' }; }
    if (say[best.topic]) return only(best.topic);
    if (best.topic === 'tjeter') return only('other');
    const out = result(best.topic, details(question, best.topic), i);
    return works(out.code) ? out : only('other');
  }
  return { answer, repair, works, write };
})();
if (typeof module !== 'undefined') module.exports = Helper;
