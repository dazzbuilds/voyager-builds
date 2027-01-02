// The village's plants (tools/plants_build.py). Everything shares one material and one atlas and is drawn by one BatchedMesh per level set, so a level costs one draw call.
// vertex data: r = wind, g = depth inside the crown, b = random per leaf (0 = wood, clay, soil)
// use: const p = await plants(ctx, spots); ctx.add(p.group, 'still'); ctx.parts.push(p); each frame p.step(t)
import * as THREE from 'three'

const KINDS = { // spots key: versions, within how many metres of the camera the near shape is worth it, mirror and turn freely
  olive: { v: ['olive_a', 'olive_b'], reach: 28, turn: 1 },
  bougainvillea: { v: ['bougainvillea_a', 'bougainvillea_b', 'bougainvillea_c'], reach: 26 },
  pot_geranium: { v: ['geranium_a', 'geranium_b', 'geranium_c'], reach: 13, turn: 1 },
  cypress: { v: ['cypress_a'], reach: 28, turn: 1, mirror: 1 },
  agave: { v: ['agave_a'], reach: 14, turn: 1, mirror: 1 },
  tuft: { v: ['tuft_a'], reach: 10, turn: 1, mirror: 1 }, caper: { v: ['tuft_b'], reach: 10, turn: 1, mirror: 1 },
}
const BUDGET = 215000, F = new THREE.Vector3(0, 3.42, 14)

const uPT = { value: 0 }
const extra = sh => {
  sh.uniforms.uPT = uPT
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aData; varying vec3 vData; uniform float uPT;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
    vData = aData;
    { vec3 ip = vec3(0.);
      #ifdef USE_BATCHING
      ip = batchingMatrix[3].xyz;
      #endif
      float ph = ip.x * 1.7 + ip.z * 2.3, gust = .65 + .35 * sin(uPT * .7 + ph * .4);
      vec3 w = vec3(sin(uPT * 1.7 + ph + position.y * 1.3), .4 * sin(uPT * 2.3 + ph + position.x * 3.), cos(uPT * 1.3 + ph + position.y)) * .024 * gust
        + vec3(sin(uPT * 7. + aData.b * 40.), cos(uPT * 6. + aData.b * 71.), sin(uPT * 5.3 + aData.b * 23.)) * .005 * step(.01, aData.b);
      transformed += w * aData.r; }`)
    // core finds the world place of a surface for instanced meshes; say the same for batched ones
    .replace('vW = (modelMatrix * wq).xyz;', '\n#ifdef USE_BATCHING\nwq = batchingMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz;')
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vData;')
    .replace('#include <map_fragment>', `#include <map_fragment>
    { vec2 px = vMapUv * 1024.; float lod = max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))); diffuseColor.a *= 1. + lod * .2; }
    if (vData.b > .01) { float h = vData.b; diffuseColor.rgb *= (.86 + .3 * h) * vec3(1. + .08 * (h - .5), 1., 1. - .12 * (h - .5)); }
    diffuseColor.rgb *= 1. - .25 * vData.g;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vData.b > .01 ? .66 : .93;')
    // leaf normals already point out of the crown: do not turn them round on the back face
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vData.b > .01) normal *= faceDirection;')
    .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ float ao = 1. - .6 * vData.g; irradiance *= ao; radiance *= ao * ao; }')
    // only leaves and petals let the sun through, not wood and clay (the newline lets three find the include that follows)
    .replace('* sunIn * .85; }', '* sunIn * .85 * step(.01, vData.b); }\n')
}

// loose attributes, node transform (from mesh quantisation) applied
function flat(mesh) {
  mesh.updateWorldMatrix(true, false)
  const g = new THREE.BufferGeometry(), src = mesh.geometry, v = new THREE.Vector4()
  for (const [from, to, n] of [['position', 'position', 3], ['normal', 'normal', 3], ['uv', 'uv', 2], ['color', 'aData', 3]]) {
    const a = src.getAttribute(from), out = new Float32Array(a.count * n)
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); for (let k = 0; k < n; k++) out[i * n + k] = v.getComponent(k) }
    g.setAttribute(to, new THREE.BufferAttribute(out, n))
  }
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1))
  g.applyMatrix4(mesh.matrixWorld); g.computeBoundingSphere(); g.computeBoundingBox()
  return g
}

export default async function plants(ctx, spots, { base = import.meta.env?.BASE_URL ?? '/' } = {}) {
  const names = [...new Set(Object.entries(KINDS).filter(([k]) => spots[k]?.length).flatMap(([, d]) => d.v))]
  const [atlas, ...files] = await Promise.all([ctx.texture(base + 't/p_atlas.webp', { srgb: true }), ...names.map(n => ctx.load(`${base}m/p_${n}.glb`))])
  atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping
  const geo = {}
  names.forEach((n, i) => geo[n] = { near: flat(files[i].scene.getObjectByName('near')), far: flat(files[i].scene.getObjectByName('far')) })

  const mat = ctx.dress(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: .45, side: THREE.DoubleSide, metalness: 0 }), { leaf: true, extra })
  mat.alphaToCoverage = !ctx.low

  // ---- place: neighbours never get the same version; turn and size differ
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const all = []
  for (const [kind, d] of Object.entries(KINDS)) {
    const used = d.v.map(() => 0), done = []
    for (const [x, y, z, ry = 0, s = 1] of spots[kind] || []) {
      const p = new THREE.Vector3(x, y, z), near = done.slice().sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p)).slice(0, d.v.length - 1).map(a => a.i)
      let free = d.v.map((_, i) => i).filter(i => !near.includes(i)); if (!free.length) free = [0]
      let i = free.sort((a, b) => used[a] - used[b])[0]
      if (kind === 'bougainvillea' && s >= 1.15) i = 2
      used[i]++; done.push({ p, i })
      const k = s * (.92 + rnd() * .16), mirror = d.mirror && rnd() < .5 ? -1 : 1, yaw = ry + (d.turn ? rnd() * Math.PI * 2 : 0)
      const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(k * mirror, k * (.95 + rnd() * .1), k))
      const t = .9 + rnd() * .18
      all.push({ kind, name: d.v[i], reach: d.reach, p, m, tint: new THREE.Color(t * (.97 + rnd() * .06), t, t * (.95 + rnd() * .08)) })
    }
  }

  const tris = g => g.index.count / 3
  function batch(pick) {   // one BatchedMesh holding every instance, each in the shape pick() names
    const shapes = names.flatMap(n => [geo[n].near, geo[n].far])
    const b = new THREE.BatchedMesh(Math.max(1, all.length), shapes.reduce((a, g) => a + g.attributes.position.count, 0), shapes.reduce((a, g) => a + g.index.count, 0), mat)
    const id = new Map(shapes.map(g => [g, b.addGeometry(g)]))
    const inst = all.map(a => { const g = geo[a.name][pick(a)], i = b.addInstance(id.get(g)); b.setMatrixAt(i, a.m); b.setColorAt(i, a.tint); return { i, lv: pick(a) } })
    b.userData.set = (k, lv) => { if (inst[k].lv !== lv) { inst[k].lv = lv; b.setGeometryIdAt(inst[k].i, id.get(geo[all[k].name][lv])) } }
    b.userData.inst = inst
    b.computeBoundingSphere()
    return b
  }
  const round = a => Math.hypot(a.p.x - F.x, a.p.z - F.z) < 9
  const world = batch(() => 'far'), mid = batch(a => round(a) ? 'near' : 'far'), big = batch(() => 'far')
  const group = new THREE.Group(); group.name = 'plants'; group.add(world, mid, big); mid.visible = big.visible = false

  const order = all.map((_, k) => k), dist = new Float32Array(all.length), ahead = new THREE.Vector3(), to = new THREE.Vector3()
  function look(cam) {   // near shapes to what is close, while the triangle budget lasts
    let total = 0
    ctx.cam.getWorldDirection(ahead)
    for (let k = 0; k < all.length; k++) { const a = all[k], behind = to.subVectors(a.p, cam).dot(ahead) < -2; dist[k] = a.p.distanceTo(cam) / a.reach * (behind ? 3 : 1); total += tris(geo[a.name].far) }
    order.sort((a, b) => dist[a] - dist[b])
    for (const k of order) {
      const g = geo[all[k].name], more = tris(g.near) - tris(g.far), lv = dist[k] < 1 && total + more <= BUDGET ? 'near' : 'far'
      if (lv === 'near') total += more
      world.userData.set(k, lv)
    }
  }
  look(new THREE.Vector3(0, 5, 11))

  return {
    group,
    step: t => { uPT.value = t },
    look: (cam, k = 0) => { if (k === 0) look(cam) },
    level: k => { world.visible = k === 0; mid.visible = k === 1; big.visible = k === 2 || k < 0 },
    stats: () => Object.fromEntries([['world', world], ['mid', mid], ['big', big]].map(([n, b]) => [n, b.userData.inst.reduce((s, x, k) => s + tris(geo[all[k].name][x.lv]), 0)]).concat([['instances', all.length], ['near', world.userData.inst.filter(x => x.lv === 'near').length]])),
  }
}
