// One picture, the same way in every part of the game: mountains far away, the scene, mist and light, dust, colour
let n = 0, was = null
export function frame({ renderer, px, far, scene, dust, cl, cam, t, base = -24, sea = 0, mist = 0, fog = 0, exp = 1.22, blur = 0 }) {
  const T = px.T, H = px.half.U, sm = renderer.shadowMap; sm.autoUpdate = false; if ((n++ & 1) === 0 || scene !== was) sm.needsUpdate = true; was = scene; far.look(cam); renderer.setRenderTarget(T.main); renderer.autoClear = true; { const u = sm.needsUpdate; sm.needsUpdate = false; renderer.render(far.far, far.cam); sm.needsUpdate = u } renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = true
  H.uMist.value = mist; H.uBase.value = base; H.uSea.value = sea; px.middle(cam, far.sun, t); px.last.U.uFog.value = fog; px.last.U.uExp.value = exp; px.last.U.uBlur.value = blur
  cl.U.depth.value = T.main.depthTexture; cl.U.res.value.set(T.dust.width, T.dust.height); renderer.setClearColor(0, 0); renderer.setRenderTarget(T.dust); renderer.clear(); renderer.render(dust, cam); px.end(t)
}
