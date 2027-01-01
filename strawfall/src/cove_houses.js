// The houses: one drawing call for each kind near and far, doors painted in their own colours, and any of them can be moved or taken away
import * as THREE from 'three'
import { one } from './flock.js'
import { HOMES, HOME } from './coveplan.js'
import { M4 } from './cove_kit.js'

// turn the hue of the paint on the door only: the strongly coloured pixels in front, low down and in the middle
const paint = (mat, size) => { mat = mat.clone(); mat.metalness = 0; mat.metalnessMap = null; mat.envMapIntensity = .9
  mat.onBeforeCompile = s => { s.vertexShader = 'attribute float aHue; varying float vHue; varying vec3 vOb;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHue = aHue; vOb = position;')
    s.fragmentShader = 'varying float vHue; varying vec3 vOb;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { vec3 c = pow(max(diffuseColor.rgb, 0.), vec3(.4545)); float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, .001);
      float door = step(.12, vOb.z) * step(length(vec2(vOb.x, (vOb.y - ${size.toFixed(2)}) * 1.05)), .40); float k = smoothstep(.36, .52, sat) * door * step(.001, vHue);
      if (k > 0.) { float a = vHue * 6.2832; vec3 ax = vec3(.57735); vec3 r = c * cos(a) + cross(ax, c) * sin(a) + ax * dot(ax, c) * (1. - cos(a)); diffuseColor.rgb = mix(diffuseColor.rgb, pow(clamp(r, 0., 1.), vec3(2.2)), k); } }
      diffuseColor.rgb *= vec3(1.42, 1.34, 1.22);`) }; mat.customProgramCacheKey = () => 'nest' + size; return mat }
export async function houses(scene) {
  const kinds = {}; for (const k of Object.keys(HOME)) { const [near, far] = await Promise.all([one(k), one(k + '_l')]), list = HOMES.filter(h => h.kind === k), hue = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1).setUsage(THREE.DynamicDrawUsage)
    near.geo.computeBoundingBox(); const at = near.geo.boundingBox.max.y * .32, mk = (src, hu) => { const g = src.geo.clone(); g.setAttribute('aHue', hu); const m = new THREE.InstancedMesh(g, paint(src.mat, at), list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'house'; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m }
    const nearM = mk(near, hue); nearM.castShadow = false
    // the near ones throw the shadow of their light model: a tenth of the triangles and no difference to see
    const sh = new THREE.InstancedMesh(far.geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 4); sh.castShadow = true; sh.frustumCulled = false; sh.count = 0; sh.visible = false; sh.name = 'house'; scene.add(sh)
    kinds[k] = { sh, near: nearM, far: mk(far, new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1).setUsage(THREE.DynamicDrawUsage)) } }
  let dirty = true; const close = new Set(), homes = HOMES.map(h => { const base = M4(h.x, h.y, h.z, h.a, 0, h.tilt, h.s); const home = { id: h.id, near: kinds[h.kind].near, far: kinds[h.kind].far, matrix: base.clone(), shown: true, hue: h.hue, kind: h.kind, x: h.x, y: h.y, z: h.z,
    set(m) { home.shown = !!m; if (m) { home.matrix.copy(m); const e = m.elements; home.x = e[12]; home.y = e[13]; home.z = e[14] } dirty = true } }; return home })
  const P = new THREE.Vector3(), M = new THREE.Matrix4()
  const step = eye => {
    // the nearest four within five metres get all their twigs; a little slack so that they do not flicker
    const order = homes.filter(h => h.shown).map(h => ({ h, d: Math.hypot(h.x - eye.x, h.y + .7 - eye.y, h.z - eye.z) - (close.has(h.id) ? .6 : 0) })).filter(o => o.d < 5).sort((a, b) => a.d - b.d).slice(0, 4)
    if (order.length !== close.size || order.some(o => !close.has(o.h.id))) { close.clear(); for (const o of order) close.add(o.h.id); dirty = true }
    if (!dirty) return; dirty = false
    for (const [k, q] of Object.entries(kinds)) { let a = 0, b = 0; for (const h of homes) if (h.kind === k && h.shown) { const near = close.has(h.id), m = near ? q.near : q.far, i = near ? a++ : b++; m.setMatrixAt(i, h.matrix); m.geometry.attributes.aHue.array[i] = h.hue; if (near) q.sh.setMatrixAt(i, h.matrix) } q.sh.count = a; q.sh.visible = a > 0; q.sh.instanceMatrix.needsUpdate = true; for (const [m, n] of [[q.near, a], [q.far, b]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aHue.needsUpdate = true } } }
  return { homes, step, close }
}
