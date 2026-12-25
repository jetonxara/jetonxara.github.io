# Metropolis Tirana

The real Tirana in 3D, in the light of any hour. The buildings, trees and hills are Google's Photorealistic 3D Tiles, streamed live. Metropolis adds sunlight and shadows, a lit night, timetable buses, simulated traffic, a flight and a tour.

## Start it

1. Create a free account at https://ion.cesium.com/signup
2. Open https://ion.cesium.com/tokens and copy the default token.
3. Double-click `index.html` and open it in Chrome or Edge.
4. Paste the token on the first screen. It stays in your browser.

The page needs internet. A preview inside another app may block the 3D city, so use the browser itself.

## Put it online

Copy the whole folder to any static host, GitHub Pages included. For a page that opens for everybody, create a second token in Cesium ion with these limits, and write it in `config.js`:

- Scope: `assets:read` and `geocode`
- Allowed URLs: only your own address

Visitors can read a token in `config.js`. The URL limit is what protects it.

The free Cesium ion plan is for non-commercial use and has a monthly limit on how often the 3D city can be opened. Check https://cesium.com/platform/cesium-ion/pricing/ before you share the page widely. When the limit is reached, the page says so and offers the drawn model.

## Controls

| | |
|---|---|
| Move | drag, or arrow keys |
| Turn and tilt | right-drag, Shift and drag, Q and E; two fingers on a phone |
| Zoom | scroll, pinch, + and − |
| Travel along | tap a bus or a car |
| Flight | arrows steer, W and S change speed, Esc lands |

Links can hold a place, an hour and a language: `#at=pyramid&ora=1170&lang=en` (`ora` is minutes after midnight).

## What is real and what is not

- **Buildings, trees, terrain:** Google Maps, made from aerial photographs. They show the city on the day of the photographs, and look soft from very close.
- **Sun and shadows:** the true position of the sun in Tirana today.
- **Lit windows and lamps:** invented, placed from OpenStreetMap buildings and streets.
- **Buses:** the municipal timetable, not GPS.
- **Cars and aircraft:** simulated.

## Files

- `js/city.js` light, shadows and night on Google's model
- `js/director.js` camera
- `js/cover.js`, `data/cover.js` the opening: 1,240 km of real streets, drawn outward from the square
- `js/sun.js` the sun path for choosing the time
- `js/fleet.js`, `js/life.js` vehicles and traffic
- `js/places.js` places and the tour. Add your own here
- `js/app.js` the interface
- `js/disk.js` is used only when the page is opened by double-click
- `model/` the drawn model of Tirana and the driving simulator. They need no key

## Rules to keep

- The Google Maps and Cesium ion logos and the data credits must stay visible.
- Google's model may not be saved, exported or used offline. Metropolis only streams it.

## Credits

- 3D city: Google Maps, through Cesium ion
- Engine: CesiumJS, Apache 2.0
- Streets and buildings for the light and traffic: © OpenStreetMap contributors, ODbL
- Timetable: Municipality of Tirana, CC BY-SA 4.0 (see `model/TRANSIT.md`)
- Font: Mona Sans, SIL Open Font License (`fonts/MonaSans-OFL.txt`)
