/* D-drool: how wet mouth and chin of the T. rex are (0..1), read by animals/skin.ts */
export const uDrool = { value: .8 }
/** wet film over gums, tongue, inner lip and teeth, and on the lower lip and chin: a second, hard mirror layer over the skin, uneven, in patches. Goes in after the skin's own colour and normal (needs s, nw, vO, vIn, mask, P, mm) */
export const WET_GLSL = /* glsl */`
  if (uDrool > .01) { float chin = smoothstep(-4.28, -4.5, vO.z) * smoothstep(2.80, 2.95, vO.y) * (1. - smoothstep(3.13, 3.2, vO.y)) * (1. - vIn.x) * smoothstep(.30, .62, n3(vO * vec3(34., 6., 34.) + 5.) + .25 * smoothstep(2.95, 3.08, vO.y));
    float film = max(vIn.x * smoothstep(.002, .02, vIn.x), chin) * uDrool;
    if (film > .01) { vec3 q = vO * 120.; vec3 bump = vec3(n3(q), n3(q + 17.1), n3(q + 31.7)) - .5, b2 = vec3(n3(vO * 37. + 2.), n3(vO * 37. + 9.), n3(vO * 37. + 23.)) - .5;
      vec3 nc = normalize(mix(nw, normalize(N), .35) + bump * (mm < 9. ? .22 : .08) + b2 * .3), Vw = normalize(uEye - P); if (dot(nc, Vw) < .05) nc = normalize(nc + Vw * .4);
      float F = .025 + .975 * pow(1. - max(dot(nc, Vw), 0.), 5.), patch_ = .35 + .65 * smoothstep(.38, .62, n3(vO * 19. + 41.)), open_ = clamp(mask.r, 0., 1.);
      float glint = pow(max(dot(nc, normalize(uSun + Vw)), 0.), 350.) * 1.6 + pow(max(dot(nc, normalize(vec3(-.25, .9, .15) + Vw)), 0.), 120.) * .12 + pow(max(dot(nc, normalize(vec3(.5, .35, -.7) + Vw)), 0.), 200.) * .25;
      s.glow += film * patch_ * (around(P, reflect(-Vw, nc)) * F * 1.2 * open_ + uSunColor * glint * sunAt(P, uSun, .5) * (.3 + .7 * open_) + around(P, vec3(0., 1., 0.)) * step(.5, glint) * .1);
      s.color *= 1. - .18 * film * chin; } }`
