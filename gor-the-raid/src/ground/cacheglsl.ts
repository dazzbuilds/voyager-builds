import * as THREE from 'three'
/* How the pictures painted by cache.ts are read. */
export const /** widths in metres. Five steps instead of four: the pictures are 1536 points wide (cache.ts), and with four the leaves went soft from 1.5 m on */ SIZES = [3.2, 5.4, 10, 20, 44], LEVELS = SIZES.length
export const uCache: Record<string, THREE.IUniform> = { uCacheC: { value: null }, uCacheN: { value: null }, uCacheH: { value: null }, /** x0 z0 x1 z1 where a picture is valid */ uCacheAt: { value: Array.from({ length: LEVELS }, () => new THREE.Vector4(1, 1, 0, 0)) } }
export const CACHE_GLSL = /* glsl */`uniform highp sampler2DArray uCacheH; uniform vec4 uCacheAt[${LEVELS}]; const float SIZE[${LEVELS}] = float[${LEVELS}](${SIZES.map(s => s.toFixed(1)).join(', ')});
/** how far x lies inside the picture k, in shares of its width; below 0 = outside */
float insideOf(vec2 x, int k){ vec4 r = uCacheAt[k]; vec2 e = min(x - r.xy, r.zw - x); return min(e.x, e.y) / SIZE[k]; }
/** relief in metres, from the sharpest picture that has this place, never sharper than \`least\` */
float reliefAt(vec2 x, int least){ for (int k = least; k < ${LEVELS}; k++) { float e = insideOf(x, k); if (e > .004) { float h = textureLod(uCacheH, vec3(x / SIZE[k], float(k)), 0.).r; if (k + 1 < ${LEVELS}) { float t = smoothstep(.07, .01, e); if (t > 0.) h = mix(h, textureLod(uCacheH, vec3(x / SIZE[k + 1], float(k + 1)), 0.).r, t); } else h *= smoothstep(.004, .08, e); return h; } } return 0.; }
`
