// Open test/index.html, or run it in the console of the app: checks every dish with random play.
export async function run(app, { rounds = 30, seed = 1 } = {}) {
  let n = seed, fails = [], checks = 0; const rnd = k => { n = (n * 16807) % 2147483647; return n % k }, ok = (c, m) => { checks++; if (!c) fails.push(m) }
  const { MENU, sum, pack, unpack, itemsOf } = app, step = async s => { for (let i = 0; i < s * 20; i++) { app.stage.step(1 / 20); await null; await null; await null } }
  for (const m of MENU) for (const base of m.bases) {
    await app.open({ dish: m.id, size: m.sizes[rnd(m.sizes.length)].id, base: base.id, sliders: Object.fromEntries(m.sliders.map(s => [s.id, rnd(101)])), items: [] }); app.stage.paused = true; await step(2)
    const s = app.state, D = app.dish, items = itemsOf(m).map(i => i.id), log = []
    for (let k = 0; k < rounds; k++) {
      const r = rnd(20)
      if (r < 10) { const id = items[rnd(items.length)]; if (s.items.filter(x => x === id).length < 5) { s.items.push(id); D.add(id, rnd(3) ? {} : { near: { x: .3, z: -.2, r: .3 } }); log.push('+' + id) } }
      else if (r < 14 && s.items.length) { const id = s.items[rnd(s.items.length)]; s.items.splice(s.items.lastIndexOf(id), 1); D.remove(id); log.push('-' + id) }
      else if (r < 16) { s.size = m.sizes[rnd(m.sizes.length)].id; if (D.done && D.whole) D.reopen(); D.refresh(); log.push(s.size) }
      else if (r < 17) { s.base = m.bases[rnd(m.bases.length)].id; if (D.done && D.whole) D.reopen(); D.refresh(); log.push(s.base) }
      else if (r < 18) { D.finish(); await step(9); log.push('finish'); ok(D.done, m.id + ' not finished: ' + log.slice(-6)) }
      else if (D.done) { D.reopen(); log.push('reopen') }
      await step(.3)
      ok(D.portions.length === s.items.length, m.id + ' portions ' + D.portions.length + ' vs ' + s.items.length + ' ' + log.slice(-5))
      if (D.pile) for (const p of D.pile.pieces) if (!Number.isFinite(p.to.y + p.at.y + p.q.w) || p.to.y < -.3 || p.to.y > 4) { ok(false, m.id + ' piece at ' + p.to.y + ' ' + p.k.id + ' ' + log.slice(-5)); break }
      if (D.pile) for (const b of D.pile.bunches.values()) if (b.items.some((p, i) => p.i !== i)) { ok(false, m.id + ' wrong place in list'); break }
    }
    const u = unpack(pack(s)); ok(JSON.stringify([...u.items]) === JSON.stringify([...s.items]) && u.size === s.size && u.base === s.base, 'link ' + pack(s)); const q = sum(s); ok(q.price > 0 && q.cal > 0, 'price'); app.stage.draw()
  }
  // prices by hand
  const at = (d, size, items) => sum({ dish: d, size, base: '', sliders: {}, items })
  ok(at('pizza', 'm', ['domate', 'mozzarella', 'sallam']).price === 960, 'pizza price'); ok(at('pizza', 'm', ['domate', 'mozzarella', 'sallam']).cal === 1085, 'pizza calories')
  ok(at('burger', 'single', ['viç']).price === 450 && at('burger', 'single', ['viç']).cal === 520, 'burger with its own patty'); ok(at('burger', 'single', ['vegan', 'viç']).price === 650, 'second patty costs'); ok(at('burger', 'double', ['pule', 'viç', 'cheddar']).price === 680, 'double')
  ok(unpack('pizza.9.0.1') === null && unpack('<x>') === null && unpack('') === null, 'broken links')
  return { checks, fails }
}
