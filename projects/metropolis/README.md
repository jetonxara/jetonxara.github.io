# Metropolis

A 3D traffic lab of Tirana that runs in real time. Close a street, change the weather or speed up a rush hour, and see what happens. Or press Drive, get into a car and join the traffic yourself.

Open `index.html` in a browser with WebGL. No build step and no server needed.

## What is real and what is simulated

| | |
|---|---|
| Roads, buildings, signs, signals | OpenStreetMap, extract of 22 December 2026 |
| Clock and daylight | Real time in Tirana |
| Weather | Live from [Open-Meteo](https://open-meteo.com/) |
| Bridges and underpasses | Mapped in OpenStreetMap. Their heights are estimates, and the ground is flat |
| House colours, shops, balconies, people | Invented, for the view from the street |
| Satellite photos, 1976 to 2018 | Would come live from the viewing service of [ASIG](https://geoportal.asig.gov.al/en), the State Authority for Geospatial Information. Built, but switched off here until they confirm that it may be used |
| Cars and signal phases | Simulated. The number of cars follows a typical day, not a measurement |

## How it works

- [js/network.js](js/network.js): the street network and the route search (A*)
- [js/heights.js](js/heights.js): finds the 164 places where roads cross without meeting, decides what passes under what, and works out even ramps
- [js/decks.js](js/decks.js): bridges, walls, pillars and underpasses. Every metre of a wall first looks at what is around it, so none stands across a road
- [js/ground.js](js/ground.js): roads, lane lines, zebra crossings, parks and water, drawn directly by shaders. No ground picture is ever painted, so nothing freezes and every line is sharp
- [js/photo.js](js/photo.js): aerial photos on the ground and the roofs, with six years to choose from
- [js/rain.js](js/rain.js): falling rain and the rings where drops land
- [js/world.js](js/world.js): the city at street level: sky, haze, facades, car bodies and lights at night
- [js/physics.js](js/physics.js): realistic driving: engine torque, six gears, weight shift, tyre slip, handbrake and springs
- [js/drive.js](js/drive.js): collisions, directions, cameras, sound, and a car that drives itself
- [js/mycar.js](js/mycar.js) and [js/fleet.js](js/fleet.js): your car, tyre marks and smoke, and the cars of the traffic
- [js/looks.js](js/looks.js): house fronts, shops and solid balconies, chosen from the number of each house
- [js/bigmap.js](js/bigmap.js): the city map while you drive: tap a place to go there
- [js/edge.js](js/edge.js): the blur and the mist where the data ends
- [js/traffic.js](js/traffic.js): every car keeps its distance, stops at red, gives way, changes lanes, drives around you when you block the road, and looks for another road when it is stuck
- [js/live.js](js/live.js): clock, weather and the pattern of the day
- [js/scene.js](js/scene.js), [js/streets.js](js/streets.js): drawing, with three.js

The adaptive signals use a small Q-learning table that was trained offline.

A car that stands for three minutes leaves the jam and joins again further on, as professional simulators do. "Jams cleared" shows how often.

## Driving

W A S D or arrows, Space for the handbrake, C camera, P self-driving, R back on the road, H horn, Escape for the map. A game controller works too. On a phone there is a steering pad and two pedals.

## Tests

```
node tests/tests.js
```

## Credits

The car you drive is based on [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: logos removed, simplified, shade baked in.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Extract by Geofabrik. Weather data by Open-Meteo, CC BY 4.0. three.js, MIT. Built with the help of AI tools.
