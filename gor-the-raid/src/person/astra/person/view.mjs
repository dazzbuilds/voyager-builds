import {clamp,ease} from '../contact/space.mjs'

export function view(){
  let wide=0,hit=-1,brace=-1,cover=false
  return (pose,events,dt,motion=1)=>{
    for(const e of events)if(e.event==='twig')hit=e.time
    wide+=(clamp((pose.speed-3)/1.5)-wide)*(1-Math.exp(-dt*.9))
    const age=pose.time-hit
    const shielding=pose.hands?.some(h=>h.brush==='brace')
    if(shielding&&!cover)brace=pose.time
    cover=shielding
    const elapsed=pose.time-brace
    return {fov:53+6*wide,blink:motion*Math.max(ease(age,0,.038)*(1-ease(age,.055,.121)),
      ease(elapsed,0,.068)*(1-ease(elapsed,.278,.43)))}
  }
}
