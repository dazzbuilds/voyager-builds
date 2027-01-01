// Late summer on a hill farm: a sun 43 degrees above the horizon (measured in the photographed sky), two shadow cascades, light haze
import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
const AZ = +(new URLSearchParams(globalThis.location?.search).get('az') ?? 142)      // degrees; 270 is straight ahead of you, 180 is your left
export const SUN = (() => { const el = 42.71 * Math.PI / 180, az = AZ * Math.PI / 180; return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)) })()
export const SUNC = new THREE.Color(12.6, 10.0, 7.0), SKYC = new THREE.Color(.92, 1.12, 1.5), HAZE = new THREE.Color(.66, .60, .50)
export function sunLight(small) {
  const l = new SunLight(SUNC, 1); l.position.copy(SUN); l.castShadow = true; const s = l.shadow; s.mapSize.setScalar(small ? 1536 : 4096); s.camera.near = .5; s.camera.far = small ? 190 : 235; s.bias = -.00035; s.normalBias = .035; s.radius = 1.6
  Object.defineProperty(s._cascadeSplits, 1, { get: () => l.split, set() {} }); l.split = 15; return l                    // where the sharp near shadows end
}
export const FOG = `
  const float D0 = .0009, H0 = 26., M0 = .0014, HM = 2.6;
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  float hg(float c, float g){ return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * c, 1.5)); }`

// how far the sky picture is turned so that its sun stands where SUN is
export const TURN = (AZ - 36.04) / 360
