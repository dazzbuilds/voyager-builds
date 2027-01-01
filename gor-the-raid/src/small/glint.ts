import * as THREE from 'three'
/* A speck of light that moves by itself, laid over the picture. Screen blend: never brighter than full, never darker than what is behind.
   The alpha of the light picture above 1 says how far a thing moved (air/ reads it, as for the animals); without that the smoothing of the picture wipes moving specks away.
   The shader gives gLight (linear light) and gCover (0..1). */
export function glint(m: THREE.RawShaderMaterial) {
  m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, '\n  if (uCount == 0.) o = vec4((uAir.w > .5 ? squeeze(gLight) : gLight) * gCover, goesSome(3. * gCover) - 1.);\n}')
  m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcColorFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor
}
/** For solid things that move: the shader gives vOwn, roughly how many points of the picture it moves (as the animals do). */
export function moving(m: THREE.RawShaderMaterial) { m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, '\n  if (uCount == 0. && uMir < .5) o.a = goesSome(vOwn);\n}') }
