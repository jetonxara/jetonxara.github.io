// Albanian name, English name, position (metres east and south of Skanderbeg Square), camera: heading, pitch, range, height of the subject,
// and one line in both languages
window.PLACES = [
  { id: 'square', n: ['Sheshi Skënderbej', 'Skanderbeg Square'], x: -40, z: -80, v: [12, -27, 600, 5], t: ['Zemra e qytetit. Që nga rikonstruksioni i 2017-s është shesh vetëm për këmbësorë, i shtruar me gurë nga e gjithë Shqipëria.', 'The heart of the city. Since its 2017 renovation it is a square for people on foot, paved with stone from all over Albania.'] },
  { id: 'museum', n: ['Muzeu Historik Kombëtar', 'National History Museum'], x: -137, z: -190, v: [-14, -20, 230, 12], t: ['Hapur në 1981. Mozaiku mbi hyrje quhet “Shqiptarët”.', 'Opened in 1981. The mosaic over the entrance is called “The Albanians”.'] },
  { id: 'mosque', n: ["Xhamia e Et'hem Beut", "Et'hem Bey Mosque"], x: 52, z: -30, v: [58, -21, 170, 14], t: ['Përfunduar rreth 1820-s. Pranë saj ngrihet Kulla e Sahatit, 35 metra e lartë.', 'Finished around the 1820s. The Clock Tower beside it stands 35 metres tall.'] },
  { id: 'opera', n: ['Pallati i Kulturës', 'Palace of Culture'], x: 78, z: -150, v: [70, -22, 290, 12], t: ['Shtëpia e Operës dhe e Bibliotekës Kombëtare.', 'Home of the Opera and the National Library.'] },
  { id: 'cathedral', n: ['Katedralja Orthodhokse', 'Orthodox Cathedral'], x: -112, z: 108, v: [-42, -27, 185, 16], t: ['Katedralja Ngjallja e Krishtit, hapur në 2012.', 'The Resurrection of Christ Cathedral, opened in 2012.'] },
  { id: 'namazgah', n: ['Xhamia e Namazgjasë', 'Namazgah Mosque'], x: 455, z: 196, v: [35, -20, 300, 22], t: ['Katër minare rreth 50 metra të larta. Hapur në 2024.', 'Four minarets of about 50 metres. Opened in 2024.'] },
  { id: 'pyramid', n: ['Piramida', 'The Pyramid'], x: 230, z: 487, v: [-28, -24, 250, 12], t: ['Ndërtuar në 1988 si muze i Enver Hoxhës. Sot mund ta ngjisësh me shkallë.', 'Built in 1988 as a museum for Enver Hoxha. Today you can climb it by its steps.'] },
  { id: 'downtown', n: ['Downtown One', 'Downtown One'], x: 426, z: 383, v: [62, -10, 430, 72], t: ['Fasada e saj me kube është një relief i hartës së Shqipërisë.', 'The boxes on its façade form a relief of the map of Albania.'] },
  { id: 'blloku', n: ['Blloku', 'Blloku'], x: -227, z: 683, v: [62, -27, 640, 10], t: ['Lagjja e mbyllur e udhëheqjes komuniste, sot lagjja e bareve dhe kafeneve.', 'Once the closed quarter of the communist leadership, now the quarter of bars and cafés.'] },
  { id: 'arena', n: ['Arena Kombëtare', 'National Arena'], x: 430, z: 1010, v: [70, -24, 420, 20], t: ['Hapur në 2019 për rreth 22 mijë spektatorë.', 'Opened in 2019, for about 22,000 spectators.'] },
  { id: 'teresa', n: ['Sheshi Nënë Tereza', 'Mother Teresa Square'], x: 225, z: 1165, v: [168, -20, 380, 10], t: ['Fundi i bulevardit, me Universitetin Politeknik në krye.', 'The end of the boulevard, with the Polytechnic University at its head.'] },
  { id: 'lake', n: ['Liqeni i Tiranës', 'Tirana Lake'], x: 90, z: 1990, v: [20, -17, 1250, 5], t: ['Liqeni artificial dhe Parku i Madh, mushkëria e gjelbër e qytetit.', 'The artificial lake and the Grand Park, the green lung of the city.'] },
  { id: 'bazaar', n: ['Pazari i Ri', 'New Bazaar'], x: 545, z: -250, v: [-60, -30, 250, 8], t: ['Tregu i vjetër i rinovuar, me fasada të pikturuara.', 'The old market, renovated, with painted façades.'] },
  { id: 'dajti', n: ['Mali i Dajtit', 'Mount Dajti'], x: 400, z: 0, v: [80, -9, 2700, 60], t: ['Mali mbi qytet, 1 613 metra. Teleferiku ngjitet nga lindja.', 'The mountain above the city, 1,613 metres. The cable car climbs it from the east.'] },
]
// The round trip: which places, in which light (minutes after midnight)
window.TOUR = [['dajti', 930], ['square', 940], ['mosque', 950], ['cathedral', 955], ['pyramid', 962], ['downtown', 972], ['arena', 990], ['blloku', 1015], ['lake', 1035], ['square', 1120]]
