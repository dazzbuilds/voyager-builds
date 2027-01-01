import {Weight} from './weight.mjs'
import {Pair,angle,mouth,upper,reach,stop} from './pair.mjs'
import {add,sub,scale,dot,norm,rot,point,pivot,adjust,read,skin,forward,right,
        sin,cos,PI,clamp,ease,max,min,abs,atan2,wrap,world} from './space.mjs'

const dt=1/120,all=Array.from({length:43},(_,i)=>i)
const trunk=[1,2,3,4,...upper,26,27,28,29,30,36,37,38,39,40,41,42]
const tail=all.slice(13,21)
const head=all.slice(5,13)
const planar=v=>[v[0],v[1],0]
const direction=v=>atan2(-v[0],v[1])
const twist=(pose,bones,joint,p,y=0,r=0)=>{
  const base=point(read(pose.bones,bones[0]),joint)
  adjust(pose.bones,bones,pivot(angle(rot(p,y,r),pose.turn),base))
}

export class Runner extends Weight {
  heave=0
  purchase=0
  sweep=0
  sitBack=0
  plan(){
    if(!this.braced)super.plan()
  }
  update(){
    const s=this.step
    super.update()
    if(s?.kind!=='brace')return
    // Finish a lateral step even if the grip breaks during swing.
    const u=s.k/s.ticks
    this.p=add(s.from,scale(sub(s.to,s.from),ease(u)))
    this.speed=s.dist*6*u*(1-u)/s.sec
  }
  sample(){
    const dip=this.dip,weight=this.weight,carry=this.carry
    this.dip-=.19*this.heave
    this.weight+=this.heave*.116
    this.carry+=this.sitBack
    const p=super.sample()
    this.dip=dip;this.weight=weight;this.carry=carry
    const J=this.bind.joint
    if(this.purchase)twist(p,trunk,J.d1,0,this.purchase)
    if(this.sitBack){
      twist(p,tail,J.t1,.195*this.sitBack)
      twist(p,head,J.n1,-.185*this.sitBack)
    }
    if(this.heave){
      const u=this.heave
      twist(p,trunk,J.d1,.105*u,-.082*u,.076*u)
      twist(p,upper,J.n1,.17*u,.067*u)
      twist(p,tail,J.t1,-.095*u,.135*u)
    }
    if(this.sweep){
      for(let i=0;i<3;i++)twist(p,tail.slice(i),J['t'+(i+1)],0,this.sweep*[.47,.34,.19][i])
      twist(p,head,J.n1,.12*abs(this.sweep),-.42*this.sweep)
    }
    return p
  }
}

// A sidestep travels across the stance, not along the animal's gaze.
// Preserve the field gait's toe roll, support, swing and landing events.
function brace(b,to,delta,duration,last){
  const v=sub(to,b.p),dist=norm(v),dir=direction(v)
  const foot=b.next,sign=foot?1:-1,h=b.h+delta
  const ticks=Math.round(duration*120),sec=ticks/120
  const landing=b.place(sign,to,h,b.herd?.42:.47,b.herd?.18:.58)
  landing.hit=b.time+sec
  const s=b.step={kind:'brace',ticks,k:0,release:.17,from:b.p,h:b.h,
    v:0,end:0,delta,dist,to,dir,sec,anchor:b.feet[1-foot],home:b.feet[foot],
    landing,sign,foot,fast:0,chase:false}
  if(b.herd){
    b.prepareHands(s,h)
    for(const [k,arm] of s.arms.entries()){
      arm.stay=false
      arm.goal={...b.handPlace(k?1:-1,to,h),held:!last}
    }
  }
}

export class Quarters extends Pair {
  constructor(hunter,prey,marks,{side,room=()=>true,stamina=1,hold=.42}={}){
    if(!['left','right'].includes(side))throw Error('Choose the exposed quarter')
    super(hunter,prey,{...marks[side],sole:marks.sole},{stamina,hold})
    this.side=side==='right'?1:-1
    this.room=room
    this.count=0;this.pause=0;this.surge=0;this.reserve=0
    this.fore=[false,false]
  }
  breakAway(reason){
    this.enter('slip')
    this.events.at(-1).reason=reason
    this.hunter.braced=this.prey.braced=false
    this.loss=this.surge=this.pause=this.count=0
  }
  struggle(p){
    const a=this.hunter,b=this.prey,s=this.side
    const effort=clamp(p.tense??.75)
    if(this.pause>0)this.pause-=dt
    if(!a.step && !b.step && this.pause<=0){
      if(this.loss>=1 && !this.surge){
        this.enter('yield')
        return
      }
      if(!this.surge){
        this.surge=effort>.67?3:2
        this.count++
        this.events.push({time:this.time,state:'surge',at:world(this.at),burst:this.count})
      }
      const last=!--this.surge
      const drive=(.52+.38*effort)*(1-.39*this.loss)*(last?.59:1)
      const lean=clamp(wrap(p.heading-b.h),-.21,.21)
      const delta=clamp((this.count%2?-s*.18:s*.068)+.24*lean,-.21,.21)
      const to=add(b.p,scale(forward(b.h+delta/2),drive))
      const lead=s*wrap(direction(sub(this.at,a.p))-b.h)
      const flank=clamp(lead-.09-s*delta,.66,1.21)
      const turn=clamp(wrap(b.h+delta+s*flank-a.h),-.19,.19)
      const grip=add(to,add(scale(forward(b.h+delta),.39),scale(right(b.h+delta),s*.49)))
      const goal=sub(grip,scale(forward(a.h+turn),4.76))
      const gap=sub(goal,a.p)
      const next=add(a.p,scale(gap,min(1,.90/max(.01,norm(gap)))))
      const sec=.62-.12*effort+.11*this.loss
      brace(b,to,delta,sec,last)
      brace(a,next,turn,sec,last)
      this.loss+=(.15+.09*effort)/this.stamina
      if(last)this.pause=sec+.72+.56*this.loss
    }
    const step=b.step
    const strain=step?.kind==='brace'?sin(PI*step.k/step.ticks):0
    this.pulse+=dt*(step?5.1:1.3)
    b.resist=.82*strain*effort*sin(this.pulse)
    a.resist=-b.resist*.51
    b.struggle=this.pulse
    this.reserve=strain
  }
  collapse(p){
    const b=this.prey,h=p.turn,s=this.side,t=this.age
    const ground=b.ground,J=b.bind.joint
    const roll=this.roll=PI/2*ease(t,.06,1.34)
    const hip=point(read(p.bones,0),J.pelvis)
    const base=add(hip,scale(right(h),-s*.33))
    const target=add(base,scale(right(h),-s*.84*ease(t,0,1.29)))
    // Fold each limb around its own joint before the weight reaches that side.
    for(const [k,sign] of [[21,-1],[31,1]]){
      const side=sign===1?'R':'L',near=sign===s
      const u=ease(t,near?.32:0,near?1.55:1.12)
      twist(p,all.slice(k,k+5),b.bind.feet['H'+side+'hip'],.31*u,0,s*.23*u)
      twist(p,all.slice(k+1,k+5),b.bind.feet['H'+side+'knee'],-.44*u)
      twist(p,all.slice(k+6,k+10),b.bind.feet['F'+side+'glen'],-.41*u,0,s*.32*u)
      twist(p,all.slice(k+7,k+10),b.bind.feet['F'+side+'elb'],.59*u)
    }
    adjust(p.bones,all,pivot(angle(rot(0,0,-s*roll),h),base,target))
    const up=.19*ease(t,0,.81)*(1-ease(t,.84,1.55))
    const body=point(read(p.bones,0),J.pelvis)
    adjust(p.bones,all,pivot(angle(rot(up),h),body))
    twist(p,tail,J.t1,-.26*ease(t,.09,.72))
    twist(p,head,J.n1,.53*ease(t,.21,1.08))
    // The free shin keeps travelling after the lower thigh is pinned.
    const free=s===1?'R':'L',k=s===1?31:21
    const slide=ease(t,.82,1.76),sink=ease(t,1.22,2.05)
    twist(p,all.slice(k,k+5),b.bind.feet['H'+free+'hip'],0,-s*.36*slide)
    twist(p,all.slice(k+1,k+5),b.bind.feet['H'+free+'knee'],0,s*1.43*slide)
    twist(p,all.slice(k+2,k+5),b.bind.feet['H'+free+'ank'],0,-s*1.11*slide)
    twist(p,all.slice(k+7,k+10),b.bind.feet['F'+free+'elb'],0,s*.46*slide,s*.58*sink)
    twist(p,head.slice(3),J.n4,0,-s*.31*sink)
    for(const i of [41,42]){
      const c=point(read(p.bones,i),J[b.bind.names[i]])
      const u=sink*(i===41?1:.64)
      const spread=angle([[1+.17*u,0,0],[0,1,0],[0,0,1-.09*u]],h)
      adjust(p.bones,[i],pivot(spread,c,add(c,[s*.097*u,0,-.189*u])))
    }
    const support=(bones,joint,sign,begin,end,limit,lateral=false)=>{
      const u=ease(t,begin,end)
      if(!u)return
      const base=point(read(p.bones,bones[0]),joint)
      const points=this.rim.sole.filter(([,q])=>bones.includes(q[0][0])).map(m=>skin(p.bones,m))
      let lo=0,hi=limit
      for(let j=0;j<10;j++){
        const a=sign*(lo+hi)/2
        const m=pivot(angle(lateral?rot(0,0,a):rot(a),h),base)
        if(points.some(v=>{
          const q=point(m,v)
          return q[2]<ground(q[0],-q[1]).height+.024
        }))hi=(lo+hi)/2
        else lo=(lo+hi)/2
      }
      if(lateral)twist(p,bones,joint,0,0,sign*lo*u)
      else twist(p,bones,joint,sign*lo*u)
    }
    let low=Infinity
    for(const m of this.rim.sole){
      const q=skin(p.bones,m)
      low=min(low,q[2]-ground(q[0],-q[1]).height)
    }
    adjust(p.bones,all,[rot(),[0,0,-(low+.003)*ease(t,0,.11)]])
    support(all.slice(k,k+5),b.bind.feet['H'+free+'hip'],s,1.24,2.03,.95,true)
    if(sink){
      const clearance=min(...this.rim.sole.filter(([,q])=>q[0][0]===41).map(m=>{
        const q=skin(p.bones,m)
        return q[2]-ground(q[0],-q[1]).height
      }))
      adjust(p.bones,[41,42],[rot(),[0,0,-sink*clamp(clearance-.032,0,.36)]])
    }
    support(tail,J.t1,1,.65,1.67,.64)
    support(head,J.n1,-1,1.36,2.06,1.22)
    const q=point(read(p.bones,0),J.pelvis)
    p.x=q[0];p.z=-q[1];p.speed=0
    p.down=p.flat=[false,false,false,false]
    p.kind='fall'
    if(t>=2.09){
      p.kind='still'
      this.rest=p
      this.hunter.braced=false
      this.enter('beside')
    }
  }
  tick(h,p){
    const a=this.hunter,b=this.prey,s=this.side
    const follow=(obj,key,v,t)=>obj[key]+=(v-obj[key])*(1-Math.exp(-dt/t))
    if(this.rest){
      a.purchase=-s*.053*ease(this.aim)
      follow(a,'heave',this.state==='pull'?ease(this.age,0,.95):0,.22)
      return super.tick(h,p)
    }
    this.time+=dt;this.age+=dt
    const locked=this.state==='hold',closing=this.state==='close'
    if((locked||closing) && (!this.room(a,b,s) || h.action!=='bite'))
      this.breakAway(h.action==='bite'?'room':'withdraw')
    if(this.state==='hold'){
      if(!a.speed && !a.step)a.braced=true
      if(!b.speed && !b.step)b.braced=true
      this.struggle(p)
    }
    const held=this.state==='hold',close=this.state==='close'
    const falling=this.state==='yield'||this.state==='fall'
    const load=held?1:close?.51:0
    follow(a,'load',load,.23);follow(b,'load',load*.64,.22)
    if(!held){this.reserve=0;follow(a,'resist',0,.14);follow(b,'resist',0,.14)}
    follow(b,'sweep',s*this.reserve*(this.count%2?-.53:.54),.26)
    follow(a,'sweep',-b.sweep*.49,.34)
    const down=falling?this.state==='fall'?1:ease(this.age,.04,.94):0
    b.buckle=1.64*down+.26*clamp(this.loss)
    b.sitBack=1.84*down
    if(falling)b.resist=-s*1.38*ease(this.age,0,.4)*(this.state==='yield'?1-ease(this.age,.4,.92):0)
    if(this.state==='yield' && this.age>.95)this.enter('fall')
    const wh=held||close||falling?{...stop(a),action:'rush'}:h
    const wp=held||falling?{...stop(b),bearing:b.h+s*.74*sin(this.pulse),interest:'air'}:
      p
    const hunter=a.advance(dt,wh)
    const prey=b.advance(dt,wp)
    if(this.state==='fall')this.collapse(prey)
    for(let k=0;k<2;k++){
      const flat=prey.down[k+2]
      if(flat && !this.fore[k] && held){
        const side=k?'R':'L'
        const v=point(read(prey.bones,k?40:30),b.bind.feet['F'+side+'mcp'])
        b.events.push({foot:'F'+side,kind:'stamp',time:b.time,at:world([v[0],v[1],b.soil(v)]),speed:b.speed,depth:0})
      }
      this.fore[k]=flat
    }
    const target=this.at=skin(prey.bones,this.rim.grip)
    const delta=planar(sub(target,a.p)),d=norm(delta),yaw=abs(wrap(direction(delta)-a.h))
    const exposed=s*dot(sub(a.p,b.p),right(b.h))
    const near=d>3.39 && d<5.48 && yaw<.61 && exposed>1.52
    if(this.state==='open' && h.action==='bite' && d<6.35){
      this.timer=0
      if(exposed<1.52 || !this.room(a,b,s))this.breakAway('room or line')
      else this.enter('close')
    }
    const bite=this.state==='close'
    if(this.state==='slip' && !this.aim)this.enter('clear')
    if(this.state==='clear' && h.action!=='bite' && this.age>.5)this.enter('open')
    const go=(key,v,rate)=>this[key]+=clamp(v-this[key],-dt*rate,dt*rate)
    go('aim',bite||held?1:0,2.05)
    go('gape',bite && this.age<.42?37:held||bite?14:this.aim>.47?27:hunter.gape,98)
    const anchor=sub(target,scale(forward(a.h),.025))
    if(this.aim){
      const align=clamp(wrap(direction(delta)-a.h)-s*.074,-.27,.27)
      twist(hunter,trunk,a.bind.joint.d1,-.096*ease(this.aim),align*ease(this.aim))
    }
    const miss=reach(hunter,a.bind,anchor,ease(this.aim),this.gape,0)
    if(bite){
      if(near && this.aim>.99 && this.gape<21 && miss<.045)this.timer+=dt
      else this.timer=max(0,this.timer-2*dt)
      if(this.timer>=this.hold)this.enter('hold')
      else if(this.age>1.14+this.hold || yaw>.76 || d<3.35 || d>6.55)this.breakAway('miss')
    }else if(held && (!near || miss>.095))this.breakAway('leverage')
    return {hunter,prey,state:this.state,at:world(target),jaw:world(mouth(hunter.bones)),
      error:miss,grip:this.timer,loss:this.loss,aim:this.aim,draw:this.draw,roll:this.roll}
  }
}

