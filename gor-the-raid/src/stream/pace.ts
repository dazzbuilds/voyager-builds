import type { Ctx } from '../core/types'
import { apply } from '../core/quality'
/* Owner W16. Phones: a steady 30 pictures a second instead of a jumping 45, and half the heat. The screen asks 60 (or 120) times a second; every picture that is not due is left out.
   due(now)      is a picture due? The one question between two pictures is used to see whether the card has already finished the last one: that tells how much room is left, which a capped rate alone does not show.
   down at once when pictures come late, up only after a long calm time, and every return makes the next try rarer, so nothing swings to and fro. */
export function phonePace(ctx: Ctx, fixed: boolean, fps: number, [best, worst]: [number, number]) {
  const gl = ctx.renderer.getContext() as WebGL2RenderingContext, gap = 1000 / fps; let next = 0, fence: WebGLSync | null = null, asked = false, early = 0, seen = 0, late = 0, n = 0, calm = 0, wait = 45, rest = 6, last = 0, cost = 0
  return {
    due(now: number): boolean { if (now < next - 4) { if (fence && !asked && now > last + gap * .45) { asked = true; seen++; if (gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) early++ } return false }
      // keep the beat: the next picture is due one gap after this one was, not after it was drawn
      next = now - next > gap * 2 ? now + gap : next + gap; return true },
    /** after a picture: seconds since the last one, and what the processor needed for it (ms) */
    after(now: number, dt: number, ms: number) { last = now; if (fence) gl.deleteSync(fence); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); asked = false; if (fixed || document.hidden || dt > .5) { n = late = early = seen = 0; cost = 0; return } if ((rest -= dt) > 0) return
      n++; cost += ms; if (dt * 1000 > gap * 1.35) late++; if (n < 45) return
      const slow = late / n, free = seen ? early / seen : 0, m = cost / n; n = late = early = seen = 0; cost = 0; if (slow > .25 && ctx.quality.step < worst) { apply(ctx, ctx.quality.step + 1); rest = 3; wait = Math.min(600, wait * 2); calm = 0; return }
      calm = slow < .04 && free > .9 && m < gap * .4 ? calm + 1.5 : 0; if (calm > wait && ctx.quality.step > best) { apply(ctx, ctx.quality.step - 1); rest = 3; calm = 0 } } } }
