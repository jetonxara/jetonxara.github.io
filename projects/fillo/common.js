/* Texts in both languages, and small tools that every page uses */
const $ = id => document.getElementById(id);
const TEXT = {
  concept: ['Projekt konceptual nga Jeton Xara', 'Concept project by Jeton Xara'], back: ['Kthehu te portofoli', 'Back to portfolio'],
  tagline: ['Mëso të programosh në shqip, dhe pastaj në Python.', 'Learn to program in Albanian first, then in Python.'],
  run: ['Nise', 'Run'], stop: ['Ndalo', 'Stop'], step: ['Hap pas hapi', 'Step by step'], speed: ['Shpejtësia', 'Speed'], slow: ['Ngadalë', 'Slow'], normal: ['Normale', 'Normal'], fast: ['Shpejt', 'Fast'],
  tidy: ['Rregulloje', 'Tidy up'], python: ['Shiko në Python', 'See it in Python'], pythonText: ['I njëjti program në Python, gjuha që përdorin programuesit në gjithë botën. Vetëm fjalët ndryshojnë.', 'The same program in Python, a language used by programmers all over the world. Only the words change.'], copy: ['Kopjo kodin', 'Copy the code'], copied: ['U kopjua', 'Copied'], close: ['Mbylle', 'Close'], share: ['Kopjo lidhjen', 'Copy link'], shared: ['Lidhja u kopjua. Dërgoja kujt të duash.', 'Link copied. Send it to anyone you like.'], shareFail: ['Kopjoje adresën nga shfletuesi.', 'Copy the address from your browser.'],
  all: ['Të gjitha mësimet', 'All lessons'], examples: ['Shembuj për të luajtur', 'Examples to play with'], next: ['Mësimi tjetër', 'Next lesson'], begin: ['Fillo mësimin e parë', 'Start the first lesson'], done: ['Bravo! Ia dole.', 'Well done! You did it.'], again: ['Fillo këtë mësim nga e para', 'Start this lesson again'],
  line: ['Rreshti', 'Line'], answer: ['Përgjigju', 'Answer'], memory: ['Çfarë mban mend programi', 'What the program remembers'], nothing: ['Asgjë ende', 'Nothing yet'], finished: ['Programi mbaroi.', 'The program has finished.'],
  welcome: ['Kliko mbi një rresht dhe do të shpjegohet këtu me fjalë të thjeshta.', 'Click on any line and it will be explained here in simple words.'],
  exampleText: ['Lexoje, nise dhe ndrysho çfarë të duash. Nuk mund të prishësh asgjë.', 'Read it, run it and change whatever you like. You can\'t break anything.'], exampleTask: ['Provo të ndryshosh një numër ose një ngjyrë dhe nise përsëri.', 'Try changing a number or a colour (kuqe, blu, gjelbër, verdhë) and run it again.'],
  program: ['Programo', 'Program'], guide: ['Guida', 'Guide'], lessonsTab: ['Mësime', 'Lessons'], helperTab: ['Pyet ndihmësin', 'Ask the helper'],
  helperIntro: ['Më thuaj çfarë do të bësh dhe unë ta shkruaj programin. Mund të të shpjegoj edhe komandat, ose të gjej gabimin në kodin tënd.', 'Tell me what you want to make and I will write the program. I can also explain commands or find the mistake in your code.'],
  helperPlace: ['p.sh. vizato një shtëpi blu', 'e.g. draw a blue house'], ask: ['Pyet', 'Ask'], use: ['Vendose dhe nise', 'Use it and run'], undo: ['Kthe kodin tim', 'Bring my code back'], loading: ['Po zgjohem...', 'Waking up...'], helperFail: ['Ndihmësi nuk u hap. Kontrollo internetin dhe provo përsëri.', 'The helper could not open. Check your internet connection and try again.'], you: ['Ti', 'You'], helper: ['Ndihmësi', 'Helper'],
  code: ['Programi yt', 'Your program'], stage: ['Vizatimi i programit', 'Drawing made by the program'],
  book: ['Të gjitha fjalët', 'Every word'], bookText: ['Mund t\'i shkruash edhe pa ë dhe ç: "perserit" punon njësoj si "përsërit".', 'You can type them without ë and ç: "perserit" works the same as "përsërit".'],
  inside: ['Një gjuhë e vërtetë, e ndërtuar nga zeroja', 'A real language, built from zero'],
  inside1: ['Fillo ndjek rregullat e Python-it, por nuk e përdor atë. Ai e lexon tekstin, ndërton një pemë, e kthen në udhëzime të vogla dhe i kryen me makinën e vet virtuale. Prandaj mund të ndalet në çdo rresht, ta shpjegojë dhe të tregojë çfarë mban mend.', 'Fillo follows the rules of Python, but does not use it. It reads the text, builds a tree, compiles it to small instructions and runs them on its own virtual machine. That is why it can stop at any line, explain it and show what it remembers.'],
  inside2: ['Kur gabon, ai të thotë ku dhe pse, dhe shpesh e merr me mend çfarë deshe të shkruaje. Testet automatike e nisin të njëjtin program në Fillo dhe në Python, dhe rezultati duhet të jetë i njëjtë.', 'When you make a mistake, it says where and why, and often guesses what you meant. Automatic tests run the same program in Fillo and in Python, and the results must match.'],
  source: ['Shiko kodin e gjuhës', 'See the code of the language'], tests: ['testet', 'the tests']
};
const memory = { get(k) { try { return localStorage.getItem('fillo-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('fillo-' + k, v); } catch {} } };
let lang = memory.get('lang') || (navigator.language.startsWith('sq') ? 'sq' : 'en');
const t = key => TEXT[key][lang === 'en' ? 1 : 0], pick = pair => pair[lang === 'en' ? 1 : 0];

/* ---------- Shared by both pages ---------- */
const safe = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// Colours the words of a program
const colourCode = source => source.replace(/([fF]?"[^"\n]*"?|[fF]?'[^'\n]*'?)|(#.*)|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}\p{M}_]*)|([^])/gu, (all, s, r, n, w) => {
  const k = w && Words.norm(w), cls = s ? 's' : r ? 'r' : n ? 'n' : w ? (Words.keywordKeys.has(k) ? 'k' : Words.commandKeys.has(k) ? 'c' : '') : '';
  return cls ? `<span class="${cls}">${safe(all)}</span>` : safe(all);
});
// A program travels inside the address, after #kod=
const toAddress = text => { let s = ''; new TextEncoder().encode(text).forEach(b => s += String.fromCharCode(b)); return '#kod=' + btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); };
function fromAddress(hash) { const m = /^#kod=([\w-]+)$/.exec(hash); if (!m) return null; try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(m[1].replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))); } catch { return null; } }
function drawTexts() {
  document.documentElement.lang = lang; memory.set('lang', lang);
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
}
function onLanguage(redraw) { document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { lang = b.dataset.lang; redraw(); }); }

// The woven band under the title: one small motif, repeated
(() => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 30; c.height = 10;
  for (let x = 0; x < 30; x++) for (let y = 0; y < 10; y++) {
    const d = Math.abs(x - 14.5) + Math.abs(y - 4.5) * 1.6, edge = y === 0 || y === 9;
    g.fillStyle = edge ? (x % 2 ? '#1D1A1E' : '#A31D2B') : d < 2 ? '#fff' : d < 4.5 ? '#A31D2B' : d < 7 ? '#F2B632' : d < 9.5 ? '#203A6B' : d < 11.5 ? '#1D1A1E' : Math.min(x, 29 - x) + Math.abs(y - 4.5) < 3.2 ? '#fff' : '#A31D2B'; g.fillRect(x, y, 1, 1);
  }
  $('weave').style.backgroundImage = `url(${c.toDataURL()})`;
})();
