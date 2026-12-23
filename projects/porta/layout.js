// Gives every gate a place on the chip and routes every wire so that no two wires share a track.
// Gates sit in rows, two rows for each bit. Wires run in the space above each row (across) and behind the gates (up and down).
(function (root) {
root.layoutChip = function (chip, blocks) {
  const PITCH = 1.9, GAP = 0.7, BLOCK_GAP = 5, TRACK = 0.2, GATE = 1, { a, b, out, cells } = chip;
  // Fold: the parts of one bit that belong to the same block are shared between two rows
  const FOLD = 2, bitRows = 16 * FOLD, rows = chip.rows * FOLD;
  for (const c of cells) c.bit = c.row < 16 ? 15 - c.row : -1;
  for (const [id] of blocks) for (let r = 0; r < chip.rows; r++) {
    const list = cells.filter(c => c.block === id && c.bit === (r < 16 ? 15 - r : -1) && c.row === r), total = list.reduce((n, c) => n + c.gates.length, 0); let seen = 0;
    for (const c of list) { c.line = r * FOLD + Math.min(FOLD - 1, Math.floor((seen + c.gates.length / 2) / total * FOLD)); seen += c.gates.length; }
  }
  const gx = new Float32Array(out.length), gateRow = new Uint8Array(out.length), gy = new Float32Array(out.length);
  const areas = {}; let x = 0;
  const line = (list, from) => { let at = from; for (const c of list) { c.x = at; for (const g of c.gates) { gx[g] = at; gateRow[g] = c.line; at += PITCH; } c.w = at - c.x; at += GAP; } return at - GAP; };
  for (const [id] of blocks) {
    if (id === 'ctrl') continue;
    let end = x;
    for (let r = 0; r < bitRows; r++) end = Math.max(end, line(cells.filter(c => c.block === id && c.line === r), x));
    areas[id] = { x, w: end - x, r0: 0, r1: bitRows - 1 }; x = end + BLOCK_GAP;
  }
  const width = x - BLOCK_GAP;
  // Control has fewer gates, so its cells are spread over the full width
  for (let r = bitRows; r < rows; r++) {
    const list = cells.filter(c => c.line === r), used = list.reduce((n, c) => n + c.gates.length * PITCH, 0), space = (width - used) / (list.length - 1);
    let at = 0; for (const c of list) { c.x = at; for (const g of c.gates) { gx[g] = at; gateRow[g] = r; at += PITCH; } c.w = at - c.x; at += space; }
  }
  areas.ctrl = { x: 0, w: width, r0: bitRows, r1: rows - 1 };

  // Every wire: where it touches gates
  const pins = Array.from({ length: chip.nets }, () => []);
  for (let g = 0; g < out.length; g++) {
    pins[a[g]].push({ x: gx[g] + 0.15, r: gateRow[g], d: 0.72 });
    if (b[g] !== a[g]) pins[b[g]].push({ x: gx[g] + 0.36, r: gateRow[g], d: 0.28 });
    pins[out[g]].push({ x: gx[g] + 1.62, r: gateRow[g], d: 0.5 });
  }
  for (const [n, r, side] of chip.pads) pins[n].push({ x: side === 'left' ? -3 : width + 3, r: r * FOLD, pad: true });

  const SLOT = 0.19, taken = new Map(), across = Array.from({ length: rows }, () => []), upright = [];
  // Keep the up and down wires away from the ends of other wires
  for (const list of pins) for (const p of list) for (const k of [Math.floor((p.x - 0.05) / SLOT), Math.ceil((p.x - 0.05) / SLOT)]) if (Math.abs(k * SLOT + 0.05 - p.x) < 0.09) taken.set(k * 64 + p.r, -1);
  for (let g = 0; g < out.length; g++) for (let k = Math.ceil((gx[g] + 0.42) / SLOT); k * SLOT + 0.05 < gx[g] + 0.66; k++) taken.set(k * 64 + gateRow[g], -1); // and off the edge of a gate
  const free = (s, r0, r1) => { for (let r = r0; r <= r1; r++) if (taken.has(s * 64 + r)) return false; return true; };
  const order = pins.map((p, n) => n).filter(n => n > 1 && pins[n].length > 1).map(n => { const r = pins[n].map(p => p.r); return { n, r0: Math.min(...r), r1: Math.max(...r) }; }).sort((p, q) => (p.r1 - p.r0) - (q.r1 - q.r0));
  for (const { n, r0, r1 } of order) {
    const xs = pins[n].map(p => p.x).sort((p, q) => p - q);
    let trunk = null;
    if (r1 > r0) {
      const want = Math.round(xs[xs.length >> 1] / SLOT);
      for (let k = 0; ; k++) { if (free(want + k, r0, r1)) { trunk = want + k; break; } if (want - k > 0 && free(want - k, r0, r1)) { trunk = want - k; break; } }
      for (let r = r0; r <= r1; r++) taken.set(trunk * 64 + r, n);
      trunk = trunk * SLOT + 0.05;
    }
    const run = { n, trunk, rows: [] };
    for (let r = r0; r <= r1; r++) {
      const here = pins[n].filter(p => p.r === r); if (!here.length) continue;
      const px = here.map(p => p.x); if (trunk !== null) px.push(trunk);
      const s = { n, x0: Math.min(...px), x1: Math.max(...px), r, pins: here }; across[r].push(s); run.rows.push(s);
    }
    upright.push(run);
  }
  // Short wires get the tracks closest to the gates
  const height = [];
  for (let r = 0; r < rows; r++) {
    const tracks = [];
    for (const s of across[r].sort((p, q) => (p.x1 - p.x0) - (q.x1 - q.x0))) {
      let t = 0; for (; ; t++) { const T = tracks[t] || (tracks[t] = []); if (T.every(o => o.x1 + 0.1 < s.x0 || o.x0 - 0.1 > s.x1)) { T.push(s); break; } }
      s.t = t;
    }
    height[r] = tracks.length;
  }
  const top = []; let y = 0;
  for (let r = 0; r < rows; r++) { if (r === bitRows) y += 4; top[r] = y; y += 0.9 + height[r] * TRACK + GATE + 0.7; }
  const gateY = r => top[r] + 0.5 + height[r] * TRACK;
  for (let g = 0; g < out.length; g++) gy[g] = gateY(gateRow[g]);
  for (const c of cells) { c.y = gateY(c.line); }
  // [x0, y0, x1, y1, wire] for every straight piece
  const H = [], V = [], dots = [], padY = {};
  for (const { n, trunk, rows: rs } of upright) {
    for (const s of rs) {
      s.y = gateY(s.r) - 0.3 - s.t * TRACK; if (s.x1 - s.x0 > 0.01) H.push([s.x0, s.y, s.x1, s.y, n]);
      for (const p of s.pins) {
        if (p.pad) { (padY[n] = s.y); continue; }
        V.push([p.x, s.y, p.x, gateY(p.r) + p.d, n]);
        if (p.x > s.x0 + 0.01 && p.x < s.x1 - 0.01) dots.push([p.x, s.y, n]);
      }
      if (trunk !== null) dots.push([trunk, s.y, n]);
    }
    if (trunk !== null) V.push([trunk, rs[0].y, trunk, rs[rs.length - 1].y, n]);
  }
  for (const id in areas) { const q = areas[id]; q.y = top[q.r0]; q.h = gateY(q.r1) + GATE + 0.4 - q.y; }
  return { gx, gy, gateRow, width, height: y, areas, H, V, dots, padY, top, gateY, tracks: height };
};
})(typeof module === 'object' ? module.exports : window);
