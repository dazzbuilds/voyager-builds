const {sin,cos,atan2,hypot,min,max,abs,PI}=Math
const dt=1/120, tau=2*PI
const clamp=(x,l=0,h=1)=>max(l,min(h,x))
function ease(x){x=clamp(x);return x*x*(3-2*x)}
const wrap=a=>atan2(sin(a),cos(a))
const angle=(x,z)=>atan2(-x,-z)
const same=(a,b)=>a&&b&&a.x===b.x&&a.z===b.z&&a.y===b.y
const still={action:'sit'}
export const shoreStride=20,forestStride=28

// A support's y is its unloaded crown. Tick once per bird for independent flexible twigs.
export class Twig {
  constructor(x,y,z,sag=.028){
    this.x=x;this.y=y;this.z=z;this.sag=sag;this.dy=0;this.v=0
  }
  tick(load){
    this.v+=dt*(-390*(this.dy+load*this.sag)-6.4*this.v)
    this.dy+=this.v*dt
  }
}

export class Bird {
  constructor({at,yaw=0,forest=false,ribbon=false,size=1,seed=1}){
    this.forest=forest;this.size=size;this.ribbon=+ribbon
    this.row=new Float32Array(forest?forestStride:shoreStride)
    this.seed=seed;this.clock=0;this.bank=0;this.time=0;this.yaw=yaw
    this.home=at;this.branch=at instanceof Twig?at:null
    if(this.branch)this.branch.dy=-at.sag
    this.x=at.x;this.y=at.y+(at.dy||0);this.z=at.z
    this.phase=this.pitch=this.roll=this.vx=this.vy=this.vz=this.speed=0
    this.look=this.targetLook=this.preen=this.brake=0
    this.hz=forest?5.9+.16*sin(seed*17):8.88+.39*sin(seed*17)
    this.released=[]
    this.next=.62+.75*abs(sin(seed*3));this.glance=0
    this.state='sit';this.action='sit';this.wish=still;this.events=[]
    this.goal=null;this.arrive=false;this.alarm=false;this.hopping=false;this.afterHop=null
    this.draw()
  }
  drain(){return this.events.splice(0)}
  event(type){
    this.events.push({type,time:this.clock,x:this.x,y:this.y,z:this.z,alarm:this.alarm})
  }
  sample(){return this.row}
  advance(seconds,w=this.wish){
    this.wish=w
    this.bank+=seconds
    while(this.bank+1e-10>=dt){this.bank-=dt;this.tick(w)}
    return this.draw()
  }
  tick(w){
    this.time+=dt;this.clock+=dt
    if(this.afterHop&&this.state==='settle'){
      if(this.time>=.064){w=this.afterHop;this.afterHop=null;this.action='hop'}
      else w=still
    }
    const a=w.do??w.action??'sit',to=w.to
    const changed=a!==this.action||!!to&&!same(to,this.lastTo)
    this.action=a;this.lastTo=to
    const fly=a==='take off'||a==='fly to'||a==='land'||a==='startle'
    const grounded=this.state==='sit'||this.state==='settle'
    if(grounded&&changed&&(fly||a==='hop')&&!(a==='land'&&(!to||same(to,this.home)))){
      this.state='load';this.time=0;this.pitch=this.roll=0
      this.hopping=a==='hop';this.alarm=a==='startle'
      this.push=this.hopping?.108:this.forest?(this.alarm?.216:.348):this.alarm?.116:.224
      this.departYaw=to?angle(to.x-this.x,to.z-this.z):w.heading??this.yaw
      this.goal=to
      this.arrive=this.hopping||a==='land'||(w.land??(a==='fly to'))
      this.event('load')
    }else if(changed&&fly&&!grounded&&this.hopping){
      // Finish the ballistic step. A long escape must not inherit its 220 ms duration.
      this.afterHop=w
    }else if(changed&&fly&&!grounded){
      if(a==='startle')this.alarm=true
      if(to){
        this.goal=to;this.arrive=w.land??(a==='land'||a==='fly to')
        if(this.state==='air')this.route()
        else this.departYaw=angle(to.x-this.x,to.z-this.z)
      }else if(a==='startle'||a==='take off'){
        this.goal=null;this.arrive=false
      }
    }
    const load=this.state==='load',sit=this.state==='sit'
    const t=this.time
    for(let i=this.released.length-1;i>=0;i--){
      const twig=this.released[i]
      twig.tick(0)
      if(abs(twig.v)<.001&&abs(twig.dy)<.0001){
        twig.dy=twig.v=0;this.released.splice(i,1)
      }
    }
    if(this.branch){
      const force=load?1+1.62*sin(PI*ease(t/this.push))**2:
        this.state==='air'?0:this.state==='settle'?1+2.2*(1-ease(t/.12)):1
      this.branch.tick(force)
      if(this.state==='air'&&abs(this.branch.v)<.0001&&abs(this.branch.dy)<.00001)this.branch=null
    }
    if(this.state!=='air')this.y=this.home.y+(this.home.dy||0)
    if(sit){
      if(this.clock>=this.next){
        this.glance=1.11*sin(this.seed*3.2+this.clock*4.95)
        this.next=this.clock+(this.forest?1.1+3.15*abs(cos(this.clock*4+this.seed)):.38+1.68*abs(cos(this.clock*4+this.seed)))
      }
      this.targetLook=a==='look'?clamp(w.look?wrap(angle(w.look.x-this.x,w.look.z-this.z)-this.yaw):w.turn??.8,-1.47,1.47):
        a==='preen'?1.94+.2*sin(13*t):this.glance
    }else this.targetLook=0
    this.look+=clamp(this.targetLook-this.look,-dt*18,dt*18)
    this.preen+=clamp(+(sit&&a==='preen')-this.preen,-dt*6,dt*4)
    if(load){
      this.yaw+=clamp(wrap(this.departYaw-this.yaw),-dt*6,dt*6)
      if(t>=this.push){
        this.state='air';this.time=this.air=0;this.phase=0
        const speed=this.forest?(this.alarm?3.2:2.22):this.alarm?2.55:1.62
        this.vx=-sin(this.yaw)*speed;this.vz=-cos(this.yaw)*speed
        this.vy=(this.forest?(this.alarm?2.8:2.16):this.alarm?2.35:1.72)+clamp(this.branch?.v??0,-.35,.35)
        this.event('off')
        if(this.hopping&&!this.goal)this.goal={x:this.x-.18*sin(this.yaw),y:this.home.y,z:this.z-.18*cos(this.yaw)}
        if(this.goal)this.route()
      }
    }else if(this.state==='air'){
      this.air+=dt
      if(this.air>(this.forest?.066:.033))this.phase+=tau*this.hz*dt*(1+.09*(1-ease(this.air/.31))+.044*sin(this.air*4.8+this.seed))
      if(this.goal)this.track()
      else{
        const h=w.heading??this.yaw,s=clamp(w.speed??6,2,12)
        this.vx+=clamp(-sin(h)*s-this.vx,-.115,.115)
        this.vz+=clamp(-cos(h)*s-this.vz,-.115,.115)
        this.vy+=clamp((w.climb??0)-this.vy,-.065,.065)
        this.x+=dt*this.vx;this.y+=dt*this.vy;this.z+=dt*this.vz
        this.brake=0
      }
      if(this.state==='air'){
        this.speed=hypot(this.vx,this.vz)
        const delta=this.speed>.25?wrap(angle(this.vx,this.vz)-this.yaw):0
        this.yaw+=clamp(delta,-dt*6,dt*6)
        this.roll+=.17*(-clamp(delta*2.6,-.91,.91)*(1-this.brake)-this.roll)
        this.pitch+=.19*((.54*atan2(this.vy,max(1,this.speed))+.20*(1-ease(this.air/.29)))*(1-this.brake)+.58*this.brake-this.pitch)
      }
    }else if(this.state==='settle'&&t>(this.forest?.59:.36)){
      this.state='sit';this.time=0;this.hopping=this.alarm=false
    }
  }
  // Refit from current position AND velocity whenever the destination changes.
  route(){
    const g=this.goal,x=g.x-this.x,z=g.z-this.z,y=g.y-this.y,d=hypot(x,z)
    this.time=0;this.x0=this.x;this.y0=this.y;this.z0=this.z
    this.dx=x;this.dy=y;this.dz=z
    const cruise=this.forest?5.8:9.5
    const T=this.span=this.hopping?.22:clamp((this.forest?.51:.32)+d/cruise+abs(y)*.085+.12*abs(wrap(angle(x,z)-this.yaw)),.41,30)
    const v=this.arrive?(this.hopping?0:.28):min(cruise,d/T*1.12)
    this.ux=this.vx*T;this.uy=this.vy*T;this.uz=this.vz*T
    this.ex=v*x/max(.001,d)*T;this.ez=v*z/max(.001,d)*T;this.ey=(this.arrive?-.58:0)*T
    this.arch=this.arrive?min(.52,d*.089):0
    if(this.hopping){
      this.ux=x;this.uz=z;this.uy=.5*9.81*T*T;this.ey=-this.uy
      this.arch=0
    }
  }
  track(){
    const T=this.span,u=min(1,this.time/T),v=1-u
    const f=u*u*(3-2*u),a=u*v*v,b=-v*u*u
    const df=6*u*v/T,da=v*(1-3*u)/T,db=u*(3*u-2)/T
    this.x=this.x0+f*this.dx+a*this.ux+b*this.ex
    this.z=this.z0+f*this.dz+a*this.uz+b*this.ez
    this.y=this.y0+f*this.dy+a*this.uy+b*this.ey+16*u*u*v*v*this.arch
    this.vx=df*this.dx+da*this.ux+db*this.ex
    this.vz=df*this.dz+da*this.uz+db*this.ez
    this.vy=df*this.dy+da*this.uy+db*this.ey+32*u*v*(1-2*u)*this.arch/T
    this.brake=this.arrive&&!this.hopping?ease(1-v*T/min(T*.43,this.forest?.56:.41)):0
    if(u<1)return
    const g=this.goal;this.goal=null
    if(!this.arrive){this.event('pass');return}
    this.event('touch')
    this.state='settle';this.time=0;this.home=g
    if(this.branch&&this.branch!==g)this.released.push(this.branch)
    this.branch=g instanceof Twig?g:null
    const index=this.released.indexOf(g)
    if(index>=0)this.released.splice(index,1)
    this.stopPhase=this.phase
    this.y=g.y+(g.dy||0)
    this.vx=this.vy=this.vz=this.speed=this.brake=0
  }
  draw(){
    const r=this.row,t=this.time,F=this.forest,s=this.state
    const load=s==='load',air=s==='air',down=s==='settle',hop=this.hopping
    const u=load?min(t/this.push,1):0,land=down?1-ease(t/(F?.46:.27)):0
    const crouch=load?ease(u/.53)*(1-ease((u-.53)/.47)):0
    const catchLeg=down?ease(t/(F?.105:.064))*(1-ease((t-(F?.105:.064))/(F?.42:.24))):0
    const airborne=air?ease(this.air/(F?.34:.16)):0
    const near=air&&this.arrive&&this.goal?ease(1-(this.span-t)/.126):0
    const spread=hop?0:air?.47+.53*ease(this.air/(F?.104:.061)):load?.47*ease((u-.55)/.45):land
    const phase=air?this.phase:down?this.stopPhase+min(t,.153)*16:0
    const deep=air?1-ease(this.air/(F?.64:.39)):0
    const brake=hop?0:air?this.brake:land
    const flare=hop?0:air?near:land
    const stroke=(F?.96:.76)+.32*deep+.09*brake
    const lift=cos(phase)
    const bend=clamp((F?.69:.44)*crouch+(F?.72:.43)*catchLeg+(F?.12:0)*(1-(load?u:air?1:land)))
    const rest=F?.62:.018
    const sit=load?1-ease(u):air?0:1-land
    const lower=this.preen
    const bob=(F?.0016:.0038)*sin(this.clock*4+this.seed)
    r[0]=this.x;r[1]=this.y+this.size*((F?0:-.082*bend)+(air&&!hop?-.012*lift*airborne*(1-near):0))
    r[2]=this.z;r[3]=this.yaw
    r[4]=air&&!hop?this.pitch*(1-near):0
    r[5]=air&&!hop?this.roll*(1-near):0
    r[6]=this.size;r[7]=1
    r[8]=spread
    r[9]=(.155+stroke*lift+.29*brake)*(1-flare)+.99*flare
    r[10]=.44*stroke*cos(phase-1.08)
    r[11]=.51*max(0,-sin(phase))+.13*brake
    // A wader's rigid tail cannot follow a full nose-up flare into the leg compression.
    const check=F?.21*brake+.43*flare:.14*brake-.12*catchLeg
    r[12]=rest*sit-.26*crouch+.19*(load?u:air?1-airborne:0)+check-.16*airborne*(1-near)+bob
    r[13]=-r[12]*.87-.64*r[4]+.06*sin(this.clock*2.5+this.seed)-lower*(.63+.23*sin(15*t))
    r[14]=this.look;r[15]=air?14:load?3:0
    const trail=air?ease(this.air/(F?.46:.27))*(1-this.brake):0
    const leg=hop?0:air?(-1.19*trail+.71*this.brake)*(1-near):0
    r[16]=leg;r[17]=leg-.074*trail
    r[18]=r[19]=bend
    if(F){
      r[20]=air?max(1-ease(this.air/.073),near):1
      r[21]=.63*lower+.31*catchLeg
      r[22]=r[5]*.69;r[23]=.15*this.look+.24*lower
      r[24]=lower*max(0,sin(t*15));r[25]=this.ribbon;r[26]=phase%tau;r[27]=0
    }
    return r
  }
}

// Propagation is through neighbours, not instance order. Every reaction has a positive delay.
export class Flock {
  constructor(birds){
    this.birds=birds;this.clock=0;this.bank=0
    this.orders=birds.map(()=>still);this.pending=birds.map(()=>Infinity)
    this.until=0
    this.rows=new Float32Array(shoreStride*birds.length)
  }
  frighten(threat,destinations,land=true){
    if(this.clock<this.until)return false
    this.until=this.clock+1.1
    const n=this.birds.length,seen=new Uint8Array(n)
    let best=Infinity,first=0
    for(let i=0;i<n;i++){
      const p=this.birds[i],d=hypot(p.x-threat.x,p.z-threat.z)
      if(d<best){first=i;best=d}
      this.pending[i]=Infinity
    }
    this.pending[first]=this.clock
    for(let k=0;k<n;k++){
      let j=-1,t=Infinity
      for(let i=0;i<n;i++)if(!seen[i]&&this.pending[i]<t){j=i;t=this.pending[i]}
      seen[j]=1
      const b=this.birds[j]
      for(let i=0;i<n;i++)if(!seen[i]){
        const p=this.birds[i],d=hypot(p.x-b.x,p.z-b.z)
        this.pending[i]=min(this.pending[i],t+.051+.078*d+.011*abs(sin(p.seed)))
      }
      this.orders[j]={action:'startle',to:destinations[j],land}
    }
    return true
  }
  advance(seconds,wishes){
    this.bank+=seconds
    while(this.bank+1e-10>=dt){
      this.bank-=dt;this.clock+=dt
      for(let i=0;i<this.birds.length;i++){
        const b=this.birds[i]
        if(this.pending[i]<=this.clock){
          this.pending[i]=Infinity
          b.wish=this.orders[i]
        }else if(wishes?.[i]&&this.clock>=this.until)b.wish=wishes[i]
        b.tick(b.wish)
      }
    }
    for(let i=0;i<this.birds.length;i++)this.rows.set(this.birds[i].draw(),shoreStride*i)
    return this.rows
  }
}
