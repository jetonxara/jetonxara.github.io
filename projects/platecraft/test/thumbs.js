// Draws the small pictures of all ingredients into one sheet, and one portrait per dish.
import * as THREE from 'three'
import { Stage } from '../src/stage.js'
import { MENU } from '../src/menu.js'
import { itemsOf, fresh } from '../src/order.js'
import { RECIPES } from '../src/recipes.js'
import { pantry } from '../src/pantry.js'
import { Pile } from '../src/pile.js'
import { DISHES, COLORS } from '../src/dishes/index.js'
import { vessel, clay, lay } from '../src/dishes/common.js'
import { sheet, V, TAU, cos, sin } from '../src/shapes.js'
import { material, food } from '../src/looks.js'
const S = new Stage(document.querySelector('canvas')); S.paused = true; S.still = true
const LIQUID = { domate: 0xc22510, e_bardhe: 0xf8efd9, pikante: 0x9c1206, ketchup: 0xc41a0c, mustard: 0xf2b211, special: 0xf2a878, pomodoro: 0xc4310f, alfredo: 0xf8ecd0, vaj_hudhra: 0xe0b23a, vaj_chili: 0xb81a04, balsamik: 0x35110a, vaj_ulliri: 0xcfae25, gjalpe_kikiriku: 0xb77a3e, mjalte: 0xf0a010, kos: 0xfdfaf0, proteine_pluhur: 0xf1e2c6 }
const dish = clay(0xffffff, 0xf2efe8, .1)
window.ids = MENU.flatMap(m => itemsOf(m).map(i => [m.id, i.id]))
const O = {}
window.thumb = i => {
  const [d, id] = ids[i]; if (window.G) { S.scene.remove(G); window.P?.dispose(); window.P = null } window.B?.dispose(); window.B = null
  const g = window.G = new THREE.Group; S.scene.add(g); let R = .42, y = .05
  if (LIQUID[id]) { g.add(vessel([[0, .03], [.2, .04], [.34, .13], [.4, .24], [.42, .25], [.43, .23], [.37, .08], [.2, 0], [0, 0]], dish, 60)); const m = lay(sheet(60, 20, (u, v) => V(cos(u * TAU) * v * .37, .19 + .03 * sin(v * 8 - u * TAU) * (1 - v), sin(u * TAU) * v * .37), true), material({ color: LIQUID[id], roughness: .25, clearcoat: .8, side: 2 }, {}, 'glow=.5;hgt=fb(q*9.)*.02;')); g.add(m); R = .46; y = .1 }
  else if (d === 'burger') { const st = fresh('burger'); const b = window.B = new DISHES.burger(S, MENU[1], st); b.group.visible = false; const l = b.layer(id, 2); l.o.traverse(o => o.castShadow = o.receiveShadow = true); g.add(l.o); R = id === 'qepe_karam' || id === 'viç' || id === 'pule' || id === 'vegan' ? .72 : .8 }
  else if (id === 'nudla') { const m = DISHES.ramen.prototype.nest.call({}, 0); m.position.set(0, .06, 0); g.add(m); R = .78 }
  else {
    const P = window.P = new Pile(S.scene, { radius: 1, shade: 5 }); let n = 0; const ks = [].concat(d === 'drinks' && id === 'fara_chia' ? { id: 'chia', geo: [new THREE.SphereGeometry(.013, 6, 5)], mat: food({ a: 0x4a4038, b: 0x15100e, grain: [4, 1, .8] }), r: .014, h: .014 } : id === 'proteine_pluhur' ? { ...pantry('hudhra'), id: 'dust' } : pantry(id))
    for (const k of ks) { const big = k.r > .3, tiny = k.r < .03, m = tiny ? 130 : big ? 1 : ks.length > 1 ? 22 : k.r < .06 ? 26 : k.r < .1 ? 10 : k.r < .15 ? 5 : 4, q = tiny ? .3 : big ? 0 : Math.min(.4, Math.sqrt(m) * k.r * .62); P.set({ radius: Math.max(.05, q + k.r * .75) }); P.span = 1; P.add(k, m, { still: true }); n = Math.max(n, q + k.r * 1.05) }
    P.use(); P.update(.01); R = Math.max(.2, n * .95); y = .05
  }
  R *= 1.7; S.table.visible = false; S.eye.radius = R; S.eye.aimTo = S.eye.aimY = y; S.eye.lift = .82; S.eye.turn = .5; S.frame({ x: 0, y: 0, w: innerWidth, h: innerHeight }, R, y); for (let k = 0; k < 90; k++) S.place(.1); S.draw(); S.draw(); return S.renderer.domElement.toDataURL('image/png')
}
window.portrait = async (id, r, o = {}) => {
  window.D?.dispose(); if (window.G) { S.scene.remove(G); window.P?.dispose(); window.P = null; window.B?.dispose(); window.B = null; window.G = null }
  const m = MENU.find(m => m.id === id), [, base, items] = RECIPES[id][r], st = fresh(id, { base, ...o }); const go = async s => { for (let i = 0; i < s * 20; i++) { S.step(1 / 20); await null; await null } }
  const D = window.D = S.dish = new DISHES[id](S, m, st); Object.assign(S.eye, { turn: D.view.turn, lift: D.view.lift, zoom: 1, spin: 0 }); S.table.visible = true; S.table.material.opacity = .34; S.frame({ x: 0, y: innerHeight * .15, w: innerWidth, h: innerHeight * .85 }, D.view.radius, D.view.aim); await go(4)
  for (const i of items.split(' ')) D.add(i, { still: true }); await go(1); D.finish(); await go(id === 'byrek' || id === 'pizza' ? 13 : 7); S.steam = S.steamTo = 0; S.steamMesh.visible = false; S.eye.spin = 0; S.eye.turnTo = S.eye.liftTo = null; S.eye.turn = o.turn ?? (id === 'byrek' ? 1.0 : .5); S.eye.lift = o.lift ?? S.eye.lift; if (o.zoom) S.eye.zoom = o.zoom; for (let k = 0; k < 90; k++) S.place(.1); S.draw(); S.draw(); return S.renderer.domElement.toDataURL('image/png')
}
