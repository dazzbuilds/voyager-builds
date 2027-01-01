import {sub,scale,dot,cross,clamp,ease,wrap} from '../contact/space.mjs'
import {palette} from './palette.mjs'
export {joints} from './palette.mjs'

export const STRONG={upper:.331,lower:.285,shoulders:.425,length:.208,width:.099}
const dt=1/120,up=[0,1,0],{sin,cos,PI,abs,min,max,hypot}=Math
const forward=h=>[sin(h),0,-cos(h)],right=h=>[cos(h),0,sin(h)]
const offset=(p,d,x)=>[p[0]+x*d[0],p[1]+x*d[1],p[2]+x*d[2]]
const place=(p,a,x,b,y,lift)=>[p[0]+a[0]*x+b[0]*y,p[1]+a[1]*x+b[1]*y+lift,p[2]+a[2]*x+b[2]*y]
const norm=a=>Math.sqrt(dot(a,a))
const unit=a=>scale(a,1/(norm(a)||1))
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
const pulse=(x,a,b,c,d)=>ease(x,a,b)*(1-ease(x,c,d))
const reject=(v,n)=>offset(v,n,-dot(v,n))
function limb(a,b,pole,l,m,floor,out,previous){
  const d=sub(b,a),length=norm(d),r=clamp(length,abs(l-m)+.002,l+m-.0001)
  const u=length<1e-7?up:scale(d,1/length),v=reject(pole,u)
  const t=(l*l-m*m+r*r)/(2*r)
  const centre=offset(a,u,t),radius=Math.sqrt(max(0,l*l-t*t))
  let direction=unit(norm(v)<1e-5?reject(out,u):v)
  if(previous){
    // The bend pole loses its sign when the wrist swings through its axis.
    const last=reject(sub(previous,centre),u)
    if(dot(last,last)>.0016){
      const tangent=unit(last)
      direction=unit(lerp(tangent,direction,.27))
    }
  }
  let mid=offset(centre,direction,radius)
  if(mid[1]<floor&&abs(u[1])<.99999){
    const high=unit(reject(up,u)),side=cross(high,u)
    const k=clamp((floor-centre[1])/(radius*high[1]),-1,1)
    mid=offset(offset(centre,high,k*radius),side,Math.sign(dot(side,out)||1)*radius*Math.sqrt(1-k*k))
  }
  return [mid,offset(a,u,r)]
}
function closest(o,x,z){
  const dx=o.bx-o.ax,dz=o.bz-o.az
  const u=clamp(((x-o.ax)*dx+(z-o.az)*dz)/(dx*dx+dz*dz||1))
  return [o.ax+u*dx,(o.ay??o.r)*(1-u)+(o.by??o.ay??o.r)*u,o.az+u*dz]
}
const level=()=>({height:0,kind:'sand'})
function outsideBark(p,o,margin,f){
  const x=p[0]-o.x,z=p[2]-o.z,d=hypot(x,z),depth=o.r+margin-d
  if(depth<=0)return p
  return [p[0]+depth*(d?x/d:-f[0]),p[1],p[2]+depth*(d?z/d:-f[2])]
}
export class Person{
  constructor({seed=1,ground=level,motion=1,x=0,z=0,heading=0}={}){
    this.seed=seed>>>0
    this.ground=ground
    this.motion=clamp(motion)
    this.x=x;this.z=z;this.h=heading
    this.bank=this.tick=this.time=this.v=this.sway=this.turn=this.look=this.air=0
    this.hurt=this.fatigue=this.shock=this.kick=this.flare=this.breath=this.exhale=0
    this.timer=this.interval=this.impact=this.alert=this.guard=this.startle=0
    this.fear=this.flinch=this.urge=this.surge=this.brace=0
    this.labor=this.thump=0
    this.foothold=this.duck=0
    this.misstep=this.bruised=-100
    this.flutter=seed>>>0
    this.catchSide=1
    this.next=0;this.bad=1;this.events=[];this.broken=new Set()
    this.feet=[-1,1].map(side=>({side,down:true,at:this.sole(side,0),age:0,hold:.2}))
    this.state='stand'
    this.roll=0;this.eyeY=1.68+ground(x,z).height
    this.last=this.pose({})
  }
  random(){return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296}
  sole(side,lead){
    const x=this.x+sin(this.h)*lead+cos(this.h)*side*.095
    const z=this.z-cos(this.h)*lead+sin(this.h)*side*.095
    return [x,this.ground(x,z).height,z]
  }
  emit(event,details={}){this.events.push({event,time:this.time,...details})}
  drain(){return this.events.splice(0)}
  sample(){return this.last}
  advance(seconds,w={}){
    if(w.position){
      const [x,,z]=w.position
      if(!this.tick){
        this.x=x;this.z=z
        for(const a of this.feet)a.at=this.sole(a.side,0)
        this.eyeY=this.ground(x,z).height+1.68
      }else{this.x=x;this.z=z}
    }
    this.bank+=seconds*120
    while(this.bank>=1-1e-8){
      this.bank--
      this.time=++this.tick/120
      this.step(w)
      this.last=this.pose(w,this.bank<1-1e-8)
    }
    return this.last
  }
  plant(force,wet,landing=false){
    const a=this.feet[this.next],side=a.side,v=this.v
    const run=ease(v,1.5,3),pain=this.hurt*(side===this.bad?1:0)
    // A separate stream keeps balance reactions out of the fall and wet-foot draws.
    const rush=this.fall||landing?0:this.fear*run
    const noise=(this.flutter=(Math.imul(this.flutter,22695477)+1)>>>0)/4294967296
    a.at=this.sole(side,min(.355,.096*v))
    const g=this.ground(a.at[0],a.at[2])
    const loose=g.kind==='sand'
    const miss=rush>.28&&this.time-this.misstep>1.65&&this.guard<.1&&abs(this.look)<.1&&
      noise<rush*(loose?.24:.115)
    if(miss){
      this.catchSide=side;this.misstep=this.time
      this.sway+=side*.53*rush
    }
    this.surge=rush*(noise-.5)
    const period=min(this.accelerating?.34:1,(1+.09*this.fatigue-.115*pain+.065*(this.random()-.5))/
      ((1-run)*(.95+.72*min(v,2))+run*(2.35+.163*v)))
      *(miss?.66:1+.25*this.surge-.058*rush-.083*rush*pain)
    const hold=min(.76/max(.1,v),period*(1.18-.64*run-.08*pain))
    const slide=this.random()<wet*(.1+.21*run+.17*landing)
    const slip=slide||miss&&loose
    Object.assign(a,{age:0,hold,down:true,progress:0,slip:slide?.065+.11*this.random():slip?.079*rush:0})
    this.next^=1
    this.interval=period;this.timer=period
    this.impact=force*(1-.21*pain)
    this.emit('foot',{side,force:this.impact,slip,at:[...a.at],kind:g.kind})
    if(slip)this.sway+=side*.36
  }
  trip(cause){
    const side=this.look?Math.sign(this.look):this.random()<.5?-1:1
    const duration=.54+.1*this.random()+.035*this.hurt
    this.fall={feet:this.last.legs.map(a=>a.foot),start:this.time,duration,side,cause,recover:1.34+.39*this.random()+.36*this.fatigue,
      reach:.32+.073*this.random(),pins:[null,null]}
    this.bad=side;this.jump=null;this.state='trip'
    this.emit('trip',{side,cause})
  }
  resume(){
    const i=1-this.next,a=this.feet[i]
    a.from=this.last.legs[i].foot
    a.progress=0
    a.lift=this.time
    a.down=false
  }
  step(w){
    const {x,z,time}=this,g=this.ground(x,z)
    const wet=clamp(max(w.wetness??0,g.wetness??0,g.kind==='mud'?.6:0))
    const wish=clamp(w.speed??0,0,5),look=clamp(w.lookBack??0,-1,1)
    const hunter=w.hunter
    const danger=hunter?1-ease(hypot(hunter.x-x,hunter.z-z),5,34):0
    if(hunter?.footTime!=null&&hunter.footTime<=time&&hunter.footTime>time-.12&&hunter.footTime!==this.beat){
      this.beat=hunter.footTime;this.shock=danger
    }
    this.shock*=.926;this.impact*=.90;this.kick*=.958;this.flare*=.977;this.exhale*=.963
    this.fear+=(clamp(w.fear??0)-this.fear)*.064
    this.flinch+=(this.shock-this.flinch)*.165
    this.urge+=(this.surge-this.urge)*.098
    this.brace*=.933
    this.alert+=(danger-this.alert)*.09
    this.hurt=max(clamp(w.hurt??0),this.hurt-dt*.008)
    this.fatigue=clamp(this.fatigue+dt*(this.v>4.5?.15:this.v>3?.041:-.052))
    this.air=max(this.fatigue,clamp(w.breath??0))
    const gasp=this.hurt*(.34*sin(time*7.9)+.19*sin(time*4.6))
    this.breath+=dt*(.26+.14*this.v+.52*this.air+.27*this.hurt)*(1+.14*sin(time*3.1)+gasp)
    if(this.breath>=1){
      this.breath--
      this.emit('breath',{force:clamp(.22+.42*this.air+.22*this.hurt+.26*gasp)})
    }
    const error=wrap((w.heading??this.h)-this.h)
    this.turn+=(clamp(error*7,-4.2,4.2)-this.turn)*.12
    this.h+=dt*this.turn*(this.fall?.14:this.jump?.24:1)
    const f=forward(this.h),r=right(this.h)
    this.look+=clamp((look-this.look)*.062,-.019,.019)
    this.sway+=(.47*this.look+.08*this.turn-this.sway)*.039
    const grade=this.ground(x+.7*f[0],z+.7*f[2]).height-g.height
    let target=min(wish,5-.93*this.fatigue)*(1-.19*wet-.17*this.hurt-.12*abs(this.look)-clamp(grade,0,.43))
    const drive=this.fear*(1-ease(time-this.bruised,2,7))
    if(!this.fall)target*=1+.13*drive*this.hurt-.19*this.fear*pulse(time-this.misstep,0,.055,.11,.35)
    if(wish>3&&this.v<.2&&!this.fall)this.flare=1
    this.startle+=(this.flare-this.startle)*.084
    let takeIn=Infinity
    if(!this.jump&&!this.fall){
      let nearest=Infinity,log,top=0
      for(const o of w.logs??[]){
        const p=closest(o,x,z),dx=p[0]-x,dz=p[2]-z
        const along=dx*f[0]+dz*f[2]
        if(along<=0||along>3||abs(dx*r[0]+dz*r[2])>.38+o.r+along*.75)continue
        const t=clamp(along+(dx*r[0]+dz*r[2])**2/along,0,4)
        const q=closest(o,x+t*f[0],z+t*f[2])
        if(hypot(q[0]-x-t*f[0],q[2]-z-t*f[2])>o.r+.22||t>=nearest)continue
        top=o.height??q[1]+o.r-this.ground(q[0],q[2]).height
        nearest=t;log=o
      }
      const blind=abs(this.look)>.47
      const vault=top>=.6&&top<=.900001
      let span=vault?max(.68,2*(log.r+.57)/max(this.v,1.45)):.48+.25*clamp(top)+.043*this.hurt
      const launch=max(.45,this.v*span*(vault?.52:.49))
      if(log&&top>.045){
        const support=this.feet[1-this.next].down?this.feet[1-this.next]:this.feet[this.next]
        // Use the last supported tick rather than wait for the next foot inside the log.
        const leaving=vault&&support.down&&nearest<=launch+.11*this.v&&
          (support.age+dt>=support.hold||(x-support.at[0])*f[0]+(z-support.at[2])*f[2]+this.v*dt>.36)
        if(!blind&&(top>.900001||this.v<1.45&&nearest<.6)){
          target=min(target,max(0,(nearest-log.r-.31)*3))
        }else if(this.v>1.45&&blind&&nearest<.46+log.r)this.trip('wood')
        else if(this.v>1.45&&!blind&&(nearest<=launch||leaving)&&support.down){
          if(leaving)span=max(span,nearest/this.v/.52)
          this.jump={feet:this.last.legs.map(a=>a.foot),start:time,span,top,v:this.v}
          if(vault){
            const side=this.hurt>.1?-this.bad:support.side
            const pin=closest(log,x+nearest*f[0]+side*.36*r[0],z+nearest*f[2]+side*.36*r[2])
            pin[1]=log.height==null?pin[1]+log.r:this.ground(pin[0],pin[2]).height+top
            pin[1]+=.028
            Object.assign(this.jump,{pin,side,centre:nearest/this.v})
          }
          this.emit('takeoff',{side:support.side,at:[...support.at],id:log.id})
        }else if(!blind&&this.v>1.45)takeIn=(nearest-launch)/this.v
        this.guard+=((!blind&&nearest<launch+.7?1:0)-this.guard)*.12
      }else this.guard*=.9
      if(!this.fall&&!this.jump&&this.v>2.25&&
          (w.trip&&!this.tripped||blind&&grade>.12||blind&&g.kind==='root'||wet>.77&&this.feet.some(a=>a.slip&&a.age<dt)&&abs(this.turn)>1))
        this.trip(w.trip?'trip':wet>.77?'slip':'root')
    }
    this.tripped=!!w.trip
    if(this.jump){
      target=this.jump.v
      if(time-this.jump.start>=this.jump.span){
        const j=this.jump
        this.jump=null;this.kick=1;this.resume()
        this.emit('landing',{force:1+j.top*.72,side:this.feet[this.next].side})
        this.plant(1+j.top*.72,wet,true)
        this.v*=.81
      }
    }
    if(this.fall){
      const a=this.fall,u=time-a.start,t=u-a.duration
      target=this.v*(1-ease(u,0,a.duration))+min(.65,wish)*ease(t,0,.55)+max(0,target-.65)*ease(t,.55,a.recover)
      if(t>=0&&!a.hit){
        this.bruised=time
        a.hit=true;this.hurt=max(this.hurt,.53+.29*this.random())
        this.emit('body',{side:a.side,force:1.4+wet*.23,at:[x,g.height,z]})
        this.emit('breath',{force:1});this.emit('pain',{side:a.side,force:this.hurt})
        this.exhale=1;this.breath=0
      }
      if(!a.push&&t>=a.recover*.39){
        a.push=true
        this.next=a.side>0?1:0
        this.resume();this.timer=0
      }
      if(t>=a.recover){this.fall=null;this.flare=.47}
    }
    this.v+=clamp(target-this.v,-dt*(this.fall?14:6.7),dt*(4.65+.95*this.alert)*(1-.33*this.fatigue))
    this.accelerating=target>this.v+.3
    this.x+=dt*(f[0]*this.v+r[0]*this.sway*min(this.v,1))
    this.z+=dt*(f[2]*this.v+r[2]*this.sway*min(this.v,1))
    for(const o of w.stems??[]){
      if(abs(o.z-this.z)>o.r+.8||abs(o.x-this.x)>o.r+.8)continue
      const dx=this.x-o.x,dz=this.z-o.z,d=hypot(dx,dz),gap=d-o.r-.24
      const along=-dx*f[0]-dz*f[2],across=-dx*r[0]-dz*r[2]
      if(this.fear>.1&&!this.jump&&!this.fall&&this.v>1.6&&along>.12&&along<.69&&
          abs(across)>o.r+.12&&abs(across)<o.r+.36&&this.stem!==o&&this.brace<.05){
        this.stem=o;this.brace=1;this.pushSide=Math.sign(across)
        this.sway-=this.pushSide*.86*this.fear
        this.v*=1-.105*this.fear
      }
      if(gap<0){
        this.x-=gap*(d?dx/d:-f[0]);this.z-=gap*(d?dz/d:-f[2])
        if(!this.fall&&this.v>2.8&&abs(this.look)>.25)this.trip('stem')
        this.v*=.7
      }
    }
    this.speed=hypot(this.x-x,this.z-z)/dt
    this.labor+=(this.air*(1-ease(this.v,1.95,3.8))-this.labor)*.044
    this.state=this.fall?(time-this.fall.start<this.fall.duration?'trip':'scramble'):
      this.jump?'air':this.v<.06?'stand':this.v>2?'run':'walk'
    this.timer-=dt
    for(const a of this.feet){
      a.age+=dt
      if(this.jump||this.fall&&!this.fall.push){
        if(a.down){a.from=a.at;a.lift=time}
        a.down=false;continue
      }
      if(a.down&&a.slip&&a.age<.115){
        a.at=offset(a.at,f,a.slip*dt/.115)
        a.at[1]=this.ground(a.at[0],a.at[2]).height
      }
      const behind=(this.x-a.at[0])*f[0]+(this.z-a.at[2])*f[2]
      if(a.down&&(a.age>=a.hold||behind>.36)&&this.v>.08){a.down=false;a.from=a.at;a.lift=time}
    }
    if(!this.jump&&(!this.fall||this.fall.push)&&this.timer<=0&&(this.v>.08||!this.feet[this.next].down)){
      this.plant(.31+.16*this.v+.28*abs(grade)+this.random()*.1,wet)
      if(takeIn>.17&&takeIn<this.interval+.11)this.timer=this.interval=max(.16,takeIn-.06)
    }
    if(!this.brush)for(const twig of w.twigs??[]){
      if(this.broken.has(twig.id)||this.fall||this.v<.2)continue
      if(abs(twig.position[2]-z)>3||abs(twig.position[0]-x)>3)continue
      const d=sub(twig.position,[x,g.height+1.48,z]),ahead=dot(d,f),lateral=dot(d,r)
      if(abs(lateral)<.54&&abs(d[1])<.44&&ahead>.1&&ahead<.58+.34*this.v){
        this.brush={twig,side:Math.sign(lateral)||1,start:time}
        break
      }
    }
    if(this.brush){
      const a=this.brush,p=a.twig.position
      const ahead=(p[0]-this.x)*f[0]+(p[2]-this.z)*f[2]
      if(this.fall||time-a.start>1.4||a.hit&&time-a.hit>.24||!a.hit&&ahead<-.08)this.brush=null
      else a.lift=a.hit?1-ease(time-a.hit,.026,.216):ease(ahead,.52+.26*this.v,.49)
    }
  }
  pose(w,visible=true){
    const {x,z,h,time,v,fall,jump}=this,f=forward(h),r=right(h)
    const ground=this.ground(x,z).height,run=ease(v,1.35,3.15)
    const phase=clamp(1-this.timer/(this.interval||1)),sign=this.next?1:-1
    const swing=sign*cos(phase*PI)*ease(v,0,.75)*(1-ease(-this.timer,0,.22))
    const wave=sin(2*PI*this.breath),limp=this.hurt*this.bad
    const t=fall?time-fall.start-fall.duration:-10,u=fall?t/fall.recover:0
    const flat=fall?ease(t,-fall.duration,.01)*(1-ease(u,.22,.94)):0
    const down=fall?ease(t,-fall.duration,.02)*(1-ease(u,.03,.42)):0
    if(fall&&!fall.wall&&t<0){
      // Test the path of the forehead, not just the feet that started the trip.
      const reach=.64+min(.89,v*(t+fall.duration<.15?.2:.08))
      let nearest=Infinity
      for(const o of w.stems??[]){
        const dx=o.x-x,dz=o.z-z,along=dx*f[0]+dz*f[2],across=dx*r[0]+dz*r[2]
        if(along<0||along>reach+o.r+.19||abs(across)>o.r+.18||along-o.r>=nearest)continue
        nearest=along-o.r
        fall.wall={stem:o,side:Math.sign(across)||fall.side}
      }
      if(!fall.wall){
        const g=this.ground(x+reach*f[0],z+reach*f[2])
        if(fall.cause==='stem'||g.kind==='root'||g.height>ground+.25)
          fall.wall={side:fall.side}
      }
    }
    const wall=fall?.wall
    const brace=wall?pulse(t,-fall.duration,-.365,-.324,-.165):0
    const turnAway=wall?wall.side*pulse(t,-fall.duration,-.17,.19,.71):0
    const head=w.hunter?.head
    const caught=head&&w.hunter.caughtFor>=0&&!jump&&(!fall||u>.78)?w.hunter.caughtFor:-1
    const focus=ease(caught,0,.235),flinch=ease(caught,.07,.39),give=ease(caught,.16,.52)
    const glance=ease(abs(this.look),.18,.65)*(fall?1-ease(t,-fall.duration+(wall?.22:0),-fall.duration+(wall?.37:.18))+ease(u,.66,.81):1)*(1-focus)
    const air=jump?clamp((time-jump.start)/jump.span):0,arc=4*air*(1-air)
    const vault=jump?.pin,over=vault?time-jump.start-jump.centre:0
    const fold=vault?pulse(air,0,.28,.56,.99):0
    const brushLift=this.brush?.lift??0
    this.duck+=((this.brush?.side??0)*brushLift-this.duck)*.21
    const check=jump&&!vault?pulse(air,0,.49,.56,1):0
    this.foothold+=(check-this.foothold)*.17
    const lift=vault?arc*(jump.top-.51):jump?arc*1.226*jump.span**2:0
    const fear=this.fear*ease(v,.25,1.9)*(1-ease(abs(this.look),.05,.6))*
      (fall?1-ease(t,-fall.duration,-fall.duration+.16)+ease(u,.86,1):1)*(1-.92*arc)
    const heavy=this.labor
    const stumble=pulse(time-this.misstep,0,.097,.14,.48)
    const push=this.brace*(1-this.brace)*4
    const recoil=fear*(this.catchSide*stumble-(this.pushSide??0)*push*(1-ease(this.brace,.23,.58)))
    const jolt=fear*this.flinch
    const land=this.kick*(1-this.kick)*4
    const stride=ease(v,.02,1)*(.023+.032*run)*cos(2*PI*(phase-.33))
    const sway=.034*swing+.028*this.sway+.026*limp+.057*recoil+.025*fear*swing
    const hip=offset([x,ground+.945-stride-.082*run-.11*land-.08*this.guard+lift,z],r,sway)
    hip[1]-=fear*(.09*stumble+.085*heavy+.036*this.hurt*ease(swing*this.bad,-.5,.9))
    if(vault)hip[1]+=(ground+jump.top+.305-hip[1])*fold
    hip[1]+=flat*(ground+.36-hip[1])-.19*down
    hip[1]-=.23*give
    const legs=this.feet.map((a,i)=>{
      const side=a.side
      let sole=a.at
      if(!a.down){
        const elapsed=time-(a.lift??time)
        const remaining=max(0,this.timer)+(i===this.next?0:this.interval)
        const q=a.progress=(a.progress??0)+(1-(a.progress??0))*dt/(dt+remaining)
        const b=a.from??a.at
        if(jump){
          const dir=side*sign
          const lead=vault&&dir>0?min(.355,.096*v*.81):.355
          sole=lerp(jump.feet[i],this.sole(side,lead*dir),ease(air,0,.38))
          sole[1]+=lift+arc*(.22+max(0,jump.top-.32))*(1-.14*dir)+.19*ease(air,.66,.96)*(dir<0)
          if(vault){
            const tuck=pulse(air,.01,.32,.69,.99)
            const pass=this.sole(side,-.29+.59*ease(air,.32,.67)+dir*.104)
            pass[1]=ground+jump.top+.108+.046*dir
            sole=lerp(sole,offset(pass,r,-jump.side*.235),tuck)
          }
        }else if(fall&&!fall.push){
          const first=side===fall.side
          const foot=this.sole(side,first?-.5+.56*ease(u,.15,.39):-.81+.38*ease(u,.22,.39))
          foot[1]+=.086*pulse(u,first?.15:.22,.31,.32,.39)
          sole=lerp(fall.feet[i],foot,ease(t,-fall.duration,-.06))
        }else{
          const carry=this.sole(side,-.42+.42*ease(q,.22,.84))
          const trail=lerp(b,carry,ease(elapsed,0,.19))
          sole=lerp(trail,this.sole(side,min(.355,v*.096)),ease(q,.22,1))
          sole[1]+=sin(PI*q)*(.09+.22*run)
        }
      }
      const ankle=offset(sole,up,.1)
      if(a.down){
        const d=hypot(hip[0]+r[0]*side*.095-ankle[0],hip[2]+r[2]*side*.095-ankle[2])
        hip[1]=min(hip[1],ankle[1]+Math.sqrt(max(.12,.876**2-d*d)))
      }
      return {side,ankle,down:a.down}
    })
    for(const a of legs){
      a.hip=offset(hip,r,a.side*.095)
      const pole=offset(offset(f,r,a.side*(.08+flat*.7)-(jump?.side??0)*fold*1.42),up,-flat+.89*fold)
      ;[a.knee,a.ankle]=limb(a.hip,a.ankle,pole,.44,.44,ground+.068,scale(r,a.side))
      a.foot=offset(a.ankle,up,-.1)
      a.toe=offset(offset(a.foot,f,.177),up,.019)
    }
    const panic=this.startle,look=this.look,guard=this.guard
    const heave=fear*(.22+.32*heavy+.13*this.urge+.19*stumble+.07*wave+.08*swing*limp+.09*panic)+.27*jolt
    const bend=(.18*run+.24*panic+.15*land+.11*this.air+.05*guard+heave)*(1-fold)+1.33*fold
    const chest=offset(offset(hip,f,.49*sin(bend)*(1-flat)+.48*flat),up,.49*cos(bend)*(1-flat)+.077*flat)
    const threat=focus?Math.atan2(head[0]-x,z-head[2]):h
    if(flinch){
      const away=forward(threat)
      const tilt=.51*flinch
      const back=offset([hip[0],hip[1]+.49*cos(tilt),hip[2]],away,-.49*sin(tilt))
      for(let k=0;k<3;k++)chest[k]+=(back[k]-chest[k])*flinch
    }
    if(wall?.stem){
      const o=wall.stem,dx=chest[0]-o.x,dz=chest[2]-o.z
      const gap=o.r+.31-hypot(dx,dz)
      if(gap>0){
        chest[0]-=gap*f[0];chest[2]-=gap*f[2]
      }
    }
    if(this.stem&&push>.01&&fear){
      const side=this.pushSide
      const d=sub([this.stem.x,0,this.stem.z],chest)
      const lean=clamp(side*dot(d,r)-this.stem.r-.29,-.08,.09)*side*push*fear
      chest[0]+=lean*r[0];chest[2]+=lean*r[2]
    }
    let yaw=h+.47*look+.14*swing+.14*limp+.12*this.turn+fear*(.16*swing+.19*this.urge)+.3*recoil
    if(focus)yaw+=wrap(threat-yaw)*ease(caught,.015,.39)
    const lateral=right(yaw)
    const sag=fear*(.032+.126*heavy+.035*stumble+.02*wave)+.058*jolt
    const bodyEye=offset(offset(chest,f,.067+.084*flat+.86*sag),up,.245-.136*flat-sag)
    const motion=clamp(w.motion??this.motion)
    const ideal=ground+1.68-.108*run-.068*this.air+lift-.11*land-.055*guard-.19*fold-.21*heavy*fear
    this.eyeY+=((ideal+(bodyEye[1]-ideal)*motion*.69)*(1-flat)+bodyEye[1]*flat-this.eyeY)*(fall?.23:.15)
    const eye=offset(bodyEye,r,-sway*(1-.51*motion))
    if(glance){
      const round=offset(scale(r,.119*Math.sign(look)),f,-.135)
      eye[0]+=round[0]*glance;eye[2]+=round[2]*glance
    }
    if(wall){
      const avoid=offset(scale(r,-.105*turnAway*(1-glance)),f,-.095*abs(turnAway))
      eye[0]+=avoid[0];eye[2]+=avoid[2]
    }
    this.thump+=(this.impact-this.thump)*.3
    eye[1]=this.eyeY+motion*(.011*wave-.021*(this.impact+fear*(this.thump-this.impact))-.012*this.shock-.026*this.exhale)
    const hunter=w.hunter
    const back=hunter?clamp(abs(wrap(Math.atan2(hunter.x-x,z-hunter.z)-h)),1.55,2.64):2.52
    let eyaw=h+look*back*(1-.78*flat)+motion*(.018*swing+.018*this.shock-.23*this.duck)-.85*turnAway
    let pitch=(w.pitch??-.105)-.12*run-.62*flat-.24*down-.19*guard+.17*arc-.72*fold-motion*(.046*recoil+.61*sag)+
      (fall?-.27*pulse(t,-fall.duration,-.14,-.07,.23):0)+
      motion*(.031*stride*14-.043*this.impact-.065*panic+.017*wave-.074*land+.12*abs(look)
        -.19*abs(this.duck)-(w.pitch==null?.61*this.foothold:0))
    if(wall)pitch+=.55*abs(turnAway)
    if(focus){
      const dx=head[0]-eye[0],dz=head[2]-eye[2],range=hypot(dx,dz)
      const aim=Math.atan2(head[1]-eye[1],range)
      const bearing=range>.12?Math.atan2(dx,-dz):this.last.yaw
      const desired=eyaw+wrap(bearing-eyaw)*focus
      eyaw=this.last.yaw+clamp(wrap(desired-this.last.yaw),-.103,.103)
      pitch=this.last.pitch+clamp(pitch+(clamp(aim-.045,-1.3,1.48)-pitch)*focus-this.last.pitch,-.074,.074)
    }
    this.roll+=((-.023*swing-.081*look-.055*this.sway+.036*limp+(fall?.32*fall.side*down:0)+.16*turnAway) -this.roll)*.13
    const roll=motion*this.roll
    const hands=[],offsets=[]
    for(let i=0;i<2;i++){
      const side=i?1:-1,out=scale(lateral,side)
      const s=offset(chest,out,.2125)
      const shield=this.brush?.side===side?brushLift:0
      s[1]+=.082*shield
      s[1]+=.022*side*swing-.038*side*limp
      s[1]+=.09*jolt+.066*side*recoil+.07*side*(jump?.side??0)*-fold
      if(side*look>0)s[1]-=.095*glance
      const drive=side*swing,front=ease(drive,-.7,1)
      const effort=run*(1-.38*this.air)*(1-(this.bad===side?.36*this.hurt:0))
      let wrist=place(s,f,.06+effort*(.075+.305*drive),out,.068,
        -.584+.21*run+.31*front*effort+.052*wave*run)
      const spread=clamp(.79*arc+.67*guard+.53*abs(look)+.76*panic+.54*land)
      if(spread)wrist=lerp(wrist,place(s,out,.34,f,.23+.18*drive,-.12+.22*side*look+.19*panic),spread)
      if(fear){
        const lost=clamp(stumble+push+this.flinch+abs(this.urge)*1.4)*(1-.78*heavy)
        const reach=drive*(1-lost)*(1-.59*heavy)+lost*sin(4.8*time+side*.84)
        const guardArm=side===this.bad?this.hurt:0
        const throwTo=place(s,f,.08+(.43-.17*guardArm)*reach,out,
          .064+.31*lost-.11*front,-.27+.32*reach+.15*lost-.21*heavy+.096*guardArm)
        wrist=lerp(wrist,throwTo,fear*(1-.64*spread))
        if(this.pushSide===side&&push>.02){
          const stem=this.stem
          wrist=lerp(wrist,[stem.x-out[0]*(stem.r+.035),s[1]-.11,stem.z-out[2]*(stem.r+.035)],push*fear)
        }
      }
      let normal=out,axis=offset(f,up,-.57+front*run),load=0,held=null,brush
      if(!fall&&!vault){
        const pump=ease(v,.85,2.65)
        const carry=place(s,f,.02+.27*drive+.032*wave,out,.067+.06*abs(this.urge),
          -.42+.125*front+.034*wave)
        wrist=lerp(wrist,carry,pump*(.79-.22*ease(v,3.2,4.8))*(1-.7*push))
        const balance=clamp(.54*guard+.39*land+arc)
        if(balance){
          const leading=side===sign
          const wide=place(s,out,leading?.245:.46,f,leading?.435-.625*ease(air,.22,.84):-.24+.27*air,
            leading?-.22+.23*arc:-.33+.22*arc)
          wrist=lerp(wrist,wide,balance)
        }
        normal=offset(out,up,.33+.76*balance)
        axis=offset(f,up,-.48+.41*front-.27*balance)
      }
      const a=this.brush
      if(a&&side===a.side&&!fall&&!vault){
        const sweep=a.hit?ease(time-a.hit,0,.15):0
        const target=place(s,f,.08-.18*sweep,out,.28+.14*sweep,clamp(a.twig.position[1]-s[1],.075,.29))
        wrist=lerp(wrist,target,shield)
        axis=lerp(axis,offset(out,up,.21),shield)
        normal=lerp(normal,offset(up,f,-.68),shield)
        brush='forearm'
        offsets.push({id:a.twig.id,shift:offset(scale(out,.33*sweep),f,.23*sweep)})
      }
      if(vault&&side===jump.side){
        const reach=pulse(air,0,.225,.53,.88)
        const distance=norm(sub(vault,s))
        wrist=lerp(wrist,vault,reach)
        axis=lerp(axis,f,reach);normal=lerp(normal,up,reach)
        if(over<.03&&reach===1&&distance<.614&&norm(sub(vault,this.last.hands[i].wrist))<.072){
          held='wood';load=1
        }
      }
      if(fall){
        const first=side===fall.side
        const contact=first?-.126:-.076
        const weight=ease(t,-fall.duration+.03,contact)*(1-ease(u,first?.41:.5,.83))
        const second=first&&u>.15
        const key=second?2:i
        let q=fall.pins[key]
        if(!q){
          q=offset(offset(s,f,second?.35:fall.reach),out,.036)
          if(wall?.stem){
            q=outsideBark(offset(q,out,.12),wall.stem,.095,f)
          }
          q[1]=this.ground(q[0],q[2]).height+.026
          if(t>=contact&&(!second||u>.25)&&norm(sub(q,s))<.61){
            fall.pins[key]=q
            this.emit('hand',{side,force:second?.46:first?1:.82,at:[...q]})
          }
        }
        if(second&&u<.25&&fall.pins[i]){
          q=lerp(fall.pins[i],q,ease(u,.15,.25))
          q[1]+=.082*sin(PI*(u-.15)/.1)
        }
        wrist=lerp(wrist,q,weight)
        if(weight===1&&fall.pins[key]&&norm(sub(q,s))<.615){held='ground';load=1}
        axis=lerp(axis,offset(f,out,-.16),weight)
        normal=lerp(normal,up,weight)
        if(wall?.stem)axis=offset(axis,out,.94*weight)
      }
      if(brace&&!held){
        const near=side===wall.side
        const cover=place(s,f,near?.32:.38,out,near?-.15:.08,(near?.23:.095)-.34*glance)
        wrist=lerp(wrist,cover,brace)
        normal=lerp(normal,scale(f,-1),brace)
        axis=lerp(axis,offset(up,out,near?-.6:.25),brace)
        if(t>=-.315)brush='brace'
      }
      const raise=ease(caught,side<0?.17:.225,side<0?.43:.5)
      if(raise&&!held){
        const toward=forward(threat)
        wrist=lerp(wrist,place(s,toward,.34,out,side<0?.07:.14,side<0?.418:.35),raise)
        normal=lerp(normal,scale(toward,-1),raise)
        axis=lerp(axis,offset(up,out,-.39),raise)
      }
      if(wall?.stem&&!held)wrist=outsideBark(wrist,wall.stem,.067,f)
      const old=this.last?.hands[i]
      if(old&&!held){
        if(fear&&!fall&&!jump){
          const near=1-ease(norm(sub(old.wrist,s)),.1,.27)
          if(near)wrist=offset(wrist,out,.34*near*fear)
        }
        const d=sub(wrist,old.wrist),limit=dt*(fall?7.4:vault&&side===jump.side?8.5:5.8)
        const length=norm(d)
        if(length>limit)wrist=offset(old.wrist,scale(d,1/length),limit)
      }
      let pole=offset(offset(out,f,-.94),up,-.96+flat*1.29-(wall?glance:0))
      if(wall?.stem&&!held)wrist=outsideBark(wrist,wall.stem,.067,f)
      if(shield)pole=lerp(pole,offset(offset(f,out,-.42),up,.55),shield)
      const [elbow,end]=limb(s,wrist,pole,.331,.285,ground+.055,out,
        !fall?old?.elbow:null)
      if(brush==='forearm'&&!a.hit&&shield>.25){
        const p=a.twig.position,d=sub(end,elbow)
        const near=offset(elbow,d,clamp(dot(sub(p,elbow),d)/dot(d,d)))
        if(norm(sub(p,near))<.175||norm(sub(p,s))<.215){
          a.hit=time;this.broken.add(a.twig.id)
          this.emit('twig',{id:a.twig.id,side,force:v*.24,at:p})
        }
      }
      if(!visible){
        hands.push({wrist:end,elbow})
        continue
      }
      normal=unit(normal)
      axis=unit(reject(axis,normal))
      const grip=(.35+.41*run+.08*sin(5*time+side))*(1-.92*flat)*(fall||vault?1:1-.39*arc-.2*shield)*(1-load)*(1-.72*raise)
      const frame={w:end,f:axis,n:normal}
      const hand={side,shoulder:s,elbow,wrist:end,held,kind:held==='wood'?'wood':held?this.ground(end[0],end[2]).kind:null,load,brush}
      Object.assign(hand,palette({frame,side,load,grip},STRONG))
      hands.push(hand)
    }
    if(!visible)return {legs,hands,yaw:eyaw,pitch}
    return {time,state:this.state,position:[x,ground,z],heading:h,speed:this.speed??0,eye,yaw:eyaw,pitch,roll,
      look:[sin(eyaw)*cos(pitch),sin(pitch),-cos(eyaw)*cos(pitch)],hip,chest,legs,hands,offsets,
      hurt:this.hurt,breath:this.air}
  }
}
