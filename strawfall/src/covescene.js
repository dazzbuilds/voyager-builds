// The cove: everything that is seen and does not act. Ground and rock, sea, houses, what was built, what grows, and the far mountains.
import * as THREE from 'three'
import { range } from './range.js'
import { SUN, TURN } from './light.js'
import { bins, crowds, ready } from './cove_kit.js'
import { ground } from './cove_ground.js'
import { sea } from './cove_sea.js'
import { houses } from './cove_houses.js'
import { props } from './cove_props.js'
import { plants } from './cove_plants.js'
import { air } from './cove_air.js'

// late morning, the sun over the sea side of the west. The photographed sky is turned with it
export const SUNAZ = 214
export async function covescene(renderer, scene, L) {
  const el = 41 * Math.PI / 180, az = SUNAZ * Math.PI / 180, delta = (SUNAZ - 142) / 360; SUN.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
  const far = await range(renderer, scene, { at: [1035, 772], up: 30, yaw: .06, reach: 90, split: 11 })
  for (const o of far.far.children) if (o.isMesh && o.material.fragmentShader.includes('skyAt(normalize(d))')) o.material.fragmentShader = o.material.fragmentShader.replace(TURN.toFixed(6), (TURN + delta).toFixed(6))
  scene.environmentRotation.y = -delta * Math.PI * 2; scene.environmentIntensity = 1.35
  // warm light thrown back up by the sand
  scene.add(new THREE.HemisphereLight(0x6f8cb0, 0xf0bc80, 1.6))
  await ready
  const U = { t: { value: 0 } }, B = bins(scene), C = crowds(scene)
  const G = await ground(scene, B, C, U), water = sea(scene, far, TURN + delta, U), H = await houses(scene), P = await props(scene, B, C, U), grow = await plants(scene, C)
  air(scene, U)
  const small = B.done(); C.done()
  scene.traverse(o => { if (o.isMesh) o.userData.cove = true })
  let t = 0
  const step = (dt, eye, at) => { t = at ?? t + dt; U.t.value = t; water.step(t); H.step(eye); grow(eye); P.step(eye); C.step(eye)
    for (const s of small) if (s.reach) { const c = s.m.geometry.boundingSphere; s.m.visible = eye.distanceTo(c.center) - c.radius < s.reach } }
  return { step, homes: H.homes, sea: { level: water.level, splash: water.splash }, small, far, great: P.great }
}
