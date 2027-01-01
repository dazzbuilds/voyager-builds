import {add,sub,scale,lerp,unit,cross,dot,norm,transpose,mm,rot,point,pivot,chain,write,
  forward,right,world,rad,PI,clamp,ease,wrap,sin,cos,min,max,abs,sqrt,exp} from './space.mjs'

const order=['HL','FL','HR','FR']
function frame(d,n){
  const x=unit(d),z=unit(cross(x,n))
  return transpose([x,cross(z,x),z])
}
function leg(M,bind,code,base,at,yaw,lift,h,sole){
  const fore=code[0]==='F',suffix='.'+code[1],s=code[1]==='L'?-1:1
  const f=bind.feet[code]
  const r=sole?mm(sole,rot(-lift,yaw)):rot(-lift,yaw)
  const pos=add(at,sole?sole.map(row=>row[2]*(fore?.085:.1)):[0,0,fore?.085:.1])
  const end=add(pos,r.map(row=>dot(row,fore?[0,-.105,.165]:[0,-.17,.22])))
  const delta=sub(end,base),D=norm(delta),u=unit(delta)
  const l=fore?.70:1.16,m=fore?.42:.80
  const a=(l*l-m*m+D*D)/(2*D)
  const pole=add(scale(right(h),s*(fore?.50:.62)),scale(forward(h),fore?-.85:.78))
  const mid=add(base,add(scale(u,a),scale(unit(sub(pole,scale(u,dot(pole,u)))),sqrt(max(0,l*l-a*a)))))
  const v=sub(mid,base),w=sub(end,mid),n=cross(pole,u)
  const v0=sub(f.k,f.a),w0=sub(f.u,f.k),n0=cross(v0,w0)
  const names=fore?['hum','fore','hand','fing']:['fem','tib','foot','toes']
  M[names[0]+suffix]=pivot(mm(frame(v,n),transpose(frame(v0,n0))),f.a,base)
  M[names[1]+suffix]=pivot(mm(frame(w,n),transpose(frame(w0,n0))),f.k,mid)
  M[names[2]+suffix]=M[names[3]+suffix]=pivot(mm(r,transpose(f.R)),f.ball,pos)
  return [D/(l+m),Math.acos(clamp((l*l+m*m-D*D)/(2*l*m),-1,1))/rad]
}

import {Room} from './room.mjs'
import {Notice} from './notice.mjs'
export class Horns {
  notice=new Notice('horns')
  room=new Room()
  constructor(bind,terrain=()=>({height:0}),{x=0,z=0,turn=0,young=false,phase=0}={}){
    this.bind=bind;this.terrain=terrain;this.size=young?.6:1
    this.p=[x/this.size,-z/this.size,0];this.h=turn;this.phase=phase
    this.feet=order.map((_,i)=>this.place(i,this.p,turn))
    this.time=this.bank=this.v=this.look=this.low=this.guard=this.next=this.sway=this.dip=0
    this.events=[];this.step=null
    this.floor=this.feet.reduce((s,f)=>s+f.p[2]/4,0)
  }
  place(i,p,h){
    const sign=i<2?-1:1,fore=i%2
    const q=add(p,add(scale(right(h),sign*(fore?.56:.43)),scale(forward(h),fore?.72:-.87)))
    const g=this.terrain(q[0]*this.size,-q[1]*this.size)
    q[2]=(g.height-.076*clamp(g.mud??0))/this.size
    return {p:q,yaw:h-sign*rad*(fore?34:9)}
  }
  plan(w){
    const guard=['face','threaten'].includes(w.action)
    const error=wrap((guard?w.bearing??w.heading:w.heading)-this.h)
    const i=this.next
    if(!this.v && (w.action==='back'||w.action==='pivot')){
      const s=this.room.plan(this,w,.165,.78,.059)
      if(s){
        const target=add(s.to,scale(forward(s.h),-s.dist*.85))
        this.step={...s,i,ang:s.delta,landing:this.place(i,target,s.h+s.delta*1.6)}
      }
      return
    }
    const goal=(guard && (w.action==='face'||abs(error)>.24) || abs(error)>.76)?0:
      clamp(w.speed/this.size,0,1.18/sqrt(this.size))*(1-.72*ease(abs(error),.08,.68))
    let end=clamp(goal,this.v-.44,this.v+.31)
    if(end<.04)end=0
    const limit=.091-.052*ease(max(end,this.v),.1,.71)
    const ang=clamp(error,-limit,limit),v=this.v
    if(!v && !end && abs(error)<.036 && this.feet.every((a,k)=>norm(sub(a.p,this.place(k,this.p,this.h).p))<.19))return
    const ticks=Math.round(120*min(.64*sqrt(this.size),.354/max(.01,v,end)))
    const dist=(end+v)*ticks/240
    const to=add(this.p,scale(forward(this.h+ang*.5),dist))
    // A foot stays for the next three transfers. Aim near their middle.
    const lead=scale(forward(this.h+ang),1.37*end*ticks/120)
    const landing=this.place(i,add(to,lead),this.h+ang*2.12)
    this.step={from:this.p,to,h:this.h,ang,end,v,landing,ticks,k:0,i}
  }
  advance(dt,w){
    if(w.unease!=null)w={heading:this.h,speed:0,...w,action:w.do??w.action}
    w=this.room.wish(this,w)
    this.bank+=dt
    while(this.bank+1e-10>=1/120){
      this.time+=1/120;this.bank-=1/120
      this.room.tick()
      this.notice.tick(this,w)
      if(!this.step)this.plan(w)
      const s=this.step
      let sway=0,dip=0
      if(s){
        const u=++s.k/s.ticks
        this.v=s.dist?6*u*(1-u)*s.dist/s.sec:s.v+(s.end-s.v)*u
        this.p=lerp(s.from,s.to,s.dist?ease(u):(2*s.v*u+(s.end-s.v)*u*u)/max(.001,s.v+s.end))
        this.h=s.h+s.ang*ease(u)
        sway=(s.i<2?1:-1)*.045*sin(PI*u)
        dip=-.016*cos((s.i+u)*PI)
        if(s.k===s.ticks){
          this.feet[s.i]=s.landing
          this.events.push({foot:order[s.i],kind:s.kind,time:this.time,at:world(scale(s.landing.p,this.size))})
          this.next=(s.i+1)%4;this.step=null;this.v=s.end
        }
      }
      const follow=(k,v,t)=>this[k]+=(v-this[k])*(1-exp(-1/(120*t)))
      const face=w.action==='face'||w.action==='threaten'
      follow('guard',face?1:0,.34)
      follow('look',clamp(wrap((w.bearing??w.heading)-this.h),-.56,.56),.26)
      follow('low',!face && (w.interest==='ground'||w.action==='eat'||w.action==='drink')?1:0,.69)
      follow('sway',sway,.17);follow('dip',dip,.13)
      follow('floor',this.feet.reduce((s,f)=>s+f.p[2]/4,0),.31)
    }
    return this.sample()
  }
  drain(){return this.events.splice(0)}
  sample(bed){
    const b=this.bind,s=this.step,h=this.h,t=this.time+this.phase
    const moving=this.feet.map((f,i)=>{
      if(!s || s.i!==i)return {...f,down:true,lift:0}
      const u=s.k/s.ticks,phase=ease(u,.025,.99),arc=sin(phase*PI)
      const x=s.kind==='back'?ease(u,.025,.83):phase
      const p=lerp(f.p,s.landing.p,x)
      p[2]+=.123*arc
      return {p,yaw:f.yaw+x*wrap(s.landing.yaw-f.yaw),lift:arc*.26,down:phase===0||phase===1}
    })
    const watch=this.notice,look=watch.look(this.look)
    const g=this.guard,low=this.low*(1-watch.lift),air=watch.air(.5-.5*cos(.87*t))
    let z=this.floor-.091+this.dip-.045*g-.023*low+.011*air
    const R=rot(-.011+(bed?.pitch??0),h,-this.sway*.27+(bed?.roll??0))
    let shift=add(this.p,scale(right(h),this.sway-.11*watch.yaw*watch.brace))
    shift=add(shift,scale(forward(h),.075*watch.brace))
    if(bed){
      // Tip the trunk about its own centre, not the origin below the feet.
      const center=[0,0,1.52]
      shift=add(shift,sub(add(center,scale(right(h),bed.side)),point([R,[0,0,0]],center)))
      if(bed.drive)shift=add(shift,scale(forward(h),bed.drive))
      z+=bed.height
      for(const f of moving)f.sole=bed.normal(f.p)
    }
    // Both hind legs share this ceiling while the last print trails the hip.
    for(const i of [0,2]){
      const {p,yaw,lift}=moving[i]
      let ank=add(add(p,[0,0,.10]),rot(-lift,yaw).map(row=>dot(row,[0,-.17,.22])))
      if(bed)ank=point([moving[i].sole,p],sub(ank,p))
      const hip=point([R,shift],b.feet[order[i]].a)
      const [x,y,d]=sub(hip,ank)
      const extra=d+z-sqrt(max(0,1.926**2-x*x-y*y))
      z-=(extra+Math.hypot(extra,.022))*.5
    }
    const M={pelvis:[R,add(shift,[0,0,z])]}
    const turn=(n,p,y)=>M[n]=chain(M[b.parent[n]],pivot(rot(p,y),b.joint[n]))
    for(const k of ['back1','back2','chest'])turn(k,-.0035*g,.03*this.room.lean)
    turn('neck1',-.165*low-.056*g-.094*watch.brace,.29*look+.09*this.room.lean)
    turn('neck2',-.145*low+.036*g+.061*watch.lift,.31*look+.09*this.room.lean)
    turn('head',-.126*low+.065*g+.028*sin(1.44*t)*(1-watch.eye)-.106*watch.brace,.4*look+.034*sin(1.1*t)*(1-g)*(1-watch.eye))
    turn('jaw',-low*.04*(1+sin(t*4.6))*(1-watch.eye),0)
    for(let i=1;i<=5;i++)turn('tail'+i,.004*sin(t-i*.3)+.041*watch.brace,.023*sin(t*.72-i*.24)-.17*this.sway-.095*this.room.lean)
    const metrics=moving.map(({p,yaw,lift},i)=>{
      const code=order[i],fore=i%2
      let m=fore?M.chest:M.pelvis
      const rest=b.feet[code].a
      if(fore){
        let wrist=add(add(p,[0,0,.085]),rot(-lift,yaw).map(row=>dot(row,[0,-.105,.165])))
        if(bed)wrist=point([moving[i].sole,p],sub(wrist,p))
        const rel=sub(wrist,point(m,rest))
        const glide=add(scale(forward(h),clamp(.62*(dot(rel,forward(h))+.29),-.245,.245)),
                        scale(right(h),.28*dot(rel,right(h))))
        const reach=sub(rel,glide)
        const d=norm(reach)
        const limit=.804+.18*ease(d,.76,1.05)
        const yieldBy=d-clamp(d,.798,limit)
        m=[m[0],add(m[1],add(glide,scale(unit(reach),yieldBy)))]
        M['scap.'+code[1]]=m
      }
      return leg(M,b,code,point(m,rest),p,yaw,lift,h,moving[i].sole)
    })
    M.throat1=M.head;M.throat2=M.neck2
    for(const [k,par] of [['ribs','back2'],['belly','back1']])
      M[k]=chain(M[par],pivot([[1+.022*air,0,0],[0,1,0],[0,0,1+.011*air]],[0,0,1.72]))
    const bones=new Float32Array(12*b.names.length)
    b.names.forEach((n,i)=>write(bones,i,M[n]))
    if(this.size!==1)for(let i=0;i<bones.length;i++)bones[i]*=this.size
    const down=moving.map(f=>f.down)
    return {bones,down,flat:down,metrics,x:this.p[0]*this.size,z:-this.p[1]*this.size,
      time:this.time,turn:h,speed:this.v*this.size,kind:s?.kind??(g>.5?'face':s?'walk':low>.5?'eat':'stand')}
  }
}
