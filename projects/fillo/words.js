/* Every word the language knows, with its explanation in Albanian (sq) and English (en).
   {0}, {1}... are replaced by what the person wrote. */
const Words = (() => {
  // name: [arguments, sq, en]   n = number, l = list, * = anything, ? = may be left out, + = one or more
  const commands = {
    'printo': ['*+', 'Shfaq {*} në ekran.', 'Show {*} on the screen.'],
    'pyet': ['*', 'Bëj pyetjen {0} dhe prit përgjigjen.', 'Ask {0} and wait for the answer.'],
    'numër': ['*', 'Ktheje {0} në numër.', 'Turn {0} into a number.'],
    'tekst': ['*', 'Ktheje {0} në tekst.', 'Turn {0} into text.'],
    'rangu': ['n n? n?', 'Numrat me radhë: {*}.', 'Numbers in order: {*}.'],
    'gjatësia': ['*', 'Sa gjëra ka në {0}.', 'How many things are in {0}.'],
    'shto': ['l *', 'Shto {1} në fund të listës {0}.', 'Add {1} to the end of the list {0}.'],
    'hiq': ['l n', 'Hiq nga lista {0} gjënë me numër {1}.', 'Remove item number {1} from the list {0}.'],
    'rastësi': ['n n', 'Një numër i rastit nga {0} deri në {1}.', 'A random number from {0} to {1}.'],
    'rrumbullako': ['n', 'Rrumbullako {0}.', 'Round {0}.'],
    'rrënjë': ['n', 'Rrënja katrore e {0}.', 'The square root of {0}.'],
    'sin': ['n', 'Sinusi i {0} gradëve.', 'The sine of {0} degrees.'],
    'cos': ['n', 'Kosinusi i {0} gradëve.', 'The cosine of {0} degrees.'],
    'prit': ['n', 'Prit {0} sekonda.', 'Wait {0} seconds.'],
    'koha': ['', 'Sa sekonda kanë kaluar që nga fillimi.', 'Seconds since the program started.'],
    'shtypur': ['*', 'A po shtypet tasti {0}?', 'Is the key {0} pressed?'],
    'ec': ['n', 'Breshka ecën {0} hapa përpara dhe lë vijë.', 'The turtle walks {0} steps forward and leaves a line.'],
    'djathtas': ['n', 'Breshka kthehet {0} gradë djathtas.', 'The turtle turns {0} degrees to the right.'],
    'majtas': ['n', 'Breshka kthehet {0} gradë majtas.', 'The turtle turns {0} degrees to the left.'],
    'shko': ['n n', 'Breshka shkon te pika {0}, {1} pa lënë vijë.', 'The turtle jumps to {0}, {1} without a line.'],
    'ngri': ['', 'Ngri lapsin: breshka nuk lë më vijë.', 'Lift the pen: the turtle stops leaving a line.'],
    'ul': ['', 'Ul lapsin: breshka lë përsëri vijë.', 'Put the pen down: the turtle leaves a line again.'],
    'ngjyra': ['*', 'Vizato me ngjyrën {0}.', 'Draw with the colour {0}.'],
    'trashësia': ['n', 'Bëje vijën {0} të trashë.', 'Make the line {0} thick.'],
    'rreth': ['n n n', 'Vizato një rreth te {0}, {1} me rreze {2}.', 'Draw a circle at {0}, {1} with radius {2}.'],
    'drejtkëndësh': ['n n n n', 'Vizato një drejtkëndësh me qendër {0}, {1}, i gjerë {2} dhe i lartë {3}.', 'Draw a rectangle centred on {0}, {1}, {2} wide and {3} high.'],
    'vijë': ['n n n n', 'Vizato një vijë nga {0}, {1} te {2}, {3}.', 'Draw a line from {0}, {1} to {2}, {3}.'],
    'etiketë': ['* n n n?', 'Shkruaj {0} mbi vizatim te {1}, {2}.', 'Write {0} on the drawing at {1}, {2}.'],
    'pastro': ['*?', 'Fshi vizatimin.', 'Clear the drawing.']
  };
  const keywords = {
    'nëse': 'if', 'përndryshe': 'else', 'përsërit': 'repeat', 'herë': 'times', 'përderisa': 'while', 'për': 'for', 'në': 'in',
    'funksioni': 'def', 'kthe': 'return', 'ndalo': 'break', 'vazhdo': 'continue', 'kalo': 'pass', 'dhe': 'and', 'ose': 'or', 'jo': 'not',
    'Vërtetë': 'True', 'Gabuar': 'False', 'Asgjë': 'None'
  };
  // Words people may try first: from Python, or other ways to say it in Albanian
  const instead = {
    print: 'printo', shkruaj: 'printo', shfaq: 'printo', input: 'pyet', def: 'funksioni', funksion: 'funksioni', function: 'funksioni', if: 'nëse', else: 'përndryshe', elif: 'përndryshe nëse',
    for: 'për', while: 'përderisa', return: 'kthe', break: 'ndalo', continue: 'vazhdo', pass: 'kalo', range: 'rangu', len: 'gjatësia', append: 'shto', pop: 'hiq', int: 'numër', float: 'numër', str: 'tekst',
    and: 'dhe', or: 'ose', not: 'jo', in: 'në', true: 'Vërtetë', false: 'Gabuar', none: 'Asgjë', sleep: 'prit', forward: 'ec', right: 'djathtas', left: 'majtas', repeat: 'përsërit'
  };
  const colours = { kuqe: '#C4242F', zi: '#1D1A1E', 'bardhë': '#FFFFFF', blu: '#2456B8', 'gjelbër': '#2F8A55', 'verdhë': '#F2B632', portokalli: '#EC7A1C', 'vjollcë': '#7B3FA0', 'rozë': '#EE86A8', kafe: '#80523A', gri: '#8A8D93', qiell: '#9CCDEB' };

  // What went wrong, said kindly
  const errors = {
    needColon: ['Në fund të këtij rreshti duhen dy pika :', 'This line needs a colon : at the end.'],
    needBlock: ['Rreshti poshtë duhet shtyrë djathtas me 4 hapësira, që të duket se është brenda.', 'The line below must be moved right by 4 spaces, to show that it is inside.'],
    extraIndent: ['Ky rresht është shtyrë djathtas pa arsye. Fshi hapësirat në fillim.', 'This line is moved right for no reason. Delete the spaces at the start.'],
    badIndent: ['Ky rresht nuk rreshtohet me asnjë nga ata sipër. Kontrollo hapësirat në fillim.', 'This line does not line up with any line above it. Check the spaces at the start.'],
    elseAlone: ['"përndryshe" ka nevojë për një "nëse" para vetes.', '"përndryshe" needs a "nëse" before it.'],
    doubleEquals: ['Për të krahasuar përdoren dy barazime: ==', 'To compare, use two equals signs: =='],
    joinText: ['Teksti dhe numri nuk mblidhen me +. Provo me presje: printo("a", 5), ose tekst(5).', 'Text and numbers can\'t be joined with +. Try a comma: printo("a", 5), or tekst(5).'],
    notNumberText: ['Nuk mund ta kthej {0} në numër.', 'I can\'t turn {0} into a number.'],
    compareText: ['Nuk mund të krahasoj {0} me {1}. Nëse vjen nga pyet, përdor numër(pyet(...)).', 'I can\'t compare {0} with {1}. If it comes from pyet, use numër(pyet(...)).'],
    unknownCommand: ['Nuk e njoh komandën "{0}".', 'I don\'t know the command "{0}".'],
    unknownName: ['Nuk e di çfarë është "{0}". Nëse është tekst, vendose në thonjëza: "{0}".', 'I don\'t know what "{0}" is. If it is text, put it in quotes: "{0}".'],
    didYouMean: ['Mos deshe të shkruash "{0}"?', 'Did you mean "{0}"?'],
    openText: ['Teksti nuk mbyllet. Shto thonjëza " në fund.', 'The text is not closed. Add a quote " at the end.'],
    badCharacter: ['Nuk e kuptoj shenjën {0}.', 'I don\'t understand the character {0}.'],
    needValue: ['Këtu mungon diçka: një numër, një tekst ose një emër.', 'Something is missing here: a number, a text or a name.'],
    unexpected: ['Nuk e prisja "{0}" këtu.', 'I did not expect "{0}" here.'],
    needWord: ['Këtu duhet fjala "{0}".', 'The word "{0}" is needed here.'],
    needSymbol: ['Këtu mungon {0}', 'A {0} is missing here'],
    notCommand: ['Ky rresht llogarit diçka, por nuk bën asgjë me të. Provo: printo({0})', 'This line works something out but does nothing with it. Try: printo({0})'],
    reserved: ['"{0}" është fjalë e gjuhës. Zgjidh një emër tjetër.', '"{0}" is a word of the language. Choose another name.'],
    argCount: ['"{0}" ka nevojë për {1} vlera, por mori {2}.', '"{0}" needs {1} values but got {2}.'],
    needNumber: ['Këtu duhet një numër, por mora {0}.', 'A number is needed here, but I got {0}.'],
    needList: ['Këtu duhet një listë, por mora {0}.', 'A list is needed here, but I got {0}.'],
    divideZero: ['Nuk mund të pjesëtohet me zero.', 'You can\'t divide by zero.'],
    outOfList: ['Lista ka {1} gjëra dhe numërimi fillon nga 0. Numri {0} nuk ekziston.', 'The list has {1} items and counting starts at 0. Number {0} does not exist.'],
    badColour: ['Nuk e njoh ngjyrën {0}. Provo: kuqe, blu, gjelbër, verdhë.', 'I don\'t know the colour {0}. Try: kuqe, blu, gjelbër, verdhë.'],
    tooDeep: ['Funksioni thërret veten pa pushim. Duhet një "nëse" që e ndalon.', 'The function keeps calling itself. It needs a "nëse" that stops it.'],
    returnOutside: ['"kthe" përdoret vetëm brenda një funksioni.', '"kthe" only works inside a function.'],
    stopOutside: ['"{0}" përdoret vetëm brenda një përsëritjeje.', '"{0}" only works inside a loop.']
  };
  const norm = w => w.toLowerCase().normalize('NFC').replaceAll('ë', 'e').replaceAll('ç', 'c');
  const fill = (text, args) => text.replace(/{(\d|\*)}/g, (_, i) => i === '*' ? args.join(', ') : args[i] ?? '');
  const byKey = o => new Map(Object.keys(o).map(w => [norm(w), w]));
  return { commands, keywords, instead, colours, errors, norm, fill, commandKeys: byKey(commands), keywordKeys: byKey(keywords), colourKeys: byKey(colours) };
})();
if (typeof module !== 'undefined') module.exports = Words;
