import {add,sub,scale,unit,cross,dot,norm,lerp,transpose,mm,vec,rot,point,pivot,chain,
  forward,right,world,rad,PI,clamp,ease,wrap,sin,cos,min,max,abs} from '../contact/space.mjs'
import {Bank,dt,mix,axisAngle,knee,segment} from './bank.mjs'

const share=[5,11,21,32,43,54,65,75,95]
const restFoot=[[-.14,-.14,.172],[.15,-.15,.172]]
const landing=[0,.41,1.17,1.77,2.35,2.91]
const tread=[1.23,1.58,2.12,2.74,3.34]
const frame=(d,x)=>{
  const y=unit(d),z=unit(cross(x,y))
  return transpose([cross(y,z),y,z])
}

export class Brood extends Bank {
  constructor(bind,terrain,options={}){
    super(bind,terrain,options)
    this.home=[...this.p];this.base=this.ground(this.p);this.R=rot(0,this.h)
    this.feet=restFoot.map(p=>[...p])
    this.kind='brood';this.gaze=this.goal=38;this.side=1
    this.cool=this.drowse=this.alarm=this.lid=this.cover=this.rise=this.warn=0
    this.age=this.roll=this.touch=this.fold=this.index=this.path=this.out=this.fan=0
    this.sleepSide=0;this.task='warm';this.wait=2+this.random()*4
    this.escape=this.startle=0;this.ready=true;this.free=options.free??(()=>true);this.shellSide=1
    this.blink=2+this.random()*3;this.breath=this.phase
  }
  at(v){return add(add(this.home,[0,0,this.base]),vec(this.R,v))}
  enter(kind){
    if(kind!==this.kind){this.kind=kind;this.events.push({time:this.time,kind,at:world(this.p)})}
  }
  stride(out){
    const j=this.index+(out?1:-1),i=(out?this.index:j)%2
    const onRim=min(this.index,j)<2
    const step=out?j-1:j-2
    const end=step<0?restFoot[i]:[i?.145:-.145,tread[step],0]
    if(step>=0){
      end[2]=this.ground(this.at(end))-this.base+.086
    }
    this.step={i,j,k:0,a:this.feet[i],end,onRim,from:this.path,to:landing[j],v:this.v,
      speed:j===0||j===tread.length||out&&j>=2&&!this.cool?0:j<3?.65:out?.94:.83,
      ticks:onRim?126:out?86:90}
  }
  travel(){
    const s=this.step,u=++s.k/s.ticks
    const x=ease(u)
    const travel=abs(s.to-s.from),sec=s.ticks*dt
    const a=s.v*sec/travel,b=s.speed*sec/travel
    this.path=mix(s.from,s.to,ease(u)+u*(1-u)*(a*(1-u)-b*u))
    const foot=lerp(s.a,s.end,x)
    const crossRim=s.end[1]>s.a[1]?x:1-x
    foot[2]+=s.onRim?.48*Math.sin(PI*crossRim**.79):.105*sin(PI*x)
    this.feet[s.i]=foot
    this.v=travel*(6*u*(1-u)+a*(1-u)*(1-3*u)+b*u*(3*u-2))/sec
    if(s.k===s.ticks){
      this.index=s.j;this.step=null;this.v=s.speed
      this.events.push({foot:s.i?'HR':'HL',time:this.time,kind:'land',at:world(this.at(s.end))})
    }
  }
  tick(action,heading,bearing,w){
    const d=this.distance,approach=max(0,this.closeRate)
    if(!this.index&&!this.step&&d>4&&action!=='rush'&&action!=='hurry')this.ready=true
    this.escape=max(0,this.escape-dt)
    this.startle=max(0,this.startle-dt)
    const near=this.ready&&!this.step&&!this.index&&d<4.25&&this.rise<.1
    if(near&&(action==='rush'||action==='hurry'))this.startle=.65
    // A held mind sample has zero apparent velocity between updates.
    // Estimate closest approach from successive distinct observations.
    if(this.ready&&!this.index&&!this.step&&d<1.4&&approach>.74&&abs(sin(bearing-this.h))*d>.73)
      this.escape=max(this.escape,2.4)
    if(!w.look||action==='press flat'){
      this.observed=null;this.escape=0
    }else{
      const [x,,z]=w.look,old=this.observed
      if(!old||old.x!==x||old.z!==z){
        // A stationary visitor may have held the same position for seconds.
        // The first stride took one mind interval, not the entire wait.
        if(old&&near&&!this.escape){
          const dx=x-old.x,dz=z-old.z,step=Math.hypot(dx,dz)
          const closes=dx*(this.home[0]-old.x)+dz*(-this.home[1]-old.z)
          const fast=step>.26||this.time-old.t<.12&&step>2.25*(this.time-old.t)
          if(fast&&step<1.1&&closes>step*d*.43){
            this.startle=.65
            if(abs((old.x-this.home[0])*dz-(old.z+this.home[1])*dx)<2.4*step)this.escape=2.4
          }
        }
        if(old&&this.ready&&!this.index&&!this.step&&this.time-old.t<.4){
          const vx=(x-old.x)/(this.time-old.t),vz=(z-old.z)/(this.time-old.t)
          const dx=x-this.home[0],dz=z+this.home[1],v=Math.hypot(vx,vz)
          const eta=-(dx*vx+dz*vz)/(v*v)
          const miss=Math.hypot(dx+vx*eta,dz+vz*eta)
          if(v>1.7&&eta>0&&eta<1.3&&miss>.55&&miss<1.55)this.escape=eta+1.35
        }
        this.observed={x,z,t:this.time}
      }
    }
    this.dwell=clamp(this.dwell+(d<3.8?dt:-dt*2),0,12)
    const fear=clamp((4.1-d)*.235+.057*this.dwell+.17*min(3,approach))
    const urge=max(fear,w.tense??0,action==='threaten'?1:action==='press flat'?.63:0)
    this.follow('pressure',urge,urge>this.pressure?.19:1.95)
    const alarm=this.pressure>.34 || action==='press flat'
    if((this.pressure>.79 || action==='rush'||action==='hurry'||this.escape>0||this.startle) && action!=='press flat')this.cool=2.4
    else this.cool=max(0,this.cool-dt)
    if(alarm||action==='look'||action==='alert'||this.cool||this.index||this.step){
      this.task='watch';this.age=0;this.wait=3+this.phase%2
    }else{
      this.age+=dt
      if(this.age>this.wait){
        this.age=0
        const choice=this.random()
        this.task=choice<.28?'tend':choice<.55?'doze':'warm'
        this.shellSide=this.roll>0?-1:1
        this.wait=this.task==='tend'?5.1:3.4+this.random()*4.6
        this.sleepSide=this.random()<.5?0:1
        this.goal=-48+this.random()*125
      }
    }
    const tend=this.task==='tend'
    const touch=tend?ease(this.age,0,2.03)*(1-ease(this.age,2.95,5.06)):0
    this.touch+=clamp(touch-this.touch,-dt*(this.startle?6:1.4),dt*1.4)
    if(tend && this.touch>.999 && this.age<2.95){
      this.roll=clamp(this.roll+this.shellSide*dt*.48,-.45,.45)
    }
    const watch=this.task==='watch'
    const aim=wrap(bearing-this.h)/rad
    if(watch){
      if(abs(aim)>22 && this.fold<.05)this.side=aim>0?1:-1
      this.goal=clamp(aim-79*this.side,-95,95)
    }
    this.blink-=dt
    if(this.blink<=0){this.lid=.196;this.blink=2.4+this.random()*6}
    this.lid=max(0,this.lid-dt)
    if(!this.scan && abs(this.goal-this.gaze)>3 && !this.rest){
      this.scan={from:this.gaze,to:this.gaze+clamp(this.goal-this.gaze,-57,57),k:0}
      if(this.random()<.86)this.lid=.196
    }
    if(this.scan){
      const u=++this.scan.k/39
      this.gaze=mix(this.scan.from,this.scan.to,ease(u))
      if(u>=1){this.scan=null;this.rest=31}
    }else if(this.rest)this.rest--
    this.follow('drowse',this.task==='doze'?1:0,.46)
    const away=this.index||this.step
    const up=this.cool>0||away
    const hide=alarm&&!up&&this.rise<.02&&this.touch<.03
    this.fold=clamp(this.fold+(hide?dt/.74:-dt/(this.startle?.16:this.escape?.24:up?.63:2.7)))
    const spring=this.startle&&up
    this.rise=clamp(this.rise+(spring?dt/.30:up&&!this.fold&&!this.touch?dt/(this.escape?.94:1.61):-dt/2.46))
    this.follow('warn',this.cool && this.rise>.73?1:0,.29)
    this.follow('cover',hide||this.task==='doze'?1:0,.36)
    if(this.rise===1 && !this.step){
      const rush=action==='rush'||action==='hurry'||this.escape>0
      if(!this.index && rush && this.ready && !this.out && this.free(this.home,this.h)){
        this.out=1;this.ready=false;this.escape=0
      }
      if(this.out===1 && (this.index===tread.length || this.index>=2 && !this.cool))this.out=-1
      if(this.out===-1 && !this.index)this.out=0
      if(this.out)this.stride(this.out===1)
    }
    if(this.step)this.travel()
    this.p=add(this.home,scale(forward(this.h),this.path))
    this.breath+=dt*(.54+.34*this.pressure+.82*this.rise)
    this.enter(this.step||this.index?this.out>0?'rush':'return':this.rise>.91?'threaten':
      this.rise>0?up?'rise':'settle':this.fold?'flat':this.task)
  }
  sample(){
    const b=this.bind,J=b.joint,t=this.time+this.phase,M={}
    const high=ease(this.rise),low=ease(this.fold),touch=this.touch
    const active=clamp(this.v/3),alert=this.warn
    const blend=n=>mm(axisAngle(b.swing[n],norm(b.swing[n])*high),b.start[n])
    const s=this.step,u=s?s.k/s.ticks:0
    const weight=s?(s.i?-.079:.079)*sin(PI*u):0
    const display=alert*(1-ease(this.path,0,.45))*(1-ease(active,0,.3))
    const airBeat=sin(this.breath)
    const beat=t*1.86+.62*sin(t*.88)+.27*sin(t*2.13)
    const load=display*(.085*sin(beat)+.024*sin(t*3.41))
    const check=display*ease(sin(beat),.02,.93)
    const fan=display*ease(sin(beat-.58)+.38*sin(beat*2.18),-.21,.87)
    const hip=lerp(b.root,[weight+load,this.path-.26*(1-ease(this.path,0,.72))+.146*check,
      1.48-.14*ease(this.path,.75,1.4)-.072*active+display*.012*airBeat-.143*check],high)
    const reach=this.feet.map((p,i)=>{
      const loose=ease(p[1],-.13,.88)
      const side=i?1:-1,yaw=-side*mix(i?7:9,4,loose)*rad
      const up=mix(i?22:23,63,high)*rad
      const ankle=add(p,vec(rot(0,yaw),[0,-.33*cos(up),.33*sin(up)]))
      const root=add(hip,[.115*side,0,-.09])
      const [x,y,z]=sub(root,ankle)
      const excess=z-Math.sqrt(max(0,1.119**2-x*x-y*y))
      hip[2]-=.5*(excess+Math.hypot(excess,.047*high))
      return {p,ankle,yaw,loose}
    })
    const lean=rot(-.19*active-.185*check,load*1.7,-load*1.18)
    M.pelvis=pivot(mm(lean,blend('pelvis')),J.pelvis,hip)
    const rotAt=(n,r)=>M[n]=pivot(r,J[n],point(M[b.parent[n]],J[n]))
    for(let i=1;i<=4;i++)rotAt('d'+i,mm(lean,blend('d'+i)))
    b.neck.forEach((n,i)=>{
      const nod=(i===8?-12*this.drowse+6*alert+1.62*sin(t*.95):0)+display*2.5*sin(t*2.44-i*.13)-6*check
      const pitch=mix(mix(mix(b.fold[i],b.high[i],high)+nod-8*active,b.flat[i],low),b.reach[i],touch)
      const yaw=mix(mix(this.gaze*share[i]/95*(1-.72*active),this.side*b.side[i],low),b.reach[9],touch)
      rotAt(n,mm(rot(pitch*rad,yaw*rad+load*1.8,display*.084*sin(t*2.04+i*.14)),transpose(b.basis[n])))
    })
    const gape=alert*(3+3*sin(6.8*t)+9*check)
    M.jaw=chain(M.head,pivot(rot(-gape*rad),J.jaw))
    for(let i=1;i<=6;i++)rotAt('t'+i,mm(rot(-.037*active+.045*check,.006*i*sin(t*.69-i*.21)-load*2),blend('t'+i)))
    const metrics=reach.map(({p,ankle,yaw,loose},i)=>{
      const side=i?1:-1,end=i?'.R':'.L'
      const a=point(M.pelvis,J['femur'+end])
      const [k,ratio]=knee(a,ankle,[side*mix(i?.42:.45,.26,high),1,mix(.1,.15,high)],.525,.66)
      for(const [n,start,finish] of [['femur',a,k],['tibia',k,ankle],['mt',ankle,p]])
        segment(M,b,n+end,start,frame(sub(finish,start),[1,0,0]))
      const R=rot(mix(12,-7,loose)*rad,yaw)
      segment(M,b,'foot'+end,p,R)
      segment(M,b,'toe'+end,add(p,vec(R,[0,.115,0])),mm(R,rot(-14*rad*(1-loose))))
      const open=.108*this.cover+(.29+.24*alert)*high+.09*active+
        .17*check+display*.058*sin(this.breath*1.47+side*.52)+side*load
      const spread=fan*(1+.16*side*this.side)
      const sweep=rot(.31*spread,-side*(open+.23*spread),-side*(open*.58+1.12*spread))
      for(const n of b.names.filter(n=>n.endsWith(end)).slice(5)){
        const r=n.startsWith('scap')?blend(n):mm(sweep,blend(n))
        rotAt(n,r)
      }
      return ratio
    })
    for(const n of ['belly','chest'])M[n]=M[b.parent[n]]
    for(const n of b.names)M[n]=chain([this.R,this.at([0,0,0])],M[n])
    const blink=ease(this.lid,0,.12)*(1-ease(this.lid,.145,.196))
    const air=.5-.5*cos(this.breath)
    const shape=[max(blink,this.sleepSide?0:this.drowse),max(blink,this.sleepSide?this.drowse:0),
      air*(1-.74*low),.17*air+.39*alert,low?0:.103+.046*sin(.77*t)+.41*alert,low]
    const tip=point(M.head,add(J.head,vec(b.basis.head,b.tip)))
    return this.pose(M,[0,1].map(i=>!s||s.i!==i),metrics,{shape,gape,tip:world(tip),
      egg:this.roll,flatness:low,rise:high,pressure:this.pressure,contact:touch})
  }
}
