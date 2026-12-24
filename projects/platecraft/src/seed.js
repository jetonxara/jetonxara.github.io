// What the example restaurant starts with. The owner can change every line of it in the app
// key: picture from the library. per: pieces in one portion. uses: where it can go
const i = (id, en, sq, group, uses, price, cost, stock, tags = [], more = {}) => ({ id, name: [en, sq], group, uses: uses.split(' '), price, cost, stock, par: Math.max(20, stock), low: 6, tags, on: true, key: id, ...more })
const pb = 'pizza bowl', all = 'pizza bowl burger'
export const INGREDIENTS = [
  i('dough', 'Pizza dough', 'Brumë pice', 'base', 'pizza', 350, 80, 40, ['gluten']),
  i('bun', 'Sesame bun', 'Simite me susam', 'base', 'burger', 150, 45, 36, ['gluten']),
  i('greens', 'Green leaves', 'Sallatë jeshile', 'base', 'bowl', 280, 70, 24),
  i('rice', 'Rice', 'Oriz', 'base', 'bowl', 260, 45, 40),
  i('pasta', 'Penne', 'Makarona pene', 'base', 'bowl', 300, 60, 34, ['gluten']),
  i('tomatosauce', 'Tomato sauce', 'Salcë domatesh', 'sauce', 'pizza', 60, 15, 50),
  i('whitesauce', 'White sauce', 'Salcë e bardhë', 'sauce', 'pizza', 90, 25, 30, ['dairy']),
  i('pesto', 'Pesto', 'Pesto', 'sauce', 'pizza', 120, 45, 18, ['nuts', 'dairy']),
  i('ketchup', 'Ketchup', 'Keçap', 'sauce', 'burger', 30, 8, 60),
  i('mayo', 'Mayonnaise', 'Majonezë', 'sauce', 'burger', 30, 8, 60, ['egg', 'mustard']),
  i('mozzarella', 'Mozzarella', 'Mocarela', 'cheese', 'pizza burger', 140, 50, 44, ['dairy']),
  i('cheddar', 'Cheddar', 'Djathë çedar', 'cheese', 'burger', 80, 28, 40, ['dairy']),
  i('feta', 'White cheese', 'Djathë i bardhë', 'cheese', pb, 120, 42, 26, ['dairy']),
  i('parmesan', 'Parmesan', 'Parmixhan', 'cheese', pb, 130, 50, 22, ['dairy']),
  i('pepperoni', 'Pepperoni', 'Sallam pikant', 'meat', pb, 160, 55, 30),
  i('ham', 'Ham', 'Proshutë', 'meat', pb, 150, 50, 28),
  i('bacon', 'Bacon', 'Pançetë', 'meat', all, 160, 58, 26),
  i('chicken', 'Grilled chicken', 'Pulë e pjekur', 'meat', pb, 180, 65, 30),
  i('beef', 'Beef patty', 'Qofte viçi', 'meat', 'burger', 260, 105, 32),
  i('crispy', 'Crispy chicken', 'Pulë krokante', 'meat', 'burger', 240, 90, 24, ['gluten']),
  i('veggie', 'Chickpea patty', 'Qofte qiqrash', 'veg', 'burger', 200, 60, 16),
  i('tomato', 'Tomatoes', 'Domate', 'veg', all, 60, 16, 48),
  i('mushroom', 'Mushrooms', 'Kërpudha', 'veg', pb, 90, 28, 34),
  i('olive', 'Olives', 'Ullinj', 'veg', pb, 80, 24, 36),
  i('pepper', 'Peppers', 'Speca', 'veg', pb, 70, 20, 30),
  i('onion', 'Red onion', 'Qepë e kuqe', 'veg', all, 40, 9, 50),
  i('basil', 'Basil', 'Borzilok', 'veg', pb, 50, 14, 20),
  i('lettuce', 'Lettuce', 'Marule', 'veg', 'burger', 40, 10, 40),
  i('cucumber', 'Cucumber', 'Kastravec', 'veg', 'bowl burger', 50, 12, 38),
  i('corn', 'Sweetcorn', 'Misër', 'veg', pb, 50, 14, 32),
  i('egg', 'Egg', 'Vezë', 'extra', all, 70, 22, 30, ['egg']),
  i('crouton', 'Croutons', 'Bukë e thekur', 'extra', 'bowl', 40, 10, 30, ['gluten']),
]
// In the picture library, but not on the menu yet
export const LIBRARY = [
  i('prawn', 'Prawns', 'Karkaleca deti', 'meat', pb, 290, 120, 20, ['shell']),
  i('salmon', 'Salmon', 'Salmon', 'meat', pb, 280, 115, 20, ['fish']),
  i('avocado', 'Avocado', 'Avokado', 'veg', pb, 150, 60, 20),
  i('chili', 'Chilli', 'Spec djegës', 'veg', pb, 50, 12, 20),
  i('pineapple', 'Pineapple', 'Ananas', 'extra', pb, 90, 28, 20),
]
// Ideas to start from. Everything in them can be changed
export const IDEAS = [
  { type: 'pizza', name: ['Margherita', 'Margarita'], sauce: 'tomatosauce', cheese: 'mozzarella', add: ['basil'] },
  { type: 'burger', name: ['Double cheese', 'Dopio me djathë'], add: ['mayo', 'lettuce', 'beef', 'cheddar', 'beef', 'cheddar', 'tomato', 'onion', 'ketchup'] },
  { type: 'bowl', name: ['Chicken and rice', 'Pulë me oriz'], base: 'rice', add: ['chicken', 'corn', 'cucumber', 'tomato', 'egg'] },
  { type: 'pizza', name: ['Meat lover', 'Për mishngrënës'], sauce: 'tomatosauce', cheese: 'mozzarella', add: ['pepperoni', 'ham', 'bacon', 'onion'] },
  { type: 'bowl', name: ['Greek salad', 'Sallatë greke'], base: 'greens', add: ['tomato', 'cucumber', 'feta', 'olive', 'onion'] },
  { type: 'burger', name: ['Crispy chicken', 'Pulë krokante'], add: ['mayo', 'lettuce', 'crispy', 'cheddar', 'bacon', 'tomato'] },
]
