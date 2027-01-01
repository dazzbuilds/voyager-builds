import {add,sub,scale,dot,cross,norm,unit,lerp,clamp,ease,wrap} from '../contact/space.mjs'

const fingers=['index','middle','ring','pinky']
export const joints=['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip',
  ...fingers.flatMap(name=>['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']
    .map(bone=>`${name}-finger-${bone}`))]
export const builds={
  long:{upper:.331,lower:.281,shoulders:.399,length:.193,width:.092},
  short:{upper:.282,lower:.241,shoulders:.341,length:.167,width:.074}
}
const up=[0,1,0],zero=[0,0,0],dt=1/120
const offset=(p,v,d)=>add(p,scale(v,d))
const project=(v,n)=>offset(v,n,-dot(v,n))
function tangent(v,n){
  const t=project(v,n)
  return unit(norm(t)>.0001?t:project(Math.abs(n[1])<.9?up:[0,0,-1],n))
}
function frame(w,f,n){
  n=unit(n)
  f=tangent(f,n)
  return {w,f,n}
}
function blend(a,b,u){
  return frame(lerp(a.w,b.w,u),lerp(a.f,b.f,u),lerp(a.n,b.n,u))
}
const copyInput=w=>({...w,eye:[...w.eye],look:[...w.look]})
const length=b=>b.upper+b.lower
function groundAt(g,x,z){
  const a=g(x,z)
  if(a.normal)return a
  const h=(i,j)=>g(x+i,z+j).height
  return {height:a.height,normal:unit([h(-.04,0)-h(.04,0),.08,h(0,-.04)-h(0,.04)])}
}
function palette(hand,b){
  const {w,f,n}=hand.frame,side=hand.side
  const r=cross(f,n),L=b.length/.19,B=b.width/.088
  const points=[],axes=[],radii=[]
  function put(p,d,radius){
    const x=unit(cross(d,n)),y=cross(x,d)
    points.push(p);axes.push([...x,...y,...scale(d,-1)]);radii.push(radius*B)
  }
  const at=(x,y,z)=>offset(offset(offset(w,r,x*side*B),f,y*L),n,z*B)
  put(w,f,.02)
  const grip=hand.grip
  const thumb=[at(-.022,.023,-.003),at(-.045,.051,-.007),at(-.055,.078,-.009),at(-.063,.1,-.01)]
  let p=thumb[0]
  for(let i=0;i<4;i++){
    const ray=sub(thumb[Math.min(i+1,3)],thumb[Math.min(i,2)])
    const dir=unit(offset(offset(ray,r,side*grip*.011*i),n,-grip*.011))
    put(p,dir,[.016,.014,.012,.01][i])
    p=offset(p,dir,norm(ray))
  }
  for(let k=0;k<4;k++){
    const x=[-.0315,-.0105,.0105,.0305][k]
    const base=at(x*.56,.019,.001),knuckle=at(x,[.1,.105,.099,.088][k],-.002)
    put(base,unit(sub(knuckle,base)),.011)
    const len=[[.043,.026,.018],[.046,.029,.019],[.043,.027,.018],[.034,.02,.016]][k]
    const straight=unit(offset(f,r,side*(k-1.4)*(.055+.058*hand.load)))
    let q=knuckle
    for(let j=0;j<4;j++){
      const curl=hand.curls?.[k]??grip
      const angle=[.09,.146,.125,.125][j]*B/L+curl*(1+.07*k)*[.39,1.23,1.81,1.81][j]
      const dir=add(scale(straight,Math.cos(angle)),scale(n,-Math.sin(angle)))
      put(q,dir,[.0104,.0096,.0084,.0076][j]*(k===3?.88:1))
      q=offset(q,dir,(len[j]??0)*L)
    }
  }
  return {points,axes,radii}
}
function solve(h,b,s,outward,floor,f){
  const arm=sub(h.frame.w,s),d=norm(arm),dir=unit(arm)
  const reach=clamp(d,Math.abs(b.upper-b.lower)+.015,length(b)-.002)
  const along=(b.upper**2-b.lower**2+reach**2)/(2*reach)
  const natural=offset(add(scale(outward,.87),[0,-1,0]),f,-.68)
  const pole=tangent(lerp(natural,scale(h.frame.f,-1),h.brace??0),dir)
  const mid=offset(s,dir,along),radius=Math.sqrt(Math.max(0,b.upper**2-along**2))
  let elbow=offset(mid,pole,radius)
  // Bend around the shoulder–wrist axis rather than shortening a bone at the sand.
  if(elbow[1]<floor+.055){
    const high=tangent(up,dir),wide=unit(cross(dir,high))
    const k=clamp((floor+.055-mid[1])/(radius*high[1]),-1,1)
    elbow=offset(offset(mid,high,k*radius),wide,Math.sign(dot(wide,outward))*radius*Math.sqrt(1-k*k))
  }
  h.frame.w=offset(s,dir,reach)
  const armDir=unit(sub(h.frame.w,elbow))
  const relax=h.relax??0
  const palm=relax?frame(h.frame.w,armDir,tangent(scale(outward,.92),armDir)):h.frame
  const pose=relax?blend(h.frame,palm,relax):h.frame
  if(h.lastPalm&&!h.pin){
    const change=Math.max(norm(sub(h.lastPalm.f,pose.f)),norm(sub(h.lastPalm.n,pose.n)))
    if(change>.083){
      const u=.083/change
      const axis=unit(lerp(h.lastPalm.f,pose.f,u))
      pose.n=tangent(lerp(h.lastPalm.n,pose.n,u),axis)
      pose.f=axis
    }
  }
  h.lastPalm=pose
  return {shoulder:s,elbow,wrist:h.frame.w,...palette({...h,frame:pose},b),side:h.side,
    held:h.pin?.id??null,kind:h.pin?.kind??null,load:h.load}
}

// The stem is an axis, not a point at the height of the eye. Find the
// outside of the moving fingers, palm and sleeve in its cross-section.
function brushContact(hand,t,q,out,f,b){
  const axis=unit(t.direction??up),r=t.radius??.015
  const across=tangent(out,axis),along=tangent(f,axis)
  const P=hand.points
  const sample=(p,radius,part)=>{
    const d=project(sub(p,t.position),axis)
    const gap=norm(sub(d,project(q.shift,axis)))-radius-r
    return {d,radius:radius+r,part,gap}
  }
  const probes=P.map((p,i)=>sample(p,hand.radii[i],'finger'))
  const x=hand.axes[0].slice(0,3),y=hand.axes[0].slice(3,6),z=hand.axes[0].slice(6)
  const ray=unit(sub(hand.elbow,P[0]))
  const a=tangent(axis,ray),c=cross(ray,a)
  for(let j=0;j<=20;j++){
    const u=j/20
    const center=lerp(P[0],hand.elbow,u)
    const palm=offset(P[0],z,-.103*u*b.length/.19)
    for(let l=0;l<12;l++){
      const co=Math.cos(l*Math.PI/6),si=Math.sin(l*Math.PI/6)
      probes.push(sample(offset(center,offset(scale(a,co),c,si),.035+.021*u),0,'sleeve'))
      probes.push(sample(offset(offset(palm,x,co*(.029+.014*Math.sin(u*2.3))*b.width/.088),
        y,si*(.021-.006*u)*b.width/.088),.001,'palm'))
    }
  }
  const nearest=probes.reduce((a,b)=>a.gap<b.gap?a:b)
  if(!q.touch&&nearest.gap>.001)return
  if(!q.touch){q.touch=true;q.at=nearest.part;q.start=dot(sub(hand.wrist,t.position),along)}
  const travel=dot(sub(t.position,hand.elbow),along)
  if(travel<-.04)return false
  const phase=ease(dot(sub(hand.wrist,t.position),along)-q.start,0,.24)
  const slide=probes.filter(p=>dot(p.d,along)>=-.065)
  if(!slide.length)return false
  const score=p=>Math.abs(dot(p.d,along)-dot(q.shift,along)*(1-phase*.28))
  const current=phase>.2?slide.reduce((a,b)=>score(a)<score(b)?a:b):nearest
  const push=unit(lerp(unit(sub(q.shift,current.d)),across,.035+phase*.64))
  let shift=add(current.d,scale(push,current.radius))
  for(let j=0;j<3;j++)for(const p of probes){
    const d=sub(shift,p.d),l=norm(d)
    if(l<p.radius)shift=offset(p.d,l>1e-6?unit(d):push,p.radius)
  }
  if(norm(shift)>.64)return false
  q.shift=shift;q.v=zero.slice();q.goal=shift
  q.at=probes.reduce((a,p)=>Math.abs(norm(sub(p.d,shift))-p.radius)<Math.abs(norm(sub(a.d,shift))-a.radius)?p:a).part
  return true
}

export class Hands {
  constructor({build='long',ground=()=>({height:0})}={}){
    this.build=typeof build==='string'?builds[build]:build
    this.ground=ground
    this.arms=[-1,1].map(side=>({side,grip:0,load:0,cool:0}))
    this.flex=new Map()
    this.events=[]
    this.time=this.bank=0
  }
  drain(){return this.events.splice(0)}
  sample(){return this.last}
  advance(seconds,w){
    if(!this.last){
      this.heading=Math.atan2(w.look[0],-w.look[2])
      this.previous=copyInput(w)
      this.tick(w,true)
    }
    const start=this.previous
    this.bank+=seconds
    while(this.bank>=dt-1e-10){
      this.bank-=dt
      const u=clamp(1-this.bank/Math.max(dt,seconds))
      this.time+=dt
      this.tick({...w,eye:lerp(start.eye,w.eye,u),look:lerp(start.look,w.look,u),
        upright:start.upright+(w.upright-start.upright)*u})
    }
    this.previous=copyInput(w)
    return this.last
  }
  tick(w,initial=false){
    const b=this.build,span=length(b),stand=clamp(w.upright),speed=Math.abs(w.speed??0)
    const eye=w.eye,sites=w.touches??[]
    if(Math.hypot(w.look[0],w.look[2])>.12){
      const turn=wrap(Math.atan2(w.look[0],-w.look[2])-this.heading)
      this.heading+=clamp(turn,-2*dt,2*dt)
    }
    const f=[Math.sin(this.heading),0,-Math.cos(this.heading)],right=cross(f,up)
    const center=offset(offset(eye,f,-(.20-.13*stand)),up,-(.07+.19*stand))
    const floor=groundAt(this.ground,eye[0],eye[2])
    const low=stand<.63 && center[1]-floor.height<span*.91
    const shoulders=this.arms.map(h=>offset(center,right,h.side*b.shoulders/2))
    const hands=[]
    const groundPose=(h,s,lead)=>{
      const q=offset(offset(s,f,lead),right,.045*h.side)
      const {height,normal}=groundAt(this.ground,q[0],q[2])
      return frame(offset([q[0],height,q[2]],normal,.021*b.width/.088),offset(f,right,-.14*h.side),normal)
    }
    const release=(h,why)=>{
      this.events.push({time:this.time,side:h.side,id:h.pin.id,event:'off',why})
      h.pin=null;h.cool=.24
    }
    for(const q of this.flex.values()){
      for(let i=0;i<3;i++){
        q.v[i]+=dt*(136*(q.goal[i]-q.shift[i])-9*q.v[i])
        q.shift[i]+=dt*q.v[i]
      }
      q.goal=zero
    }
    for(const [k,h] of this.arms.entries()){
      const s=shoulders[k],other=this.arms[1-k],out=scale(right,h.side)
      const idle=frame(offset(offset(offset(s,out,.056),up,-span*.91),f,.036),offset(f,up,-.72),offset(up,f,-.07))
      idle.w[1]=Math.max(floor.height+.145,idle.w[1])
      if(initial){
        h.frame=idle
        if(low){
          h.frame=groundPose(h,s,span*(k?.42:.73))
          if(norm(sub(h.frame.w,s))<span-.02)h.pin={id:'ground',kind:'sand',pose:h.frame}
        }
      }
      h.cool=Math.max(0,h.cool-dt)
      const target=(t)=>{
        const axis=unit(t.direction??up),radius=t.radius??0
        const flat=t.kind==='sand'||t.kind==='root'
        const n=t.normal??(t.kind==='sand'?floor.normal:t.kind==='root'?tangent(up,axis):
          tangent(offset(scale(f,-1),out,t.gives?-.62:0),axis))
        const thin=t.kind==='branch'&&radius<=.036
        let d=flat?f:thin?cross(axis,n):up
        if(thin&&dot(d,f)<0)d=scale(d,-1)
        const pose=frame(t.position,d,n)
        pose.w=offset(offset(t.position,pose.n,radius+(flat?.021:.0192)*b.width/.088),pose.f,-b.length*.35)
        return pose
      }
      const locate=pin=>{
        if(pin.id==='ground')return pin.pose
        const t=sites.find(x=>x.id===pin.id)
        if(!t)return null
        const shift=this.flex.get(t.id)?.shift??zero
        return {...pin.pose,w:add(add(pin.pose.w,sub(t.position,pin.origin)),shift)}
      }
      let goal=null
      const wipe=stand>.8&&!!w.wipe&&!low
      if(wipe&&!this.wiping)this.wipeAt=this.time
      if(!h.pin&&!h.brush&&!wipe&&speed>.7&&this.time-(this.brushAt??-9)>.6)for(const t of sites){
        if(t.kind!=='branch'||!t.gives)continue
        const d=sub(t.position,s)
        const side=dot(sub(t.position,center),out)
        if(side<0||side>.49||dot(d,f)<.24||dot(d,f)>span+speed*.54||Math.abs(d[1])>span)continue
        h.brush={age:0,from:h.frame,id:t.id,duration:clamp((dot(d,f)-span*.73)/speed,.19,.57)}
        if(!this.flex.has(t.id))this.flex.set(t.id,{shift:[...zero],v:[...zero],goal:zero})
        this.brushAt=this.time
        break
      }
      if(!wipe&&!h.cool && (!h.pin||h.pin.id==='ground')&&!h.brush)for(const t of sites){
        const d=sub(t.position,s),lateral=dot(sub(t.position,center),out)
        if(lateral<0 || lateral===0&&k===0 || dot(d,f)<.16 || other.pin?.id===t.id || other.reach?.id===t.id)continue
        if(t.kind==='branch'&&((speed<.025&&!h.reach)||(speed>.7&&t.gives)))continue
        if(t.kind==='trunk'&&stand>.85&&floor.normal[1]>.965&&Math.abs(t.position[1]-eye[1])>.55)continue
        const pose=target(t),dist=norm(sub(pose.w,s))
        if(dist>span-.036+speed*.54)continue
        if(!goal||dist<goal.dist)goal={...t,pose,dist,origin:[...t.position]}
      }
      if(h.pin?.id==='ground' && goal && (initial||other.pin)){
        if(initial)h.pin=null
        else release(h,'transfer')
        h.cool=0
      }
      if(h.pin){
        const a=h.pin,p=locate(a)
        if(!p||norm(sub(p.w,s))>span-.044||norm(sub(p.w,s))<.105)release(h,'reach')
        else if(a.id==='ground' && (!low||dot(sub(p.w,s),f)<span*.055&&speed>.01&&other.pin))release(h,'transfer')
        else if(a.id!=='ground' && dot(sub(p.w,s),f)<.066)release(h,'passed')
        else h.frame=p
      }
      if(h.pin?.gives){
        const a=h.pin
        const amount=ease(dot(sub(eye,a.start),a.f)+.07*ease(this.time-a.at,0,.4),0,.36)
        const want=scale(a.push,amount)
        const spring=this.flex.get(a.id)
        spring.goal=want
      }
      if(!h.pin){
        if(h.brush){
          const a=h.brush,t=sites.find(t=>t.id===a.id)
          a.age+=dt
          if(!t||dot(sub(t.position,s),f)<-.33||a.age>2.1){
            h.brush=null;h.motion={from:h.frame,age:0,span:.5}
          }else{
            const d=sub(t.position,s),lateral=dot(d,out)
            const push=ease(span*.84-dot(d,f),0,.5)
            const wrist=offset(offset(offset(s,f,span*(.77-.21*push)),out,
              clamp(lateral,-.16,.2)+.009+.215*push),up,clamp(d[1],-.15,.145)+.035)
            const ready=frame(wrist,offset(f,up,.31),offset(out,f,.12))
            h.frame=blend(a.from,ready,ease(a.age,0,a.duration))
          }
        }else if(wipe){
          const age=this.time-this.wipeAt
          if(!h.wiping)h.wiping=h.frame
          const stroke=Math.sin(age*10+.6*Math.sin(age*4))*ease(age,.48,.8)
          const meet=offset(offset(center,f,.394),up,-.129)
          const wrist=offset(offset(offset(meet,out,.125),up,h.side*.027),f,stroke*.057*h.side)
          const rubbing=frame(wrist,offset(f,out,-1.58),scale(up,h.side))
          h.frame=blend(h.wiping,rubbing,ease(age,0,.56))
          h.motion={from:h.frame,age:0,span:.61}
          h.reach=null
        }else{
        h.wiping=null
        if(!goal && low && (other.pin||k===0||other.reach?.id!=='ground')){
          const drop=Math.max(0,s[1]-floor.height)
          const lead=Math.min(.81*span,Math.sqrt(Math.max(.01,(span-.05)**2-drop**2)))
          goal={id:'ground',kind:'sand',pose:groundPose(h,s,lead)}
        }
        if(goal?.id!==h.reach?.id || !h.reach&&!goal&&h.motion?.id){
          h.motion={from:h.frame,id:goal?.id,age:0,span:goal?.id==='ground'?.44:goal?.kind==='branch'?.54:.63}
        }
        h.reach=goal
        if(!h.motion)h.motion={from:h.frame,age:0,span:.56}
        const m=h.motion
        if(!w.listen||low||h.pin)m.age+=dt
        const u=ease(m.age,0,m.span)
        const p=goal?locate(goal):idle
        h.frame=blend(m.from,p,u)
        if(goal?.kind==='trunk')h.frame.w=offset(h.frame.w,p.n,.146*Math.sin(Math.PI*u))
        if(goal?.id==='ground'||m.from.w[1]<floor.height+.12)h.frame.w[1]+=.097*Math.sin(Math.PI*u)
        const dist=norm(sub(h.frame.w,s))
        if(goal && u===1 && dist<span-.043 && dist>.12&&!w.listen){
          h.pin={...goal,start:[...eye],at:this.time,f,push:offset(scale(out,.388),f,.084)}
          if(goal.gives&&!this.flex.has(goal.id))this.flex.set(goal.id,{shift:[...zero],v:[...zero],goal:zero})
          this.events.push({time:this.time,event:'on',id:goal.id,side:h.side})
          h.motion=h.reach=null
        }
        }
      }else h.motion=h.reach=null
      const loaded=!!h.pin
      h.load+=((loaded?1:0)-h.load)*.13
      const free=ease(h.frame.w[1]-floor.height,.065,.24)
      // What the hand does follows the surface: sand flat, trunk an open palm, a thin stem across the fingers.
      const across=loaded?1-Math.abs(dot(h.frame.f,unit(h.pin.direction??up))):0
      const kind=h.pin?.kind
      const progress=h.motion?clamp(h.motion.age/h.motion.span):1
      const grip=loaded?(kind==='sand'?0:kind==='trunk'?.012:kind==='root'?.24*across:.05+.13*across):
        wipe?.04:h.brush?.22:h.reach?.47*free*(1-ease(progress,.57,.88)):.56*free
      h.grip+=(grip-h.grip)*.115
      h.curls??=[0,0,0,0]
      for(let j=0;j<4;j++){
        const delay=[.04,0,.09,.15][j]
        const wrap=kind==='trunk'?[.101,.012,.024,.16][j]*clamp(.13/(h.pin.radius||.13),.4,1.4):0
        const value=h.reach?.46*free*(1-ease(progress,.56+delay,.84+delay)):
          kind==='trunk'?grip+(wrap-grip)*ease(h.load,.1+delay*3,1):grip
        h.curls[j]+=(value-h.curls[j])*.152
      }
      const bark=kind==='trunk'||h.reach?.kind==='trunk'
      h.brace=bark?.84*(loaded?1:ease(progress,.1,.83)):0
      const relax=loaded||wipe||low?0:h.brush?1-ease(h.brush.age,0,h.brush.duration):
        h.reach?1-ease(progress,0,.78):h.returning?ease(progress,0,.82):1
      if(loaded||wipe||h.brush||low||h.reach)h.returning=true
      h.relax=initial?relax:(h.relax??0)+(relax-(h.relax??0))*.14
      if(initial&&!loaded&&!low)h.relax=1
      // Sand gives way under the heel of a loaded hand.
      if(h.pin?.kind==='sand')h.frame={...h.frame,w:offset(h.frame.w,up,-.012*h.load)}
      const hand=solve(h,b,s,out,floor.height,f)
      hands.push(hand)
      if(h.brush){
        const a=h.brush,q=this.flex.get(a.id),t=sites.find(t=>t.id===a.id)
        const touch=brushContact(hand,t,q,out,f,b)
        if(touch)hand.brush=q.at
        if(touch===false){
          q.touch=false;q.goal=zero
          h.brush=null;h.motion={from:h.frame,age:0,span:.5}
        }
      }
    }
    this.wiping=!!w.wipe&&stand>.8
    const offsets=[]
    for(const [id,q] of this.flex){
      if(!this.arms.some(h=>h.pin?.id===id||h.brush?.id===id)&&norm(q.shift)<.0001&&norm(q.v)<.001)this.flex.delete(id)
      else offsets.push({id,shift:[...q.shift]})
    }
    this.last={hands,offsets,time:this.time}
  }
}
