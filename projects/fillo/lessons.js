/* Lessons and examples. check() looks at what the program really did:
   out = written lines, lines = lines drawn by the turtle, circles = circles, source = the program */
const flat = s => s.toLowerCase().normalize('NFC').replaceAll('ë', 'e').replaceAll('ç', 'c');
const closed = lines => lines.length > 0 && Math.hypot(lines.at(-1).x2 - lines[0].x1, lines.at(-1).y2 - lines[0].y1) < 2;
const size = l => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
const LESSONS = [
  { title: ['Thuaj diçka', 'Say something'],
    text: ['Një program është një listë me urdhra. Kompjuteri i lexon nga lart poshtë dhe i bën një nga një. "printo" shfaq diçka në ekran. Ajo që do të shfaqësh vihet në kllapa, dhe teksti vihet në thonjëza.', 'A program is a list of orders. The computer reads them from top to bottom and does them one by one. "printo" means print: it shows something on the screen. What you want to show goes in brackets, and text goes in quotes.'],
    task: ['Shkruaj emrin tënd në vend të fjalës "botë", pastaj shtyp Nise.', 'Replace the word "botë" (world) with your name, then press Run.'],
    code: 'printo("Përshëndetje, botë!")', check: r => r.out.length > 0 && !flat(r.out[0]).includes('bote') },
  { title: ['Breshka vizaton', 'The turtle draws'],
    text: ['Breshka ecën në fletë dhe lë vijë pas vetes. ec(100) do të thotë 100 hapa përpara. djathtas(90) e kthen djathtas, si në një kënd të drejtë.', 'The turtle walks on the paper and leaves a line behind it. ec(100) means 100 steps forward. djathtas(90) turns it right, like a square corner.'],
    task: ['Shto rreshta derisa të mbyllet katrori.', 'Add lines until the square is closed.'],
    code: 'ec(100)\ndjathtas(90)\nec(100)\ndjathtas(90)', check: r => r.lines.length === 4 && closed(r.lines) },
  { title: ['Mos u lodh, përsërit', 'Don\'t get tired, repeat'],
    text: ['Kompjuteri nuk lodhet. Rreshti i parë mbaron me dy pika, dhe rreshtat që përsëriten shtyhen djathtas me 4 hapësira. Kështu shihet se janë brenda. Ky është i njëjti katror, me më pak punë.', 'The computer never gets tired. The first line ends with a colon, and the lines that repeat are moved right by 4 spaces. That shows they are inside. This is the same square with less work.'],
    task: ['Bëje një gjashtëkëndësh: 6 anë. Kujdes, një rrotullim i plotë është 360 gradë.', 'Make a hexagon: 6 sides. Hint: a full turn is 360 degrees.'],
    code: 'përsërit 4 herë:\n    ec(100)\n    djathtas(90)', check: r => r.lines.length === 6 && closed(r.lines) && flat(r.source).includes('perserit') },
  { title: ['Mbaj mend', 'Remember this'],
    text: ['Një ndryshore është si një kuti me emër. ana = 10 e vendos numrin 10 në kutinë "ana". Mund ta ndryshosh sa herë të duash.', 'A variable is like a box with a name. ana = 10 puts the number 10 in the box called "ana" (side). You can change it whenever you want.'],
    task: ['Bëj që ana të rritet me 5 çdo herë. Çfarë del?', 'Make the side grow by 5 each time. What do you get?'],
    code: 'ana = 10\npërsërit 40 herë:\n    ec(ana)\n    djathtas(90)\n    ana = ana + 0', check: r => r.lines.length > 9 && size(r.lines.at(-1)) > size(r.lines[0]) + 30 },
  { title: ['Merr një vendim', 'Make a decision'],
    text: ['Me "nëse" programi zgjedh. Rreshtat brenda bëhen vetëm kur kushti është i vërtetë. "pyet" pret përgjigjen tënde, dhe "numër" e kthen atë në numër.', 'With "nëse" (if) the program can choose. The lines inside only happen when the condition is true. "pyet" (ask) waits for your answer, and "numër" turns it into a number.'],
    task: ['Shto në fund një rresht me përndryshe: dhe poshtë tij një përgjigje tjetër për të rriturit.', 'Add a line at the end with përndryshe: (otherwise) and below it a different answer for adults.'],
    code: 'mosha = numër(pyet("Sa vjeç je?"))\nnëse mosha < 18:\n    printo("Ke gjithë kohën përpara!")', check: r => r.out.length > 0 && flat(r.source).includes('perndryshe') },
  { title: ['Numëro me ngjyra', 'Count in colours'],
    text: ['rangu(10) jep dhjetë numra: nga 0 deri në 9. Kompjuterët e nisin numërimin nga zeroja. Këtu i cakton ngjyrën dhe vendin e çdo rrethi.', 'rangu(10) gives ten numbers: from 0 to 9. Computers start counting at zero. Here i sets the colour and the place of every circle.'],
    task: ['Numri i fundit te rreth është madhësia. Përdor i që çdo rreth të jetë më i madh se ai para tij.', 'The last number of rreth (circle) is its size. Use i to make every circle bigger than the one before.'],
    code: 'për i në rangu(10):\n    ngjyra(i * 36)\n    rreth(i * 34 - 153, 0, 14)', check: r => r.circles.length > 4 && r.circles.every((c, i, a) => !i || c.r > a[i - 1].r) },
  { title: ['Shpik një komandë', 'Invent a command'],
    text: ['Me "funksioni" i mëson kompjuterit një komandë të re. Këtu komanda quhet katror, dhe në kllapa i thua sa i madh të jetë.', 'With "funksioni" you teach the computer a new command. This one is called katror (square), and in the brackets you say how big it should be.'],
    task: ['Vizato 12 katrorë dhe kthehu 30 gradë pas secilit. Do të dalë një lule.', 'Draw 12 squares and turn 30 degrees after each one. You will get a flower.'],
    code: 'funksioni katror(ana):\n    përsërit 4 herë:\n        ec(ana)\n        djathtas(90)\n\nngjyra("vjollcë")\nkatror(90)', check: r => r.lines.length >= 48 },
  { title: ['Jepi jetë', 'Bring it to life'],
    text: ['Një film është shumë fotografi njëra pas tjetrës. Programi fshin, vizaton pak më tutje dhe pret një çast. Kështu topi lëviz.', 'A film is many pictures one after another. The program clears the drawing, draws a little further along and waits a moment. That makes the ball move.'],
    task: ['Topi lëviz vetëm anash. Bëje të ngjitet edhe lart: numri i dytë te rreth është lartësia.', 'The ball only moves sideways. Make it climb too: the second number of rreth is the height.'],
    code: 'x = -170\npërderisa x < 170:\n    pastro("qiell")\n    ngjyra("kuqe")\n    rreth(x, 0, 25)\n    x = x + 3\n    prit(0.02)', check: r => r.circles.length > 9 && Math.abs(r.circles.at(-1).y - r.circles[0].y) > 20 }
];
const EXAMPLES = [
  { title: ['Qilim', 'Kilim rug'], code: `# Një qilim shqiptar, i thurur me kod
funksioni romb(x, y, madhësia, e_ngjyrës):
    ngjyra(e_ngjyrës)
    për i në rangu(madhësia + 1):
        gjerësia = (madhësia - i) * 20 + 10
        drejtkëndësh(x, y + i * 10, gjerësia, 10)
        drejtkëndësh(x, y - i * 10, gjerësia, 10)

pastro("kuqe")
për rreshti në [-1, 0, 1]:
    për kolona në [-1, 0, 1]:
        x = kolona * 110
        y = rreshti * 110
        romb(x, y, 5, "zi")
        nëse (rreshti + kolona) % 2 == 0:
            romb(x, y, 4, "blu")
        përndryshe:
            romb(x, y, 4, "gjelbër")
        romb(x, y, 2, "verdhë")
        romb(x, y, 1, "kuqe")
        romb(x, y, 0, "bardhë")

# Bordura
ngjyra("zi")
për a në rangu(-190, 191, 20):
    drejtkëndësh(a, 190, 10, 20)
    drejtkëndësh(a, -190, 10, 20)
    drejtkëndësh(190, a, 20, 10)
    drejtkëndësh(-190, a, 20, 10)` },
  { title: ['Kap mollën (lojë)', 'Catch the apple (game)'], code: `# Lëviz shportën me shigjetat majtas dhe djathtas
shporta = 0
pikë = 0
shpejtësia = 3
mollë_x = rastësi(-180, 180)
mollë_y = 200

përderisa Vërtetë:
    nëse shtypur("majtas") dhe shporta > -160:
        shporta -= 7
    nëse shtypur("djathtas") dhe shporta < 160:
        shporta += 7
    mollë_y -= shpejtësia

    pastro("qiell")
    ngjyra("gjelbër")
    drejtkëndësh(0, -190, 400, 20)
    ngjyra("kafe")
    drejtkëndësh(shporta, -165, 80, 28)
    drejtkëndësh(mollë_x, mollë_y + 16, 4, 12)
    ngjyra("kuqe")
    rreth(mollë_x, mollë_y, 13)
    ngjyra("zi")
    etiketë(f"Pikë: {pikë}", -185, 170, 22)

    nëse mollë_y < -150:
        nëse mollë_x > shporta - 50 dhe mollë_x < shporta + 50:
            pikë += 1
            shpejtësia += 0.3
            mollë_x = rastësi(-180, 180)
            mollë_y = 200
        përndryshe:
            etiketë("Loja mbaroi", -120, 0, 44)
            printo("Kape", pikë, "mollë")
            ndalo
    prit(0.02)` },
  { title: ['Pemë', 'Tree'], code: `# Një degë mban dy degë më të vogla, dhe kështu me radhë
funksioni degë(gjatë):
    nëse gjatë < 8:
        kthe
    trashësia(gjatë / 9)
    nëse gjatë < 20:
        ngjyra("gjelbër")
    përndryshe:
        ngjyra("kafe")
    ec(gjatë)
    majtas(24)
    degë(gjatë * 0.76)
    djathtas(50)
    degë(gjatë * 0.7)
    majtas(26)
    ngri()
    ec(-gjatë)
    ul()

shko(0, -170)
degë(90)` },
  { title: ['Spirale', 'Spiral'], code: `trashësia(3)
për i në rangu(180):
    ngjyra(i * 2)
    ec(i * 1.9)
    djathtas(121)` },
  { title: ['Gjej numrin', 'Guess the number'], code: `sekreti = rastësi(1, 20)
prova = 0
printo("Kam menduar një numër nga 1 deri në 20.")

përderisa Vërtetë:
    hamendja = numër(pyet("Cili është numri?"))
    prova += 1
    nëse hamendja == sekreti:
        printo(f"E gjete për {prova} prova!")
        ndalo
    përndryshe nëse hamendja < sekreti:
        printo("Më i madh")
    përndryshe:
        printo("Më i vogël")` }
];
if (typeof module !== 'undefined') module.exports = { LESSONS, EXAMPLES };
