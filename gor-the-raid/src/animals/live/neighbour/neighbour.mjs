import {add,sub,scale,lerp,unit,cross,dot,norm,transpose,mm,rot,point,pivot,chain,write,
  forward,right,world,rad,PI,clamp,ease,wrap,sin,cos,min,max,abs,sqrt,exp} from '../contact/space.mjs'
export {writeSkin} from '../hunter.mjs'
export const channels=['blink.R','nostril.R','blink.L','nostril.L','breath','throat_breath']
const dt=1/120
// The light body's breath shape also lowers the tips of the toes by 8 mm.
// Keep the morph on the trunk when preparing a copy of the skin for upload.
export function trunkBreath(delta,rest){
  const d=delta.slice()
  for(let i=0;i<d.length;i+=3){
    const weight=ease(rest[i+2],.24,.43)
    for(let j=i;j<i+3;j++)d[j]*=weight
  }
  return d
}
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
const frame=(d,n)=>{
  const x=unit(d),y=unit(cross(n,x))
  return transpose([x,y,cross(x,y)])
}
const bend=(a,b)=>Math.acos(clamp(dot(unit(a),unit(b)),-1,1))/rad
function limb(m,i,J,a,c,pole){
  const [A,B,C]=J.slice(i,i+3)
  const l=norm(sub(B,A)),r=norm(sub(C,B)),d=sub(c,a),D=norm(d),u=unit(d)
  const q=(l*l-r*r+D*D)/(2*D)
  const b=add(a,add(scale(u,q),scale(unit(sub(pole,scale(u,dot(pole,u)))),sqrt(max(0,l*l-q*q)))))
  const n=cross(d,pole),N=cross(sub(C,A),sub(B,A))
  const align=(x,y)=>mm(frame(x,n),transpose(frame(y,N)))
  m[i]=pivot(align(sub(b,a),sub(B,A)),A,a)
  m[i+1]=pivot(align(sub(c,b),sub(C,B)),B,b)
  return b
}

import {Room} from '../contact/room.mjs'
import {Notice} from '../contact/notice.mjs'
export class Neighbour {
  notice=new Notice('shy')
  room=new Room()
  constructor(bind,terrain=()=>({height:0}),{x=0,z=0,turn=0,phase=0,size=1,sex='unknown'}={}){
    this.bind=bind;this.J=bind.bones.map(k=>bind.joint_rest[k])
    this.terrain=terrain;this.size=size;this.sex=sex;this.phase=phase
    this.p=[x/size,-z/size,0];this.h=turn
    this.time=this.bank=this.v=this.next=this.sway=this.dip=this.tail=this.effort=0
    this.age=this.alert=this.low=this.sit=this.yaw=this.sniff=this.jaw=this.gulp=this.burst=0
    this.action='stand';this.intent={action:'stand'}
    this.air=phase;this.blink=4.3+sin(phase)
    this.feet=[0,1].map(k=>this.place(k,this.p,turn,0))
    this.step=null;this.events=[]
  }
  ground(p){
    const g=this.terrain(p[0]*this.size,-p[1]*this.size)
    return g.height/this.size
  }
  place(k,p,h,v){
    const s=k?1:-1
    const q=add(p,add(scale(right(h),s*(.14-.036*ease(v,0,.8))),
      scale(forward(h),.205+min(.214,v*.221))))
    const g=this.terrain(q[0]*this.size,-q[1]*this.size)
    const depth=.012*clamp(g.mud??0)
    q[2]=g.height/this.size-depth
    return {q,h,depth,up:0}
  }
  plan(w){
    if(this.low>.015||this.sit>.005)return
    if(!this.v && (w.action==='back'||w.action==='pivot')){
      const s=this.room.plan(this,w,.135,.62,.095)
      if(s)this.step={...s,landing:this.place(s.foot,s.to,s.h+s.delta,0)}
      return
    }
    const flee=this.action==='flee'
    const error=wrap((w.heading??this.h)-this.h)
    const goal=flee||this.action==='walk'?clamp((w.speed??(flee?4:.8))/this.size,0,
      (flee?4.05-3*ease(this.burst,2,4):1.22)/sqrt(this.size))*(1-ease(abs(error),.32,1.13)):0
    const v=this.v,k=this.next
    const end=clamp(goal,max(0,v-1.04),v+(flee?1.05:.59))
    const peak=max(end,v)
    const gather=this.feet.some((f,i)=>norm(sub(f.q,this.place(i,this.p,this.h,0).q))>.065||abs(wrap(f.h-this.h))>.11)
    if(!peak&&!gather&&(!['walk','flee'].includes(this.action)||abs(error)<.045))return
    const fast=ease(peak,1.25,3.4)
    const sec=min(.57*sqrt(this.size),.78/max(1,peak),.62-.32*fast)
    const ticks=Math.round(120*sec),limit=.31-.21*fast
    const delta=clamp(peak||goal||['walk','flee'].includes(this.action)?error:0,-limit,limit)
    const to=add(this.p,scale(forward(this.h+delta/2),(v+end)*ticks/240))
    const landing=this.place(k,to,this.h+delta,end)
    this.step={from:this.p,to,h:this.h,delta,v,end,k:0,ticks,foot:k,landing,fast,
      kind:fast>.3?'dash':peak?'walk':delta?'pivot':'gather'}
  }
  advance(seconds,w=this.intent){
    if((w.do??w.action)==='listen'&&w.hz>3000)w=this.intent
    this.intent=w;this.bank+=seconds
    w=this.room.wish(this,w)
    while(this.bank+1e-10>=dt){this.bank-=dt;this.tick(w)}
    return this.sample()
  }
  drain(){return this.events.splice(0)}
  tick(w){
    this.room.tick()
    this.notice.tick(this,w)
    const follow=(k,t,tau)=>this[k]+=(t-this[k])*(1-exp(-dt/tau))
    const move=(k,t,rate)=>this[k]+=clamp(t-this[k],-dt*rate,dt*rate)
    const key=w.do??w.action
    const action=({inspect:'look',alert:'listen',rush:'flee',lie:'rest','smell air':'sniff','smell ground':'sniff',
      'get up':'rise',stand:w.interest==='air'?'sniff':'stand'})[key]??key
    if(this.action!==action){this.age=0;this.action=action}
    this.time+=dt;this.age+=dt
    if(!this.step)this.plan(w)
    const s=this.step
    let sway=0,dip=0,swing=0
    if(s){
      const u=++s.k/s.ticks,sign=s.foot?1:-1
      const f=s.dist?ease(u):(2*s.v*u+(s.end-s.v)*u*u)/max(.001,s.v+s.end)
      this.v=s.dist?6*u*(1-u)*s.dist/s.sec:s.v+(s.end-s.v)*u
      this.p=lerp(s.from,s.to,f);this.h=s.h+s.delta*ease(u)
      sway=-sign*(.044-.029*s.fast)*sin(PI*u)
      dip=-(.016+.055*s.fast)*sin(PI*u)**2
      swing=sign*.131*cos(PI*u)-.38*s.delta
      if(s.k===s.ticks){
        this.feet[s.foot]=s.landing
        this.feet[1-s.foot].up=.066*ease(s.end,1.7,3.5)
        this.events.push({foot:sign>0?'HR':'HL',kind:s.kind,time:this.time,at:world(scale(s.landing.q,this.size)),
          depth:s.landing.depth*this.size,speed:s.end*this.size})
        this.next=1-s.foot;this.step=null;this.v=s.end
      }
    }
    follow('sway',sway,.073);follow('dip',dip,.042);follow('tail',swing,.105)
    this.burst=action==='flee'?this.burst+dt:max(0,this.burst-dt*.5)
    const run=ease(this.v,1.35,3.5)
    follow('effort',run,run>this.effort?.54:18)
    const still=!s&&!this.v&&!this.feet.some((f,i)=>norm(sub(f.q,this.place(i,this.p,this.h,0).q))>.065)
    const eat=action==='eat',drink=action==='drink',rest=action==='rest'
    const notice=['listen','look','sniff'].includes(action)
    const bearing=w.look?Math.atan2(this.p[0]*this.size-w.look[0],-w.look[2]-this.p[1]*this.size):w.bearing??this.h
    const t=this.age+this.phase
    const want=clamp(wrap(bearing-this.h),-1.51,1.51)
    follow('yaw',(notice||action==='walk'?want:0)+.034*sin(1.7*t)*(!rest&&!eat&&!drink?1:0),.22)
    follow('alert',notice?1:action==='flee'?.57:0,notice?.23:.47)
    const ready=still&&!this.sit&&(eat||drink)
    this.forage=ready?(this.forage??0)+dt*(1-this.notice.eye):0
    const u=this.forage%(drink?4.9:5.85)
    move('sit',rest&&still&&!this.low?1:0,rest?.46:action==='flee'?1.06:.69)
    move('low',ready?(drink?1:.93)*pulse(u,0,1.21,drink?2.68:1.62,drink?3.65:2.35):0,1.68)
    this.wet=drink&&this.low===1&&this.notice.lift<.01?1:max(0,(this.wet??0)-dt*2.5)
    const chewing=eat&&ready&&u>2.18&&u<5.7
    const crop=pulse(u,.94,1.22,1.48,1.68)
    move('jaw',chewing?3.7*(1-cos((u-2.18)*10.71)):drink?4*this.low:8*crop,84)
    move('gulp',drink&&ready?pulse(u,3.49,3.82,3.93,4.24):0,5)
    this.sniff=action==='sniff'?pulse(this.age%3.7,.09,.16,.86,1.03)*(.5-.5*cos(21*this.age)):0
    this.air+=dt*(1.04+2.67*this.effort)
    if(this.time>this.blink+.27)this.blink+=5.86+1.34*sin(this.time+this.phase)
  }
  sample(){
    const J=this.J,M=[],s=this.step,h=this.h,sz=this.size
    const watch=this.notice
    const t=this.time+this.phase,low=this.low*(1-watch.lift),sit=ease(this.sit),run=ease(this.v,1.3,3.4)
    const alert=max(this.alert,watch.lift)*(1-low)*(1-sit)
    const fwd=forward(h),side=right(h)
    const ground=this.ground(this.p)
    const rise=this.ground(add(this.p,scale(fwd,1.44)))-ground
    const pitch=(4*alert-11*low-3*run)*rad
    const yaw=watch.look(clamp(this.yaw,-1.51,1.51)*(1-low)*(1-sit))
    const root=add(add(this.p,scale(side,this.sway)),scale(fwd,-.036*low-.025*sit))
    root[2]=ground+this.dip-.1*low-.25*sit-.028*run+.003*sin(this.air)-.052*watch.brace*(1-sit)
    root[2]-=.029*ease(this.v,.25,.8)*(1-run)
    M[0]=pivot(rot(pitch,h),J[0],add(root,J[0]))
    const child=(i,parent,p=0,y=0,r=0)=>M[i]=chain(M[parent],pivot(rot(p,y,r),J[i]))
    for(let i=1;i<=4;i++)child(i,i-1,rad*(alert-1.75*low),.03*this.room.lean)
    for(let i=0;i<6;i++)child(i+5,i+4,rad*(-[9,11,13,13,11,8][i]*low+
      [5,5,3,1,-3,-5][i]*alert-[10,12,9,7,0,-5][i]*sit+run),yaw*.131+.047*this.room.lean)
    child(11,10,rad*(12*low+18*sit-14*alert-3*run+this.sniff*3+this.gulp*11+1.5*sin(t*1.41))+clamp(3*rise,-.22,.28)*low,yaw*.2,.053*yaw)
    const gape=this.jaw*(1-watch.eye)
    child(12,11,-gape*rad)
    for(let i=0;i<8;i++){
      const amount=[.45,.35,.2][i]??0
      child(13+i,i?12+i:0,rad*amount*(13*low+7*sit-4*alert+3*run-9*watch.brace),amount*(this.tail+.037*sin(.91*t)-.37*this.room.lean-.16*watch.yaw*watch.brace))
    }
    const flat=[],down=[],metrics=[],feet=[]
    let lower=0
    for(let k=0;k<2;k++){
      const i=21+10*k,sign=k?1:-1,a=this.feet[k]
      const u=s?s.k/s.ticks:0,moving=s&&s.foot===k
      const phase=moving?ease(u,.21*(1-s.fast),1):0
      const v=moving && s.kind==='back'?ease(u,.21,.85):phase
      const q=moving?lerp(a.q,s.landing.q,v):[...a.q]
      const fly=s&&!moving?.066*ease(s.end,1.7,3.5)*ease(u,.81,1):0
      const arc=sin(PI*phase)
      const height=a.up*(1-v)+(.106-.005*run)*arc+fly
      q[2]+=height
      flat.push(height<1e-7);down.push(height<.004)
      const dir=a.h+(moving?wrap(s.landing.h-a.h)*v:0)
      const slope=d=>Math.atan2(this.ground(add(q,scale(d,.1)))-this.ground(sub(q,scale(d,.1))),.2)
      const sole=rot(slope(forward(dir)),dir,-slope(right(dir)))
      const ball=point([sole,q],[0,0,.04])
      const hip=point(M[0],J[i])
      const along=dot(sub(ball,hip),fwd)
      const up=clamp(30+46*(along-.205)+10*arc+10*sit,12,44)
      const ankleAt=degrees=>add(ball,scale(point([rot(degrees*rad,dir-sign*9*rad),[0,0,0]],[0,0,1]),.152))
      const [dx,dy,dz]=sub(hip,ankleAt(up))
      lower=max(lower,dz-sqrt(max(0,.767**2-dx*dx-dy*dy)))
      feet.push({i,sign,dir,ball,sole,arc,up,ankleAt})
    }
    // Both legs must solve against the same pelvis, even on a downhill catch.
    if(lower)for(const m of M)m[1][2]-=lower
    for(const foot of feet){
      const {i,sign,dir,ball,sole,arc,ankleAt}=foot
      const k=sign>0?1:0,hip=point(M[0],J[i])
      let up=foot.up
      let ank,knee,flex,ankle
      for(let pass=0;pass<5;pass++){
        ank=ankleAt(up)
        knee=limb(M,i,J,hip,ank,add(fwd,scale(side,sign*.24)))
        flex=bend(sub(hip,knee),sub(ank,knee))
        ankle=bend(sub(knee,ank),sub(ball,ank))
        if(ankle>148)up+=ankle-148
        else if(ankle<77)up-=77-ankle
        else break
      }
      const x=right(dir-sign*9*rad)
      M[i+2]=pivot(mm(frame(sub(ball,ank),x),transpose(frame(sub(J[i+3],J[i+2]),right(-sign*9*rad)))),J[i+2],ank)
      M[i+3]=pivot(mm(sole,rot(-.29*arc)),J[i+3],ball)
      child(i+4,i+3,.13*arc)
      const fold=low+sit
      child(i+5,4)
      child(i+6,i+5,-.12*fold+.065*run)
      child(i+7,i+6,.70*fold+.31*run)
      child(i+8,i+7,.145*low-.38*sit)
      child(i+9,i+8)
      child(41+k,11,0,clamp(.17*yaw,-.2,.2))
      metrics.push([flex,ankle,norm(sub(ank,hip))])
    }
    const bones=new Float32Array(516)
    M.forEach((m,i)=>write(bones,i,m))
    if(sz!==1)for(let i=0;i<bones.length;i++)bones[i]*=sz
    const blink=max(sit*(1-watch.eye),pulse(this.time-this.blink,0,.072,.112,.262))
    const air=watch.air(.5-.5*cos(this.air)),nose=max(.68*max(0,sin(this.air)),this.sniff)
    const shape=[blink,nose,blink,nose,air,max(this.gulp,.21*(1-cos(this.air-.52)))]
    const snout=world(scale(point(M[11],[0,1.635,1.047]),sz))
    const pose={bones,shape,metrics,flat,down,turn:h,x:this.p[0]*sz,z:-this.p[1]*sz,speed:this.v*sz,
      time:this.time,kind:s?.kind??this.action,low,sit,gape,yaw,effort:this.effort,
      snout}
    if(this.wet && (watch.lift>.01 || this.action==='flee'&&low<.98))pose.runoff={at:snout,flow:this.wet}
    return pose
  }
}
