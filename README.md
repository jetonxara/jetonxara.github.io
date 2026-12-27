# Jeton Xara: portfolio

My portfolio website and the concept projects in it. Everything is plain HTML, CSS and JavaScript, and runs without a build step; only PlateCraft is bundled, with its source next to it. Timon and Metropolis use three.js for their 3D view; Metropolis V2 has its own WebGL2 engine, and CesiumJS for the real city. The simulators, brain and training are written from zero.

**Live site:** https://jetonxara.github.io

| Project | What it does |
|---|---|
| [Vatra OS](projects/vatra-os) | The page about my own small Linux system: its own init, package system and desktop, in Rust and C. The menu of the page takes the shape of the desktop style you pick. Beta, with the code at [jetonxara/vatra-os](https://github.com/jetonxara/vatra-os) |
| [Porta](projects/porta) | A 16-bit computer built from 10,328 NAND gates, with its own operating system: windows, a code editor, a graphing calculator and a Fillo compiler that runs on the chip |
| [Metropolis V2](projects/metropolis-v2) | Tirana as a 3D miniature that helps you choose where to live: what is close on foot, sun, and calculated street noise. Close streets, build towers and watch simulated traffic adapt, ride a bus, or fly. In Albanian and English. Can switch to Google's real 3D city with a free Cesium key |
| [Metropolis](projects/metropolis) | Tirana in 3D, in real time: 47,930 buildings, live weather and up to 3,000 simulated cars. Close a street and compare the traffic, or drive through the city yourself |
| [PlateCraft](projects/platecraft) | A restaurant app where guests build any dish from the ingredients the restaurant adds. Guest, kitchen and restaurant work together live, and stock, sold-out items and supplier orders follow by themselves |
| [Fillo](projects/fillo) | A programming language in Albanian that works like Python, with its own compiler, virtual machine, lessons and guide. A small neural network, trained from zero, writes Fillo code from questions in Albanian or English. Programs can be exported to Python |
| [Timon](projects/timon) | A small neural network that teaches itself to drive in 3D. Finished 287 of 300 unseen tracks |
| [Fije](projects/clothing-shop) | Online clothing shop with colours, sizes, cart and a demo checkout |
| [Kthesa](projects/bar) | Cocktail bar with recipes and a room you can turn to choose a table |
| [Vale & Orsett](projects/law-firm) | Law firm website that guides visitors to the right lawyer |
| [Sedef](projects/beauty-studio) | Beauty studio website with prices and appointment booking |

The businesses are invented. Bookings stay in the browser and nothing is sent.

The real city in Metropolis V2 is streamed from Google Maps through Cesium ion and is not stored here. Its bus timetable is from the Municipality of Tirana (CC BY-SA 4.0), and its landmark photos are from Wikimedia Commons, credited under each picture.

The map in both versions of Metropolis is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), and the weather in the first one is from [Open-Meteo](https://open-meteo.com/).

Photos in Sedef are from [Pexels](https://www.pexels.com/license/). The pictures in Fije, Kthesa and Vale & Orsett, and the illustrated book covers and wood in Fletë, were made with AI.

The fonts in Vatra OS are Familjen Grotesk and JetBrains Mono (SIL Open Font License, texts in its `fonts` folder).

Built with the help of AI tools.
