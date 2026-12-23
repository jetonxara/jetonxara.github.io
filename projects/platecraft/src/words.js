// All words in the app, Albanian first. t('key') gives the current language.
export const WORDS = {
  title: ['Mos porosit një pjatë. Krijoje vetë.', "Don't order a dish. Build it yourself."],
  intro: ['Zgjidh çfarë të ha zemra dhe ndërtoje në 3D, përbërës pas përbërësi.', 'Pick what you feel like and build it in 3D, one ingredient at a time.'],
  mine: ['Krijimet e mia', 'My creations'], back: ['Të gjitha pjatat', 'All dishes'], base: ['Baza', 'Base'], taste: ['Shija', 'Taste'], size: ['Madhësia', 'Size'],
  undo: ['Zhbëje', 'Undo'], clear: ['Fillo nga e para', 'Start over'], surprise: ['Më befaso', 'Surprise me'], save: ['Ruaje', 'Save'], saved: ['U ruajt te krijimet e tua', 'Saved to your creations'], share: ['Ndaje', 'Share'], copied: ['Lidhja u kopjua', 'Link copied'], nocopy: ['Kopjoje lidhjen nga adresa lart', 'Copy the link from the address bar'],
  add: ['Shto në shportë', 'Add to basket'], update: ['Ruaj ndryshimet', 'Save changes'], again: ['Ndryshoje', 'Change it'], hint: ['Prek një përbërës, ose tërhiqe mbi pjatë', 'Tap an ingredient, or drag it onto the dish'], first: ['Shto të paktën një përbërës', 'Add at least one ingredient'],
  pizza: ['Fute në furrë', 'Put it in the oven'], burger: ['Mbylle burgerin', 'Close the burger'], byrek: ['Piqe byrekun', 'Bake the byrek'], pasta: ['Përzieji makaronat', 'Toss the pasta'], ramen: ['Shërbeje', 'Serve it'], salad: ['Përzieje sallatën', 'Toss the salad'], breakfast: ['Skuqi vezët', 'Fry the eggs'], drinks: ['Përzieje pijen', 'Blend it'],
  pizzaB: ['Po piqet…', 'Baking…'], byrekB: ['Po piqet…', 'Baking…'], busy: ['Edhe pak…', 'Almost there…'],
  basket: ['Shporta', 'Basket'], empty: ['Shporta është bosh. Zgjidh një pjatë dhe ndërtoje.', 'Your basket is empty. Pick a dish and build it.'], close: ['Mbylle', 'Close'], edit: ['Ndrysho', 'Edit'], remove: ['Hiqe', 'Remove'], more: ['Shto një', 'Add one'], less: ['Hiq një', 'Remove one'],
  when: ['Kur ta sjellim?', 'When should we bring it?'], asap: ['Sa më shpejt, 25–40 min', 'As soon as possible, 25–40 min'], where: ['Ku ta sjellim?', 'Where should we bring it?'], street: ['Rruga, pallati, kati', 'Street, building, floor'], needstreet: ['Shkruaj adresën që të vazhdojmë', 'Write the address to continue'],
  fee: ['Dërgesa', 'Delivery'], total: ['Totali', 'Total'], cal: ['kalori', 'calories'], order: ['Bëj porosinë', 'Place the order'], demo: ['Kjo është një demonstrim: nuk dërgohet asnjë porosi dhe nuk paguhet asgjë.', 'This is a demonstration: no order is sent and nothing is paid.'],
  ticket: ['Porosia', 'Order'], s0: ['U pranua', 'Accepted'], s1: ['Në kuzhinë', 'In the kitchen'], s2: ['Rrugës', 'On its way'], s3: ['Në derën tënde. Të bëftë mirë!', 'At your door. Enjoy!'], fresh: ['Porosit diçka tjetër', 'Order something else'], to: ['Adresa', 'Address'], at: ['Ora', 'Time'], soon: ['Sa më shpejt', 'As soon as possible'],
  allergies: ['Alergjitë', 'Allergies'], allergyHelp: ['Shëno çfarë nuk mund të hash. Ne e mbyllim çdo përbërës, brumë ose bazë që e përmban.', "Mark what you can't eat. We block every ingredient, dough and base that contains it."], allergyNote: ['Të dhënat janë shembull për këtë demonstrim. Mos u mbështet te ato për një alergji të vërtetë.', "The data is an example for this demonstration. Don't rely on it for a real allergy."],
  has: ['ka', 'has'], nobase: ['Të gjitha bazat e kësaj pjate kanë:', 'Every base of this dish contains:'], stop: ['Pjata përmban', 'This dish contains'], free: ['e përfshirë', 'included'], sound: ['Zëri', 'Sound'], enough: ['Mjaft nga kjo, nuk zë më shumë', "That's plenty, no more fits"], broken: ['Ky shfletues nuk e hap dot kuzhinën 3D. Provo Chrome, Edge ose Safari të përditësuar.', "This browser can't open the 3D kitchen. Try an up-to-date Chrome, Edge or Safari."], remove1: ['Hiq një nga', 'Remove one'], about: ['Projekt nga', 'A project by'], balanced: ['E balancuar', 'Balanced'],
}
let lang = 0
export const setLang = n => { lang = n; document.documentElement.lang = n ? 'en' : 'sq' }
export const getLang = () => lang
export const t = k => WORDS[k][lang]
export const n = pair => pair[lang]
