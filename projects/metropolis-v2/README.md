# Metropolis V2.1

Tirana in 3D, as a miniature and for real, with one camera, one sun and one set of changes.

**Open it:** https://jetonxara.github.io/projects/metropolis-v2/

- **Change the city:** close or widen a street, build a new one, add a tower. Traffic reacts day by day until it settles
- **Light:** pull the sun along its true path, or tap a building to see how many hours of sun each floor gets
- **Places:** 14 landmarks with history, facts, sources and photos, in Albanian and English
- **Challenges:** three tasks for a mayor
- **Fly:** a small plane over the city, with twelve rings if you want them
- **Share:** every change fits into a link

The miniature opens straight away. The real city is Google's 3D model, streamed through Cesium ion, and asks for a free Cesium ion key once. The key stays in the browser.

## How it works

| File | Job |
| --- | --- |
| `toy.js`, `build.js` | the miniature: a WebGL2 engine without a library. All surfaces are made by shaders |
| `brain.js`, `traffic.js` | where the traffic goes (user equilibrium on 9,485 junctions, in a worker) and the cars you see |
| `real.js`, `marks.js` | the real city: streaming, light of the hour, and your changes as marks on top. Google's model is never changed |
| `solid.js`, `plan.js`, `sunpath.js` | what you tap, sun hours, changes and links, the arc of the sun |
| `flight.js`, `camera.js`, `places.js`, `app.js` | flying, moving, the places, and everything you press |
| `data.js`, `flows.js`, `extra.js` | the packed map, the traffic and the zebra crossings |

## Real, simulated, drawn

Streets, building outlines, signals and mapped trees are from OpenStreetMap, 22 December 2026. Cars are a simulation, not live traffic. Buses follow the published timetable, not GPS. Facades, balconies, parked cars and many heights of the miniature are invented or estimated, and its ground is flat.

## Sources

Map: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Bus timetable: Municipality of Tirana, CC BY-SA 4.0. Real city: Google Maps and Cesium ion, streamed and not stored. Photos: Wikimedia Commons, with author and licence under each picture. CesiumJS, Apache 2.0. earcut, ISC. Mona Sans, SIL Open Font License. Built with the help of AI tools.
