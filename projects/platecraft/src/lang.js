// Two languages, written next to each other so that neither is forgotten
let lang = 'en'
export const setLang = l => { lang = l; document.documentElement.lang = l }
export const getLang = () => lang
export const L = (en, sq) => (lang === 'sq' ? sq : en)
export const N = pair => pair[lang === 'sq' ? 1 : 0] || pair[0] || pair[1]
export const money = v => Math.round(v).toString().replace(/\B(?=(\d{3})+$)/g, '\u202f') + '\u00a0L'
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const TAGS = { gluten: ['Gluten', 'Gluten'], dairy: ['Milk', 'Qumësht'], egg: ['Egg', 'Vezë'], fish: ['Fish', 'Peshk'], shell: ['Shellfish', 'Fruta deti'], nuts: ['Nuts', 'Arra'], mustard: ['Mustard', 'Mustardë'], soy: ['Soy', 'Sojë'] }
export const GROUPS = { base: ['Base', 'Baza'], sauce: ['Sauces', 'Salcat'], cheese: ['Cheese', 'Djathërat'], meat: ['Meat and fish', 'Mish e peshk'], veg: ['Vegetables', 'Perime'], extra: ['Extras', 'Të tjera'] }
export const DISHES = { pizza: ['Pizza', 'Pica'], burger: ['Burger', 'Burger'], bowl: ['Bowl', 'Tas'] }
