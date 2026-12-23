/* The driving simulator and the brain. Used by the web page and by train.js.
   Units are metres and seconds. The world is 100 x 64 metres. */
const Sim = (() => {
  const WIDTH = 100, HEIGHT = 64, HALF_ROAD = 3.4, POINTS = 360, DT = 1 / 30;
  const CELL = 0.25, COLS = WIDTH / CELL, ROWS = HEIGHT / CELL;
  const EYES = [-1.4, -0.8, -0.35, 0, 0.35, 0.8, 1.4], SIGHT = 26;    // directions the car can look, and how far
  const INPUTS = EYES.length + 1, HIDDEN = 8, OUTPUTS = 2;            // +1 input: its own speed
  const GENES = (INPUTS + 1) * HIDDEN + (HIDDEN + 1) * OUTPUTS;       // every weight in the brain: 90 numbers

  /* ---------- Tracks ---------- */
  // Spreads points evenly along a closed line
  function resample(line, count) {
    const pts = [...line, line[0]], sums = [0];
    for (let i = 1; i < pts.length; i++) sums.push(sums[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = sums.at(-1), out = [];
    for (let i = 0, k = 0; i < count; i++) {
      const at = total * i / count;
      while (sums[k + 1] < at) k++;
      const f = (at - sums[k]) / (sums[k + 1] - sums[k] || 1);
      out.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]);
    }
    return { points: out, length: total };
  }
  const smooth = (pts, times) => {
    for (; times > 0; times--) pts = pts.map((p, i) => { const a = pts.at(i - 1), b = pts[(i + 1) % pts.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    return pts;
  };
  // Turns a line into a track, or returns { error } when a car could not drive it
  function makeTrack(line) {
    const { points, length } = resample(line, POINTS), gap = length / POINTS;
    if (length < 90) return { error: 'That track is too short. Draw a bigger loop.' };
    for (let i = 0; i < POINTS; i++) {
      const [x, y] = points[i];
      if (x < 5 || y < 5 || x > WIDTH - 5 || y > HEIGHT - 5) return { error: 'Keep the track inside the field.' };
      const a = points.at(i - 6), b = points[(i + 6) % POINTS];
      let turn = Math.atan2(b[1] - y, b[0] - x) - Math.atan2(y - a[1], x - a[0]);
      turn = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      if (6 * gap / (turn || 1e-6) < HALF_ROAD + 0.9) return { error: 'One corner is too sharp. Draw it rounder.' };
      for (let j = i + Math.ceil(16 / gap); j < POINTS && j - i < POINTS - 16 / gap; j++)
        if (Math.hypot(points[j][0] - x, points[j][1] - y) < 2 * HALF_ROAD + 1.4) return { error: 'The road crosses or touches itself. Leave more space.' };
    }
    // A map with the distance to the middle of the road, and the nearest point, for every 25 cm
    const dist = new Float32Array(COLS * ROWS), near = new Int16Array(COLS * ROWS);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      let best = 1e9, at = 0;
      for (let i = 0; i < POINTS; i += 2) { const dx = points[i][0] - c * CELL, dy = points[i][1] - r * CELL, d = dx * dx + dy * dy; if (d < best) { best = d; at = i; } }
      dist[r * COLS + c] = Math.sqrt(best); near[r * COLS + c] = at;
    }
    return { points, length, dist, near };
  }
  function randomTrack(random = Math.random) {
    for (;;) {
      const n = 9 + Math.floor(random() * 5), knots = [];
      for (let i = 0; i < n; i++) {
        const a = (i + (random() - .5) * .5) / n * 2 * Math.PI, r = .34 + random() * .66;
        knots.push([WIDTH / 2 + Math.cos(a) * r * 43, HEIGHT / 2 + Math.sin(a) * r * 25]);
      }
      const track = makeTrack(smooth(resample(knots, 200).points, 26));
      if (!track.error) return track;
    }
  }
  const cell = (x, y) => (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) ? -1 : Math.floor(y / CELL) * COLS + Math.floor(x / CELL);

  /* ---------- One car ---------- */
  function newCar(track, brain) {
    const [x, y] = track.points[0], [nx, ny] = track.points[4];
    return { x, y, angle: Math.atan2(ny - y, nx - x), speed: 5, brain, at: 0, done: 0, best: 0, bestTime: 0, time: 0, alive: true, lap: 0, eyes: new Array(EYES.length).fill(1), hidden: new Array(HIDDEN).fill(0), out: [0, 0] };
  }
  function look(track, car) {
    EYES.forEach((turn, i) => {
      const dx = Math.cos(car.angle + turn), dy = Math.sin(car.angle + turn);
      let d = 0;
      while (d < SIGHT) {                                             // move along the ray until the road ends
        const k = cell(car.x + dx * d, car.y + dy * d), room = k < 0 ? 0 : HALF_ROAD - track.dist[k];
        if (room <= 0) break;
        d += Math.max(room, .25);
      }
      car.eyes[i] = Math.min(1, d / SIGHT);
    });
  }
  // The brain: 8 inputs -> 8 neurons -> steering and pedal
  function think(car) {
    const g = car.brain, input = [...car.eyes, car.speed / 26];
    let k = 0;
    for (let h = 0; h < HIDDEN; h++) { let sum = g[k++]; for (let i = 0; i < INPUTS; i++) sum += g[k++] * input[i]; car.hidden[h] = Math.tanh(sum); }
    for (let o = 0; o < OUTPUTS; o++) { let sum = g[k++]; for (let h = 0; h < HIDDEN; h++) sum += g[k++] * car.hidden[h]; car.out[o] = Math.tanh(sum); }
  }
  function drive(track, car) {
    if (!car.alive) return;
    look(track, car); think(car);
    const [steer, pedal] = car.out;
    car.speed = Math.max(0, Math.min(26, car.speed + (pedal > 0 ? 12 : 24) * pedal * DT));
    car.angle += steer * Math.min(2.4, 26 / Math.max(car.speed, 1)) * DT;   // grip: the faster it goes, the wider it turns
    car.x += Math.cos(car.angle) * car.speed * DT;
    car.y += Math.sin(car.angle) * car.speed * DT;
    car.time += DT;
    const k = cell(car.x, car.y);
    if (k < 0 || track.dist[k] > HALF_ROAD - .5) { car.alive = false; return; }
    let step = track.near[k] - car.at;                                      // progress along the road
    if (step > POINTS / 2) step -= POINTS; else if (step < -POINTS / 2) step += POINTS;
    car.at = track.near[k]; car.done += step / POINTS;
    if (car.done > car.best + .004) { car.best = car.done; car.bestTime = car.time; }
    if (!car.lap && car.done >= 1) car.lap = car.time;
    if (car.time - car.bestTime > 2.5) car.alive = false;                    // standing still or going backwards
  }

  /* ---------- Learning by evolution ---------- */
  const normal = random => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const randomBrain = (random = Math.random) => Float32Array.from({ length: GENES }, () => normal(random));
  // Keep the best drivers, then fill the group with mixed and slightly changed copies of them
  function nextGeneration(brains, scores, random = Math.random, change = .25) {
    const order = brains.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
    const parents = order.slice(0, Math.max(2, Math.ceil(brains.length / 6))).map(i => brains[i]);
    const next = parents.slice(0, 2);
    while (next.length < brains.length) {
      const a = parents[Math.floor(random() ** 2 * parents.length)], b = parents[Math.floor(random() * parents.length)];
      const size = change * (.3 + 1.4 * random());
      next.push(a.map((gene, i) => (random() < .75 ? gene : b[i]) + (random() < .3 ? normal(random) * size : 0)));
    }
    return next;
  }
  // Distance first. Once a car can finish a lap, a faster lap is better
  const score = car => Math.min(car.done, 1) + (car.lap ? 1 + 20 / car.lap : 0);
  return { WIDTH, HEIGHT, HALF_ROAD, POINTS, DT, EYES, SIGHT, INPUTS, HIDDEN, OUTPUTS, GENES, resample, smooth, makeTrack, randomTrack, newCar, drive, randomBrain, nextGeneration, score };
})();
if (typeof module !== 'undefined') module.exports = Sim;
