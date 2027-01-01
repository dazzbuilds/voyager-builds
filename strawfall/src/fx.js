// Splinters, shards, straw, feathers and dust for one scene, thrown by what the physics reports
import * as THREE from 'three'
import { picture } from './tex.js'
import { bits } from './bits.js'
import { puffs } from './puffs.js'
import { play } from './sound.js'
const R = Math.random, V = new THREE.Vector3()
const DOWN = { owl: 0xd9b48c, penguin: 0x55524e, goose: 0xf4efe6, jay: 0x6f96c8, crow: 0x2a2a30, cockatoo: 0xf6f3ea }
export async function fx(scene, dusty, floor = () => 0) {
  const [a, b] = await Promise.all([picture('t/dust_a.webp'), picture('t/dust_b.webp')]), cl = puffs({ a, b }); cl.floor = floor; dusty.add(cl)
  // a sliver: split along the grain, thin at both ends, crooked
  const sliver = new THREE.BoxGeometry(1, 1, 1, 5, 1, 1); { const p = sliver.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = x > .45 ? .12 : x > .2 ? .7 : 1; p.setX(i, x + (x < -.45 ? .12 * Math.sign(p.getZ(i)) : 0)); p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * k) } sliver.computeVertexNormals() }
  const chip = bits(sliver, new THREE.MeshStandardMaterial({ color: 0xa67a4a, roughness: .9 }), 1100, .5, .3), shard = bits(new THREE.ConeGeometry(.6, 1, 3, 1).scale(1, 1, .12), new THREE.MeshStandardMaterial({ color: 0xcfe9dc, roughness: .05, transparent: true, opacity: .5, envMapIntensity: 3, depthWrite: false }), 900, .25, .28), hay = bits(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe2b558, roughness: .9 }), 700, 2.6, .05), grit = bits(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x9c948a, roughness: 1 }), 500, .3, .3)
  const g = new THREE.PlaneGeometry(1, 1, 4, 6), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + .5, w = Math.sin(Math.PI * Math.min(1, y * .86 + .07)) ** .55; p.setXYZ(i, x * w, y - .5, .35 * y * y - Math.abs(x) * .16); const s = .55 + .45 * (Math.abs(x) < .1 ? 0 : 1); c.push(s, s, s) } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals()
  const down = {}, all = [chip, shard, hay, grit]; for (const [k, col] of Object.entries(DOWN)) { down[k] = bits(g, new THREE.MeshStandardMaterial({ color: col, roughness: .9, side: THREE.DoubleSide, vertexColors: true }), 90, 2.8, .02, 1.5, .5); all.push(down[k]) } for (const m of all) { m.floor = floor; scene.add(m) }
  const feathers = (k, n, x, y, z, v, size = 1) => { for (let i = 0; i < n; i++) { const s = (.05 + .07 * R()) * size; down[k].add(x + (R() - .5) * .25, y + (R() - .5) * .25, z + (R() - .5) * .25, (R() - .5) * v, (R() - .2) * v, (R() - .3) * v, s * .62, s * 1.5, s) } }
  const dust = (n, x, y, z, v, r, life, a) => { for (let i = 0; i < n; i++) cl.add(x + (R() - .5) * .6, y, z + (R() - .5) * .6, (R() - .5) * v, .3 * R() * v * .3, (R() - .5) * v, r * .3, r * (.7 + .6 * R()), life, a) }
  // returns how much the ground shook
  const burst = (e, eye) => { const far = 1 / (1 + Math.hypot(e.x - eye.x, e.y - eye.y, e.z - eye.z) * .05); let shake = 0; const low = e.y - floor(e.x, e.z, e.y) < .6
    if (e.type === 'split') { for (let i = 0; i < 60; i++) { const l = .012 + .15 * R() ** 3.2; chip.add(e.x + (R() - .5) * .3, e.y + (R() - .5) * .2, e.z + (R() - .5) * .3, (R() - .5) * 7, 1 + 4 * R(), (R() - .5) * 7 - 2, l, .0015 + l * (.02 + .03 * R()), .002 + l * (.03 + .05 * R())) } if (!e.clean) dust(3, e.x, e.y, e.z, 3, .8, 1.8, .34); play('crack', .9 * far) }
    if (e.type === 'glass') { const n = e.pane ? 90 : 26, h = new THREE.Quaternion(...e.q); for (let i = 0; i < n; i++) { V.set((R() * 2 - 1) * e.h[0], (R() * 2 - 1) * e.h[1], (R() * 2 - 1) * e.h[2]).applyQuaternion(h); const s = .012 + .05 * R() ** 2; shard.add(e.x + V.x, e.y + V.y, e.z + V.z, e.v[0] * R() + (R() - .5) * 3, e.v[1] * R() + 1.5 * R(), e.v[2] * R() + (R() - .5) * 3, s, s * (1 + R()), s) } play(e.pane ? 'glass' : 'bottle', (e.pane ? 1.3 : .8) * far) }
    if (e.type === 'hay') { for (let i = 0; i < 70; i++) hay.add(e.x + (R() - .5) * .8, e.y + (R() - .3) * .4, e.z + (R() - .5) * .5, (R() - .5) * 6, 1 + 4 * R(), (R() - .5) * 6, .06 + .12 * R(), .003, .003); dust(4, e.x, e.y, e.z, 2, .9, 2.4, .3); play('straw', far * 1.4) }
    if (e.type === 'knock') { const hard = ['stone', 'slab', 'ball'].includes(e.kind); play(hard ? 'stone' : 'wood', Math.min(1.1, e.f / 9000) * far * 1.4); if (low && e.f > 2500) dust(3, e.x, floor(e.x, e.z, e.y) + .12, e.z, 4, 1.1, 2.6, .32); if (hard && e.f > 9000) { for (let i = 0; i < 14; i++) { const s = .012 + .03 * R(); grit.add(e.x, e.y - .3, e.z, (R() - .5) * 6, 1 + 3 * R(), (R() - .5) * 6, s, s, s) } dust(4, e.x, e.y - .4, e.z, 5, 1.5, 2.8, .4) } if (e.f > 6000) shake = Math.min(1, e.f / 5e4 * far * 2) }
    if (e.type === 'bell') play('bell', Math.min(1, e.f / 900) * (.5 + far), e.n); if (e.type === 'land') { dust(5, e.x, e.y - .1, e.z, 4, .8, 2, .36); play('stone', .5 * far) } return shake }
  // everything that will ever fly is drawn once out of sight, so that the first hit does not wait for the graphics chip
  const warm = cam => { const v = cam.getWorldDirection(V).multiplyScalar(30).add(cam.position); for (const m of all) m.add(v.x, v.y, v.z, 0, 0, 0, .001, .001, .001); cl.add(v.x, v.y, v.z, 0, 0, 0, .01, .01, .1, .01) }
  return { warm, cl, burst, feathers, dust, step(dt, cam) { for (const m of all) m.step(dt); cl.step(dt, cam) } }
}
