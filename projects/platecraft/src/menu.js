// The whole menu: names in Albanian and English, prices in Lek, calories, allergens.
// Generated once from the first PlateCraft (August 2026), then kept by hand.

export const MENU = [
  {
    id: "pizza", name: ["Picë","Pizza"], line: ["Brumi mbush gjithë tavën","Dough fills the whole pan"],
    sizes: [
      { id: "s", name: ["Personale 25cm","Personal 25cm"], cal: 620, price: 550 },
      { id: "m", name: ["Mesatare 32cm","Medium 32cm"], cal: 900, price: 780 },
      { id: "l", name: ["Familjare 45cm","Family 45cm"], cal: 1450, price: 1250 },
    ],
    bases: [
      { id: "klasik", name: ["Brumë klasik","Classic dough"], tags: ["gluten"] },
      { id: "hollë", name: ["Brumë i hollë (tepsi)","Thin dough"], tags: ["gluten"] },
      { id: "kore", name: ["Kore me djathë në cep","Cheese-stuffed crust"], tags: ["gluten","dairy"] },
      { id: "integral", name: ["Brumë integral","Whole wheat dough"], tags: ["gluten"] },
    ],
    sliders: [
      { id: "crisp", name: ["Kore","Crust"], from: ["E butë","Soft"], to: ["E djegur","Charred"], start: 55 },
      { id: "spice", name: ["Sa djeg salca","Sauce heat"], from: ["Pak","Mild"], to: ["Shumë","Inferno"], start: 15 },
      { id: "salt", name: ["Kripë","Salt"], from: ["Pak","Light"], to: ["Shumë","Salty"], start: 50 },
    ],
    groups: [
      { name: ["Salcë","Sauce"], items: [
        { id: "domate", name: ["Salcë domate","Tomato sauce"], cal: 25, price: 0, tags: [] },
        { id: "e_bardhe", name: ["Salcë e bardhë","White cream sauce"], cal: 60, price: 0, tags: ["dairy"] },
        { id: "pikante", name: ["Salcë pikante","Spicy sauce"], cal: 30, price: 0, tags: [] },
      ] },
      { name: ["Djathë","Cheese"], items: [
        { id: "mozzarella", name: ["Mozzarella","Mozzarella"], cal: 90, price: 80, tags: ["dairy"] },
        { id: "kackavall", name: ["Kaçkavall","Kaçkavall cheese"], cal: 100, price: 90, tags: ["dairy"] },
        { id: "djathe_tym", name: ["Djathë i tymosur","Smoked cheese"], cal: 95, price: 100, tags: ["dairy"] },
      ] },
      { name: ["Mish","Meat"], items: [
        { id: "sallam", name: ["Sallam (pepperoni)","Pepperoni"], cal: 70, price: 100, tags: [] },
        { id: "proshute", name: ["Proshutë","Ham"], cal: 55, price: 100, tags: [] },
        { id: "suxhuk", name: ["Suxhuk","Suxhuk sausage"], cal: 85, price: 110, tags: [] },
        { id: "gjeldeti", name: ["Gjeldeti i grirë","Ground turkey"], cal: 65, price: 100, tags: [] },
      ] },
      { name: ["Perime","Vegetables"], items: [
        { id: "kerpudha", name: ["Kërpudha","Mushrooms"], cal: 15, price: 60, tags: [] },
        { id: "spec", name: ["Spec jeshil/kuq","Bell pepper"], cal: 10, price: 50, tags: [] },
        { id: "domate_rozana", name: ["Domate rozana","Cherry tomato"], cal: 12, price: 50, tags: [] },
        { id: "qepe", name: ["Qepë","Onion"], cal: 10, price: 40, tags: [] },
        { id: "ullinj", name: ["Ullinj të zinj","Black olives"], cal: 20, price: 60, tags: [] },
        { id: "misra", name: ["Misër","Sweet corn"], cal: 20, price: 50, tags: [] },
        { id: "spinaq", name: ["Spinaq","Spinach"], cal: 8, price: 50, tags: [] },
        { id: "arugula", name: ["Arugula","Arugula"], cal: 5, price: 60, tags: [] },
      ] },
      { name: ["Erëza","Herbs & finish"], items: [
        { id: "origano", name: ["Origano","Oregano"], cal: 2, price: 0, tags: [] },
        { id: "susam", name: ["Fara susami","Sesame seeds"], cal: 15, price: 0, tags: ["sesame"] },
        { id: "chili", name: ["Djegëse çili","Chili flakes"], cal: 5, price: 0, tags: [] },
        { id: "hudhra", name: ["Hudhër e grirë","Minced garlic"], cal: 5, price: 0, tags: [] },
      ] },
    ],
  },
  {
    id: "burger", name: ["Burger","Burger"], line: ["Stivoje sa lart të duash","Stack it as high as you want"],
    sizes: [
      { id: "single", name: ["Me një qofte","Single patty"], cal: 520, price: 450 },
      { id: "double", name: ["Me dy qofte","Double patty"], cal: 760, price: 620 },
      { id: "menu", name: ["Menu (me patate + pije)","Menu (fries + drink)"], cal: 980, price: 750 },
    ],
    bases: [
      { id: "brioche", name: ["Bukë brioche","Brioche bun"], tags: ["gluten","dairy","egg"] },
      { id: "sezam", name: ["Bukë me susam","Sesame bun"], tags: ["gluten","sesame"] },
      { id: "integrale", name: ["Bukë integrale","Whole wheat bun"], tags: ["gluten"] },
    ],
    sliders: [
      { id: "sear", name: ["Pjekja e mishit","Patty sear"], from: ["Mesatare","Medium"], to: ["E pjekur mirë","Well done"], start: 65 },
      { id: "spice", name: ["Sa djeg","Spice"], from: ["Pak","Mild"], to: ["Shumë","Fiery"], start: 20 },
      { id: "salt", name: ["Kripë","Salt"], from: ["Pak","Light"], to: ["Shumë","Salty"], start: 50 },
    ],
    groups: [
      { name: ["Mish","Patty"], items: [
        { id: "viç", name: ["Qofte viçi 150g","Beef patty 150g"], cal: 260, price: 200, tags: [] },
        { id: "pule", name: ["Gjoks pule i pjekur","Grilled chicken patty"], cal: 190, price: 180, tags: [] },
        { id: "vegan", name: ["Qofte vegane (bizele)","Vegan patty (pea protein)"], cal: 210, price: 190, tags: ["soy"] },
      ] },
      { name: ["Djathë","Cheese"], items: [
        { id: "cheddar", name: ["Cheddar","Cheddar"], cal: 110, price: 60, tags: ["dairy"] },
        { id: "kackavall_b", name: ["Kaçkavall","Kaçkavall"], cal: 100, price: 60, tags: ["dairy"] },
      ] },
      { name: ["Perime & shtesa","Veg & extras"], items: [
        { id: "marule", name: ["Marule","Lettuce"], cal: 5, price: 0, tags: [] },
        { id: "domate_b", name: ["Domate","Tomato"], cal: 10, price: 0, tags: [] },
        { id: "turshi", name: ["Turshi kastraveci","Pickles"], cal: 5, price: 0, tags: [] },
        { id: "qepe_karam", name: ["Qepë e karamelizuar","Caramelized onion"], cal: 20, price: 40, tags: [] },
        { id: "vezë_b", name: ["Vezë e skuqur","Fried egg"], cal: 90, price: 60, tags: ["egg"] },
        { id: "proshute_b", name: ["Proshutë","Bacon"], cal: 80, price: 80, tags: [] },
      ] },
      { name: ["Salcë","Sauce"], items: [
        { id: "ketchup", name: ["Ketchup","Ketchup"], cal: 20, price: 0, tags: [] },
        { id: "mustard", name: ["Mustardë","Mustard"], cal: 15, price: 0, tags: ["mustard"] },
        { id: "special", name: ["Salcë speciale","Special sauce"], cal: 60, price: 20, tags: ["egg","mustard"] },
      ] },
    ],
  },
  {
    id: "byrek", name: ["Byrek","Byrek"], line: ["Petët tona, mbushja jote","Our pastry, your filling"],
    sizes: [
      { id: "fetë", name: ["Një fetë","One slice"], cal: 280, price: 150 },
      { id: "gjysme", name: ["Gjysmë tepsie","Half tray"], cal: 1400, price: 700 },
      { id: "tere", name: ["Tepsi e tërë","Full tray"], cal: 2800, price: 1300 },
    ],
    bases: [
      { id: "peta_holle", name: ["Petë të holla","Thin phyllo"], tags: ["gluten"] },
      { id: "peta_gjelle", name: ["Petë të trasha","Thick layered phyllo"], tags: ["gluten"] },
    ],
    sliders: [
      { id: "crisp", name: ["Kërcitshmëri","Crispiness"], from: ["E butë","Soft"], to: ["Shumë e kërcitshme","Extra crispy"], start: 60 },
      { id: "salt", name: ["Kripë","Salt"], from: ["Pak","Light"], to: ["Shumë","Salty"], start: 50 },
    ],
    groups: [
      { name: ["Mbushja","Filling"], items: [
        { id: "spinaq_gjize", name: ["Spinaq me gjizë","Spinach & curd cheese"], cal: 90, price: 0, tags: ["dairy"] },
        { id: "djathe_gjize", name: ["Djathë e gjizë","Cheese & curd"], cal: 120, price: 0, tags: ["dairy"] },
        { id: "mish_grire", name: ["Mish i grirë","Ground meat"], cal: 140, price: 60, tags: [] },
        { id: "kungull", name: ["Kungull","Pumpkin"], cal: 60, price: 0, tags: [] },
        { id: "presh", name: ["Presh","Leek"], cal: 50, price: 0, tags: [] },
      ] },
      { name: ["Shtesa","Extras"], items: [
        { id: "kos", name: ["Kos në krah","Side of yogurt"], cal: 60, price: 30, tags: ["dairy"] },
        { id: "susam_b", name: ["Fara susami sipër","Sesame on top"], cal: 15, price: 0, tags: ["sesame"] },
      ] },
    ],
  },
  {
    id: "pasta", name: ["Makarona","Pasta"], line: ["Përziej diçka të re","Twirl together something new"],
    sizes: [
      { id: "reg", name: ["Normale","Regular"], cal: 520, price: 480 },
      { id: "big", name: ["E madhe","Large"], cal: 720, price: 620 },
    ],
    bases: [
      { id: "spageti", name: ["Spageti","Spaghetti"], tags: ["gluten"] },
      { id: "pena", name: ["Penne","Penne"], tags: ["gluten"] },
      { id: "integrale_p", name: ["Makarona integrale","Whole wheat pasta"], tags: ["gluten"] },
    ],
    sliders: [
      { id: "doneness", name: ["Piqja","Doneness"], from: ["Al dente","Al dente"], to: ["E butë","Soft"], start: 35 },
      { id: "richness", name: ["Dendësia e salcës","Sauce richness"], from: ["E lehtë","Light"], to: ["E dendur","Rich"], start: 55 },
      { id: "salt", name: ["Kripë","Salt"], from: ["Pak","Light"], to: ["Shumë","Salty"], start: 50 },
    ],
    groups: [
      { name: ["Salcë bazë","Base sauce"], items: [
        { id: "pomodoro", name: ["Salcë domate","Tomato sauce"], cal: 60, price: 0, tags: [] },
        { id: "alfredo", name: ["Salcë kremoze","Creamy sauce"], cal: 140, price: 40, tags: ["dairy"] },
        { id: "vaj_hudhra", name: ["Vaj ulliri & hudhër","Olive oil & garlic"], cal: 90, price: 0, tags: [] },
      ] },
      { name: ["Proteinë","Protein"], items: [
        { id: "pule_p", name: ["Gjoks pule i pjekur","Grilled chicken"], cal: 150, price: 130, tags: [] },
        { id: "karkaleca", name: ["Karkaleca (fruta deti)","Shrimp"], cal: 90, price: 180, tags: ["fish"] },
        { id: "proshute_p", name: ["Proshutë e pjekur","Pan-fried bacon"], cal: 80, price: 100, tags: [] },
      ] },
      { name: ["Perime & erëza","Veg & finish"], items: [
        { id: "kerpudha_p", name: ["Kërpudha","Mushrooms"], cal: 15, price: 40, tags: [] },
        { id: "domate_p", name: ["Domate çeri","Cherry tomatoes"], cal: 15, price: 40, tags: [] },
        { id: "borzilok", name: ["Borzilok","Basil"], cal: 5, price: 0, tags: [] },
        { id: "parmixhano", name: ["Djathë i grirë","Grated hard cheese"], cal: 60, price: 60, tags: ["dairy"] },
      ] },
    ],
  },
  {
    id: "ramen", name: ["Ramen","Ramen"], line: ["Nga lëngu te copëza, ndërtoje ti","Build your bowl from the broth up"],
    sizes: [
      { id: "reg_r", name: ["Normale","Regular"], cal: 620, price: 690 },
      { id: "big_r", name: ["E madhe","Large"], cal: 850, price: 890 },
    ],
    bases: [
      { id: "tonkotsu", name: ["Lëng Tonkotsu (mish derri)","Tonkotsu broth (pork)"], tags: ["gluten","soy"] },
      { id: "miso", name: ["Lëng Miso","Miso broth"], tags: ["gluten","soy"] },
      { id: "shoyu", name: ["Lëng Shoyu (soje)","Shoyu (soy) broth"], tags: ["gluten","soy"] },
    ],
    sliders: [
      { id: "richness", name: ["Dendësia e lëngut","Broth richness"], from: ["E lehtë","Light"], to: ["E dendur","Rich"], start: 55 },
      { id: "spice", name: ["Sa djeg","Spice"], from: ["Pak","Mild"], to: ["Shumë","Fiery"], start: 25 },
      { id: "salt", name: ["Kripë","Bold"], from: ["Pak","Light"], to: ["Shumë","Bold"], start: 55 },
    ],
    groups: [
      { name: ["Nudle","Noodles"], items: [
        { id: "nudla", name: ["Nudle vezë","Egg noodles"], cal: 190, price: 0, tags: ["gluten","egg"] },
      ] },
      { name: ["Proteinë","Protein"], items: [
        { id: "chashu", name: ["Mish derri i pjekur ngadalë","Slow-roasted pork"], cal: 210, price: 160, tags: ["soy","gluten"] },
        { id: "vezë_marinuar", name: ["Vezë e marinuar","Marinated soft egg"], cal: 80, price: 60, tags: ["egg","soy","gluten"] },
        { id: "tofu", name: ["Tofu","Tofu"], cal: 90, price: 80, tags: ["soy"] },
      ] },
      { name: ["Perime & erëza","Veg & finish"], items: [
        { id: "lakerza", name: ["Filiza sojeje","Bean sprouts"], cal: 10, price: 0, tags: [] },
        { id: "misra_r", name: ["Misër","Corn"], cal: 60, price: 30, tags: [] },
        { id: "presh_r", name: ["Presh i grirë","Scallions"], cal: 5, price: 0, tags: [] },
        { id: "alga", name: ["Alga deti","Seaweed"], cal: 5, price: 20, tags: [] },
        { id: "vaj_chili", name: ["Vaj djegës","Chili oil"], cal: 35, price: 0, tags: [] },
      ] },
    ],
  },
  {
    id: "salad", name: ["Sallatë","Salad"], line: ["Ndërtoje nga gjelbërimi lart","Build your bowl from the greens up"],
    sizes: [
      { id: "reg_s", name: ["Normale","Regular"], cal: 320, price: 420 },
      { id: "big_s", name: ["E madhe","Large"], cal: 480, price: 560 },
    ],
    bases: [
      { id: "marule_s", name: ["Marule / jeshile të përziera","Lettuce / mixed greens"], tags: [] },
      { id: "lakra_s", name: ["Lakër kale","Kale"], tags: [] },
      { id: "quinoa", name: ["Quinoa","Quinoa"], tags: [] },
    ],
    sliders: [
      { id: "crunch", name: ["Kërcitshmëri","Crunch"], from: ["E butë","Soft"], to: ["E kërcitshme","Crispy"], start: 60 },
      { id: "dressing", name: ["Salcë sipër","Dressing amount"], from: ["Pak","Light"], to: ["Shumë","Drenched"], start: 40 },
      { id: "salt", name: ["Kripë","Salt"], from: ["Pak","Light"], to: ["Shumë","Salty"], start: 45 },
    ],
    groups: [
      { name: ["Proteinë","Protein"], items: [
        { id: "pule_s", name: ["Gjoks pule i pjekur","Grilled chicken"], cal: 165, price: 150, tags: [] },
        { id: "fjeta", name: ["Djathë të bardhë i thërrmuar","Crumbled white cheese"], cal: 75, price: 90, tags: ["dairy"] },
        { id: "ton", name: ["Ton (tunë)","Tuna"], cal: 100, price: 130, tags: ["fish"] },
      ] },
      { name: ["Perime","Vegetables"], items: [
        { id: "domate_s", name: ["Domate çeri","Cherry tomatoes"], cal: 15, price: 30, tags: [] },
        { id: "kastravec", name: ["Kastravec","Cucumber"], cal: 8, price: 30, tags: [] },
        { id: "avokado", name: ["Avokado","Avocado"], cal: 120, price: 100, tags: [] },
        { id: "misra_s", name: ["Misër","Corn"], cal: 40, price: 30, tags: [] },
      ] },
      { name: ["Në fund","To finish"], items: [
        { id: "arra", name: ["Arra të grira","Chopped walnuts"], cal: 100, price: 60, tags: ["nuts"] },
        { id: "krutona", name: ["Krutona","Croutons"], cal: 60, price: 30, tags: ["gluten"] },
        { id: "balsamik", name: ["Salcë balsamike","Balsamic dressing"], cal: 45, price: 0, tags: [] },
        { id: "vaj_ulliri", name: ["Vaj ulliri","Olive oil"], cal: 40, price: 0, tags: [] },
      ] },
    ],
  },
  {
    id: "breakfast", name: ["Mëngjes","Breakfast"], line: ["Zgjohu dhe ndërtoje pjatën","Rise, shine, and build the plate"],
    sizes: [
      { id: "reg_bf", name: ["Normale","Regular"], cal: 420, price: 380 },
      { id: "big_bf", name: ["E plotë","Full plate"], cal: 680, price: 550 },
    ],
    bases: [
      { id: "veze_rrahur", name: ["Vezë të rrahura","Scrambled eggs"], tags: ["egg","dairy"] },
      { id: "omëletë", name: ["Omëletë","Omelet"], tags: ["egg","dairy"] },
      { id: "vezë_syzi", name: ["Vezë syzi","Sunny-side eggs"], tags: ["egg"] },
    ],
    sliders: [
      { id: "doneness", name: ["Piqja e vezës","Egg doneness"], from: ["E lëngshme","Runny"], to: ["E pjekur mirë","Well done"], start: 50 },
      { id: "salt", name: ["Kripë","Salt"], from: ["Pak","Light"], to: ["Shumë","Salty"], start: 45 },
    ],
    groups: [
      { name: ["Shtesa","Add-ons"], items: [
        { id: "proshute_bf", name: ["Proshutë e skuqur","Bacon"], cal: 90, price: 90, tags: [] },
        { id: "suxhuk_bf", name: ["Suxhuk","Sausage"], cal: 120, price: 90, tags: [] },
        { id: "djathe_bf", name: ["Djathë të bardhë","White cheese"], cal: 80, price: 60, tags: ["dairy"] },
        { id: "spinaq_bf", name: ["Spinaq","Spinach"], cal: 10, price: 30, tags: [] },
        { id: "avokado_bf", name: ["Avokado","Avocado"], cal: 120, price: 90, tags: [] },
        { id: "domate_bf", name: ["Domate","Tomato"], cal: 15, price: 20, tags: [] },
        { id: "bukë_thekur", name: ["Bukë e thekur","Toasted bread"], cal: 120, price: 30, tags: ["gluten"] },
      ] },
    ],
  },
  {
    id: "drinks", name: ["Pije","Drinks"], line: ["Përziej diçka freskuese","Blend something refreshing"],
    sizes: [
      { id: "reg_d", name: ["0.3L","0.3L"], cal: 180, price: 250 },
      { id: "big_d", name: ["0.5L","0.5L"], cal: 260, price: 320 },
    ],
    bases: [
      { id: "qumesht_bajame", name: ["Qumësht bajamesh","Almond milk"], tags: ["nuts"] },
      { id: "uje_kokosi", name: ["Ujë kokosi","Coconut water"], tags: [] },
      { id: "kos_g", name: ["Kos","Greek yogurt"], tags: ["dairy"] },
    ],
    sliders: [
      { id: "sweet", name: ["Ëmbëlsi","Sweetness"], from: ["Pa sheqer","None"], to: ["Shumë e ëmbël","Sweet tooth"], start: 45 },
      { id: "thick", name: ["Dendësia","Thickness"], from: ["E lëngshme","Watery"], to: ["E dendur","Spoonable"], start: 55 },
      { id: "ice", name: ["Akull","Ice"], from: ["Pa akull","None"], to: ["Shumë akull","Extra icy"], start: 40 },
    ],
    groups: [
      { name: ["Fruta","Fruit"], items: [
        { id: "banane", name: ["Banane","Banana"], cal: 105, price: 30, tags: [] },
        { id: "luleshtrydhe", name: ["Luleshtrydhe","Strawberry"], cal: 50, price: 40, tags: [] },
        { id: "boronica", name: ["Boronica","Blueberry"], cal: 40, price: 50, tags: [] },
        { id: "mango", name: ["Mango","Mango"], cal: 60, price: 50, tags: [] },
        { id: "spinaq_d", name: ["Spinaq","Spinach"], cal: 10, price: 30, tags: [] },
      ] },
      { name: ["Shtesa","Add-ins"], items: [
        { id: "gjalpe_kikiriku", name: ["Gjalpë kikiriku","Peanut butter"], cal: 95, price: 50, tags: ["nuts"] },
        { id: "mjalte", name: ["Mjaltë","Honey"], cal: 65, price: 30, tags: [] },
        { id: "fara_chia", name: ["Fara chia","Chia seeds"], cal: 60, price: 40, tags: [] },
        { id: "proteine_pluhur", name: ["Proteinë pluhur","Protein powder"], cal: 120, price: 90, tags: ["dairy"] },
      ] },
    ],
  },
]
