import {add,sub,scale,lerp,dot,cross,unit,norm,rot,point,pivot,chain,adjust,read,write,skin,forward,
        sin,cos,PI,rad,clamp,ease,max,min,abs,atan2,wrap,world} from './space.mjs'

const tip=[0,5.002,3.19]
const mouth=a=>point(read(a,11),tip)
const axis=[0,0,1]
const side=[1,0,0]
const indices=Array.from({length:43},(_,i)=>i)
const upper=[5,6,7,8,9,10,11,12,43,44]
const angle=(m,h)=>chain([rot(0,h),[0,0,0]],chain([m,[0,0,0]],[rot(0,-h),[0,0,0]]))[0]
const stop=b=>({heading:b.h,speed:0,interest:'none'})

export {mouth, angle, stop, upper, reach}

function reach(a,bind,target,weight,gape,draw){
  const m=a.bones
  const joints=upper.slice(0,7).map(i=>point(read(m,i),bind.joint[bind.names[i]]))
  const start=mouth(m),dest=lerp(start,target,weight)
  let cursor=start
  const frames=Array.from({length:7},()=>[rot(),[0,0,0]])
  const axisX=[cos(a.turn),sin(a.turn),0]
  const rotate=(i,p,y)=>{
    const r=angle(rot(p,y),a.turn)
    const motion=pivot(r,joints[i])
    for(let j=i;j<7;j++)frames[j]=chain(motion,frames[j])
    cursor=point(motion,cursor)
    for(let k=i+1;k<7;k++)joints[k]=add(joints[i],r.map(v=>dot(v,sub(joints[k],joints[i]))))
  }
  // Retract from the neck base. The last joint counters the curl rather
  // than translating the skull separately from the cervical chain.
  if(weight>0){
    const bend=weight*(.28+draw*.07)
    rotate(0,-bend,0);rotate(3,bend*.6,0);rotate(6,bend*.98,0)
    const turns=Array.from({length:7},()=>[0,0])
    for(let n=0;n<18;n++){
      const at=cursor,err=sub(dest,at)
      if(norm(err)<.001)break
      // Damped least squares with a rank-one contribution from each axis.
      const cols=joints.flatMap((p,i)=>[axisX,axis].map((ax,k)=>{
        const q=turns[i][k],v=cross(ax,sub(at,p))
        return abs(q)>=(k?.17:.41)-.0001 && dot(err,v)*q>0?[0,0,0]:v
      }))
      const rows=[side,[0,1,0],axis].map((v,j)=>cols.reduce((r,c)=>add(r,scale(c,c[j])),scale(v,.085)))
      const [x,y,z]=rows,det=dot(x,cross(y,z))
      const v=scale([dot(err,cross(y,z)),dot(err,cross(z,x)),dot(err,cross(x,y))],1/det)
      for(let i=0;i<7;i++){
        const step=turns[i].map((q,k)=>{
          const limit=(k?.17:.41)*min(1,weight*3)
          const d=clamp(dot(cols[2*i+k],v)*.76,-.085,.085)
          const next=clamp(q+d,-limit,limit)
          turns[i][k]=next
          return next-q
        })
        rotate(i,...step)
      }
    }
  }
  if(weight>0)for(let j=0;j<7;j++)
    adjust(m,j===6?upper.slice(6):[upper[j]],frames[j])
  a.gape=gape
  write(m,12,chain(read(m,11),pivot(rot(-gape*rad),bind.joint.jaw)))
  a.shape[8]=clamp(gape/25)
  a.wide=clamp((gape-25)/20)
  return norm(sub(mouth(m),target))
}

export class Pair {
  constructor(hunter,prey,rim,{hold=.9,stamina=1}={}){
    if(!prey.herd || prey.size!==1 || hunter.herd)throw Error('Adult Edmontosaurus contact only')
    this.hunter=hunter;this.prey=prey;this.rim=rim
    this.hold=hold;this.stamina=stamina
    this.state='open';this.age=this.time=this.bank=0
    this.events=[];this.timer=this.aim=this.gape=this.draw=this.roll=this.loss=this.force=0
    this.pulse=0;this.rest=null;this.last=null
  }
  enter(state){
    this.state=state;this.age=0
    this.events.push({time:this.time,state,at:this.at?world(this.at):null})
  }
  drain(){return this.events.splice(0)}
  advance(dt,h,p){
    this.bank+=dt
    while(this.bank+1e-10>=1/120){
      this.bank-=1/120
      this.last=this.tick(h,p)
    }
    return this.last??{hunter:this.hunter.sample(),prey:this.prey.sample(),state:this.state}
  }
  fall(p){
    const b=this.prey,r=this.roll,h=p.turn
    const ground=b.ground
    const centre=[p.x,-p.z,ground(p.x,p.z).height]
    const near=[cos(h),sin(h),0]
    const base=add(centre,scale(near,-.34))
    const m=angle(rot(0,0,-r),h)
    // The lowest supporting patch migrates from the outside foot to the
    // folded leg and finally the shoulder. Never interpolate two palettes.
    const rolled=pivot(m,base,add(base,scale(near,.66*(1-cos(r)))))
    adjust(p.bones,indices,rolled)
    let low=Infinity
    for(const marker of this.rim.sole){
      const q=skin(p.bones,marker)
      low=min(low,q[2]-ground(q[0],-q[1]).height)
    }
    const offset=[0,0,-(low+.006)*ease(r,0,.09)]
    adjust(p.bones,indices,[rot(),offset])
    // Head, tail and upper legs arrive after the ribs. Use their own
    // support points so the whole side does not stay suspended.
    const fold=(bones,joint,sign,limit,start)=>{
      const u=ease(this.age,start,1.64)
      if(!u)return
      const base=point(read(p.bones,bones[0]),joint)
      const points=this.rim.sole.filter(([,parts])=>bones.includes(parts[0][0]))
        .map(marker=>skin(p.bones,marker))
      let lo=0,hi=limit
      for(let j=0;j<10;j++){
        const test=(lo+hi)/2
        const m=pivot(angle(rot(sign*test),h),base)
        if(points.some(v=>{
          const q=point(m,v)
          return q[2]<ground(q[0],-q[1]).height+.028
        }))hi=test
        else lo=test
      }
      adjust(p.bones,bones,pivot(angle(rot(sign*lo*u),h),base))
    }
    fold([5,6,7,8,9,10,11,12],b.bind.joint.n1,-1,.67,.91)
    fold([13,14,15,16,17,18,19,20],b.bind.joint.t1,1,.24,.77)
    for(const [k,j,limit] of [[21,'HLhip',.065],[31,'HRhip',.232],[27,'FLglen',.14],[37,'FRglen',.37]]){
      const bones=indices.slice(k,k+(k===21||k===31?5:4))
      const joint=point(read(p.bones,k),b.bind.feet[j])
      const u=ease(this.age,k===21||k===27?1.32:.97,1.61)
      adjust(p.bones,bones,pivot(angle(rot(0,0,limit*u),h),joint))
    }
    const hip=point(read(p.bones,0),b.bind.joint.pelvis)
    p.x=hip[0];p.z=-hip[1];p.speed=0
    p.down=p.flat=[false,false,false,false]
    p.kind='fall'
    if(r>=PI/2 && this.age>=1.64){
      p.kind='still'
      this.rest=p
      this.enter('beside')
    }
  }
  tick(h,p){
    const a=this.hunter,b=this.prey,dt=1/120
    this.age+=dt;this.time+=dt
    const go=(key,target,rate)=>this[key]+=clamp(target-this[key],-dt*rate,dt*rate)
    const locked=this.state==='hold',grabbing=this.state==='close'
    const falling=this.state==='yield' || this.state==='fall'
    const feeding=!!this.rest && h.action==='eat'
    const strain=clamp(p.tense??.68)
    if(locked){
      this.pulse+=dt*(3+strain*2.1)*(1-.36*this.loss)
      this.loss+=dt*(.062+.073*strain)/this.stamina
      if(this.loss>=1 && !b.step)this.enter('yield')
    }
    const effort=(locked?1-clamp(this.loss):0)*strain
    go('force',locked?.72+.27*effort:0,1.8)
    a.load=this.force
    b.load=this.force*.54
    a.resist=this.force*.46*sin(this.pulse-.4)*effort
    b.resist=this.force*sin(this.pulse)*effort
    b.struggle=this.pulse
    b.buckle=.52*clamp(this.loss)+.44*ease(this.age,0,1.12)*(this.state==='yield'?1:0)
      +.25*effort*this.force*ease(sin(this.pulse-.64),-.85,.86)
    if(this.state==='yield' && this.age>1.12)this.enter('fall')
    if(this.state==='fall')b.buckle=.96
    const attempt=h.action==='bite'
    let wh=h
    if(locked || grabbing || falling || attempt || feeding)wh=stop(a)
    if(this.rest && !feeding && h.action==='look')wh={...stop(a),bearing:h.bearing,interest:'air'}
    const hunter=a.advance(dt,wh)
    const prey=this.rest??b.advance(dt,locked || falling?{...stop(b),
      bearing:b.h+effort*.8*sin(this.pulse*.82),interest:locked?'air':'none'}:p)
    if(this.state==='fall'){
      this.roll=PI/2*ease(this.age**1.58,0,1.32**1.58)
      this.fall(prey)
    }
    const marker=this.rest?this.rim.meal:this.rim.grip
    const target=skin(prey.bones,marker)
    const delta=sub(target,[hunter.x,-hunter.z,a.floor])
    const bearing=atan2(-delta[0],delta[1])
    const front=dot(delta,forward(hunter.turn)),lateral=abs(wrap(bearing-hunter.turn))
    const near=front>3.16 && front<5.35 && lateral<.39
    if(this.state==='open' && attempt && near){
      this.enter('close');this.timer=0
    }
    if(this.state==='clear' && !attempt && this.age>.5)this.enter('open')
    const bite=this.state==='close',held=this.state==='hold'
    if(this.rest && feeding && near && !a.step && !hunter.speed && this.state==='beside')this.enter('take')
    if(this.rest && !feeding && this.state!=='beside')this.enter('beside')
    if(this.state==='pause' && this.age>4.6)this.enter('take')
    const take=this.state==='take',pull=this.state==='pull'
    const aim=bite || held || take || pull
    go('aim',aim?1:0,take?.69:1.44)
    go('draw',pull?1:0,pull?.66:1.45)
    const shut=held || pull || bite && this.age>.6 || take && this.age>1.34
    const gape=aim?(shut?14:take?29:37):this.aim>.62?26:hunter.gape
    go('gape',gape,aim?89:56)
    const strainPoint=add(target,scale(forward(hunter.turn),-.025))
    const anchor=add(strainPoint,[0,0,.035*ease(this.draw)])
    if(this.aim || this.draw>0){
      const lift=ease(this.draw)
      const j=point(read(hunter.bones,1),a.bind.joint.d1)
      adjust(hunter.bones,[1,2,3,4,...upper,26,27,28,29,30,36,37,38,39,40,41,42],
        pivot(angle(rot(.04*lift-(this.rest?.16:.088)*ease(this.aim)),hunter.turn),j))
    }
    const miss=reach(hunter,a.bind,anchor,ease(this.aim),this.gape,this.draw)
    this.at=target
    if(bite){
      if(this.aim>.98 && this.gape<21 && miss<.065 && near && hunter.speed<1.4)this.timer+=dt
      else this.timer=max(0,this.timer-2*dt)
      if(this.timer>=this.hold)this.enter('hold')
      else if(!attempt || !near || this.age>1.32+this.hold)this.enter('slip')
    }else if(held && (miss>.14 || !near) && this.state==='hold'){
      this.loss=0;this.enter('slip')
    }else if(this.state==='slip' && !this.aim)this.enter('clear')
    if(take && this.age>1.65)this.enter(miss<.07?'pull':'beside')
    if(pull && this.age>1.85)this.enter('pause')
    return {hunter,prey,state:this.state,at:world(target),jaw:world(mouth(hunter.bones)),
      error:miss,grip:this.timer,loss:this.loss,aim:this.aim,draw:this.draw,roll:this.roll}
  }
}
