import {Runner} from '../contact/quarters.mjs'
import {angle,upper} from '../contact/pair.mjs'
import {add,sub,rot,read,point,pivot,adjust,world,rad,clamp,ease,wrap,
  abs,cos,sin,exp,min,max,cross,dot,norm} from '../contact/space.mjs'
import {axisAngle,knee} from '../bank/bank.mjs'

const dt=1/120
const tail=[13,14,15,16,17,18,19,20]
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
const chin=[[.125,4.498,2.874],[-.116,4.666,2.889],[-.085,4.787,2.908],
  [-.047,4.926,2.939],[-.026,5.077,3.058],[.058,4.9796,2.96033],[-.058,4.9796,2.96033]]

function align(v,w){
  const axis=cross(v,w)
  return axisAngle(axis,Math.atan2(norm(axis),dot(v,w)))
}

export class Sleeper extends Runner {
  constructor(bind,ground,options={}){
    super(bind,ground,options)
    this.side=options.side===-1?-1:1
    this.elapsed=this.alert=this.turnHead=this.still=this.sigh=this.startAir=0
    this.slow=this.flick=this.twitch=this.nap=this.murmur=this.paused=0
    this.open=[1,1]
    this.nextKick=6.1+abs(sin(this.phase))*6
    this.stir=''
    this.air=.5
  }
  advance(seconds,w=this.intent){
    const action=w.do==='lie'?'rest':w.do==='look'?'inspect':w.do??w.action
    const bearing=w.look?Math.atan2(this.p[0]-w.look[0],-w.look[2]-this.p[1]):w.bearing??w.heading??this.h
    return super.advance(seconds,{...w,action,heading:w.heading??this.h,speed:w.speed??0,bearing})
  }
  update(){
    const w=this.intent,rest=w.action==='rest',signal=rest?w.stir??'':''
    const was=this.stir
    if(signal!==was){
      this.elapsed=0;this.stir=signal
      if(signal==='sigh'){this.startAir=this.air;this.sigh=dt}
      if(signal==='tail')this.flick=dt
    }
    this.elapsed+=dt
    const frozen=this.sit===1&&signal==='still'&&!w.unease&&!this.notice.eye
    this.still=frozen?this.still+dt:0
    const eyes=clamp(w.eyes??(rest?0:1))
    for(let j=0;j<2;j++){
      const second=(this.side>0?0:1)===j
      const goal=!rest?1:second&&(frozen||!signal&&eyes<=.5)?0:eyes
      this.open[j]+=clamp(max(goal,this.notice.eye)-this.open[j],-dt*.75,dt*2.64)
    }
    if(frozen){
      // Keep event time advancing, but hold every procedural motion, including
      // an interrupted tail flick, at the immediately preceding sample.
      this.time+=dt;this.paused+=dt
      return
    }
    if(!this.sit&&!rest){
      super.update()
      this.alert=this.turnHead=this.murmur=this.nap=this.sigh=this.flick=this.twitch=0
      return
    }
    const current=this.sit,before=this.breath
    if(rest)this.intent={...w,bearing:this.h,interest:'none',speed:0}
    else this.intent={...w,bearing:this.h+wrap(w.bearing-this.h)*(1-ease(this.sit))}
    super.update()
    this.intent=w
    this.paused+=dt*ease(this.sit,.35,1)
    this.breath+=(before-this.breath)*ease(this.sit,.35,1)
    const up=signal==='lift'||!rest||rest&&!signal&&eyes===1&&was==='lift'
    const follow=(k,v,tau)=>this[k]+=(v-this[k])*(1-exp(-dt/tau))
    this.alert=clamp(this.alert+dt*(up?1/2.87:-1/2.58))
    const seek=clamp(wrap(w.bearing-this.h),-1.03,1.03)
    follow('turnHead',up?seek:signal==='head'?.34*seek:0,up?.53:1.45)
    follow('murmur',signal==='head'?1:0,.64)
    if(current===1&&rest){
      this.nap+=dt
      if(this.nap>=this.nextKick&&!signal){
        this.twitch=dt;this.nextKick=this.nap+19+14*abs(sin(this.nap))
      }
    }
    for(const [key,length] of [['twitch',.69],['flick',1.56],['sigh',2.64]]){
      if(key==='sigh'&&this.sigh>length-dt)this.slow=-this.phase
      if(this[key]&&(this[key]+=dt)>length)this[key]=0
    }
    this.slow+=dt*(.43+.19*ease(this.alert))
    const air=.5-.5*cos(this.slow+this.phase)
    const u=this.sigh
    if(u)this.air=(this.startAir+(.99-this.startAir)*ease(u,0,.86))*(1-ease(u,.86,2.64))
    else follow('air',air,.66)
  }
  sample(){
    const phase=this.phase,breath=this.breath,weight=this.weight
    const flat=ease(this.sit),deep=ease(this.sit,.41,1)
    const load=sin(this.sit*Math.PI)**2
    this.phase-=this.paused
    this.breath+=this.paused
    this.weight+=this.side*.128*load
    const f=super.sample()
    this.phase=phase;this.breath=breath;this.weight=weight
    if(!flat)return f
    const B=f.bones,J=this.bind.joint,h=this.h
    const joint=i=>point(read(B,i),J[this.bind.names[i]])
    const swing=(ids,p,y=0,r=0)=>adjust(B,ids,pivot(angle(rot(p,y,r),h),joint(ids[0])))
    const lift=max(ease(this.alert),this.notice.lift),find=ease(this.alert,.28,1)
    const yaw=this.turnHead*(find+(1-find)*this.murmur)
    const lie=deep*(1-lift)*(1-.11*this.murmur)
    const air=this.notice.air(this.air)
    const puff=deep*(air-.46)
    for(const [i,wide] of [[41,.106],[42,.14]]){
      const center=joint(i)
      adjust(B,[i],pivot(angle([[1+wide*puff,0,0],[0,1,0],[0,0,1+.04*puff]],h),center,
        add(center,[0,0,.034*puff])))
    }
    for(let i=0;i<=6;i++){
      const p=rad*(i===6?14*lie:flat*lift*1.39)
      swing(upper.slice(i),p,yaw*flat*(i===6?.25:.125),i===6?.087*lie*this.side:0)
    }
    if(lie){
      const base=joint(5),jaw=read(B,12),v=chin.map(x=>sub(point(jaw,x),base))
      const gap=p=>{
        const R=angle(rot(-p),h)
        let low=Infinity
        for(const d of v){
          const q=point([R,base],d)
          low=min(low,q[2]-this.ground(q[0],-q[1]).height)
        }
        return low
      }
      let lo=0,hi=.72
      for(let i=0;i<13;i++){
        const m=(lo+hi)/2
        if(gap(m)>.002)lo=m
        else hi=m
      }
      swing(upper,-lo*lie)
    }
    const u=this.flick,r=this.twitch
    for(let i=5;i<=7;i++){
      const wave=pulse(u,.09*(i-5),.55+.08*(i-5),.72,1.56)
      swing(tail.slice(i),-.038*wave*flat,this.side*.118*wave*flat*sin(4.4*u-.52*(i-5)))
    }
    const kick=pulse(r,0,.17,.22,.69)*(.72+.28*sin(23*r))
    const toe=this.side>0?35:25
    if(kick){
      swing([toe],kick*.117*deep)
      f.flat[this.side>0?1:0]=false
    }
    if(load){
      const leg=this.side>0?31:21
      // Raise one hock first about the planted ball. Rebuild both long
      // bones in the plane of the old knee, turning it slightly outward.
      const hip=joint(leg),old=joint(leg+1),ankle=joint(leg+2),ball=joint(leg+3)
      const R=angle(rot(-.143*load),h)
      adjust(B,[leg+2],pivot(R,ball))
      const end=joint(leg+2),pole=sub(old,hip)
      const [mid,ratio]=knee(hip,end,pole,1.321,1.245)
      adjust(B,[leg],pivot(align(pole,sub(mid,hip)),hip))
      adjust(B,[leg+1],pivot(align(sub(ankle,old),sub(end,mid)),old,mid))
      adjust(B,[leg,leg+1],pivot(axisAngle(sub(end,hip),.14*this.side*load),hip))
      f.metrics[this.side>0?1:0][1]=ratio
    }
    const blink=f.shape[2]*(1-deep)
    for(let i=0;i<2;i++){
      f.shape[2+i]=max(blink,deep*(1-this.open[i]))
      f.shape[4+i]=f.shape[4+i]*(1-deep)+deep*(.055+.51*air)
    }
    f.shape[0]=f.shape[0]*(1-deep)+deep*.6*air
    return {...f,air,stir:this.stir,headLift:lift,murmur:this.murmur,eye:world(joint(this.side>0?44:43)),
      chin:world(point(read(B,12),chin[this.side>0?5:6])),kick,flick:u,load,found:yaw}
  }
}
