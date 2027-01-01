import bind from './bind.mjs'
import {add,sub,scale,dot,cross,unit,norm,lerp,rot,
  right,world,ease,clamp,rad,sin,cos,max,min,abs,wrap} from '../contact/space.mjs'

export const names=bind.names
const tick=1/120,pi=Math.PI
const mix=(a,b,t)=>a+(b-a)*t
const arc=(a,b,t)=>a+wrap(b-a)*t
const pulse=(x,a,b,c,d)=>ease(x,a,b)*(1-ease(x,c,d))
const place=(p,h,x,y)=>[p[0]+x*cos(h)-y*sin(h),p[1]+x*sin(h)+y*cos(h),0]
// Avoid temporary transposes and per-row callbacks on the 120 Hz path.
const vec=(R,x)=>[dot(R[0],x),dot(R[1],x),dot(R[2],x)]
const point=(m,x)=>add(vec(m[0],x),m[1])
const pivot=(R,x,y)=>[R,sub(y,vec(R,x))]
const row=(a,B)=>[
  a[0]*B[0][0]+a[1]*B[1][0]+a[2]*B[2][0],
  a[0]*B[0][1]+a[1]*B[1][1]+a[2]*B[2][1],
  a[0]*B[0][2]+a[1]*B[1][2]+a[2]*B[2][2]]
const mm=(A,B)=>[row(A[0],B),row(A[1],B),row(A[2],B)]
const frame=(a,b,n)=>{
  const x=unit(sub(b,a)),z=unit(sub(n,scale(x,dot(n,x))))
  const y=cross(z,x)
  return [[x[0],y[0],z[0]],[x[1],y[1],z[1]],[x[2],y[2],z[2]]]
}
const feet=[[-1,true],[1,true],[-1,false],[1,false]]
const sections=[
  ['nose',9,.834,.161,.026,.028],['eyes',9,.638,.158,.056,.083],
  ['neck',6,.35,.17,.071,.085],['chest',4,.21,.17,.084,.11],
  ['ribs',2,0,.17,.088,.12],['hip',0,-.22,.176,.083,.095],
  ['root',13,-.374,.167,.072,.072],['tail',16,-.641,.132,.062,.042],
  ['crest',19,-.909,.093,.058,.023],['tip',22,-1.176,.057,.034,.012]
]

// Browser vertices are in X, height, -forward. They already use rest-space weights.
export function writeRow(pose,row,offset=0){
  const m=pose.bones
  for(let i=0;i<m.length;i+=12)for(let r=0;r<3;r++){
    const a=i+(r===0?0:r===1?8:4),j=offset+i+4*r,s=r===2?-1:1
    row[j]=s*m[a];row[j+1]=s*m[a+2];row[j+2]=-s*m[a+1];row[j+3]=s*m[a+3]
  }
  return row
}

export class Lake {
  constructor({x=0,z=0,turn=0,height=()=>0,level=0,phase=0}={}){
    this.p=[x,-z,0];this.h=turn;this.height=height;this.level=level
    this.time=this.bank=this.speed=this.lift=this.alert=this.aim=this.rate=this.depth=0
    this.phase=phase;this.wave=this.stride=this.side=this.fear=0
    this.swing=null;this.hit=null;this.ready=true;this.events=[]
    this.wish={action:'bask'}
    this.pads=feet.map((_,i)=>this.pad(i,this.p,turn,0))
    this.last=this.pose()
    for(const c of this.last.cuts){c.velocity=[0,0,0];c.strength=0}
  }
  pad(i,p,h,lift){
    const [s,hind]=feet[i]
    const q=place(p,h,s*mix(hind?.225:.215,.157,lift),hind?-.19:.256)
    const yaw=h-s*mix(.64,.33,lift)
    const g=this.height(q[0],-q[1]),end=place(q,yaw,0,.08)
    q[2]=g+(hind?.013:.012)
    return {q,yaw,pitch:Math.atan((this.height(end[0],-end[1])-g)/.08)}
  }
  drain(){return this.events.splice(0)}
  sample(){return this.last}
  advance(seconds,w=this.wish){
    this.wish=w
    this.bank+=seconds
    while(this.bank+1e-10>=tick){
      this.bank-=tick
      this.update(w)
    }
    // Evaluate the skin once per display frame, not once per integration tick.
    if(this.time!==this.last.time){
      const f=this.pose()
      this.water(f)
      this.last=f
    }
    return this.last
  }
  update(w){
    this.time+=tick
    const a=w.do??w.action,alarm=a==='flee',hunt=a==='hunt'
    const go=alarm||['walk','enter','swim','leave'].includes(a)
    const follow=(k,v,s)=>this[k]+=clamp(v-this[k],-tick*s,tick*s)
    const damp=(k,v,s)=>this[k]+=(v-this[k])*(1-Math.exp(-tick*s))
    const p=this.p,h=this.h,g=this.height(p[0],-p[1]),d=this.level-g
    const wet=ease(d,.155,.32)
    const look=w.look,bearing=look?Math.atan2(p[0]-look[0],-p[1]-look[2]):w.bearing??w.heading??h
    const error=wrap(bearing-h)
    if(!hunt)this.ready=true
    if(this.hit){
      const b=this.hit
      b.age+=tick
      if(b.age>=.285&&!b.closed){
        b.closed=true
        const at=this.pose().bite
        b.caught=!!look&&Math.hypot(look[0]-at[0],look[2]-at[2])<.071&&abs(look[1]-at[1])<.04
        this.events.push({type:'snap',time:this.time,at,caught:b.caught})
      }
      if(b.age>1.92)this.hit=null
    }else if(hunt&&this.ready&&look&&wet===1&&this.depth<.025&&this.speed<.12&&abs(error)<.36){
      const range=Math.hypot(look[0]-p[0],look[2]+p[1])
      if(range>.68&&range<.828&&abs(look[1]-this.level+.032)<.045){
        this.hit={age:0,turn:error*1.88}
        this.ready=false
      }
    }
    damp('alert',a==='notice'||alarm||hunt?1:0,a==='notice'?5:2)
    damp('aim',clamp(error,-.59,.59),4)
    damp('fear',alarm?1:0,4)
    const turn=go?clamp(wrap((w.heading??bearing)-h)*2.4,-1.16,1.16):0
    const target=go?clamp(w.speed??(alarm?1.43:a==='swim'?.67:.3),0,alarm?1.65:mix(.51,1.04,wet)):0
    follow('lift',go||this.swing?1:0,alarm?5.6:1.7)
    follow('speed',this.hit?0:target*max(wet,ease(this.lift,.25,.86)),alarm?4.9:1.13)
    follow('rate',turn*max(wet,this.lift),3.8)
    const want=a==='dive'||a==='swim'||alarm?w.depth??(a==='dive'?.32:0):0
    follow('depth',clamp(want,0,max(0,d-.395)),alarm?.47:a==='dive'?.069:.126)
    this.h+=this.rate*tick
    this.p=place(p,this.h,0,this.speed*tick)
    this.wave+=tick*(2.15+5.6*this.speed)
    const effort=this.speed+.43*abs(this.rate)
    const distance=.105+.061*ease(this.speed,.12,.45)*(1-ease(abs(this.rate),.24,.97))
    const duration=clamp(distance/max(.01,effort,target*.89+.37*abs(turn)),.061,.46)
    if(!this.swing&&effort>.004){
      const next=h+this.rate*duration*1.5
      const future=place(p,next,0,this.speed*duration*1.5)
      const pair=this.side?[1,2]:[0,3]
      this.swing={duration,progress:0,pair,from:pair.map(i=>this.pads[i]),to:pair.map(i=>this.pad(i,future,next,1))}
      this.side=1-this.side
    }
    if(this.swing){
      const b=this.swing
      // A fright can land halfway through a slow swing. Shorten the remaining
      // transfer without moving the planted diagonal or resetting its phase.
      b.progress+=tick/min(b.duration,duration)
      const t=clamp(b.progress),u=ease(t)
      this.stride=(this.side?0:pi)+pi*t
      for(let j=0;j<2;j++){
        const i=b.pair[j],f=b.from[j],r=b.to[j]
        const q=lerp(f.q,r.q,u)
        q[2]+=(.042+.028*this.fear)*sin(pi*t)**2
        this.pads[i]={q,yaw:arc(f.yaw,r.yaw,u),pitch:mix(f.pitch,r.pitch,u)}
      }
      if(t===1)this.swing=null
    }
  }
  pose(){
    const B=new Float32Array(12*names.length),M=[],J=bind.spine
    const put=(i,m)=>{
      M[i]=m
      for(let k=0;k<3;k++){
        const j=i*12+4*k,r=m[0][k]
        B[j]=r[0];B[j+1]=r[1];B[j+2]=r[2];B[j+3]=m[1][k]
      }
    }
    const joint=(i,parent,R)=>put(i,pivot(R,J[i],point(M[parent],J[i])))
    const h=this.h,p=this.p,t=this.time+this.phase,sea=this.level
    const ground=q=>this.height(q[0],-q[1])
    const d=sea-ground(p),wet=ease(d,.15,.30),land=1-wet
    const walk=this.lift*land,effort=clamp(this.speed*1.68+abs(this.rate)*.47)
    const airTime=t%39.6,u=(airTime%3.6)/3.6
    const air=(airTime<10.8?.75-.75*sin(pi*ease(u))**2+.25*sin(pi*u)**8:.75)*(1-ease(this.depth,0,.06))
    const flutter=(.5+.5*sin(5.2*t))*max(0,sin(.37*t))
    const b=this.hit,age=b?.age??-1
    const snap=pulse(age,0,.234,.32,.92),gulp=b?.caught?pulse(age,.4,.7,.94,1.69):0
    const gape=27*pulse(age,0,.155,.175,.285)+5*gulp
    const shade=pulse(t%53,12,16,23,27)*(1-this.alert)*land*(1-this.lift)
    const sway=sin(this.stride)*walk*effort
    const drive=wet*effort
    const v=place(p,h,0,.235),r=place(p,h,0,-.235)
    const lean=ease(this.depth,0,.033)*(1-ease(this.depth,.045,.18))
    const base=sea+bind.afloat+.0105-this.depth+.0035*air
    const rise=-.081+.089*this.lift+.004*air+.007*sway*sway
    const low=q=>max(ground(q)+rise,base)
    const pitch=Math.atan((low(v)-low(r))/.47)+wet*(3*rad-.069*lean)
    const z=max(low(p),(low(v)+low(r))*.5)
    const bias=.108*sway+.047*drive*sin(this.wave)
    const axis=rot(pitch,h+bias,.048*sway)
    put(0,pivot(axis,J[0],add([p[0],p[1],z],vec(rot(pitch,h),J[0]))))
    const turn=mix(this.aim*(.18+.73*this.alert),b?.turn??0,snap)
    const lift=land*(.253*this.alert+.075*shade+.033*sin(t*.54)+.087*walk)
    const headroom=max(0,sea-z-.178-.81*pitch-.031*wet)*ease(d,0,.12)*(1-ease(d,.27,.30))
    for(let i=1;i<=9;i++){
      const yaw=h+bias*cos(i*pi/5)+turn*clamp((i-3)/6)
      const neck=i<5?0:[4.5,10,11.5,8,1.4-3][i-5]*rad
      const tip=i===9?-.38:1
      const a=pitch+wet*neck+(i<5?0:lift*tip+headroom*1.76)+(.24*gulp-.031*snap)*(i>=5?1:0)
      joint(i,i-1,rot(a,yaw,.048*sway*(1-i/9)))
    }
    joint(10,9,mm(M[9][0],rot(-rad*(gape+10*shade))))
    joint(11,10,M[10][0])
    put(44,M[9]);put(45,M[9])
    const floor=[.098,.092,.085,.079,.07,.063,.054,.045,.036,.028,.021,.013]
    for(let k=0;k<12;k++){
      const i=k+12,base=point(M[k?i-1:0],J[i])
      const yaw=h+bias+.041*min(k+1,8,16-k)*land*(1-effort)
        +.22*sway*(-k/12)+wet*(.079*sin(.49*k)+drive*(.11+.042*k)*sin(this.wave-.43*k)-this.rate*.045*k)
      const a=pitch+wet*.024*min(k+1,7)
      const next=add(base,vec(rot(a,yaw),sub(J[i+1],J[i])))
      const sink=ground(next)+floor[k]+.004-next[2]
      const adjust=clamp(sink,-.019*land,.048)
      put(i,pivot(rot(a-Math.asin(adjust/.089),yaw),J[i],base))
    }
    const down=[],stretch=[]
    for(let i=0;i<4;i++){
      const [s,H]=feet[i],idx=(s<0?24:34)+(H?5:1)
      const par=M[H?0:4],pad=this.pads[i]
      if(!H)put(idx-1,par)
      const root=point(par,H?[s*.046,-.232,.192]:[s*.07,.24,.15])
      const swim=ease(sea-ground(root),.156,.323)
      down.push(!swim&&!this.swing?.pair.includes(i))
      const back=effort*swim
      const float=point(par,[s*(H?.17:.19),H?-.315-.092*back:.215-.102*back,(H?.085:.07)+.035*back])
      const at=lerp(pad.q,float,swim)
      const yaw=arc(pad.yaw,h-s*(.77+1.12*back),swim)
      const R=rot(pad.pitch*(1-swim),yaw)
      const up=rad*mix(H?88-16*this.lift:78-28*this.lift,H?70:56,swim)
      const len=H?.088:.042
      const ankle=add(at,vec(R,[0,-sin(up)*len,cos(up)*len]))
      const pole=vec(par[0],[s*(H?1:.82),H?1:-1,.15+.22*walk+.48*this.fear*walk])
      const A=H?.19:.164,C=H?.143:.108
      const delta=sub(ankle,root),D=max(.0001,norm(delta)),axis=scale(delta,1/D)
      stretch.push(D/(A+C))
      const length=clamp(D,abs(A-C)*1.02,(A+C)*.998)
      const l=(A*A-C*C+length*length)/(2*length)
      const knee=add(add(root,scale(axis,l)),scale(unit(sub(pole,scale(axis,dot(pole,axis)))),Math.sqrt(max(0,A*A-l*l))))
      const n=scale(cross(delta,pole),H?1:-1)
      const bone=(k,q,R)=>{
        const [origin,inv]=bind.rest[idx+k-24]
        put(idx+k,pivot(mm(R,inv),origin,q))
      }
      bone(0,root,frame(root,knee,n));bone(1,knee,frame(knee,ankle,n))
      bone(2,ankle,frame(ankle,at,right(yaw)));bone(3,at,R)
      if(H)put(idx+4,M[idx+3])
    }
    const nose=world(point(M[9],[0,.8355,.185])),eye=world(point(M[9],[0,.6385,.211]))
    const blink=pulse(t%22.7,5,5.15,5.21,5.47)
    const cuts=[],probes=[]
    for(const [part,i,y,z,radius,width] of sections){
      const q=world(point(M[i],[0,y,z]))
      probes.push(q)
      const f=(q[1]-sea)/radius
      if(abs(f)<1&&this.height(q[0],q[2])<sea){
        cuts.push({part,at:[q[0],sea,q[2]],width:2*width*Math.sqrt(1-f*f),index:probes.length-1})
      }
    }
    return {bones:B,x:p[0],z:-p[1],turn:h,time:this.time,speed:this.speed,depth:this.depth,
      wet,down,stretch,nose,eye,bite:world(point(M[9],[0,.75,.15])),
      gape:gape+10*shade,air:[.0045*air,.0022*flutter+.004*gulp],
      lids:[max(blink,ease(sea-eye[1],-.01,.005),snap),.53*blink],cuts,probes}
  }
  water(f){
    const old=this.last,dt=f.time-old.time
    for(const c of f.cuts){
      c.velocity=scale(sub(f.probes[c.index],old.probes[c.index]),1/dt)
      const speed=norm(c.velocity)
      c.strength=clamp(speed*.52+c.width*.8*speed)
      if(speed>.76&&this.time>=(this.nextSplash??0)&&(this.fear>.27||this.hit)){
        this.nextSplash=this.time+.315
        if(this.hit)c.strength*=.43
        this.events.push({type:'splash',time:this.time,...c})
      }
    }
  }
}
