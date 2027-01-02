import * as THREE from 'three'
import * as light from '../light/glsl'
import * as shadow from '../shadow/glsl'
import * as air from '../air/glsl'
import * as winter from '../winter/glsl'
import * as spirit from '../spirit/glsl'
/** Uniforms of all shaders. The three owners add theirs in their own glsl.ts (UNIFORMS); a name must exist before the first picture. */
export const shared: Record<string, THREE.IUniform> = {
  VP: { value: new THREE.Matrix4 }, uEye: { value: new THREE.Vector3 }, uTime: { value: 0 }, uPx: { value: new THREE.Vector2 },
  uSun: { value: new THREE.Vector3 }, uWind: { value: 1 }, uClipY: { value: -1e4 }, /** 1 while the mirror of the water is drawn (frame.ts): it uses the same program as the main picture (N1, 25 Dec) */ uMir: { value: 0 }, uCover: { value: 1 }, uCount: { value: 0 }, /** ray tracing (air/rays.ts): 1 only the colour, 2 only direction and roughness, 3 only the baked light from all around */ uShow: { value: 0 }, /** what is shown where the calculation gave no number (kit.ts); pink in tests */ uNone: { value: new THREE.Vector3(.03, .026, .022) },
  /** x0, z0, width, depth of the land */ uLand: { value: new THREE.Vector4 },
  /** R height, G height of standing water (-99 none) */ uHeight: { value: null }, uMaskA: { value: null }, uMaskB: { value: null },
  ...light.UNIFORMS, ...shadow.UNIFORMS, ...air.UNIFORMS, ...winter.UNIFORMS, ...spirit.UNIFORMS,
}
export const HEAD = /* glsl */`precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow;

#ifdef MIR
#define uMir float(MIR)
#else
uniform float uMir;
#endif
uniform mat4 VP; uniform vec3 uEye, uSun, uNone; uniform float uTime, uWind, uClipY, uCover, uCount, uShow; uniform vec2 uPx; uniform vec4 uLand; uniform highp sampler2D uHeight; uniform sampler2D uMaskA, uMaskB;
vec2 landUv(vec2 xz){ return (xz - uLand.xy) / uLand.zw; }
float landHeight(vec2 xz){ return texture(uHeight, landUv(xz)).r; }
float waterHeight(vec2 xz){ return texture(uHeight, landUv(xz)).g; }
${winter.GLSL}`
/** What one point looks like. Fill it in with look(); lit() and air() do the rest, the same for everything in the forest. */
const SURFACE = /* glsl */`
struct Surface { vec3 color; vec3 normal; float rough; float ao; float wet; float thin; vec3 through; vec3 glow; float alpha; };
/** color linear, dry; rough dry; ao 0 hidden .. 1 open; wet 0..1 darkens and smooths; thin 0 solid .. 1 light shines through, tinted with through */
Surface plain(vec3 color, vec3 normal, float rough){ return Surface(color, normal, rough, 1., 0., 0., vec3(1.15, 1.25, .35), vec3(0.), 1.); }
`
/** gives sunAt(), around(), lit(), air(): use it in every fragment shader, never write your own light */
export const SHADE = SURFACE + winter.ON + shadow.GLSL + light.GLSL + air.GLSL
