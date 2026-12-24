# PlateCraft

A restaurant app where guests build their own dish instead of choosing one from a list. The restaurant decides which ingredients exist, the guest puts them exactly where they want, and stock, kitchen and supplier follow by themselves.

This is a working demo that runs in the browser. There are no real orders or payments.

## Three sides, one restaurant

- **Guest:** build a pizza, burger or bowl piece by piece, mark allergies, order, and follow the order live
- **Kitchen:** tickets with a picture of the exact dish and a list to tick off. Burgers are listed from the bottom up
- **Restaurant:** add ingredients with a photo from the phone, set cost, price and stock, and see what sells

## What happens by itself

- An order takes its portions off the stock
- A sold-out ingredient disappears for every guest at once, also from open baskets
- Low stock is ordered from the supplier and filled up on arrival
- A price is suggested from what an ingredient costs
- Ingredients with an allergen the guest marked are locked

## How it works

- Plain JavaScript without a framework. All three sides read one store ([src/store.js](src/store.js)) that also keeps other open tabs in step
- The food was modelled with code and rendered in Blender ([kitchen](kitchen)). [src/plate.js](src/plate.js) stacks the pictures from one fixed angle, so any combination fits together
- [src/cutout.js](src/cutout.js) cuts food out of a photo in the browser: it works out the colour and light of the table, follows it inwards from the border, and leaves the food

## Run it

Browsers only allow the photo tools over http, so start any small server here and open the address it shows:

    python3 -m http.server

After changing something in `src`:

    npm install
    npm run build

The test uses the app like a guest, a cook and an owner, and ends with 1,500 random clicks. It needs Python with Playwright:

    npm run single
    python3 test/test.py PlateCraft.html

## Credits

Typeface: [Instrument Sans](https://github.com/Instrument/instrument-sans), [SIL Open Font License](src/font-LICENSE.txt). Built with the help of AI tools.
