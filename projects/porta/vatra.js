// Vatra: the operating system. It is written in low-level Fillo, in the four files next to this one. This file adds its tables,
// and low.js turns everything into Porta's machine code
(function (root) {
const OPS = ['o_mbaro', 'o_rreshti', 'o_numer', 'o_tekst', 'o_po_jo', 'o_asgje', 'o_hidh', 'o_lexo', 'o_lexo_p', 'o_shkruaj', 'o_shkruaj_p', 'o_liste', 'o_madhesia', 'o_formati', 'o_gjeja', 'o_ndrysho', 'o_dy', 'o_jo', 'o_duhet_numer', 'o_duhet_liste', 'o_brenda', 'o_kerce', 'o_kerce_jo', 'o_mbaj_jo', 'o_mbaj_po', 'o_thirr', 'o_kthe', 'o_komande'];
const COMMANDS = ['printo', 'pyet', 'numer', 'tekst', 'rangu', 'gjatesia', 'shto', 'hiq', 'rastesi', 'rrumbullako', 'rrenje', 'sin', 'cos', 'prit', 'koha', 'shtypur', 'ec', 'djathtas', 'majtas', 'shko', 'ngri', 'ul', 'ngjyra', 'trashesia', 'rreth', 'drejtkendesh', 'vije', 'etikete', 'pastro'];
const five = c => { const n = parseInt(c.replace(/^[#x]/, ''), 16); return n >> 19 << 11 | (n >> 10 & 63) << 5 | n >> 3 & 31; }; // a colour in 16 bits
const ICON_COLOURS = ['1D1A1E', 'FFFFFF', 'E0303F', '2F6FED', '23A566', 'F7B92E', 'F0771C', '7C4DDB', 'F28BB3', '8A5A3C', '8B8F9C', '8FD0F2', '1E2A44', 'E9E4DA', '0E8F9C', '8C1D2F'];
const COLOURS = ['1D1A1E', 'FFFFFF', 'C4242F', '2456B8', '2F8A55', 'F2B632', 'EC7A1C', '7B3FA0', 'EE86A8', '80523A', '8A8D93', '9CCDEB'], ACCENTS = ['E0303F', '2F6FED', '1C9A5E', '7C4DDB', 'D97706', '0E8F9C'];
const COLOUR_NAMES = ['zi', 'bardhe', 'kuqe', 'blu', 'gjelber', 'verdhe', 'portokalli', 'vjollce', 'roze', 'kafe', 'gri', 'qiell'];
const ERRORS = ['', 'Duhet një numër', 'Duhet një listë', 'Pjesëtim me zero', 'Ky numër nuk është në listë', 'Ky tekst nuk është numër', 'Teksti dhe numri nuk mblidhen', 'Emër pa vlerë', 'Nuk e njoh ngjyrën', 'Funksioni thërret veten pa pushim', 'Kujtesa u mbush', 'Numri është shumë i madh', 'Nuk krahasoj tekst me numër', 'Kjo fuqi nuk llogaritet',
  'Mungojnë dy pikat :', 'Shtyje rreshtin poshtë djathtas', 'Hapësirat në fillim s\'janë mirë', 'Nuk e njoh komandën', 'Teksti nuk mbyllet', 'Nuk e kuptoj një shenjë', 'Këtu mungon diçka', 'Nuk e prisja këtë këtu', 'Numër i gabuar vlerash', 'Kjo fjalë i përket gjuhës', 'Mungon një kllapë ose shenjë', 'Programi është shumë i gjatë', 'Ky rresht nuk bën asgjë', 'kthe: vetëm brenda funksionit', 'Vetëm brenda një përsëritjeje'];
const KEYWORDS = ['ose', 'dhe', 'jo', 'ne', 'nese', 'perndryshe', 'perserit', 'here', 'perderisa', 'per', 'funksioni', 'kthe', 'ndalo', 'vazhdo', 'kalo', 'vertete', 'gabuar', 'asgje'];
const encode = c => ({ 'ë': 128, 'ç': 129, 'Ë': 130, 'Ç': 131, '“': 34, '”': 34, '„': 34, '’': 39, '–': 45, '√': 132, 'π': 133, '×': 134, '÷': 135, '−': 136, '°': 137, '²': 138, '•': 139, '…': 140, '³': 141 }[c] ?? (c.charCodeAt(0) < 127 ? c.charCodeAt(0) : 63));
const decode = k => ({ 128: 'ë', 129: 'ç', 130: 'Ë', 131: 'Ç', 132: '√', 133: 'π', 134: '×', 135: '÷', 136: '−', 137: '°', 138: '²', 139: '•', 140: '…', 141: '³' }[k] ?? String.fromCharCode(k));

const DEVICES = { ORA: 0xFF02, RASTI: 0xFF03, TASTI: 0xFF04, SHTYPUR: 0xFF05, MIU_X: 0xFF06, MIU_Y: 0xFF07, MIU_B: 0xFF08, TREGO: 0xFF09, REGJISTRI: 0xFF0A, MINUTAT: 0xFF0B, SHKRONJA_S: 0xFF0C, HAPE: 0xFF0D, DISKU_P: 0xFF0E, DISKU_A: 0xFF0F, DISKU: 0xFF10, RROTA: 0xFF11, DITA: 0xFF12 };
// The places of the graphics unit
['X', 'Y', 'W', 'H', 'C', 'R', 'A', 'TE', 'NGA', 'N', 'SY', 'SW', 'SH', 'C2', 'PER', 'FONT', 'POR'].forEach((n, i) => { DEVICES['G_' + n] = 0xFF20 + i; });
const THEMES = { xCEL_SF: 'FBF9F6', xCEL_FU: 'FFFFFF', xCEL_TI: 'EDE8E1', xCEL_TE: '221E28', xCEL_ZB: '79727F', xCEL_VI: 'D9D2C9', xERR_SF: '1F1C25', xERR_FU: '2A2632', xERR_TI: '2C2834', xERR_TE: 'F2EDF5', xERR_ZB: '9C94A8', xERR_VI: '423C4D', xFFF_ZI: '17131D', xGABIM: '4A1020', C_VERDHE: 'F7B92E', C_QIELL: '8FD0F2', C_KUQE: 'D7263D', C_BLU: '3B78F0', C_GJELBER: '1F9D61', C_PORTOKALLI: 'D9730D', C_ZI: '1D1A1E' };
const node = typeof module === 'object', Language = node ? require('../fillo/fillo.js') : Fillo, compileLow = node ? require('./low.js').compileLow : window.compileLow;
if (node) for (const part of ['numbers', 'core', 'desk', 'apps']) Object.assign(root, require(`./vatra-${part}.js`));
const { threeWords, numberTables } = root;

// Puts the system together: the program, its letters and its tables
function buildVatra(start = 50) {
  const texts = [...KEYWORDS, ...COMMANDS, ...COLOUR_NAMES], W = Language.commands || (node ? require('../fillo/words.js') : Words).commands, spec = Object.values(W).map(c => c[0].split(' ').filter(Boolean));
  const list = a => `[${a.join(', ')}]`;
  const words = a => list(a.map(n => `"${n}"`)), own = Object.values(NATIVE), at = (n, f) => list([0, ...own.map(a => a[f])]);
  const extra = `
OPS = ${list(OPS.map(f => `vend(${f})`))}
KOM = ${list(COMMANDS.map(f => `vend(k_${f})`))}
NGJYRAT = ${words(COLOUR_NAMES)}
NGJYRAT_F = ${list(COLOURS.map(five))}
NGJYRAT_I = ${list(ICON_COLOURS.map(five))}
THEKSET = ${list(ACCENTS.map(five))}
GABIMET = ${words(ERRORS)}
FJALET = ${words(texts)}
MIN_V = ${list(spec.map(a => a.filter(x => !x.endsWith('?')).length))}
MAX_V = ${list(spec.map(a => a.some(x => x.endsWith('+')) ? 99 : a.length))}
YLLI = ${list(packIcon(STAR))}
${own.map((a, i) => `IK_${i + 1} = ${list(packIcon(a.icon))}`).join('\n')}
IKONAT = [0, ${own.map((_, i) => 'IK_' + (i + 1)).join(', ')}]
TITUJT = ${words(['', ...own.map(a => a.title)])}
GJERE_V = ${at('', 'w')}
LARTE_V = ${at('', 'h')}
A_VIZATO = [0, ${own.map(a => `vend(v_${a.id})`).join(', ')}]
A_SHTYP = [0, ${own.map(a => `vend(sh_${a.id})`).join(', ')}]
A_TASTI = [0, ${own.map(a => `vend(${a.keys ? 't_' + a.id : 'asgje_t'})`).join(', ')}]
GJERESITE = ${list(SCREENS.map(s => s[0]))}
LARTESITE = ${list(SCREENS.map(s => s[1]))}
MUAJT = ${words(['', 'janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'])}
SIN_T = ${list(Array.from({ length: 91 }, (_, d) => Math.round(Math.sin(d * Math.PI / 180) * 255)))}
FLAKA_N = ${list(['E0303F', 'F0771C', 'FFD45C'].map(five))}
FLAKA_R = [32, 22, 12]
FLAKA_L = [96, 62, 32]
QILIM_N = ${list(['C4242F', '1E2A44', 'E9E4DA', '2F6B4F'].map(five))}
KA_TASTE = ${words(['sin', 'cos', 'tan', 'ln', 'log', '√', 'asin', 'acos', 'atan', 'exp', '^', '%', '7', '8', '9', '÷', 'Fshi', 'C', '4', '5', '6', '×', '(', ')', '1', '2', '3', '−', 'π', 'e', '0', '.', 'Ans', '+', '!', '='])}
KA_EMRA = ${words(['x', 'e', 'pi', 'ans', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'exp', 'abs', 'rrenje', 'sqrt', 'floor'])}
GR_N = ${list(['2F6FED', 'E0303F', '1C9A5E'].map(five))}
GR_E = ${words(['f(x) =', 'g(x) =', 'h(x) ='])}
GJENDJET = ${words(['', 'Punon', 'Pret', 'Të pyet diçka', 'Mbaroi', 'U ndal nga një gabim', 'Pjesë e Vatrës'])}
SFOND_E = ${words(['Alpet', 'Joni', 'Nata', 'Qilimi'])}
RRETH_V = ${words(['Shkruar në Fillo, nga i pari rresht te i fundit.', 'Punon mbi Portën, një procesor prej portash NAND.', 'Kujtesa: 65536 fjalë me nga 16 shifra dyshe.'])}
VI_TR = [24, 64, 144]
N_60 = ${list(threeWords(60))}
N_100 = ${list(threeWords(100))}
N_48 = ${list(threeWords(48))}
N_MILION = ${list(threeWords(1e6))}
N_2G = ${list(threeWords(2.5))}
${numberTables()}
`;
  const source = [root.VATRA_NUMBERS, root.VATRA_CORE, root.VATRA_DESK, root.VATRA_APPS].join('\n') + extra, colours = {}; for (const [c] of source.matchAll(/\bx[0-9A-F]{6}\b/g)) colours[c] = five(c); for (const k in THEMES) colours[k] = five(THEMES[k]);
  const system = compileLow(source, { ...DEVICES, ...colours, NISJA: start }, encode);
  if (system.end > KEY) throw Error(`Vatra does not fit: ${system.end - KEY} words too many`);
  const image = new Uint16Array(65536); image.set(system.words); return { words: image, system, free: KEY - system.end };
}
const KEY = 0xFF00, SCREENS = [[640, 400], [960, 600], [1280, 800]];
// An icon is two colours for its tile, then up to seven shapes on a grid of 32 by 32:
// o colour x y radius,  r colour x y width height corner,  l colour x y x y thickness
const STAR = '7 8; l 1 16 6 22 25 3; l 1 22 25 6 13 3; l 1 6 13 26 13 3; l 1 26 13 10 25 3; l 1 10 25 16 6 3; o 1 16 16 5';
const NATIVE = [
  { id: 'skedaret', title: 'Skedarët', w: 520, h: 400, keys: 1, icon: '5 6; r 13 7 8 9 6 2; r 1 6 11 20 14 2; l 13 9 21 15 21 2' },
  { id: 'shkruesi', title: 'Shkruesi', w: 600, h: 430, keys: 1, icon: '3 12; r 1 8 5 15 21 2; l 10 11 10 20 10 2; l 10 11 14 20 14 2; l 10 11 18 16 18 2; l 5 25 14 18 23 4; o 0 17 25 1' },
  { id: 'llogarit', title: 'Llogaritësi', w: 400, h: 470, keys: 1, icon: '10 12; r 11 7 6 18 6 1; r 1 7 15 5 4 1; r 1 13 15 5 4 1; r 6 20 15 5 10 1; r 1 7 21 5 4 1; r 1 13 21 5 4 1' },
  { id: 'monitori', title: 'Monitori', w: 440, h: 420, icon: '14 12; l 1 5 17 11 17 2; l 1 11 17 14 8 2; l 1 14 8 19 25 2; l 1 19 25 22 17 2; l 1 22 17 27 17 2' },
  { id: 'cilesimet', title: 'Cilësimet', w: 520, h: 370, icon: '10 0; l 1 7 10 25 10 2; o 5 20 10 3; l 1 7 16 25 16 2; o 11 12 16 3; l 1 7 22 25 22 2; o 8 18 22 3' },
  { id: 'vizato', title: 'Vizato', w: 560, h: 400, icon: '8 7; l 1 24 7 15 18 4; o 5 12 21 4; l 5 11 23 6 26 3; o 2 8 8 2; o 3 14 7 2; o 4 7 14 2' },
];
function packIcon(icon) {
  const [tile, ...shapes] = icon.split(';').map(s => s.trim().split(/\s+/)), out = [+tile[0] | tile[1] << 4]; if (shapes.length > 7) throw Error('too many shapes');
  for (const [kind, colour, ...n] of shapes) { const [x, y, a, b = 0, c = 0] = n.map(Number); if (n.some(v => v < 0 || v > 31)) throw Error(icon); out.push(' orl'.indexOf(kind) << 14 | colour << 10 | x << 5 | y, a << 10 | b << 5 | c); }
  while (out.length < 16) out.push(0); return out;
}
const encodeText = t => [...t.replaceAll('\r', '').replaceAll('\t', '    ')].map(c => c === '\n' ? 10 : encode(c));

// A disk of 256 parts with 256 words each. The first three parts list the files, and every file has eight parts
function writeFile(disk, i, app, mine = false) {
  const text = encodeText(app.source), title = [...app.title].slice(0, 13).map(encode), e = i * 32; if (text.length > 2040) throw Error('Programi është shumë i gjatë');
  const slot = disk[e] ? disk[e] >> 2 : i; disk.fill(0, e, e + 32); disk.set([1 | (mine ? 2 : 0) | slot << 2, text.length, 1 << 13 | title.length, ...title], e); disk.set(packIcon(app.icon), e + 16); disk.set(text, (4 + slot * 8) * 256);
}
function makeDisk(apps, mine = [], choices = [0, 0, 0, 1]) { const disk = new Uint16Array(65536); disk.set([77, ...choices], 768); apps.forEach((a, i) => writeFile(disk, i, a)); mine.forEach((a, i) => writeFile(disk, apps.length + i, a, true)); return disk; }

// The browser's own translation of a program. Vatra has its own compiler now, so this is only used to test it
function toBytes(source, base) {
  const { code, functions, globals } = Language.compile(source), names = new Map(), out = [], places = [], fix = [], texts = new Map(), pool = [];
  const slot = (map, key) => { if (!map.has(key)) map.set(key, map.size * 3); return map.get(key); };
  const starts = [...functions.values()].sort((a, b) => a.start - b.start), locals = new Map(starts.map(f => [f, new Map(f.params.map((p, i) => [p.key, i * 3]))]));
  const owner = i => { let f = null; for (const s of starts) if (i >= s.start) f = s; return f; };
  const num = threeWords;
  const BIN = ['+', '-', '*', '/', '%', '//', '**', '==', '!=', '<', '>', '<=', '>=', 'ne'], op = n => OPS.indexOf('o_' + n), norm = w => w.toLowerCase().replaceAll('ë', 'e').replaceAll('ç', 'c');
  const known = new Set(code.filter(c => c.op.startsWith('store')).map(c => c.a)); starts.forEach(f => f.params.forEach(p => known.add(p.key)));
  let draws = 0, prints = 0;
  const string = s => { fix.push([out.length, 'text', s]); out.push(0); };
  code.forEach((c, i) => {
    places[i] = out.length; const f = owner(i), jump = n => { out.push(op(n)); fix.push([out.length, 'jump', c.a]); out.push(0); };
    switch (c.op) {
      case 'finish': out.push(op('mbaro')); break; case 'line': out.push(op('rreshti'), c.a); break;
      case 'push': if (typeof c.a === 'number') out.push(op('numer'), ...num(c.a)); else if (typeof c.a === 'string') { out.push(op('tekst')); string(c.a); } else if (c.a == null) out.push(op('asgje')); else out.push(op('po_jo'), +c.a); break;
      case 'pop': out.push(op('hidh')); break;
      case 'load': case 'loadGlobal': if (!known.has(c.a) && COLOUR_NAMES.includes(c.a)) { out.push(op('tekst')); string(c.a); break; } out.push(c.op === 'load' && f ? op('lexo') : op('lexo_p'), slot(c.op === 'load' && f ? locals.get(f) : names, c.a)); break;
      case 'store': case 'storeGlobal': out.push(c.op === 'store' && f ? op('shkruaj') : op('shkruaj_p'), slot(c.op === 'store' && f ? locals.get(f) : names, c.a)); break;
      case 'list': out.push(op('liste'), c.a); break; case 'size': out.push(op('madhesia')); break; case 'format': out.push(op('formati'), c.a); break;
      case 'index': out.push(op('gjeja')); break; case 'setIndex': out.push(op('ndrysho')); break; case 'binary': out.push(op('dy'), BIN.indexOf(c.a)); break; case 'not': out.push(op('jo')); break;
      case 'needNumber': out.push(op('duhet_numer')); break; case 'needList': out.push(op('duhet_liste')); break; case 'inRange': out.push(op('brenda')); break;
      case 'jump': jump('kerce'); break; case 'jumpFalse': jump('kerce_jo'); break; case 'jumpFalseKeep': jump('mbaj_jo'); break; case 'jumpTrueKeep': jump('mbaj_po'); break;
      case 'call': { const g = functions.get(c.a); out.push(op('thirr')); fix.push([out.length, 'jump', g.start]); out.push(0, c.b.count * 3); fix.push([out.length, 'size', g]); out.push(0); break; }
      case 'return': out.push(op('kthe')); break;
      case 'command': { const k = COMMANDS.indexOf(norm(c.a)); if (k > 15) draws = 1; if (k < 2) prints = 2; out.push(op('komande'), k, c.b.count); break; }
      default: throw Error(c.op);
    }
  });
  const start = base + 2;
  for (const [at, kind, x] of fix) {
    if (kind === 'jump') out[at] = start + places[x]; else if (kind === 'size') out[at] = locals.get(x).size * 3;
    else { if (!texts.has(x)) { texts.set(x, pool.length); const s = [...x].map(encode); pool.push(1 << 13 | s.length, ...s, ...(s.length ? [] : [0])); } out[at] = start + out.length + texts.get(x); }
  }
  return [names.size, draws | prints, ...out, ...pool];
}
Object.assign(root, { buildVatra, makeDisk, writeFile, toBytes, SCREENS, DEVICES, encodeLetter: encode, decodeLetter: decode });
})(typeof module === 'object' ? module.exports : window);
