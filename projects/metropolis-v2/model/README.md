# Metropolis Mobility

See [TRANSIT.md](TRANSIT.md) for the new bus map, data sources, live feed setup and camera coverage.

# Metropolis Tirana

Extract the whole archive and open **index.html** in a modern browser with WebGL 2. No installation, build step or API key is needed.

- Drag to move, scroll or pinch to zoom, double-click to zoom in. Q and E (or the arrows beside the compass) turn the city through four directions.
- The band along the bottom is the day in Tirana, from midnight to midnight. Drag it to change the light, or press Tani / Now for the current hour.
- Vendet / Places lists the landmarks and searches streets and named buildings. Lëvizja / Traffic has the cars, bus lines and city cameras.
- Vozit këtu / Drive here starts the GT simulator at the chosen place. Fluturo / Fly starts an aircraft over it.
- From a local file, Copy link gives a position code to paste into the search field of another copy. Online it copies the address.

## How the map is made

[js/relief.js](js/relief.js) turns the OpenStreetMap extract into 3D geometry, square by square, and renders 512-pixel tiles of it with a fixed camera: a shadow map from the sun, a height map for the light that reaches streets and courtyards from the sky, then the picture. A finished tile is kept together with its height, so moving the map is cheap and cars pass behind buildings.

- [js/landmarks.js](js/landmarks.js): simplified models of well-known buildings.
- [data/trees.js](data/trees.js): 32 trees modelled leaf by leaf, with their normals, depth and sky light. Source: [tools/tree.c](tools/tree.c).
- data/view-*.js: the whole city rendered once from each side, by day and by night, for the zoomed-out view.
- The artwork is rendered from map data by this project. It contains no aerial photos, no Google data and no AI-generated images.
- Invented: house colours, balconies, roof details, parked cars and most trees. The ground is flat. The sun rises and sets at the real times but climbs higher than in winter.
- The font is [Archivo](fonts/Archivo-OFL.txt), SIL Open Font License.

## Metropolis GT

A 3D traffic lab of Tirana that runs in real time. Close a street, change the weather or speed up a rush hour, and see what happens. Or press Drive, get into a car and join the traffic yourself.

Open `index.html` in a browser with WebGL. No build step and no server needed.

## Ardin GT driving update

Press **Drive** to start the simulation at normal speed. Realistic is the default. Use **T** to toggle Assisted mode for extra stability. Both use the same four-wheel force model. Press **V** to change paint and **C** for the cockpit. Your last selection is remembered where browser storage is available.

- **WASD or arrows** control the car. Brake with S or Down and hold it for about 0.4 seconds once stopped to back up. Space applies the handbrake.
- **C** cycles through the chase, cockpit and high cameras. **R** places you back on a nearby street.
- **P** toggles self-driving. Manual input takes over. **M** opens the map.
- Drivers anticipate bends and yield at unmarked crossings. Lane changes reserve space in both lanes. Congestion, occasional collisions and recovery of stuck vehicles are still possible.
- The roads and buildings beyond the playable area are generated scenery, based on nearby street patterns. They are deliberately blurred and excluded from navigation. The car slows approaching the outer boundary.
- Run `node tests/dynamics.cjs` for dry and wet stopping distances, weight transfer, steering and recovery. Run `node tests/driving.cjs` to check handling and turn continuity. Run `node tests/tests.js` to check road geometry, weather and traffic.

### Handling notes

The simulated 1,380 kg coupe uses a rear-biased AWD split, six gears, variable slip angles, combined braking and cornering grip, and a separate load and steering angle for each wheel. Braking and cornering shift load between tyres. The extra stability mode applies a stronger corrective yaw moment. The tyres follow the mapped road and bridge surfaces. Body pitch and roll are sprung visual responses. The tyre forces are an approximation, with no full suspension linkage or deformation model. Collision response still uses simplified shapes.

## What is real and what is simulated

| | |
|---|---|
| Roads, buildings, signs, signals | OpenStreetMap, extract of 22 December 2026 |
| Clock and daylight | Real time in Tirana |
| Weather | Live from [Open-Meteo](https://open-meteo.com/) |
| Bridges and underpasses | Mapped in OpenStreetMap. Their heights are estimates, and the ground is flat |
| House colours, shops, balconies, people | Invented, for the view from the street |
| Satellite photos, 1976 to 2018 | Live from the viewing service of [ASIG](https://geoportal.asig.gov.al/en), the State Authority for Geospatial Information. Not stored in this project |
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

The new playable Ardin GT is built procedurally in js/mycar.js. The unused original data/car.js is retained for reference. It is based on [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: logos removed, simplified, shade baked in.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Extract by Geofabrik. Weather data by Open-Meteo, CC BY 4.0. three.js, MIT. Built with the help of AI tools.
