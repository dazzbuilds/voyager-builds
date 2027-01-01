/* E-eye. Shader pieces of the eye. finish/ and air/ put them into their own steps: no program of its own. With uEyAt.z = 0 (?eye=0) every branch is left out and the picture is as before.
   uEyAt: gaze point (uv), how much of the eye is on (0..1), degrees of one picture height. uEyFlow: how the gaze point moves on the picture (points per picture, the eye goes with it), extra at the rim, width / height */
export const GAZE = /* glsl */`uniform vec4 uEyAt, uEyFlow;
float eyeDeg(vec2 uv){ return length((uv - uEyAt.xy) * vec2(uEyFlow.w, 1.)) * uEyAt.w; }
/** way of a point against the gaze: nothing in the middle 8 degrees, full from about 14, more towards the rim. What is near the eye (own arms) is not drawn out further than it really goes */
vec2 eyeWay(vec2 v, vec2 uv, float z){ if (uEyAt.z <= 0.) return v; float a = eyeDeg(uv), g = smoothstep(4., 14., a) * (1. + uEyFlow.z * smoothstep(14., 34., a)); if (z < .8) g = min(g, 1.); return mix(v, (v - uEyFlow.xy) * g, uEyAt.z); }`
/** last step: soft away from the gaze, the lids, the pulse. uEyLid: shut 0..1, narrowed 0..1, radius of the softness at the far rim (points), pulse */
export const LAST = /* glsl */`uniform vec4 uEyLid; uniform float uEyDaz;
vec3 eyeSoft(vec3 c, vec2 u){ if (uEyLid.z <= 0.) return c; float r = uEyLid.z * smoothstep(5., 36., eyeDeg(u)); if (r < .35) return c; vec2 e = uPx * r;
  vec3 s = lightOf(texture(uNow, u + e * vec2(.9, .35))) + lightOf(texture(uNow, u + e * vec2(-.35, .9))) + lightOf(texture(uNow, u + e * vec2(-.9, -.35))) + lightOf(texture(uNow, u + e * vec2(.35, -.9))); return mix(c, s * .25, min(r, 1.) * .85); }
vec3 eyeLids(vec3 c, vec2 u){ if (uEyAt.z <= 0.) return c; c *= 1. + uEyLid.w * smoothstep(.25, .75, length(u - .5));
  float s = uEyLid.x, q = uEyLid.y; if (s <= 0. && q <= 0.) return c; float x = (u.x - .5) * (u.x - .5) * 4., top = 1.18 - .9 * s - .15 * q - .34 * x * min(1., 2. * (s + q)), bot = -.16 + .3 * s + .07 * q + .24 * x * s;
  float m = max(smoothstep(top - .16, top + .08, u.y), 1. - smoothstep(bot - .08, bot + .14, u.y)) * smoothstep(0., .15, s + q); m = max(m, smoothstep(.86, 1., s)); return mix(c, mix(vec3(.11, .048, .030), vec3(.030, .012, .008), smoothstep(.45, 1., m)), m); }`
/** the eye's own scatter round the sun: fine short rays (the lens fibres and lashes), no lens flare. a: square of the angle to the sun in degrees */
export const RAYS = /* glsl */`float eyeRays(vec2 d, float a){ float w = atan(d.y, d.x), s = pow(.5 + .5 * sin(w * 29. + 2.6 * sin(w * 7.)), 8.) + .6 * pow(.5 + .5 * sin(w * 47. + 2. + 3. * sin(w * 11.)), 10.); return s * exp(-sqrt(a) / 1.3); }`
