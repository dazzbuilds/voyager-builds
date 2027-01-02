// The island village (built by tools/village.py; nothing here is made at run time).
//
// BAKED LIGHT, public/t/v_light.webp (4096, second UV set = geometry attribute `uv1`):
//   stored = sqrt(clamp(L / 8, 0, 1)) per channel, linear light, no colour management on the numbers
//   so L = texel.rgb * texel.rgb * 8, with L = irradiance / pi: diffuse radiance = albedo * L
//   (in three's terms: indirect irradiance = L * PI).
//   L holds everything that does NOT come straight from the sun: sky light and all bounced light, sun bounce included.
//   Baked for: sun to (-0.55, 0.80, -0.45), irradiance 3.6, colour (1.0, 0.95, 0.86) -> DirectionalLight intensity 3.6;
//   sky zenith luminance 0.35. So white plaster in the sun comes out near 1.0 before tone mapping.
//   Sample with flipY = false, colorSpace = NoColorSpace, channel = 1. Do not add ambient/hemisphere light or
//   environment diffuse on these materials (it is already in the picture).
// Vertex colour = dirt, wet, weed and paint variation, a plain multiplier, stored / 1.6 (material.color = 1.6).
// `sails`: group with its origin on the axle, facing +z: turn it with sails.rotation.z. Its uv1 points at one
// free-standing patch of the atlas, so it takes the same `light` as everything else.
import * as THREE from 'three'

const TILED = ['plaster', 'flag', 'marble', 'seamarble', 'rock', 'earth', 'sand', 'wood_blue', 'wood', 'reed', 'iron', 'stone', 'dome', 'glass', 'canvas']
const DOUBLE = ['reed', 'canvas']

export default async function village(ctx) {
  const tl = new THREE.TextureLoader()
  const tex = async (url, srgb, repeat = true) => {
    const t = await tl.loadAsync(url)
    t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }
  const [model, coll, spots, light, floor] = await Promise.all([
    ctx.load('m/village.glb'), ctx.load('m/collide.glb'), fetch('m/spots.json').then(r => r.json()), tex('t/v_light.webp', false, false), fetch('m/floor.json').then(r => r.json())])
  light.channel = 1
  const materials = {}
  await Promise.all(TILED.map(async n => {
    const [c, nm, a] = await Promise.all([tex(`t/v_${n}_c.webp`, true), tex(`t/v_${n}_n.webp`), tex(`t/v_${n}_a.webp`)])
    const m = materials[n] = new THREE.MeshStandardMaterial({ name: n, map: c, normalMap: nm, normalScale: new THREE.Vector2(1, -1), aoMap: a, roughnessMap: a, metalnessMap: a, roughness: 1, metalness: 1, vertexColors: true })
    m.color.setScalar(1.6)
    if (DOUBLE.includes(n)) m.side = THREE.DoubleSide
    ctx.dress(m, { light })
  }))
  const group = model.scene; group.name = 'village'
  group.traverse(o => {
    if (!o.isMesh) return
    const m = materials[o.material.name]
    if (m) o.material = m
    o.receiveShadow = true; o.castShadow = !['seamarble', 'sand', 'earth'].includes(m?.name)
  })
  const sails = group.getObjectByName('sails')
  // collision in world space
  const positions = [], indices = [], v = new THREE.Vector3()
  coll.scene.updateMatrixWorld(true)
  coll.scene.traverse(o => {
    if (!o.isMesh) return
    const p = o.geometry.attributes.position, base = positions.length / 3, ix = o.geometry.index
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); positions.push(v.x, v.y, v.z) }
    for (let i = 0; i < (ix ? ix.count : p.count); i++) indices.push(base + (ix ? ix.getX(i) : i))
  })
  // floor where the walkable mesh has gaps beside the square (tools/holes_vis.mjs): one small slab per cell, a little wider than the cell
  for (let i = 0, { s, r, cells: c } = floor, e = s * .56; i < c.length; i += 3) { const x = c[i] * s - r, z = c[i + 1] * s - r, y = c[i + 2], n = positions.length / 3; positions.push(x - e, y, z - e, x - e, y, z + e, x + e, y, z + e, x + e, y, z - e); indices.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  return { group, spots, sails, collide: { positions: new Float32Array(positions), indices: new Uint32Array(indices) } }
}
