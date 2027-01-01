import {add,sub,scale,lerp,dot,forward,right,clamp,wrap,ease,rot,pivot,adjust,read,point} from './space.mjs'
import {angle} from './pair.mjs'

const dt=1/120,len=v=>Math.hypot(v[0],v[1])
const along=(p,v,d)=>add(p,scale(v,d))
const heading=d=>Math.atan2(-d[0],d[1])
function segment(o){
  const a=[o.ax,-o.az,o.ay],b=[o.bx,-o.bz,o.by],d=sub(b,a),l=len(d)
  const axis=l?scale(d,1/l):[1,0,0]
  axis[2]=0
  const nearest=p=>lerp(a,b,clamp(dot(sub(p,a),axis)/Math.max(l,.001)))
  const gap=p=>len(sub(p,nearest(p)))-o.r
  return {a,b,r:o.r,axis,nearest,gap}
}

export class Timber {
  constructor(body,ground=()=>({height:0}),{autonomous=false}={}){
    const k=body.size
    this.autonomous=autonomous
    this.b=body;this.ground=(x,z)=>({height:ground(x*k,z*k).height/k})
    this.shy=!!body.feet[0].q
    this.horns=!!body.bind.feet&&!body.hands
    this.ed=!!body.herd
    this.limit=this.shy?.29:this.horns?.29:this.ed?.46:.76
    this.duck=this.call=this.tuck=this.shoulders=0
    this.bank=this.pause=this.wary=this.counter=0
    this.events=[]
    this.mode='walk'
  }
  drain(){return this.events.splice(0)}
  top(o,p){
    const q=o.nearest(p)
    return q[2]+o.r-this.ground(q[0],-q[1]).height
  }
  decide(w){
    const {b,logs}=this,p=b.p,h=w.heading??b.h,f=forward(h),r=right(h)
    const ahead=d=>along(p,f,d)
    const sides=[-1,1].every(k=>logs.some(o=>Math.abs(dot(o.axis,f))>.75&&
      Math.min(o.gap(along(p,r,k*1.25)),o.gap(along(ahead(1.8),r,k*1.25)))<.55&&k*dot(sub(o.nearest(p),p),r)>.45))
    let hit=null,dist=Infinity
    for(const o of logs){
      const clearance=Math.abs(dot(o.axis,f))>.9?.66:.87
      for(let t=0;t<=6;t+=.2){
        if(o.gap(ahead(t))>clearance)continue
        if(t<dist){dist=t;hit=o}
        break
      }
    }
    if(w.action==='back'||this.retreat||sides&&dist<(this.horns?2.75:this.ed?1.85:2.42)){
      this.retreat=sides||w.action==='back'||this.startBack&&len(sub(p,this.startBack))<2
      const tail=forward(b.h)
      const safe=k=>logs.every(o=>{
        for(let i=1;i<=13;i++){
          const q=along(along(p,tail,-.5*i),right(b.h),k*.005*i*i)
          if(o.gap(q)<(i<4?.69:.45)&&this.top(o,q)>(i<4?0:1.6))return false
        }
        return true
      })
      const near=k=>Math.min(...logs.map(o=>o.gap(along(p,right(b.h),k*.65))))
      const bend=(near(1)<near(-1)?[-1,0,1]:[1,0,-1]).find(safe)
      this.bend=bend??0
      if(!this.retreat){this.exit=p;this.startBack=null;return ['clear',b.h]}
      return [bend==null?'blocked':'back',b.h]
    }
    this.bend=0
    if(this.exit){
      if(Math.abs(wrap(h-b.h))<.12)return ['clear',b.h]
      this.exit=null
    }
    if(this.path){
      const d=sub(this.path[0],p)
      if(len(d)<(this.path.length===1&&!this.ed&&!this.horns?1.95:.59)||dot(d,this.line)<-.1){
        this.path.shift()
        if(!this.path.length)this.path=null
      }
      if(this.path)return ['round',heading(sub(this.path[0],p))]
    }
    if(!hit)return ['walk',h]
    const height=this.top(hit,ahead(dist))
    if(height<=this.limit&&Math.abs(dot(hit.axis,f))<.53)return ['over',h]
    if(sides)return ['enter',h]
    if(dist<.65){this.retreat=true;return ['back',b.h]}
    const options=[]
    for(const [end,k] of [[hit.a,-1],[hit.b,1]]){
      const side=Math.sign(dot(sub(end,p),r))||k
      const room=this.ed&&Math.abs(dot(hit.axis,f))>.7?2.64:this.horns||this.ed?1.68:1.37
      const edge=along(end,r,side*(hit.r+room))
      const gate=along(edge,f,-1.85),past=along(edge,f,2.3)
      if(dot(sub(gate,p),f)<.6)continue
      let clear=true
      for(let i=1;i<=20;i++){
        const q=i<10?lerp(p,gate,i/10):lerp(gate,past,(i-10)/10)
        if(logs.some(o=>o.gap(q)<.92&&this.top(o,q)>this.limit))clear=false
      }
      if(clear)options.push([gate,past])
    }
    options.sort((a,b)=>len(sub(a[0],p))-len(sub(b[0],p)))
    if(!options.length){this.retreat=true;return ['back',b.h]}
    this.line=f;this.path=options[0]
    return ['round',heading(sub(this.path[0],p))]
  }
  foot(old,goal,dir,hand=false){
    let lift=0,high=false
    for(const o of this.logs){
      const margin=Math.abs(dot(o.axis,dir))>.88?.31:hand?.31:this.horns?.4:this.ed?.46:.6
      const q=goal.p
      if(o.gap(q)<margin){
        const near=o.nearest(q),side=dot(sub(q,near),dir)>=0?1:-1
        const across=Math.sqrt(Math.max(0,1-dot(o.axis,dir)**2))
        const diff=sub(q,near)
        goal.p=across<.48?along(q,diff,(margin-o.gap(q)+.024)/Math.max(.001,len(diff))):
          along(q,dir,side*(margin-o.gap(q)+.024)/across)
      }
      for(let j=0;j<=10;j++){
        const pt=lerp(old.p,goal.p,j/10)
        if(o.gap(pt)<margin-.005){
          high=true
          lift=Math.max(lift,this.top(o,pt)+.135)
        }
      }
    }
    goal.p[2]=(this.horns?this.ground(goal.p[0],-goal.p[1]).height:this.b.soil(goal.p))+(hand?.15:0)
    goal.raise=high?lift:0
    return goal
  }
  plan(w,choice){
    const b=this.b
    if(this.pause>0)return
    const [mode,h]=choice??this.decide(w)
    if(mode!==this.mode){
      this.events.push({time:b.time,mode,x:b.p[0],z:-b.p[1]})
      this.mode=mode
      if(mode==='back')this.startBack=b.p
      if(['over','round','back'].includes(mode))this.pause=mode==='back'?135:132
    }
    if(this.pause>0||mode==='blocked'||mode==='clear'||!w.speed&&mode!=='back')return
    const back=mode==='back',turn=wrap(h-b.h)
    const stride=this.horns?.18:this.ed?.46:.83
    const dist=(back?(this.horns?-.84:this.ed?-.71:-.48):1)*stride*(Math.abs(turn)>.64?.24:1)
    const delta=clamp(turn,-(this.horns?.069:.21),this.horns?.069:.21)
    const dir=b.h+.5*delta,face=b.h+delta,f=forward(face),to=along(b.p,forward(dir),dist)
    const i=b.next,k=i?1:-1,old=b.feet[i]
    const step={i,foot:i,h:b.h,dir,delta,ang:delta,from:b.p,to,k:0,sign:k,
      release:.16,fast:0,kind:back?'back':'walk',anchor:b.feet[1-i],home:old}
    const goal=this.horns?b.place(i,along(to,f,1.35*dist),face):
      b.place(k,to,face,.36,(this.ed?.11:.49)+dist*.51)
    const place=(a,g,hand)=>choice?this.transfer(a,g,f,hand):this.foot(a,g,f,hand)
    step.landing=place(old,goal)
    if(this.ed)step.arms=b.hands.map((a,j)=>{
      const stay=j===i
      const target=b.handPlace(j?1:-1,along(to,f,dist*.5),face)
      return {a,stay,goal:stay?a:place(a,target,true)}
    })
    const high=Math.max(goal.raise,...(step.arms??[]).map(t=>t.stay?0:t.goal.raise))
    const sec=back?(this.horns?.71:1.13):Math.max(Math.abs(dist)*b.size/Math.max(.08,w.speed),
      ((this.horns?.5:this.ed?.73:.95)+high*.96)*Math.sqrt(b.size))
    const ticks=Math.round(sec*120),v=back?0:dist*120/ticks
    goal.hit=b.time+ticks/120
    Object.assign(step,{ticks,sec:ticks/120,v,end:v,dist:back?-dist:dist,wood:true})
    if(this.horns&&!back)step.dist=0
    if(high)this.events.push({time:b.time,mode:'lift',i,high})
    b.step=step
  }
  transfer(old,goal,f,hand=false){
    const key=this.shy?'q':'p',p=goal[key],a=old[key]
    const margin=this.shy?.21:hand?.29:this.horns?.39:this.ed?.46:.6
    goal.raise=0
    for(const o of this.logs){
      const top=this.top(o,p)
      if(this.shy&&top-2*o.r>1)continue
      const tall=top>this.limit
      const meets=q=>o.gap(q)<margin
      let hit=meets(p)||meets(a)
      for(let j=1;j<10&&!hit;j++)hit=meets(lerp(a,p,j/10))
      if(!hit)continue
      if(tall){
        if(meets(p)||o.gap(a)>0&&dot(sub(a,o.nearest(a)),sub(p,o.nearest(p)))<0)
          return {...old,raise:0}
        continue
      }
      const near=o.nearest(p),d=sub(p,near)
      if(meets(p)){
        if(this.b.size<1&&len(d)<o.r+.055){
          p[0]=near[0];p[1]=near[1]
          p[2]=near[2]+o.r+(hand?.15:0)+.012
          goal.perch=true
        }else{
          const n=len(d)>.001?scale(d,1/len(d)):f
          p[0]=near[0]+n[0]*(margin+o.r+.023)
          p[1]=near[1]+n[1]*(margin+o.r+.023)
          p[2]=this.ground(p[0],-p[1]).height+(hand?.15:0)
        }
      }
      goal.raise=Math.max(goal.raise,top+(this.shy?.06:.135))
    }
    return goal
  }
  follow(w){
    const b=this.b,h=w.heading??b.h,f=forward(h),active=w.speed>0&&['walk','creep'].includes(w.action)
    let mode='walk',under=false,leap=false,tuck=false
    const reach=this.shy?1.9:this.horns?3.25:this.ed?4:3.6
    for(const o of this.logs){
      if(o.gap(b.p)>reach+1)continue
      const top=this.top(o,b.p)
      if(this.shy&&top-2*o.r>1){
        under ||= [-.65,0,.7,1.4,2].some(d=>o.gap(along(b.p,forward(b.h),d))<.68)
        continue
      }
      tuck ||= this.shy&&o.gap(along(b.p,forward(b.h),.97))<.62
      if(!active||dot(sub(o.nearest(b.p),b.p),f)<-o.r)continue
      for(let d=0;d<=reach;d+=.15){
        if(o.gap(along(b.p,f,d))>(this.shy?.24:.79))continue
        if(top>this.limit)mode='round'
        else if(mode!=='round'){
          mode='over'
          const ahead=dot(sub(o.nearest(b.p),b.p),f)
          leap ||= this.shy&&ahead>.58&&ahead<1.21&&Math.abs(dot(o.axis,f))<.32
        }
        break
      }
    }
    this.duck+=((under?1:0)-this.duck)*.04
    this.tuck+=((tuck?1:0)-this.tuck)*.063
    if(this.ed&&b.size<1){
      const front=b.hands.some(a=>a.perch),rear=b.feet.some(a=>a.perch)
      this.shoulders+=((front?.69:rear?-.42:0)-this.shoulders)*.031
    }
    if(mode!==this.mode&&!b.step){
      this.mode=mode
      this.events.push({mode,time:b.time,x:b.p[0]*b.size,z:-b.p[1]*b.size})
      if(mode==='round'&&(b.size<1||this.shy)){
        this.call=1
        this.events.push({mode:'call',time:b.time})
      }
    }
    this.call=Math.max(0,this.call-dt)
    if(mode==='round')w={...w,action:'stand',do:'stand',speed:0,heading:b.h}
    const plan=b.plan
    b.plan=(...args)=>{
      if(mode==='round'){if(this.ed||!this.horns&&!this.shy)b.speed=0;else b.v=0;return}
      if(mode==='over'&&!this.shy&&Math.abs(wrap(h-b.h))<.22){
        this.plan(w,[mode,h]);return
      }
      plan.apply(b,args)
      const s=b.step
      if(!s)return
      const i=s.i??s.foot
      if(leap&&!under&&Math.abs(wrap(h-b.h))<.08&&s.kind==='walk'){
        const to=along(b.p,forward(b.h),1.48)
        const feet=b.feet.map((a,k)=>b.place(k,to,b.h,k===i?.59:0))
        if(feet.every(a=>this.logs.every(o=>o.gap(a.q)>.24))){
          Object.assign(s,{hop:feet,i,to,delta:0,landing:feet[i],end:.59,ticks:111})
          this.events.push({mode:'jump',time:b.time})
          return
        }
      }
      const dir=forward(s.h+(s.ang??s.delta))
      s.landing=this.transfer(b.feet[i],s.landing,dir)
      for(const arm of s.arms??[])if(!arm.stay&&!arm.goal.held)arm.goal=this.transfer(arm.a,arm.goal,dir,true)
      const high=Math.max(s.landing.raise,...(s.arms??[]).map(a=>a.stay?0:a.goal.raise??0))
      if(high){
        s.wood=true;s.i=i
        this.events.push({mode:'lift',i,high,time:b.time})
      }
    }
    let s=b.step
    try{b.advance(dt,w)}finally{b.plan=plan}
    s??=b.step
    if(s?.hop){
      // Load before launch, constant horizontal velocity in flight, absorb the catch.
      const u=s.k/s.ticks
      const travel=u<.22?.22*(u/.22)**2/2:u<.77?u-.11:.775-(1-u)**2/.46
      b.p=lerp(s.from,s.to,travel/.775)
      if(!b.step)b.feet=s.hop
    }
  }
  advance(seconds,w,wood=[]){
    this.go(seconds,w,wood)
    return this.sample()
  }
  go(seconds,w,wood=[]){
    // Only the final sample needs IK. Preserve a forest adapter's own sampling hook.
    const b=this.b,own=Object.getOwnPropertyDescriptor(b,'sample')
    b.sample=()=>null
    try{this.move(seconds,w,wood)}finally{
      if(own)Object.defineProperty(b,'sample',own)
      else delete b.sample
    }
  }
  move(seconds,w,wood){
    const k=this.b.size
    this.logs=wood.map(o=>segment(k===1?o:{ax:o.ax/k,ay:o.ay/k,az:o.az/k,bx:o.bx/k,by:o.by/k,bz:o.bz/k,r:o.r/k}))
    const b=this.b
    const guided=!this.autonomous&&this.decide===Timber.prototype.decide
    if(guided)w={heading:b.h,speed:0,...w,action:w.do??w.action??'walk'}
    this.bank+=seconds
    while(this.bank+1e-10>=dt){
      this.bank-=dt
      if(guided){this.follow(w);continue}
      if(!b.step)this.plan(w)
      const wait=this.pause>0
      if(wait)this.pause--
      const view={...w,interest:wait&&this.mode!=='back'?'ground':'none',
        bearing:this.mode==='back'?b.h+.64:w.bearing??w.heading}
      if(b.step?.kind==='back')view.action='back'
      if(!b.step){
        // Hold a double-support inspection without the normal gather step.
        const plan=b.plan
        b.plan=()=>{}
        b.speed=b.v=0
        try{b.advance(dt,view)}finally{b.plan=plan}
      }else b.advance(dt,view)
      this.counter+=((this.mode==='back'?.21*this.bend:0)-this.counter)*.023
      const inspect=this.mode==='over'&&!this.horns&&!this.ed&&
        this.logs.some(o=>o.gap(along(b.p,forward(b.h),3.6))<1.13)
      this.wary+=((inspect?1:0)-this.wary)*.019
    }
  }
  sample(){
    const b=this.b,s=b.step
    const sample=Object.create(b)
    const call=ease(this.call,.06,.46)*(1-ease(this.call,.72,1))
    if(this.shy){
      sample.low=Math.max(b.low,.42*this.duck)
      sample.jaw+=14*call
    }else if(!this.horns){
      if(this.ed){
        sample.vocal=Math.max(b.vocal,1.65*call)
        sample.carry+=this.shoulders
      }
      if(s?.wood||this.autonomous)sample.nose=this.ed?Math.min(.43,b.nose):Math.max(b.nose,.58*this.wary)
      sample.attend=b.attend+this.counter*2.25
    }
    if(s?.hop){
      const u=s.k/s.ticks,t=clamp((u-.22)/.55),z=1.27*t*(1-t)
      sample.step=null
      sample.dip+=z-.114*(Math.sin(Math.PI*clamp(u/.22))**2+Math.sin(Math.PI*clamp((u-.77)/.23))**2)
      sample.feet=b.feet.map((a,k)=>{
        const v=clamp((u-.22)/(k===s.i?.55:.61))
        const q=lerp(a.q,s.hop[k].q,v)
        q[2]+=1.62*v*(1-v)
        return {...a,q}
      })
    }else if(s?.wood){
      const u=s.k/s.ticks
      const swing=(a,g)=>{
        const high=g.raise>0
        const t=ease(u,high?.26:.14,high?.78:.96)
        const pos=this.shy?'q':'p'
        const p=lerp(a[pos],g[pos],t)
        const clearance=g.raise-(a.perch||g.perch?Math.max(0,p[2]-this.ground(p[0],-p[1]).height-(this.ed&&a.h!=null?.15:0)):0)
        p[2]+=high?clearance*ease(u,.09,.34)*(1-ease(u,.69,.965)):.16*Math.sin(Math.PI*t)**2
        const key=a.h==null?'yaw':'h'
        return {...g,[pos]:p,[key]:a[key]+wrap(g[key]-a[key])*t}
      }
      sample.step=null
      sample.feet=b.feet.slice()
      sample.feet[s.i]=swing(b.feet[s.i],s.landing)
      if(this.ed)sample.hands=s.arms.map(t=>t.stay?t.a:swing(t.a,t.goal))
    }
    const pose=sample.sample()
    if(this.tuck>.001)for(const i of [28,38]){
      const at=point(read(pose.bones,i),b.J[i])
      adjust(pose.bones,[i,i+1,i+2],pivot(angle(rot(1.03*this.tuck),b.h),at))
    }
    if(call&&this.horns){
      for(const [name,keys,pitch] of [['neck1',['neck1','neck2','head','jaw','throat1','throat2'],.12],['jaw',['jaw'],-.32]]){
        const idx=n=>b.bind.names.indexOf(n)
        const at=point(read(pose.bones,idx(name)),b.bind.joint[name])
        adjust(pose.bones,keys.map(idx),pivot(angle(rot(pitch*call),b.h),at))
      }
    }
    if(s?.hop)for(let i=0;i<2;i++){
      const u=s.k/s.ticks
      pose.flat[i]=pose.down[i]=u<=.22||u>=(i===s.i?.77:.83)
    }
    if(s?.wood){
      pose.flat[s.i]=pose.down[s.i]=false
      if(this.ed)s.arms.forEach((a,i)=>{if(!a.stay)pose.flat[2+i]=pose.down[2+i]=false})
    }
    if(Math.abs(this.counter)>.001){
      const first=this.horns?b.bind.names.indexOf('tail1'):13
      const tail=Array.from({length:this.horns?5:8},(_,j)=>first+j)
      for(let j=0;j<3;j++){
        const key=tail[j],at=point(read(pose.bones,key),b.bind.joint[b.bind.names[key]])
        adjust(pose.bones,tail.slice(j),pivot(angle(rot(.032,this.counter/3),b.h),at))
      }
    }
    pose.wood=s?.hop?'jump':this.duck>.1?'under':this.mode
    return this.last=pose
  }
}
