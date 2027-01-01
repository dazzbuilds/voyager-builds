import {clamp,ease,wrap} from './space.mjs'

const dt=1/120

// The eyes find the source before the neck loads. The last thing to
// release is the weight shift, even if the source disappears in one tick.
export class Notice {
  eye=0
  lift=0
  brace=0
  yaw=0
  aim=0
  breath=0
  constructor(kind){
    this.kind=kind
  }
  tick(body,w){
    const level=clamp(w.unease??0)
    if(!level && !this.eye && !this.lift && !this.brace && !this.breath)return
    const quick=this.kind==='shy',heavy=this.kind==='horns',hunter=this.kind==='rex'
    const size=Math.sqrt(body.size)
    const follow=(key,target,tau)=>{
      const d=target-this[key]
      this[key]=Math.abs(d)<1e-7?target:this[key]+d*(1-Math.exp(-dt/(tau*size)))
    }
    const point=w.place??w.look
    if(level){
      const x=point?.x??point?.[0],z=point?.z??point?.[2]
      this.aim=Number.isFinite(x)&&Number.isFinite(z)?
        Math.atan2(body.p[0]*body.size-x,-z-body.p[1]*body.size):w.bearing??body.h
    }
    const limit=heavy?.54:quick?1.34:hunter?.88:1.13
    let bearing=wrap(this.aim-body.h)
    if(Math.abs(bearing)>2.85 && Math.abs(this.yaw)>.08)bearing=Math.sign(this.yaw)*limit
    bearing=clamp(bearing,-limit,limit)
    const attention=ease(level,.035,quick?.23:.36)
    follow('eye',attention,attention>this.eye?.09:.48)
    follow('yaw',bearing*this.eye,quick?.105:heavy?.44:.25)
    const rise=ease(level,quick?.12:hunter?.35:.22,quick?.54:hunter?.93:.77)
    follow('lift',rise,rise>this.lift?(quick?.16:heavy?.52:.37):quick?.56:1.04)
    const load=ease(level,.5,.98)
    follow('brace',load,load>this.brace?.38:1.22)
    follow('breath',this.eye*(1-.78*this.brace),.19)
    if(!level && !this.eye && !this.lift && !this.brace && !this.breath)this.yaw=0
  }
  look(base){
    return base*(1-this.eye)+this.yaw
  }
  air(value){
    return value+(.68-value)*this.breath
  }
}
