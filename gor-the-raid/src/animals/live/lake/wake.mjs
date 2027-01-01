// Local fractions describe a 34 kg animal. The lake reserves 1 for a heavy body.
export function wake(api,id,pose,events){
  for(const c of pose.cuts){
    const [x,,z]=c.at,v=c.velocity
    api.wade(`${id}:${c.part}`,x,z,Math.hypot(v[0],v[2]),c.width)
  }
  for(const e of events)if(e.type==='splash')api.splash(e.at[0],e.at[2],.31*e.strength)
}
