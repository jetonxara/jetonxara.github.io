/* Trains the driver on random tracks, tests it on tracks it has never seen, and writes brain.js
   Run:  node train.js */
const fs = require('fs'), Sim = require('./sim.js');
let seed = 11;                                                     // fixed seed, so everybody gets the same result
const random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const CARS = 120, GENERATIONS = 160, TRACKS = 5, TEST = 300;
function lap(track, brain) {
  const car = Sim.newCar(track, brain);
  while (car.alive && !car.lap && car.time < 60) Sim.drive(track, car);
  return car;
}
let brains = Array.from({ length: CARS }, () => Sim.randomBrain(random));
for (let g = 1; g <= GENERATIONS; g++) {
  const tracks = Array.from({ length: TRACKS }, () => Sim.randomTrack(random));   // new tracks every time, so it cannot memorise one
  const scores = brains.map(b => tracks.reduce((sum, t) => sum + Sim.score(lap(t, b)), 0));
  if (g % 20 === 0 || g === 1) console.log(`generation ${g}: best score ${(Math.max(...scores) / TRACKS).toFixed(2)}`);
  if (g < GENERATIONS) brains = Sim.nextGeneration(brains, scores, random, g < 60 ? .4 : g < 120 ? .2 : .1);
}
// Choose the most reliable of the last group on fresh tracks, then test only that one on other fresh tracks
const pick = Array.from({ length: 40 }, () => Sim.randomTrack(random));
const best = brains.slice(0, 20).map(b => [pick.reduce((s, t) => s + Sim.score(lap(t, b)), 0), b]).sort((a, b) => b[0] - a[0])[0][1];
const results = Array.from({ length: TEST }, () => Sim.randomTrack(random)).map(t => [t, lap(t, best)]);
const finished = results.filter(([, c]) => c.lap);
const speed = finished.reduce((s, [t, c]) => s + t.length / c.lap, 0) / finished.length;
console.log(`Finished a clean lap on ${finished.length} of ${TEST} new tracks, ${(speed * 3.6).toFixed(0)} km/h on average`);
fs.writeFileSync('brain.js', `// Made by train.js\nconst TRAINED = ${JSON.stringify({ finished: finished.length, tested: TEST, kmh: Math.round(speed * 3.6), genes: [...best].map(x => +x.toFixed(4)) })};\n`);
