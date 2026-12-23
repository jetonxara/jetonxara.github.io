/* The guide: every word in tables. A row is
   [Fillo, Python, explanation sq, explanation en, a program to try] */
const GUIDE = [
  { id: 'bazat', title: ['Bazat', 'The basics'], rows: [
    ['printo("Tung")', 'print("Tung")', 'Shfaq tekst ose numra në ekran.', 'Show text or numbers on the screen.', 'printo("Tung!")\nprinto("Unë jam", 21, "vjeç")'],
    ['pyet("Si quhesh?")', 'input("Si quhesh?")', 'Bën një pyetje dhe pret përgjigjen. Përgjigjja është tekst.', 'Ask a question and wait for the answer. The answer is text.', 'emri = pyet("Si quhesh?")\nprinto("Tung", emri)'],
    ['x = 5', 'x = 5', 'Mban mend një vlerë me një emër.', 'Remember a value under a name.', 'x = 5\nprinto(x)\nx = x + 1\nprinto(x)'],
    ['x += 1', 'x += 1', 'Rrit vlerën. Po kështu punojnë -=, *= dhe /=.', 'Increase the value. -=, *= and /= work the same way.', 'x = 10\nx += 5\nx *= 2\nprinto(x)'],
    ['f"Tung {emri}"', 'f"Tung {emri}"', 'Vë vlera brenda një teksti.', 'Put values inside a text.', 'emri = "Ana"\npikë = 8\nprinto(f"{emri} ka {pikë} pikë")'],
    ['numër("5")', 'int("5")', 'E kthen tekstin në numër.', 'Turn text into a number.', 'a = numër(pyet("Një numër?"))\nprinto(a * 2)'],
    ['tekst(5)', 'str(5)', 'E kthen numrin në tekst.', 'Turn a number into text.', 'printo("Kam " + tekst(5) + " mollë")'],
    ['# shënim', '# note', 'Shënim për njerëzit. Kompjuteri e kalon.', 'A note for people. The computer skips it.', '# Kjo nuk bën asgjë\nprinto("Kjo po")']] },
  { id: 'vendime', title: ['Vendime', 'Decisions'], rows: [
    ['nëse x > 3:', 'if x > 3:', 'Bën rreshtat brenda vetëm kur kushti është i vërtetë.', 'Do the lines inside only when the condition is true.', 'x = 7\nnëse x > 3:\n    printo("më i madh se 3")'],
    ['përndryshe nëse x == 3:', 'elif x == 3:', 'Provon një kusht tjetër.', 'Try another condition.', 'x = 3\nnëse x > 3:\n    printo("më i madh")\npërndryshe nëse x == 3:\n    printo("baraz")\npërndryshe:\n    printo("më i vogël")'],
    ['përndryshe:', 'else:', 'Bëhet kur asnjë kusht nuk është i vërtetë.', 'Runs when no condition is true.', 'nëse rastësi(0, 1) == 1:\n    printo("Kokë")\npërndryshe:\n    printo("Pilë")'],
    ['==  !=  <  >  <=  >=', '==  !=  <  >  <=  >=', 'Krahason: baraz, jo baraz, më i vogël, më i madh.', 'Compare: equal, not equal, smaller, bigger.', 'printo(3 == 3, 3 != 4, 2 < 1)'],
    ['dhe   ose   jo', 'and   or   not', 'Bashkon kushte.', 'Combine conditions.', 'mosha = 20\nnëse mosha > 12 dhe jo mosha > 60:\n    printo("po")'],
    ['Vërtetë   Gabuar   Asgjë', 'True   False   None', 'Vlera për po, jo dhe bosh.', 'The values for yes, no and empty.', 'gati = Vërtetë\nnëse gati:\n    printo("Nisemi!")']] },
  { id: 'perseritje', title: ['Përsëritje', 'Loops'], rows: [
    ['përsërit 4 herë:', 'for _ in range(4):', 'Bën rreshtat brenda disa herë. Kjo fjalë është vetëm e Fillo-s.', 'Do the lines inside several times. Only Fillo has this word.', 'përsërit 4 herë:\n    ec(100)\n    djathtas(90)'],
    ['për i në rangu(5):', 'for i in range(5):', 'Numëron: 0, 1, 2, 3, 4.', 'Count: 0, 1, 2, 3, 4.', 'për i në rangu(5):\n    printo(i)'],
    ['rangu(1, 10, 2)', 'range(1, 10, 2)', 'Nga 1, para 10, me hapa nga 2.', 'From 1, before 10, in steps of 2.', 'për i në rangu(1, 10, 2):\n    printo(i)'],
    ['për f në lista:', 'for f in lista:', 'Merr një nga një gjërat e listës.', 'Take the things in a list one by one.', 'për f në ["mollë", "dardhë"]:\n    printo(f)'],
    ['përderisa x < 9:', 'while x < 9:', 'Përsërit për sa kohë kushti është i vërtetë.', 'Repeat for as long as the condition is true.', 'x = 1\npërderisa x < 9:\n    printo(x)\n    x += 2'],
    ['ndalo', 'break', 'Del nga përsëritja.', 'Leave the loop.', 'për i në rangu(100):\n    nëse i == 3:\n        ndalo\n    printo(i)'],
    ['vazhdo', 'continue', 'Kalon te hera tjetër.', 'Go to the next round.', 'për i në rangu(5):\n    nëse i == 2:\n        vazhdo\n    printo(i)'],
    ['kalo', 'pass', 'Nuk bën asgjë. Mban vendin bosh.', 'Do nothing. It holds an empty place.', 'për i në rangu(3):\n    kalo\nprinto("Mbaroi")']] },
  { id: 'funksione', title: ['Funksione', 'Functions'], rows: [
    ['funksioni dyfish(n):', 'def dyfish(n):', 'Shpik një komandë të re.', 'Invent a new command.', 'funksioni dyfish(n):\n    kthe n * 2\n\nprinto(dyfish(21))'],
    ['kthe n * 2', 'return n * 2', 'Mbaron funksionin dhe jep rezultatin.', 'Finish the function and give the result.', 'funksioni më_i_madhi(a, b):\n    nëse a > b:\n        kthe a\n    kthe b\n\nprinto(më_i_madhi(4, 9))']] },
  { id: 'numra', title: ['Numra', 'Numbers'], rows: [
    ['+   -   *   /', '+   -   *   /', 'Mbledhje, zbritje, shumëzim, pjesëtim.', 'Add, subtract, multiply, divide.', 'printo(7 + 2, 7 - 2, 7 * 2, 7 / 2)'],
    ['//   %   **', '//   %   **', 'Pjesëtim i plotë, mbetja, fuqia.', 'Whole division, remainder, power.', 'printo(7 // 2, 7 % 2, 7 ** 2)'],
    ['rastësi(1, 6)', 'random.randint(1, 6)', 'Një numër i rastit nga 1 deri në 6.', 'A random number from 1 to 6.', 'printo("Zari tregon", rastësi(1, 6))'],
    ['rrumbullako(2.6)', 'round(2.6)', 'Rrumbullakon.', 'Round.', 'printo(rrumbullako(2.6))'],
    ['rrënjë(9)', 'math.sqrt(9)', 'Rrënja katrore.', 'The square root.', 'printo(rrënjë(81))'],
    ['sin(90)   cos(90)', 'math.sin(math.radians(90))', 'Sinusi dhe kosinusi, me gradë.', 'Sine and cosine, in degrees.', 'për i në rangu(0, 361, 5):\n    ngjyra(i)\n    rreth(i - 180, sin(i) * 90, 5)']] },
  { id: 'lista', title: ['Lista', 'Lists'], rows: [
    ['lista = [3, 5, 8]', 'lista = [3, 5, 8]', 'Mban shumë gjëra me radhë.', 'Keep many things in order.', 'lista = [3, 5, 8]\nprinto(lista)'],
    ['lista[0]', 'lista[0]', 'E para. Numërimi fillon nga 0. lista[-1] është e fundit.', 'The first one. Counting starts at 0. lista[-1] is the last.', 'lista = [3, 5, 8]\nprinto(lista[0], lista[-1])'],
    ['lista.shto(5)', 'lista.append(5)', 'Shton në fund.', 'Add to the end.', 'lista = []\nlista.shto("bukë")\nlista.shto("qumësht")\nprinto(lista)'],
    ['lista.hiq(0)', 'lista.pop(0)', 'Heq gjënë me atë numër.', 'Remove the item with that number.', 'lista = ["a", "b", "c"]\nlista.hiq(0)\nprinto(lista)'],
    ['gjatësia(lista)', 'len(lista)', 'Sa gjëra ka lista, ose sa shkronja ka teksti.', 'How many things in a list, or letters in a text.', 'printo(gjatësia("shqiponjë"))'],
    ['5 në lista', '5 in lista', 'A është brenda?', 'Is it inside?', 'lista = [3, 5, 8]\nprinto(5 në lista, 6 në lista)']] },
  { id: 'breshka', title: ['Breshka vizaton', 'Drawing with the turtle'], rows: [
    ['ec(50)', 't.forward(50)', 'Ecën përpara dhe lë vijë.', 'Walk forward and leave a line.', 'ec(100)'],
    ['djathtas(90)   majtas(90)', 't.right(90)   t.left(90)', 'Kthehet, me gradë.', 'Turn, in degrees.', 'ec(80)\ndjathtas(90)\nec(80)\nmajtas(90)\nec(80)'],
    ['shko(0, 100)', 't.goto(0, 100)', 'Kalon te një pikë pa lënë vijë.', 'Jump to a point without a line.', 'shko(-100, 0)\nec(80)\nshko(100, 0)\nec(80)'],
    ['ngri()   ul()', 't.penup()   t.pendown()', 'Ngre dhe ul lapsin.', 'Lift the pen and put it down.', 'përsërit 6 herë:\n    ec(15)\n    ngri()\n    ec(15)\n    ul()'],
    ['ngjyra("kuqe")', 't.pencolor("red")', 'Zgjedh ngjyrën. Një numër jep një ngjyrë të ylberit.', 'Choose the colour. A number gives a colour of the rainbow.', 'trashësia(20)\npër i në rangu(12):\n    ngjyra(i * 30)\n    ec(60)\n    djathtas(30)'],
    ['trashësia(5)', 't.pensize(5)', 'Sa e trashë është vija.', 'How thick the line is.', 'trashësia(15)\nec(120)']] },
  { id: 'format', title: ['Forma', 'Shapes'], note: ['Fleta është 400 me 400. Pika 0, 0 është në mes. Python nuk i ka gati këto forma, por butoni "Shiko në Python" t\'i shkruan.', 'The page is 400 by 400. The point 0, 0 is in the middle. Python has no ready commands for these, but "See it in Python" writes them for you.'], rows: [
    ['rreth(0, 0, 40)', '', 'Rreth: ku është qendra dhe sa e madhe është rrezja.', 'A circle: where its centre is, and its radius.', 'ngjyra("blu")\nrreth(0, 0, 80)'],
    ['drejtkëndësh(0, 0, 80, 40)', '', 'Drejtkëndësh: qendra, gjerësia dhe lartësia.', 'A rectangle: centre, width and height.', 'ngjyra("gjelbër")\ndrejtkëndësh(0, 0, 200, 100)'],
    ['vijë(0, 0, 90, 90)', '', 'Vijë nga një pikë te tjetra.', 'A line from one point to another.', 'vijë(-100, -100, 100, 100)'],
    ['etiketë("Tung", 0, 0, 30)', '', 'Tekst mbi vizatim. Numri i fundit është madhësia.', 'Text on the drawing. The last number is the size.', 'ngjyra("kuqe")\netiketë("Shqipëri", -100, 0, 50)'],
    ['pastro("qiell")', '', 'Fshin gjithçka dhe e mbush me një ngjyrë.', 'Clear everything and fill it with a colour.', 'pastro("qiell")']] },
  { id: 'lojera', title: ['Lëvizje dhe lojëra', 'Movement and games'], rows: [
    ['prit(0.02)', 'time.sleep(0.02)', 'Pret, me sekonda. Me këtë bëhen animacionet.', 'Wait, in seconds. This is how you animate.', 'për x në rangu(-150, 150, 3):\n    pastro()\n    rreth(x, 0, 20)\n    prit(0.02)'],
    ['shtypur("majtas")', '', 'A po shtypet tasti? Tastet: majtas, djathtas, lart, poshtë, hapësirë ose një shkronjë.', 'Is the key pressed? Keys: majtas, djathtas, lart, poshtë, hapësirë or a letter.', 'x = 0\npërderisa Vërtetë:\n    nëse shtypur("majtas"):\n        x -= 5\n    nëse shtypur("djathtas"):\n        x += 5\n    pastro()\n    rreth(x, 0, 20)\n    prit(0.02)'],
    ['koha()', 'time.time()', 'Sa sekonda kanë kaluar që nga fillimi.', 'Seconds since the program started.', 'përderisa koha() < 5:\n    pastro()\n    etiketë(rrumbullako(koha()), -20, 0, 70)\n    prit(0.1)']] }
];
const OWN = { words: ['Fillo', 'Fillo'], python: ['Python', 'Python'], does: ['Çfarë bën', 'What it does'], try: ['Provoje', 'Try it'], search: ['Kërko një fjalë, në shqip ose Python', 'Search for a word, in Albanian or Python'], none: ['Nuk u gjet asgjë. Provo një fjalë tjetër.', 'Nothing found. Try another word.'],
  colours: ['Ngjyrat', 'Colours'], coloursNote: ['Shkruaji në thonjëza: ngjyra("kuqe"). Punojnë edhe kodet si "#2F8A55".', 'Write them in quotes: ngjyra("kuqe"). Codes like "#2F8A55" work too.'],
  helper: ['Edhe ndihmësi është ndërtuar nga zeroja: një rrjet nervor me 48 neurone, i mësuar vetëm për Fillo. Ai kuptoi saktë 116 nga 122 pyetje që nuk i kishte parë kurrë, dhe e provon çdo program para se ta tregojë.', 'The helper was built from zero too: a neural network with 48 neurons, trained only on Fillo. It understood 116 of 122 questions it had never seen, and it tests every program before showing it.'], train: ['si mësoi ndihmësi', 'how the helper learned'] };
const own = k => pick(OWN[k]);
function drawGuide() {
  drawTexts(); $('search').placeholder = own('search'); $('search').setAttribute('aria-label', own('search')); $('none').textContent = own('none'); $('about-helper').textContent = own('helper'); $('train-link').textContent = own('train');
  $('jump').innerHTML = GUIDE.map(g => `<a href="#${g.id}">${pick(g.title)}</a>`).join('') + `<a href="#ngjyrat">${own('colours')}</a>`;
  $('tables').innerHTML = GUIDE.map(g => { const py = g.rows.some(r => r[1]); return `<section id="${g.id}"><h2>${pick(g.title)}</h2>${g.note ? `<p>${pick(g.note)}</p>` : ''}
    <table class="${py ? '' : 'short'}"><thead><tr><th scope="col">${own('words')}</th>${py ? `<th scope="col">${own('python')}</th>` : ''}<th scope="col">${own('does')}</th><th scope="col"><span class="hide">${own('try')}</span></th></tr></thead><tbody>${g.rows.map(r =>
      `<tr data-find="${safe(Words.norm(r.slice(0, 4).join(' ')))}"><th scope="row"><code>${colourCode(r[0])}</code></th>${py ? `<td class="py"><code>${safe(r[1])}</code></td>` : ''}<td>${safe(pick([r[2], r[3]]))}</td><td><a href="index.html${toAddress(r[4])}">${own('try')}</a></td></tr>`).join('')}</tbody></table></section>`; }).join('') +
    `<section id="ngjyrat"><h2>${own('colours')}</h2><p>${own('coloursNote')}</p><ul class="colours">${Object.entries(Words.colours).map(([n, c]) => `<li><i style="background:${c}"></i>${n}</li>`).join('')}</ul></section>`;
  find();
}
function find() {
  const q = Words.norm($('search').value.trim()); let any = false;
  document.querySelectorAll('#tables section').forEach(s => { const rows = [...s.querySelectorAll('tr[data-find]')]; rows.forEach(r => r.hidden = !r.dataset.find.includes(q)); const seen = q ? rows.some(r => !r.hidden) : true; s.hidden = !seen; any ||= seen; });
  $('none').hidden = any;
}
$('search').oninput = find; onLanguage(drawGuide); drawGuide();
