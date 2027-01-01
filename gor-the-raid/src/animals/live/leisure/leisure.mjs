import {sub,scale,point,pivot,chain,rot,read,write,world,rad,PI,clamp,ease,
  sin,cos,abs,max,dot,forward,right,mm} from '../contact/space.mjs'
import {axisAngle} from '../bank/bank.mjs'

const step=1/120
const durations={rub:1.65,drink:2.36,shake:.34,stretch:1.98}
const internal=([x,y,z])=>[x,-z,y]
const pulse=(u,a,b,c,d)=>ease(u,a,b)*(1-ease(u,c,d))
const spin=(h,p,y,r)=>mm(mm(rot(0,h),rot(p,y,r)),rot(0,-h))

// Wrap one already-placed Field(ed) or Horns. The underlying body owns every step.
export class Leisure {
  constructor(body,touch){
    this.body=body
    this.ed=!!body.herd
    this.size=body.size
    this.rate=1/Math.sqrt(body.size)
    this.surface=touch[(this.ed?'ed':'horns')+(body.size<1?'Young':'')]
    this.neck=this.ed?['n1','n2','n3','n4','n5','n6','head']:['neck1','neck2','head']
    this.bank=this.u=this.age=0
    this.mode=this.target=null
    this.events=[]
  }
  drain(){return this.events.splice(0)}
  goal(action,w){
    if(!Object.hasOwn(durations,action))return null
    const s=this.size,b=this.body,ed=this.ed
    const target=action==='drink'?w.water:action==='rub'?w.trunk:null
    if(!['drink','rub'].includes(action))return {action}
    if(!target||target.length!==(action==='drink'?3:4)||!target.every(Number.isFinite))return null
    const v=sub(internal(target),scale(b.p,s)),along=dot(v,forward(b.h))/s
    const across=dot(v,right(b.h))/s
    if(action==='drink'){
      const level=target[1]/s-b.floor
      if(abs(across)>.45||abs(along-(ed?4.5:2.35))>.65||level<-.09||level>.14)return null
    }else{
      const gap=abs(across)-target[3]/s
      if(!(target[3]>0)||abs(along-(ed?4.36:1.95))>.2||
        gap<(ed?.48:.86)||gap>(ed?.91:1.03))return null
    }
    return {action,target:[...target],sign:Math.sign(across)}
  }
  advance(seconds,w={}){
    const b=this.body,action=w.do??w.action??'stand'
    const heading=w.heading??b.h
    const bearing=w.look?Math.atan2(b.p[0]*b.size-w.look[0],-w.look[2]-b.p[1]*b.size):w.bearing??heading
    const normal={...w,action:action==='look'?'inspect':action,speed:w.speed??0,heading,bearing}
    const still={speed:0,heading:b.h,bearing:b.h,action:'stand',interest:'none',
      unease:w.unease,place:w.place??w.look}
    this.bank+=seconds
    let waiting=0
    const flush=()=>{
      if(waiting)b.advance(waiting*step,still)
      waiting=0
      if(b.events.length)this.events.push(...b.drain())
    }
    while(this.bank+1e-10>=step){
      if(!this.mode&&!Object.hasOwn(durations,action)){
        flush()
        const ticks=Math.floor((this.bank+1e-10)/step)
        this.bank-=ticks*step
        b.advance(ticks*step,normal)
        break
      }
      this.bank-=step
      const desired=this.goal(action,w)
      const atRest=!b.step&&!(this.ed?b.speed:b.v)
      if(!this.mode&&desired&&atRest){
        this.mode=action;this.target=desired;this.age=0
        this.events.push({time:b.time+waiting*step,kind:action})
      }
      const a=this.mode
      if(a){
        const held=desired&&a===action&&(!desired.target||desired.target.every((v,i)=>v===this.target.target[i]))
        const dt=step*this.rate
        this.u=clamp(this.u+dt*(held?1/durations[a]:-1/(a==='shake'?.37:a==='drink'?1.68:1.12)))
        // Do not start the next swallow until the interrupted dip can finish.
        if(a!=='drink' || this.age<2.36 || (b.notice.eye<.15 && b.notice.lift<.01))this.age+=dt
        if(!this.u){this.mode=null;this.target=null}
      }
      // Only a moving animal needs the next footfall checked every tick.
      waiting++
      if(a==='drink'){
        if(w.unease || b.notice.eye || b.notice.lift)flush()
        const wet=this.u===1 && (this.age-2.36)%6.45<1.34 && b.notice.lift<.01
        this.water=wet?1:Math.max(0,(this.water??0)-step*.86)
      }else this.water=0
      if(!atRest){still.heading=still.bearing=b.h;flush()}
    }
    flush()
    return this.sample()
  }
  sample(){
    const f=this.body.sample(),a=this.mode
    if(!a)return f
    const ed=this.ed,h=f.turn,{joint:J,names}=this.body.bind
    const M=Object.fromEntries(names.map((n,i)=>[n,read(f.bones,i)]))
    const level=ease(this.u),t=this.age,s=this.size
    const move=(m,j,p,y=0,r=0)=>chain(pivot(spin(h,p,y,r),point(m,j)),m)
    const rotate=(n,p,y=0,r=0)=>{
      const m=M[n],about=pivot(spin(h,p,y,r),point(m,J[n]))
      M[n]=chain(about,m)
      return about
    }
    const wave=(lag)=>{
      const u=(t-lag)%6.7
      if(u<0)return 0
      return level*pulse(u,0,.43,1.18,2.37)*sin(2*PI*(ed?2.05:1.54)*u-.65*u*u)
    }
    const stretch=a==='stretch'?level*(1-.15*ease(t,3,5))*(.94+.06*cos(1.55*t)):0
    const shake=a==='shake'?wave:()=>0
    const rub=a==='rub'?level:0
    const stroke=rub*(sin(3.65*t+.35*sin(t*1.8))+.19*sin(7.3*t))
    const drink=a==='drink'?level*(1-this.body.notice.lift):0
    const cycle=(max(0,t-2.36)%6.45)
    const lift=drink*pulse(cycle,1.34,3.32,4.39,6.45)
    const swallow=lift*(sin(8.1*cycle)**4)
    const reach=drink-lift
    const neck=this.neck
    let delta=[rot(),[0,0,0]]
    const down=ed?[-20,-14,-11,-8,-5,-2,16]:[-5,-4,2]
    const extend=ed?[11,9,6,1,-6,-9,-3]:[8,9,-4]
    let deep=delta
    for(const [i,n] of neck.entries()){
      if(a==='drink'){
        const joint=point(chain(deep,M[n]),J[n])
        deep=chain(pivot(spin(h,rad*down[i],0,0),joint),deep)
        if(n==='head')deep=chain(deep,M[n])
      }
      const q=i/(neck.length-1),end=n==='head'
      const wobble=shake(.27*(1-q))
      const pitch=rad*(down[i]*reach+extend[i]*stretch+(end?12:2)*lift+
        (end?1.7*swallow:0)+(end?2:ed?1.18:3.6)*stroke)
      const yaw=rad*((end?3:ed?1:2)*wobble+stretch*(end?4:1))
      const roll=rad*((end?6:ed?.94:1.9)*wobble+(end?6:0)*rub*(this.target.sign??0))
      M[n]=chain(delta,M[n])
      delta=chain(rotate(n,pitch,yaw,roll),delta)
    }
    M.jaw=chain(delta,M.jaw)
    if(!ed){M.throat1=M.head;M.throat2=M.neck2}
    const base=point(M[neck[0]],J[neck[0]])
    const target=this.target.target
    let contact=null
    if(target){
      const trunk=a==='rub',dots=trunk?this.surface.outline:this.surface.bill
      // Solve at full extension. Solving at a partial dip makes the
      // moving bill chase the water and then stall just above it.
      const test=(angle,head=trunk?M.head:deep)=>{
        const [R,d]=chain(pivot(spin(h,trunk?0:-angle,trunk?-this.target.sign*angle:0,0),base),head)
        let gap=Infinity,closest
        for(const v of dots){
          const dx=dot(R[0],v)+d[0]-target[0],dy=dot(R[1],v)+d[1]+target[2]
          const dist=trunk?dx*dx+dy*dy:dot(R[2],v)+d[2]-target[1]
          if(dist<gap){gap=dist;closest=v}
        }
        return {gap:trunk?Math.sqrt(gap)-target[3]:gap,closest}
      }
      const depth=trunk?.004*s:-.042*s
      let lo=trunk?-.21:-.22,hi=trunk?.72:.64
      for(let i=0;i<13;i++){
        const mid=(lo+hi)/2
        if(test(mid).gap>depth)lo=mid
        else hi=mid
      }
      const angle=(lo+hi)/2*(trunk?rub:reach)
      const {gap,closest}=test(angle,M.head)
      const offset=pivot(spin(h,trunk?0:-angle,trunk?-this.target.sign*angle:0,0),base)
      for(const n of [...neck,'jaw',...ed?[]:['throat1','throat2']])M[n]=chain(offset,M[n])
      contact={gap,at:world(point(M.head,closest)),engaged:trunk?gap<.016*s&&gap>-.01*s:gap<0}
    }
    const gape=(reach*(.68+.59*cos(4.7*t))+.66*swallow)*(1-this.body.notice.eye)
    rotate('jaw',-gape*rad)
    if(ed)f.gape+=gape
    // Roll each short section around its own endpoints. The shoulders and
    // the pelvis can carry weight without turning the planted feet.
    const spine=ed?['d1','d2','d3','d4']:['back1','back2','chest']
    for(let i=0;i<spine.length-1;i++){
      const n=spine[i],m=M[n],j=point(m,J[n]),axis=sub(point(m,J[spine[i+1]]),j)
      const lag=.58-.19*i/(spine.length-2)
      M[n]=chain(pivot(axisAngle(axis,rad*(4.1*shake(lag)+1.1*stroke)),j),m)
    }
    for(const [n,k] of ed?[['chest',.39],['belly',.53]]:[['ribs',.41],['belly',.54]]){
      const j=J[n]??[0,n==='ribs'?.3:-.18,1.72]
      M[n]=move(M[n],j,.028*stretch,0,rad*(5.4*shake(k)+1.9*stroke))
    }
    let trail=[rot(),[0,0,0]]
    for(let i=1;i<=(ed?8:5);i++){
      const n=(ed?'t':'tail')+i,w=shake(.61+.094*i)
      M[n]=chain(trail,M[n])
      const bend=ed&&i>3?0:1
      trail=chain(rotate(n,bend*rad*(2.32*stretch+.32*w),
        bend*rad*(2.7*w-1.42*stretch-.83*stroke),0),trail)
    }
    names.forEach((n,i)=>write(f.bones,i,M[n]))
    if(a==='drink' && this.water && contact.gap>0 && (this.body.notice.lift>.01 || this.u<1))
      f.runoff={at:contact.at,flow:this.water}
    return {...f,kind:a,level,contact,lift,swallow,stroke,shake:shake(0),stretch}
  }
}
