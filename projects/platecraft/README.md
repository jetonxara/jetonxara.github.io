# PlateCraft

Build your own dish in 3D: pizza, burger, byrek, pasta, ramen, salad, breakfast or a drink. Every ingredient falls onto what is already there, cheese melts in the oven, the byrek gets cut open, fruit turns into a smoothie. Albanian and English, phone and laptop.

This is a demonstration. No order is sent and nothing is paid.

## Try it

Open `index.html`. Tap an ingredient or drag it to an exact spot, turn the dish with a finger or the mouse, then finish it.

## How it works

| Part | What it does |
| --- | --- |
| `src/menu.js` | 8 dishes, 89 ingredients, prices, calories, allergens |
| `src/shapes.js` | Small helpers that turn a few numbers into food-like shapes |
| `src/looks.js` | One shader for almost all food: two colours, grain, relief, light that glows through, browning |
| `src/pantry.js` | Every ingredient, modelled and painted in code. No 3D files, no photos |
| `src/pile.js` | The pile: a height map remembers how high the food is, so pieces lean on each other, come to rest and shade each other |
| `src/dishes/` | One file per dish, with its own finish: oven, blender, tossing, closing the burger |
| `src/stage.js` | Light, camera, oven, steam. Draws only while something moves and lowers its resolution on slow machines |
| `src/order.js` | Prices, allergens, and the short code that stores a dish in a link |
| `src/app.js` | Home page, builder, basket, order ticket |

Allergies are checked against doughs, broths and other bases too, not only against toppings.

## Build and test

```
npm install
npm run build     # app.js, app.css, assets/
npm run single    # everything in one file, PlateCraft.html
```

`test/tests.js` plays every dish at random (add, remove, resize, finish, reopen) and checks prices, links and that no piece ends up in the air.

Made by Jeton Xara with the help of AI tools. 3D drawing: [three.js](https://threejs.org) (MIT). Font: Gabarito (OFL).
