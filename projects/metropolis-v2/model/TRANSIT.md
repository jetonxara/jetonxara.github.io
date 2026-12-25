# Metropolis Mobility

Extract the folder and open index.html. Choose Traffic & buses (Trafiku dhe autobusët), choose Buses and select a line. Click a nearby estimated arrival or a stop to fly there. The traffic tab shows virtual vehicle counts and mean speed. Turn on simulated congestion to see queue speeds. Drive opens a separate 3D simulation near the map centre. The two views share roads and data, but start independent simulations.

## What the map shows

- Schedule data created and provided by Municipality of Tirana, Directorate of Transportation and Road Traffic
- [Municipal GTFS](https://pt.tirana.al/gtfs/gtfs.zip) version 2026-12-21. The transformed schedule in data/transit.js is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Coordinates were projected, times compacted and trips grouped into patterns. Coverage depends on the service calendar. Bus estimates use local Tirana time, service exceptions, stop times and route distance. Amber labels mean timetable, green labels mean recent reports.
- The simulator uses approximate continuous portions of the route shapes matched to the existing OpenStreetMap graph. See README.md for OSM attribution. The 3D buses serve selected stops with simulated dwell and queues. They are generic low-floor buses, independent of GPS and exact departure times. Nearby service may differ between the map and simulator.
- Traffic and transit links open Google Maps separately at the current location. No Google data is extracted. The 17 [city camera](https://tirana.al/kamera-trafiku) locations request stills only when selected in the panel. Availability and freshness depend on the city. No image analysis feeds the cars.
- To rebuild with a compatible municipal feed, copy tools/convert.py and tools/match.cjs to the directory containing the Metropolis folder alongside gtfs.zip. Run python convert.py and then node match.cjs from there. Back up the old data first and check the new feed terms.

## Optional measurements

No live provider is enabled. Serve Metropolis locally with python -m http.server 8000 --bind 127.0.0.1 and open http://127.0.0.1:8000/. Set window.METROPOLIS_FEED in feeds.js to an authorized HTTPS JSON URL allowing your origin, or a local relative path. Keep credentials on the server. Each poll expects a full snapshot with either or both arrays. Example with illustrative expired timestamps:

    {"vehicles":[{"lat":41.327,"lon":19.819,"bearing":30,"route":"1","trip":"123","time":1700000000}],
     "segments":[{"lat":41.327,"lon":19.819,"bearing":30,"kmh":14,"time":1700000000}]}

Times are Unix seconds. Bearings are clockwise from north. Use municipal route_id and trip_id strings. Matching trips replace their estimates. Recent street speeds appear in blue and influence matched NPC roads. Updates poll every 45 seconds and expire after 120 seconds.

For an authorized GTFS Realtime FULL_DATASET vehicle feed, install gtfs-realtime-bindings with pip, set the VEHICLE_URL environment variable to its HTTPS address and run python tools/vehicles.py alongside the local server. Set the feed in feeds.js to './vehicles.json'. The helper expects vehicle timestamps and route IDs. Missing bearings default to north. Keep this server local and respect provider refresh limits. This adapter has no bundled upstream service.

Tests from this folder use node tests/mobility.cjs, node tests/driving.cjs and node tests/dynamics.cjs.
