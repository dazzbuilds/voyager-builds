// Props: chairs, tables, crates, boats and so on, every kind drawn with two InstancedMesh (near, far).
// use: const p = await props(ctx, spots); ctx.add(p.group, 'move'); ctx.parts.push(p); each frame p.step(t)
// kinds[name].list holds the things; change p/q (and set rest = false) then call set(i). size = half extents, box centre = p + q * center.
import * as THREE from 'three'

// name: half extents x y z, box centre height, mass, spot y is the surface under it (lift)
const KINDS = {
  chair: [[.21, .44, .235], .44, 4], table: [[.37, .36, .37], .36, 12], amphora: [[.29, .4, .29], .4, 30], parasol: [[1.22, 1.2, 1.22], 1.2, 8],
  boat: [[2.3, .54, .9], .54, 220, -.14], crate_fish: [[.3, .13, .2], .13, 9], crate_oranges: [[.3, .13, .2], .13, 12],
  bell: [[.18, .225, .18], -.225, 6], yarn: [[.043, .043, .043], 0, .05, .042], orange: [[.039, .037, .039], 0, .18, .037], sardine: [[.09, .026, .017], 0, .03, .026],
}
const SAMPLE = { chair: [[7, 3, 17.4, 1.2, 1]], table: [[7.6, 3, 17.6, 0, 1]], amphora: [[-9.5, 3, 15, 0, 1]], boat: [[3, 0, 34, .1, 1]] }
const UP = new THREE.Vector3(0, 1, 0), FX = 0, FZ = 14

export default async function props(ctx, spots = SAMPLE) {
  const group = new THREE.Group(), kinds = {}, all = [], time = { value: 0 }, cam = new THREE.Vector3(0, 5, 8)
  // meshopt stores positions as small whole numbers with a node transform: turn them back into metres
  const geom = o => { const g = o.geometry.clone(); for (const [k, a] of Object.entries(g.attributes)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)) } o.updateWorldMatrix(true, false); g.applyMatrix4(o.matrixWorld); return g }
  const load = async name => { const gltf = await ctx.load(`m/o_${name}.glb`), m = {}; let mat; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh) { m[o.name] = geom(o); mat = o.material } }); return { m, mat } }

  function kind(name, nearGeo, farGeo, mat, list, cap) {
    const mk = (g, tag) => { const x = new THREE.InstancedMesh(g, mat, cap); x.name = `${name}_${tag}`; x.frustumCulled = false; x.count = 0; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(x); return x }
    const [size = [1, 1, 1], cy = 0, mass = 0] = KINDS[name] || [], M = []
    const k = { near: mk(nearGeo, 'near'), far: mk(farGeo, 'far'), list, size, center: [0, cy, 0], mass, M,
      set(i) { const e = list[i]; (M[i] ||= new THREE.Matrix4()).compose(e.p, e.q, new THREE.Vector3(e.s, e.s, e.s)) } }
    list.forEach((_, i) => k.set(i)); all.push([name, k]); return k
  }
  const entries = (name, lift = 0) => (spots[name] || []).map(([x, y, z, r = 0, s = 1]) => ({ p: new THREE.Vector3(x, y + lift * s, z), q: new THREE.Quaternion().setFromAxisAngle(UP, r), s, rest: true, hidden: false }))

  // two-sided things: the sun's shadow test must lean towards the side being looked at, not along the stored normal
  const facing = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix);', 'vec3 wn = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), viewMatrix);') }
  const dressed = m => ctx.dress(m, m.side === THREE.DoubleSide ? { extra: facing, key: 'facing' } : {})

  const names = Object.keys(KINDS), files = await Promise.all([...names, 'lamp', 'washing'].map(load))
  names.forEach((name, i) => { const { m, mat } = files[i]; dressed(mat); const list = entries(name, KINDS[name][3] || 0); kinds[name] = kind(name, m.near, m.far, mat, list, list.length + 24) })

  // the loose end of wool and the bell's clapper: plain meshes the game may move or hide
  { const { m, mat } = files[names.indexOf('yarn')], e = kinds.yarn.list[0]; if (m.tail && e) { const t = new THREE.Mesh(m.tail, mat); t.position.copy(e.p); t.quaternion.copy(e.q); group.add(t); kinds.yarn.tail = t } }
  { const { m, mat } = files[names.indexOf('bell')], e = kinds.bell.list[0]; if (m.clapper && e) { // its origin is its pivot
      m.clapper.computeBoundingBox(); const top = m.clapper.boundingBox.max.y; m.clapper.translate(0, -top, 0); const c = new THREE.Mesh(m.clapper, mat); c.position.copy(e.p).y += top; group.add(c); kinds.bell.clapper = c } }

  { const { m, mat } = files[names.length]; dressed(mat); kind('lamp', m.near, m.far, mat, entries('lamp'), (spots.lamp?.length || 0) + 1) }

  // washing: lines with a little sag, a different order of pieces on each
  { const { m, mat } = files[names.length + 1]
    ctx.dress(mat, { key: 'wash', extra: s => { facing(s); s.uniforms.uWind = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float d = clamp(-position.y, 0., 1.5); vec3 o = instanceMatrix[3].xyz; float ph = uWind * 2.1 + o.x * 3.1 + o.z * 1.7, gust = .6 + .4 * sin(uWind * .43 + o.x);
        float w = (sin(ph + position.x * 2.5 - d * 2.6) * .085 + sin(ph * 1.9 + position.x * 8. - d * 5.) * .022) * gust + .07 * gust;
        transformed.z += w * d; transformed.y += abs(w) * d * .18; }
      #endif`) } })
    const wide = [1.15, .62, .82, .66], orders = [[0, 2, 1, 3], [3, 1, 0, 2], [2, 3, 1, 0]], lists = [[], [], [], []], pegs = [], ropes = []
    ;(spots.washing || []).forEach((a, n) => { const b = spots.washing_end?.[n]; if (!b) return
      const A = new THREE.Vector3(...a.slice(0, 3)), B = new THREE.Vector3(...b.slice(0, 3)), L = A.distanceTo(B), at = u => A.clone().lerp(B, u).setY(THREE.MathUtils.lerp(A.y, B.y, u) - .045 * L * 4 * u * (1 - u))
      ropes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(9).keys()].map(i => at(i / 8))), 24, .006, 4))
      const yaw = Math.atan2(-(B.z - A.z), B.x - A.x), q = new THREE.Quaternion().setFromAxisAngle(UP, yaw), fit = []; let used = 0
      for (const k of orders[n % 3]) if (used + wide[k] + .14 < L - .1) { fit.push(k); used += wide[k] + .14 }
      let u = (L - used) / 2 + .07
      for (const k of fit) { const s = .93 + .12 * ((n * 7 + k * 3) % 5) / 4, mid = (u + wide[k] / 2) / L; lists[k].push({ p: at(mid), q, s, rest: true }); for (const side of [-.4, .4]) pegs.push({ p: at(mid + side * wide[k] * s / L), q }); u += wide[k] + .14 } })
    lists.forEach((list, k) => kind(`washing_${k}`, m[`near_${k}`], m[`far_${k}`], mat, list, list.length + 1))
    const wood = ctx.dress(new THREE.MeshStandardMaterial({ color: 0xc9b089, roughness: .8 }), {})
    for (const g of ropes) group.add(new THREE.Mesh(g, wood))
    const peg = new THREE.InstancedMesh(new THREE.BoxGeometry(.014, .07, .024), wood, pegs.length + 1); peg.count = pegs.length; peg.frustumCulled = false
    pegs.forEach((e, i) => peg.setMatrixAt(i, new THREE.Matrix4().compose(e.p, e.q, new THREE.Vector3(1, 1, 1)))); group.add(peg) }

  const m = new THREE.Matrix4(), bob = new THREE.Quaternion(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler()
  return {
    group, kinds,
    step(t) { time.value = t },
    look(p, k) { if (k === undefined || k === 0) cam.copy(p) },
    level(k) {
      const t = time.value
      for (const [name, kd] of all) {
        let n = 0, f = 0; const list = kd.list
        for (let i = 0; i < list.length && i < kd.near.instanceMatrix.count; i++) {
          const e = list[i]; if (e.hidden) continue; if (!kd.M[i]) kd.set(i)
          let M = kd.M[i]
          // boats ride the water, each in its own time
          if (name === 'boat' && e.rest) { const ph = i * 2.4 + e.p.x * .7; P.copy(e.p); P.y += (ctx.sea?.height?.(e.p.x, e.p.z) ?? Math.sin(t * 1.1 + ph) * .03) * .6
            bob.setFromEuler(E.set(Math.sin(t * .9 + ph) * .028, 0, Math.sin(t * .67 + ph * 1.7) * .016)); Q.copy(e.q).multiply(bob); M = m.compose(P, Q, S.setScalar(e.s)) }
          const near = k === 0 ? e.p.distanceToSquared(cam) < 400 : k === 1 && Math.hypot(e.p.x - FX, e.p.z - FZ) < 3
          if (near) kd.near.setMatrixAt(n++, M); else kd.far.setMatrixAt(f++, M)
        }
        kd.near.count = n; kd.far.count = f; kd.near.visible = n > 0; kd.far.visible = f > 0; kd.near.instanceMatrix.needsUpdate = kd.far.instanceMatrix.needsUpdate = true
      }
    },
  }
}
