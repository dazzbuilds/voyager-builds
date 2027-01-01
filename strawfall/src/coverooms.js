// Doors that open, and the room behind each: the painted leaf is cut from the house's own model and swings inwards; only one house is open at a time
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { boards } from './look.js'
import { HOMES, MINE, OPEN, DOOR, rng, PI, cl } from './coveplan.js'

const SWING = 1.75, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z)

export async function coverooms({ scene, L, homes }) {
  const R = rng(97), at = homes.map(h => h.matrix.clone())
  const mat = (o, env = .22) => new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: env, ...o })
  const maps = s => ({ map: s.map, normalMap: s.normalMap })
  const M = { twig: mat({ ...maps(L.wood), color: new THREE.Color(1.15, .82, .5), emissive: 0x140b04 }), wood: mat({ ...maps(L.wood), color: new THREE.Color(1.7, 1.35, 1.0) }), floor: mat({ ...maps(L.straw), color: new THREE.Color(1.5, 1.1, .6) }), straw: mat({ color: 0xc9a24f, emissive: 0x1a1004 }),
    feather: mat({ color: 0xd8d2c4, side: THREE.DoubleSide, roughness: .85 }), down: mat({ color: 0x8d8778, side: THREE.DoubleSide, roughness: .9 }), shell: mat({ color: 0xefd9c0, roughness: .4, side: THREE.DoubleSide }), iron: mat({ color: 0x2e2620, metalness: .7, roughness: .55 }, .6), glow: mat({ color: 0x3a2008, emissive: 0xffa23a, emissiveIntensity: 2.4, roughness: .3 }),
    bone: mat({ color: 0xe8dfc6, roughness: .7 }), egg: mat({ color: 0xf1e6cf, roughness: .45 }), red: mat({ color: 0xa83224 }), cream: mat({ color: 0xe6dcc4 }), cup: mat({ color: 0xdfe8ea, roughness: .15, side: THREE.DoubleSide }, .8), blue: mat({ color: 0x39688c, roughness: .15, side: THREE.DoubleSide }, .8),
    bottle: [0x4d6b2c, 0x7a4413, 0x6f9c92].map(c => mat({ color: c, roughness: .08, transparent: true, opacity: .7 }, 1.2)) }
  const put = (to, geo, m, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.receiveShadow = true; to.add(o); return o }
  const rod = (to, a, b, r, m) => { const d = b.clone().sub(a), o = put(to, new THREE.CylinderGeometry(r * .8, r, d.length(), 6), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o }

  // ---------------- the room's skin: a ball of woven twigs with the doorway left out of it
  const U = { uInv: { value: new THREE.Matrix4() }, uHole: { value: new THREE.Vector4(0, .4, .4, .8) } }
  const holed = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'uniform mat4 uInv; varying vec3 vRoom;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 w = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n w = instanceMatrix * w;\n#endif\n vRoom = (uInv * modelMatrix * w).xyz; }')
    s.fragmentShader = 'uniform vec4 uHole; varying vec3 vRoom;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vRoom.z > uHole.w - .06 && length(vRoom.xy - uHole.xy) < uHole.z) discard;') }; m.customProgramCacheKey = () => 'room'; return m }
  const room = new THREE.Group(); room.visible = false; scene.add(room)
  const shell = put(room, new THREE.SphereGeometry(1, 64, 44), holed(mat({ ...maps(L.straw), side: THREE.BackSide, color: new THREE.Color(.55, .38, .22), emissive: 0x0d0703 }))); shell.castShadow = true; shell.material.shadowSide = THREE.DoubleSide
  const weave = new THREE.InstancedMesh(new THREE.CylinderGeometry(.006, .01, 1, 5), holed(M.twig.clone()), 620), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(); weave.receiveShadow = true; weave.frustumCulled = false; room.add(weave)
  { for (let i = 0; i < 620; i++) { const u = R() * TAU, v = Math.acos(1 - 1.85 * R()), n = V(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)), t = V(R() - .5, (R() - .5) * .45, R() - .5).cross(n).normalize(); weave.setMatrixAt(i, M4.compose(n.clone().multiplyScalar(.975), Q.setFromUnitVectors(V(0, 1, 0), t), V(1, .22 + .34 * R(), 1))) } }
  // the floor: straw on the ground
  const floor = new THREE.Group(); room.add(floor)
  { put(floor, new THREE.CircleGeometry(1.04, 48).rotateX(-PI / 2), M.floor, 0, .007, 0)
    const s = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0028, .0035, .12, 4).rotateZ(PI / 2), M.straw, 420); for (let i = 0; i < 420; i++) { const a = R() * TAU, d = Math.sqrt(R()); s.setMatrixAt(i, M4.compose(V(Math.sin(a) * d, .012 + .014 * R(), Math.cos(a) * d), Q.setFromEuler(new THREE.Euler(0, R() * PI, (R() - .5) * .25)), V(.6 + R(), 1, 1))) } s.receiveShadow = true; floor.add(s) }

  // ---------------- what stands in every room, laid out for a floor of radius .8 round (0, 0); the door is towards +z
  const furn = new THREE.Group(); room.add(furn)
  const vane = new THREE.PlaneGeometry(1, 1, 2, 8); { const p = vane.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), w = Math.sin(PI * cl(y * .9 + .52, 0, 1)) ** .6; p.setXYZ(i, x * .26 * w, .1 * y * y + .09 * Math.abs(x), y) } vane.computeVertexNormals() }
  const feather = (to, x, y, z, s, ry, rx = 0, rz = 0, m = M.feather) => { const o = put(to, vane, m, x, y, z, ry, rx, rz); o.scale.setScalar(s); return o }
  const polar = (deg, d, y = 0) => V(Math.sin(deg * PI / 180) * d, y, Math.cos(deg * PI / 180) * d)
  { const c = polar(148, .46)                                                                // the bed: a ring of twisted straw, feathers in it
    for (let i = 0; i < 230; i++) { const a = R() * TAU, d = .17 + .08 * R(), y = .02 + .08 * R() * (1 - Math.abs(d - .21) * 9), t = a + PI / 2 + (R() - .5) * .9, l = .05 + .05 * R(), m = V(c.x + Math.sin(a) * d, y, c.z + Math.cos(a) * d), e = V(Math.sin(t) * l, (R() - .5) * .035, Math.cos(t) * l); rod(furn, m.clone().sub(e), m.add(e), .0035 + .003 * R(), i % 3 ? M.straw : M.twig) }
    put(furn, new THREE.SphereGeometry(.17, 20, 10).scale(1, .14, 1), M.floor, c.x, .022, c.z)
    for (let i = 0; i < 60; i++) { const a = R() * TAU, d = Math.sqrt(R()) * .18; feather(furn, c.x + Math.sin(a) * d, .045 + .05 * R(), c.z + Math.cos(a) * d, .07 + .07 * R(), R() * TAU, (R() - .5) * .7, (R() - .5) * .6, i % 4 ? M.down : M.feather) } }
  { const c = polar(184, .66, .6); rod(furn, c.clone().setY(1.05), c.clone().setY(c.y + .07), .004, M.iron)          // the lantern
    put(furn, new THREE.CylinderGeometry(.04, .048, .1, 12), M.glow, c.x, c.y, c.z); for (const [r, y] of [[.066, .065], [.06, -.062]]) put(furn, new THREE.CylinderGeometry(r * .55, r, .028, 12), M.iron, c.x, c.y + y, c.z)
    for (let k = 0; k < 4; k++) { const q = k * PI / 2 + .4; rod(furn, V(c.x + Math.cos(q) * .052, c.y - .055, c.z + Math.sin(q) * .052), V(c.x + Math.cos(q) * .052, c.y + .055, c.z + Math.sin(q) * .052), .004, M.iron) } }
  const light = new THREE.PointLight(0xffa552, 0, 3.2, 1.6); scene.add(light)                 // always there, so no shader is built anew when a door opens
  { const g = new THREE.Group(); g.position.copy(polar(97, .76, .36)); g.rotation.y = 97 * PI / 180 + PI; furn.add(g)       // the shelf: shells and bottles
    put(g, new THREE.BoxGeometry(.46, .025, .14), M.wood, 0, 0, .05); for (const x of [-.17, .17]) rod(g, V(x, -.13, -.01), V(x, -.01, .09), .012, M.wood)
    const fan = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, PI / 2); { const p = fan.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .13 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 11); p.setXYZ(i, p.getX(i) * k, p.getY(i) * .55, p.getZ(i) * k) } fan.computeVertexNormals() }
    for (let i = 0; i < 4; i++) put(g, fan, M.shell, -.19 + i * .075, .014, .05 + (R() - .5) * .04, R() * 3).scale.setScalar(.022 + .014 * R())
    const bottle = new THREE.LatheGeometry([[0, 0], [.032, 0], [.035, .008], [.035, .085], [.03, .105], [.012, .125], [.011, .165], [.015, .17]].map(a => new THREE.Vector2(...a)), 14); M.bottle.forEach((m, i) => put(g, bottle, m, .1 + i * .068, .012, .045).scale.setScalar(1 - .18 * (i % 2))) }
  // ---------------- and one funny thing for each kind of house, on the other side
  const fun = {}
  for (const k of Object.keys(DOOR)) { fun[k] = new THREE.Group(); fun[k].visible = false; furn.add(fun[k]) }
  { const g = new THREE.Group(); g.position.copy(polar(218, .72, .42)); g.rotation.y = 218 * PI / 180 + PI; fun.nest_big.add(g)      // yours: home-made wings. They have not worked yet
    for (const s of [-1, 1]) { const root = V(s * .04, .02, .02), elbow = V(s * .2, .13, .03), tip = V(s * .38, .05, .03); rod(g, root, elbow, .018, M.wood); rod(g, elbow, tip, .012, M.wood); for (let i = 0; i < 9; i++) { const u = i / 8, p = u < .5 ? root.clone().lerp(elbow, u * 2) : elbow.clone().lerp(tip, u * 2 - 1); feather(g, p.x, p.y - .07, p.z + .004 * i, .17 + .06 * u, 0, PI / 2, -s * (.15 + .55 * u), i % 3 === 1 ? M.red : i % 2 ? M.down : M.feather) } }
    put(g, new THREE.TorusGeometry(.035, .006, 6, 18), M.red, 0, .02, .03) }
  { const g = new THREE.Group(); g.position.copy(polar(218, .72, .4)); g.rotation.y = 218 * PI / 180 + PI; fun.nest_ball.add(g)    // the one that did not get away, mounted
    put(g, new THREE.CylinderGeometry(.2, .2, .025, 32).rotateX(PI / 2).scale(1.35, .8, 1), M.wood)
    rod(g, V(-.15, 0, .03), V(.13, 0, .03), .008, M.bone); for (let i = 0; i < 8; i++) { const x = -.1 + i * .028, h = .075 - Math.abs(i - 2) * .007; rod(g, V(x, 0, .03), V(x - .025, h, .028), .0045, M.bone); rod(g, V(x, 0, .03), V(x - .025, -h, .028), .0045, M.bone) }
    put(g, new THREE.ConeGeometry(.055, .09, 3).rotateZ(-PI / 2).scale(1, 1, .3), M.bone, .165, 0, .03); for (const s of [-1, 1]) rod(g, V(-.15, 0, .03), V(-.2, s * .06, .03), .006, M.bone); put(g, new THREE.SphereGeometry(.009, 8, 6), M.iron, .15, .014, .048) }
  { const g = new THREE.Group(); g.position.copy(polar(222, .52)); fun.nest_straw.add(g)     // an egg that is being looked after very seriously
    for (let i = 0; i < 6; i++) put(g, new THREE.TorusGeometry(.15, .022, 6, 22), M.straw, 0, .025 + .018 * i % .05, 0, R() * TAU, PI / 2 + (R() - .5) * .3)
    put(g, new THREE.SphereGeometry(.13, 24, 18).scale(1, 1.3, 1), M.egg, 0, .19, 0)
    for (let i = 0; i < 4; i++) { const y = .28 + i * .03, r = .116 * Math.cos(i * .36); put(g, new THREE.CylinderGeometry(r * .88, r, .031, 24), i % 2 ? M.cream : M.red, 0, y, 0) } put(g, new THREE.IcosahedronGeometry(.032, 2), M.cream, 0, .41, 0) }
  { const g = new THREE.Group(); g.position.copy(polar(220, .55)); fun.nest_tall.add(g)      // the cups. Nobody may touch the cups
    put(g, new THREE.CylinderGeometry(.11, .13, .13, 20), M.wood, 0, .065, 0)
    const cup = new THREE.LatheGeometry([[0, 0], [.028, 0], [.034, .008], [.05, .06], [.053, .065]].map(a => new THREE.Vector2(...a)), 18), ear = new THREE.TorusGeometry(.019, .006, 6, 14)
    let y = .13; for (let i = 0; i < 9; i++) { const lean = Math.sin(i * .9) * .016 * (i / 4), m = i % 3 === 1 ? M.blue : M.cup, a = R() * TAU; put(g, new THREE.CylinderGeometry(.068, .06, .008, 22), m, lean, y + .004, 0); put(g, cup, m, lean, y + .007, 0, 0, 0, (R() - .5) * .14); put(g, ear, m, lean + Math.cos(a) * .056, y + .045, -Math.sin(a) * .056, a); y += .072 } }

  // some hundred little things become one mesh for each material
  const bake = (group, skip = []) => { group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), by = new Map(), gone = []
    const gather = o => { if (skip.includes(o)) return; if (o.isMesh) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); gone.push(o) } for (const c of o.children) gather(c) }
    gather(group); for (const o of gone) o.removeFromParent(); for (const [m, list] of by) put(group, mergeGeometries(list), m) }
  for (const g of Object.values(fun)) bake(g)
  bake(furn, Object.values(fun))

  // ---------------- the house itself, with the doorway cut out, and its leaf on a hinge
  const house = new THREE.Group(); house.matrixAutoUpdate = false; house.visible = false; scene.add(house)
  const kinds = {}
  for (const [k, D] of Object.entries(DOOR)) { const src = homes.find(h => h.kind === k).near, geo = src.geometry.clone(), hue = new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1); geo.setAttribute('aHue', hue)
    const P = geo.attributes.position, ix = geo.index.array, leafIx = []; for (let i = 0; i < ix.length; i += 3) { let inDisc = false, front = false; for (let j = 0; j < 3; j++) { const v = ix[i + j]; if (Math.hypot(P.getX(v) - D.x, P.getY(v) - D.y) < D.r * 1.04) inDisc = true; if (P.getZ(v) > D.z - .045) front = true } if (inDisc && front) leafIx.push(ix[i], ix[i + 1], ix[i + 2]) }
    const leafGeo = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) leafGeo.setAttribute(n, a); leafGeo.setIndex(leafIx)
    const space = { value: new THREE.Vector4() }, cut = (leaf) => { const m = src.material.clone(), base = src.material.onBeforeCompile; m.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.uSpace = space; const d = `length(vOb.xy - vec2(${D.x}, ${D.y}))`
        s.fragmentShader = 'uniform vec4 uSpace;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n ' + (leaf ? `if (${k === 'nest_big' ? `length(vOb.xy - vec2(${D.x}, ${(D.y + .101).toFixed(3)})) < .054 || ` : ''}${d} > ${D.r} || vOb.z < ${(D.z - .05).toFixed(3)}) discard;` : `if (${d} < ${D.r} && vOb.z > 0. || distance(vOb, uSpace.xyz) < uSpace.w) discard;`)) }; m.customProgramCacheKey = () => 'open' + k + leaf; return m }
    const body = new THREE.Mesh(geo, cut(false)); body.castShadow = body.receiveShadow = true
    const all = new THREE.Group(), hinge = new THREE.Group(), hx = D.x - D.r, hz = D.z - .02; hinge.position.set(hx, 0, hz)
    const leaf = put(hinge, leafGeo, cut(true), -hx, 0, -hz); leaf.castShadow = true; leaf.frustumCulled = false
    put(hinge, new THREE.TorusGeometry(.028, .007, 8, 20), M.iron, -hx + D.x + D.r * .62, D.y, -hz + D.z - (k === 'nest_big' ? .062 : .036))        // the pull on the inside (the model brings its own peep window)
    // your own door is the first thing anybody sees: real planks on the inside, two battens, a round peep hole with a worn ring
    if (k === 'nest_big') { const hy = D.y + .101, hr = .05, strips = boards(L.wood.map.image, 'u'), planks = [], wide = [.112, .098, .118, .094, .115], board = (w, h, t, x, y, z, turn = 0) => { const g = new THREE.BoxGeometry(w, h, t, 1, 12, 1).toNonIndexed(), p = g.attributes.position, uv = g.attributes.uv, u0 = Math.sin(x * 91 + y * 37) * 9, st = strips[Math.floor(Math.abs(Math.sin(x * 57 + y * 13 + 2)) * 97) % strips.length]; for (let i = 0; i < p.count; i++) { uv.setXY(i, u0 + uv.getY(i) * h * 1.7, st[0] + uv.getX(i) * (st[1] - st[0])); if (p.getZ(i) < 0) p.setX(i, p.getX(i) * (1 - .05 * w / .11)); p.setZ(i, p.getZ(i) + Math.sin(p.getY(i) * 9 + x * 40) * .0012) } g.rotateZ(turn); g.translate(x, y, z); g.computeVertexNormals(); planks.push(g) }
      let x = D.x - .272; for (const w of wide) { board(w - .0012, .56, .014, x + w / 2, D.y, D.z - .046 - .002 * Math.sin(x * 50)); x += w }
      for (const y of [D.y - .125, D.y + .195]) board(.044, .46, .012, D.x, y, D.z - .058, Math.PI / 2)
      const m = M.wood.clone(); m.side = THREE.DoubleSide; m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vPl;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPl = position;'); s.fragmentShader = 'varying vec3 vPl;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (length(vPl.xy - vec2(${D.x}, ${D.y})) > ${(D.r - .004).toFixed(3)} || length(vPl.xy - vec2(${D.x}, ${hy.toFixed(3)})) < ${hr}) discard;`) }; m.customProgramCacheKey = () => 'planks'
      const inner = put(hinge, mergeGeometries(planks), m, -hx, 0, -hz); inner.receiveShadow = true; put(hinge, new THREE.TorusGeometry(hr + .004, .0085, 10, 44), M.twig, -hx + D.x, hy, -hz + D.z - .052) }
    // a ring of bent wood covers the cut
    const ring = put(all, new THREE.TorusGeometry(D.r + .012, .022, 8, 56), M.twig, D.x, D.y, D.z + .008)
    all.add(body, hinge); all.visible = false; house.add(all)
    kinds[k] = { all, body, hinge, space, hue } }

  let cur = null, angle = 0, open = false
  const events = []
  // where (x, z) is as the house sees it: l towards the door, u to the side
  const local = (h, p) => { const dx = p.x - h.x, dz = p.z - h.z; return { l: dx * h.f + dz * h.g0, u: dx * h.g0 - dz * h.f } }
  const within = (h, p) => { const q = local(h, p); return Math.abs(p.y - h.ground) < .5 && q.l < h.zd - .02 && Math.hypot(q.u, q.l - h.rc) < h.rf }
  const doorway = (h, p) => { const q = local(h, p); return { d: Math.hypot(q.u - h.dx, q.l - h.zd), l: q.l, up: Math.abs(p.y - h.ground) } }

  const enter = h => { cur = h; const K = kinds[h.kind]; for (const o of Object.values(kinds)) o.all.visible = o === K
    K.hue.array.fill(h.hue); K.hue.needsUpdate = true; house.matrix.copy(at[h.id]); house.matrixWorldNeedsUpdate = true; house.visible = true;
    homes[h.id].set(null)
    room.visible = true; room.position.set(h.x, h.ground, h.z); room.rotation.y = h.a; room.updateMatrixWorld(); U.uInv.value.copy(room.matrixWorld).invert(); U.uHole.value.set(h.dx, h.rd, h.rd, h.zd)
    const Rr = Math.hypot(h.rf, h.rd), k = h.rf / .8; K.space.value.set(0, DOOR[h.kind].y, h.rc / h.s, Rr * .96 / h.s); shell.position.set(0, h.rd, h.rc); shell.scale.setScalar(Rr); weave.position.copy(shell.position); weave.scale.copy(shell.scale); floor.position.z = h.rc; floor.scale.set(h.rf, 1, h.rf); furn.position.z = h.rc; furn.scale.setScalar(k)
    for (const [n, g] of Object.entries(fun)) g.visible = n === h.kind
    room.updateMatrixWorld(); light.position.copy(polar(184, .45 * k, .55 * k)).add(V(0, 0, h.rc)).applyMatrix4(room.matrixWorld); light.intensity = 1.1 * k * k }
  const quit = () => { if (!cur) return; if (!homes[cur.id].loose) homes[cur.id].set(at[cur.id]); cur = null; angle = 0; open = false; house.visible = room.visible = false; light.intensity = 0; OPEN.id = null; api.inside = null }

  const api = { events, inside: null,
    step(dt, me, film) {
      const p = me.p
      if (cur && homes[cur.id].loose) quit()
      if (film) {                                                                             // the waking-up film holds your own door
        if (cur !== MINE) { quit(); enter(MINE) }
        angle = film.door * SWING; open = film.door > 0; kinds[MINE.kind].body.visible = !film.inside; api.inside = film.inside ? MINE.id : null; OPEN.id = film.door > .5 ? MINE.id : null
      } else {
        const stay = cur && (within(cur, p) || doorway(cur, p).d < 1.6 && doorway(cur, p).up < 1)
        if (!stay) {
          let best = null, bd = 1.1; for (const h of HOMES) { if (Math.abs(p.x - h.x) > 3 || Math.abs(p.z - h.z) > 3 || homes[h.id].loose) continue; const q = doorway(h, p); if (q.d < bd && q.l > h.zd * .8 && q.up < .5) best = h, bd = q.d }
          if (best && me.mode === 'walk' && best !== cur) { quit(); enter(best) } }
        if (!cur) return
        const q = doorway(cur, p), inside = within(cur, p), want = inside || (q.d < 1.1 ? me.mode === 'walk' && q.l > cur.zd * .8 && q.up < .5 || open : q.d < 1.6 && open)
        if (want !== open) { open = want; if (open) events.push({ type: 'creak' }) }
        const was = angle; angle = cl(angle + (open ? 1 : -1.4) * dt * (1.2 + 3 * Math.min(1, (open ? SWING - angle : angle) / .6)), 0, SWING)
        if (was > 0 && angle === 0) events.push({ type: 'shut' })
        OPEN.id = angle > .9 ? cur.id : null; api.inside = inside ? cur.id : null; kinds[cur.kind].body.visible = !inside
        if (angle === 0 && !open && q.d > 1.25) { quit(); return } }
      kinds[cur.kind].hinge.rotation.y = angle
    } }
  return api
}
