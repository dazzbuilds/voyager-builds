import {Room} from '../contact/room.mjs'
import {Notice} from '../contact/notice.mjs'
import {Hunter,writeSkin,channels as baseChannels} from '../hunter.mjs'
export {writeSkin}
export const channels=[...baseChannels,'lip_up','throat_boom']
const {sin,cos,atan2,hypot,PI,abs,min,max,sqrt,exp} = Math
const rad = PI/180, clamp=(x,a,b)=>max(a,min(b,x)), wrap=x=>atan2(sin(x),cos(x))
const ease=(u,a=0,b=1)=>{const t=clamp((u-a)/(b-a),0,1);return t*t*(3-2*t)}
const mix=(a,b,u)=>a+(b-a)*u
const add=([a,b,c],[d,e,f])=>[a+d,b+e,c+f], mul=([a,b,c],k)=>[a*k,b*k,c*k]
const sub=(a,b)=>add(a,mul(b,-1)), lerp=(a,b,u)=>add(a,mul(sub(b,a),u))
const dot=([a,b,c],[d,e,f])=>a*d+b*e+c*f, unit=v=>mul(v,1/hypot(...v))
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const xy=(h,x,y)=>[x*cos(h)-y*sin(h),x*sin(h)+y*cos(h),0]
const forward=h=>xy(h,0,1), right=h=>xy(h,1,0)
const vec=(r,v)=>[dot(r[0],v),dot(r[1],v),dot(r[2],v)]
const trans=r=>[[r[0][0],r[1][0],r[2][0]],[r[0][1],r[1][1],r[2][1]],[r[0][2],r[1][2],r[2][2]]]
const mm=(a,b)=>trans(trans(b).map(v=>vec(a,v)))
const point=([r,t],v)=>add(vec(r,v),t)
const pivot=(r,v,p=v)=>[r,sub(p,vec(r,v))]
const chain=([r,t],[q,u])=>[mm(r,q),add(t,vec(r,u))]
function rot(p=0,h=0,r=0) {
  const a=cos(p),b=sin(p),c=cos(h),d=sin(h),e=cos(r),f=sin(r)
  return [[c*e-d*b*f,-d*a,c*f+d*b*e],[d*e+c*b*f,c*a,d*f-c*b*e],[-a*f,b,a*e]]
}
// At full extension the knee is collinear with the ray. Keep the bend
// plane from the pole, with the lateral axis as a second pole if needed.
export function legNormal(ray,pole,h){
  let n=cross(ray,pole)
  const lateral=right(h)
  if(hypot(...n)<1e-8)n=cross(ray,cross(lateral,ray))
  return dot(n,lateral)<0?mul(n,-1):n
}
function frame(axis,normal) {
  const x=unit(axis),y=unit(cross(normal,x))
  return trans([x,y,cross(x,y)])
}
const tick=1/120

export class Field extends Hunter {
  room=new Room()
  advance(dt,w=this.intent){
    if(w.unease!=null)w={heading:this.h,speed:0,...w,action:w.do??w.action}
    return super.advance(dt,this.room.wish(this,w))
  }
  constructor(bind,ground=()=>({height:0}),{x=0,z=0,turn=0,young=false,phase=0}={}) {
    const size=young && bind.herd?.462:1
    super(bind,(x,z)=>{
      const g=ground(x*size,z*size)
      return {height:g.height/size,mud:g.mud??0}
    },{x:x/size,z:z/size,turn})
    this.size=size
    this.herd=!!bind.herd
    this.notice=new Notice(this.herd?'ed':'rex')
    this.phase=phase
    this.effort=this.drive=this.creep=this.sit=this.sip=this.inspect=0
    this.vocal=this.press=this.counter=0
    this.lastCall=false
    this.rushDistance=0
    this.spent=false
    this.feet=[-1,1].map(sign=>this.place(sign,this.p,turn,this.herd?.35:.32,
        this.herd?.12-sign*.18:.57-sign*.18))
    this.floor=this.feet.reduce((a,f)=>a+f.p[2]/2,0)
    this.hands=[-1,1].map(sign=>this.handPlace(sign,this.p,turn))
    this.carry=0
  }
  depth(p) {
    return .154*clamp(this.ground(p[0],-p[1]).mud??0,0,1)**1.6
  }
  soil(p) {
    return this.ground(p[0],-p[1]).height-this.depth(p)
  }
  place(sign,p,h,width,lead) {
    const f=super.place(sign,p,h,width,lead)
    if(this.bind.herd)f.yaw=h+sign*4*rad
    f.depth=this.depth(f.p)
    f.hit=-1
    return f
  }
  handPlace(sign,p,h) {
    const q=add(p,xy(h,.35*sign,2.37))
    q[2]=this.soil(q)+.15
    return {p:q,h:h-sign*.56}
  }
  plan() {
    const w=this.intent, ed=this.herd, v=this.speed
    const folding=!ed && w.action==='rest' && !v
    const error=folding?0:wrap(w.heading-this.h), rush=!ed && w.action==='rush'
    if(!rush && v<.1){this.spent=false;this.rushDistance=0}
    if(this.rushDistance>=52)this.spent=true
    const chase=rush && !this.spent
    const isQuiet=['drink','rest','call'].includes(w.action)
    const target=ed?clamp(w.speed/this.size,0,4.85/sqrt(this.size)):
      isQuiet || this.spent?0:chase?clamp(w.speed,0,7.15):
      min(w.speed,w.action==='creep'?.74:1.84)
    const desired=abs(error)>(ed?1.45:1.1)?0:target*(1-(ed?.42:.52)*ease(abs(error),.25,1.1))
    if(this.sit>.001 || this.vocal>0 || this.sip>.15)return
    const home=this.feet[this.next],anchor=this.feet[1-this.next]
    if(!v && (w.action==='back'||w.action==='pivot')){
      const s=this.room.plan(this,w,ed?.26:.36,ed?1.04:1.23,.085)
      if(!s)return
      const sign=this.next?1:-1,h=s.h+s.delta
      const landing=this.place(sign,s.to,h,.37,(ed?.12:.57)-s.dist*.35)
      landing.hit=this.time+s.sec
      this.step={...s,sign,landing,home,anchor,release:.18,dir:s.h+s.delta/2}
      if(ed)this.step.arms=this.hands.map((a,k)=>({a,stay:k===s.foot,
        goal:k===s.foot?a:this.handPlace(k?1:-1,s.to,h)}))
      return
    }
    const gather=folding?this.feet.some(f=>!f.braced):dot(sub(home.p,this.p),forward(this.h))<(ed?-.4:-.16) ||
                 abs(wrap(home.yaw-this.h))>.34
    if(!v && desired<.06 && (abs(error)<.055 || isQuiet) && !gather)return
    const quick=ed || chase || v>1.84
    const accel=ed?1.58/this.size:1.58
    let end=clamp(desired,v-(quick?1.45:1.02),v+(quick?1.34:.88))
    const timing=end=>{
      const avg=(end+v)/2
      if(!avg)return (ed?.9:1.13)*sqrt(this.size)
      if(ed)return min(1.02*sqrt(this.size),(1.03+.81*ease(avg*sqrt(this.size),.7,3.6))/avg)
      return quick?min(1.18,(1.66+.41*ease(avg,1.8,4.8))/avg):
        clamp(1.76/max(.8,v,end),1,1.65)
    }
    for(let i=0;i<5;i++){
      const sec=timing(end)
      end=clamp(end,v-1.24*accel*sec,v+accel*sec)
    }
    if(end<.06)end=0
    const avg=(end+v)/2,ticks=Math.round(120*timing(end)),sec=ticks/120
    const dist=avg*sec
    const limit=min(ed?.34:.25,(ed?3.5:.92)*sec/max(.1,avg*this.size))
    const delta=clamp(error,-limit,limit)
    const dir=this.h+delta*.5,to=add(this.p,mul(forward(dir),dist)),heading=this.h+delta
    const sign=this.next?1:-1
    const lead=ed?.12+.84*ease(end*sqrt(this.size),0,3.3)+.33*ease(end*sqrt(this.size),0,1)*(1-ease(end*sqrt(this.size),1,3.3)):
      folding?1.18:end===0?.57:.54+min(.62,.58*end)
    const width=folding?.53:.189+.12*ease(abs(delta),.04,.32)+.119*(1-ease(end,0,.8))
    const separation=sub(add(to,xy(heading,sign*width,lead)),anchor.p)
    const gap=(ed?.73:.695)*(1-ease(abs(dot(separation,forward(heading))),.5,1.08))
    const extra=max(0,gap-sign*dot(separation,right(heading)))
    const landing=this.place(sign,to,heading,width+extra,lead)
    landing.braced=folding
    const fast=ease(avg*sqrt(this.size),1.65,ed?3.2:3.7)
    const overlap=mix(max(.27,.62-.38*(this.lastTicks??ticks)/ticks),.083,fast)
    // Reserve room for toe roll and early swing during a long braking step.
    const room=dot(sub(home.p,this.p),forward(this.h))+1.16
    const release=ed?overlap:clamp(room/max(.001,sec*max(v,avg)),.06,overlap)
    const kind=!avg?(abs(error)<.055?'gather':'pivot'):!end?'brake':end<v-.4?'slow':
        chase?'rush':ed && end*sqrt(this.size)>1.45?'flee':w.action==='creep'?'creep':!v?'start':'walk'
    this.step={kind,ticks,k:0,release,from:this.p,h:this.h,v,end,delta,dist,to,dir,sec,
               anchor,home,landing,sign,foot:this.next,fast,chase}
    landing.hit=this.time+sec
    if(ed)this.prepareHands(this.step,heading)
  }
  prepareHands(s,h) {
    const walk=s.dist>0 && max(s.v,s.end)*sqrt(this.size)<=1.15 && abs(s.delta)<.11
    s.arms=this.hands.map((a,k)=>{
      const sign=k?1:-1
      const rel=dot(sub(a.p,s.to),forward(h))
      const plant=this.handPlace(sign,s.to,h)
      if(walk && s.end && rel<2.28)plant.p=add(plant.p,xy(h,0,.29))
      const stay=walk && !a.held && rel>1.93 && rel<2.75 && abs(wrap(a.h+sign*.56-h))<.16
      const goal=stay?a:!s.end || walk?plant:{...plant,held:true}
      return {a,goal,stay}
    })
  }
  update() {
    const s=this.step,w=this.intent,ed=this.herd,v=this.speed
    const follow=(k,target,tau)=>this[k]+=(target-this[k])*(1-exp(-tick/tau))
    const old=this.p
    super.update()
    this.room.tick()
    this.notice.tick(this,w)
    if(s && (s.chase || v>1.84))this.rushDistance+=hypot(...sub(this.p,old))
    if(s && !this.step){
      const e=this.events.at(-1)
      e.at=mul(e.at,this.size)
      e.depth=s.landing.depth*this.size
      e.speed=this.speed*this.size
      if(ed)this.hands=s.arms.map(a=>a.goal)
    }
    const fast=ease(v*sqrt(this.size),ed?1:1.65,ed?4:6.5)
    follow('drive',fast,.26)
    follow('effort',fast,fast>this.effort?1.8:10)
    follow('creep',w.action==='creep' && v<1.4?1:0,.54)
    follow('inspect',w.action==='inspect'?1:0,.31)
    follow('press',s && s.end<s.v-.2?1:0,.22)
    follow('counter',s && s.chase && v<1.5?1:0,.15)
    if(ed){
      const target=s?s.arms.filter(a=>a.goal.held).length/2:0
      follow('carry',target,.37)
    }
    const rest=!s && !v && !ed
    const approach=(k,on,d)=>this[k]=clamp(this[k]+(on?1:-1)*tick/d,0,1)
    approach('sit',rest && w.action==='rest' && this.feet.every(f=>f.braced) && !this.vocal && !this.sip,4.6)
    approach('sip',rest && w.action==='drink' && !this.vocal && !this.sit,2.6)
    if(rest && w.action==='call' && !this.lastCall && !this.sit && !this.sip && !this.vocal)this.vocal=tick
    if(this.vocal)this.lastCall=true
    if(this.vocal>0 && (this.vocal+=tick)>4.95)this.vocal=0
    if(w.action!=='call')this.lastCall=false
    this.breath+=tick*(1.02*this.effort+(ed?.19:0))
  }
  pad(k) {
    const s=this.step, start=this.feet[k]
    let {p,yaw,pitch,roll}=start
    let lift=start.depth*(1-ease(this.time-start.hit,0,.115)),fold=0,heel=0,tip=0,down=true
    if(s && s.foot===k) {
      const phase=s.k/s.ticks, t=clamp((phase-s.release)/(1-s.release),0,1), end=s.landing
      const u=phase<=s.release?.27*phase/s.release:.27+.73*t
      const blend=ease(t,0,s.kind==='back'?.84:1)
      down=phase<=s.release
      fold=sin(PI*t)**2
      const travel=clamp(hypot(...sub(end.p,p))/3.4,.24,1)
      lift+=(.098+.064*travel-.035*this.creep)*fold+
        mix(start.depth*ease(t,0,.23),end.depth,blend)
      p=add(lerp(p,end.p,blend),xy(s.h+s.delta*blend,s.sign*(s.kind==='back'?.084:.21+.088*travel)*fold,0))
      yaw+=wrap(end.yaw-yaw)*blend
      pitch=mix(pitch,end.pitch,blend);roll=mix(roll,end.roll,blend)
      heel=travel*rad*38*ease(u,.055,.39)*(1-ease(u,.43,1))
      tip=travel*rad*19*ease(u,.27,.52)*(1-ease(u,.52,.98))
    }
    // Rotate the rear pad around the toe joint, and that joint around
    // the distal contact. The loaded toe must not orbit the ankle.
    const base=rot(pitch,yaw,roll),r=mm(base,rot(-heel)),toe=mm(base,rot(-tip))
    // Soil compresses vertically, not along the surface normal on a bank.
    const ball=add(point([base,p],[0,0,this.herd?.148:.164]),[0,0,lift])
    const digit=this.herd?[0,.20,-.055]:[0,.235,-.08],pad=this.herd?[0,.307,-.095]:[0,.342,-.089]
    const joint=add(add(ball,vec(base,digit)),sub(vec(base,pad),vec(toe,pad)))
    return {ball:sub(joint,vec(r,digit)),joint,r,toe,yaw,fold,down,flat:down && heel===0}
  }
  hand(k,gl) {
    const sign=k?1:-1,s=this.step,arm=s?.arms[k]
    const wave=sign*sin(5*this.time/sqrt(this.size))
    const held={p:add(gl,xy(this.h,.068*sign,-.22+.09*wave)),h:this.h-sign*.31}
    held.p[2]-=.96+.047*wave
    const pose=a=>a.held?held:a
    const a=this.hands[k],g=arm?.goal??a
    const start=pose(a),end=pose(g)
    const u=s?s.k/s.ticks:0
    const t=arm && !arm.stay?ease(u,g.held?0:k===s.foot?.08:.29,a.held?.98:g.held?.55:k===s.foot?.77:1):0
    const p=lerp(start.p,end.p,t)
    p[2]+=.112*sin(PI*t)*(a.held && g.held?0:1)
    const fold=mix(+!!a.held,+!!g.held,t)
    const yaw=start.h+t*wrap(end.h-start.h)
    const up=clamp(.12+1.5*dot(sub(p,gl),forward(yaw)),-.69,.72)
    const wr=add(p,vec(rot(0,yaw),[0,-sin(up)*this.bind.lengths.mc,cos(up)*this.bind.lengths.mc]))
    return {p,wr,yaw,fold,down:!fold && (t===0 || t===1)}
  }
  sample() {
    const t=this.time+this.phase,h=this.h,b=this.bind,J=b.joint,ed=this.herd
    const pads=[this.pad(0),this.pad(1)]
    const watch=this.notice
    const fast=this.drive,work=this.effort,sit=ease(this.sit),sip=ease(this.sip)*(1-watch.lift)
    const c=this.vocal,call=ease(c,.97,1.57)*(1-ease(c,2.92,4.6))
    const air=watch.air(.5-.5*cos(this.breath+this.phase))
    const quiet=(1-this.lift)*(1-sit),stalk=this.creep
    const nose=this.nose*(1-watch.lift)
    const low=ed?.925*nose*(1-this.carry):mix(.823*nose*(1-fast)*(1-sit)*(1-call),1,sip)
    const high=this.wind*(1-low)*(1-fast)
    const sniff=low+high
    const sway=(this.weight*(ed?.52:1-.36*fast)+.014*sin(t*.96)+
      quiet*(.048*sin(t*1.39)+.022*sin(t*.85))*(1-watch.eye)+.043*watch.yaw*watch.brace)*(1-.85*sit)
    const hips=add(this.p,xy(h,sway,-.038*low+.013*sin(t*.67)+.036*quiet*sin(t*1.2)-.075*sit))
    hips[2]=this.floor-.048-.055*this.lift+this.dip*(1-.55*fast)-.078*low+
       (.019+.052*work)*air+.022*quiet*sin(t*1.47)-.066*stalk-.073*fast-.078*this.counter-
       .085*call-1.29*sit
    const pitch=ed?rad*(-2.8+this.carry*7-.7*low):
      this.tilt*.67+rad*(.12-.67*this.body-9.6*low+1.35*high-2.25*stalk+
      2.18*this.press+.82*quiet*sin(1.12*t)+1.85*call-3*sit)
    const yaw=rad*1.84*dot(sub(pads[1].ball,pads[0].ball),forward(h))
    const roll=-.23*sway-.09*this.turnRate
    const hipR=rot(pitch,h+yaw,roll)
    const legs=pads.map((f,k)=>{
      const hp=point(pivot(hipR,J.pelvis,add(J.pelvis,hips)),[(k?1:-1)*b.hip[0],0,b.hip[2]])
      const reach=dot(sub(f.ball,hp),forward(h))
      const up=rad*(ed?clamp(16+28*reach-9*f.fold,-24,53):
        mix(clamp(20+18*reach-7*f.fold,-8,45),76,sit))
      const ankle=add(f.ball,vec(rot(0,f.yaw),[0,-sin(up)*b.lengths.mt,cos(up)*b.lengths.mt]))
      // Uneven footprints limit the height of the pelvis before the
      // thigh and shin can straighten. Ease into that limit.
      const [x,y,z]=sub(hp,ankle)
      const extra=z-sqrt(max(0,(ed?2.115:2.219)**2-x*x-y*y))
      hips[2]-=.5*(extra+hypot(extra,.026))
      return {ankle,reach}
    })
    const M={pelvis:pivot(hipR,J.pelvis,add(J.pelvis,hips))}
    const set=(k,p,y,r)=>M[k]=chain(M[b.parent[k]],pivot(rot(p,y,r),J[k]))
    for(let i=1;i<=4;i++)
      set('d'+i,rad*(.12+.16*air-.32*low+.39*work*(air-.5)),(.13*this.attend-yaw+.092*this.room.lean)*.25,-.21*roll)
    const breathSniff=sniff*(.48+.52*cos(5.1*t+.65*sin(t)))
    const look=watch.look(this.attend*(1-.65*low)*(ed?1.54:1)+(.064*sin(t*.72)+.062*low*sin(2.1*t))*(1-this.inspect))
    const search=ed?watch.lift*(this.size<1?1.42:1):watch.lift*(1-sit)
    const neck=ed?[-21,-13,-11,-8,-5,-2]:[-19,-16,-13,-9,-5,-2]
    const nod=rad*(1.25*breathSniff+1.7*high*sin(1.84*t))
    const damp=-.77*this.dip-.006*air
    for(let i=1;i<=6;i++)
      set('n'+i,rad*(neck[i-1]*low+high*1.52-(ed?1.4*this.carry:.88*fast+1.31*stalk)
        -1.2*sit-1.8*sip+1.28*call+search*(ed?(i<=3?5:-1.3):(i<=3?-1.4:2.1)))+(i<=3?damp*.25:0)+nod*.12,
          .114*look+.039*this.room.lean,-.016*look)
    set('head',rad*((ed?17:34)*low+4.5*high-1.1+8*fast+5*stalk+5*sip+3*call)+nod*.35-.75*damp,
        .18*look+.12*(this.focus-this.attend),.07*look)
    const gape=ed?low*(1.6+1.6*cos(t*5))*(1-watch.eye):max(0,work*(5.6+1.6*air)*(1-sip),
      3.4*fast,2*sip*(1+cos(t*2.7)),call*(38+3*sin(6*c)))
    set('jaw',-rad*gape,0,0)
    for(let i=1;i<=8;i++) {
      const w=[.49,.33,.18][i-1]??0
      set('t'+i,rad*.13+w*(-pitch*(1-.56*low)+rad*(1.5*this.dip/.045+.38*air+4*sit)),
          w*(-yaw+this.tail+.055*sin(t*.58)*(1-watch.eye)-.32*this.room.lean-.11*watch.yaw*watch.brace),w*(-.85*roll))
    }
    for(const [k,parent] of [['belly','d1'],['chest','d2']]) {
      const a=air*(k==='belly'?.017:.025)*(1+1.38*work)+.014*call
      const p=add(J[k],[0,0,-.33*this.dip])
      M[k]=chain(M[parent],pivot([[1+a,0,0],[0,1,0],[0,0,1+.48*a]],J[k],p))
    }
    const leg=(k,p,r)=>{
      const [v,base]=b.rest[k]
      M[k]=pivot(mm(r,trans(base)),v,p)
    }
    const metrics=[],hands=[]
    for(let k=0;k<2;k++) {
      const s=k?1:-1, side=k?'.R':'.L', mirror=v=>[s*v[0],v[1],v[2]]
      const eye='eye'+side
      if(!ed)M[eye]=chain(M.head,pivot(rot(0,s*rad*(11+4*sniff+5*this.inspect-6*watch.eye)+clamp(this.focus-this.attend+.12*watch.yaw,-.12,.12)),J[eye]))
      const f=pads[k],hip=point(M.pelvis,mirror(b.hip))
      const {ankle,reach}=legs[k]
      const ray=sub(ankle,hip),d=hypot(...ray),u=unit(ray)
      const l=b.lengths.femur,m=b.lengths.tibia
      const a=(l*l-m*m+d*d)/(2*d)
      const pole=vec(M.pelvis[0],[s*(.15+.055*f.fold),1,.1])
      const knee=add(hip,add(mul(u,a),mul(unit(sub(pole,mul(u,dot(pole,u)))),sqrt(max(0,l*l-a*a)))))
      const normal=legNormal(ray,pole,h)
      leg('femur'+side,hip,frame(sub(knee,hip),normal))
      leg('tibia'+side,knee,frame(sub(ankle,knee),normal))
      leg('mt'+side,ankle,frame(sub(f.ball,ankle),right(f.yaw)))
      leg('foot'+side,f.ball,f.r);leg('toe'+side,f.joint,f.toe)
      metrics.push([reach,d/(l+m)])
      M['scap'+side]=M.d4
      const gl=point(M.d4,mirror(b.shoulder))
      if(ed){
        const hand=this.hand(k,gl),arm=sub(hand.wr,gl),reach=hypot(...arm),v=unit(arm)
        const l=b.lengths.humerus,m=b.lengths.forearm
        // Ease the shoulder into the last few cm of reach. A hard stop gives
        // unbounded elbow angular speed as the wrist leaves full extension.
        const excess=max(0,reach-.95*(l+m))
        const glide=excess-.032*Math.tanh(excess/.032)
        const shift=mul(v,glide),base=add(gl,shift),D=reach-glide
        M['scap'+side]=[M.d4[0],add(M.d4[1],shift)]
        const a=(l*l-m*m+D*D)/(2*D),pole=vec(M.d4[0],[s*.3,-1,-.15])
        const elbow=add(base,add(mul(v,a),mul(unit(sub(pole,mul(v,dot(pole,v)))),sqrt(max(0,l*l-a*a)))))
        // Keep the original rounding on ordinary walks. At extension only
        // the pole defines a reliable plane, not the elbow itself.
        const n=excess?cross(pole,v):cross(sub(elbow,gl),arm)
        leg('hum'+side,base,frame(sub(elbow,base),n))
        leg('fore'+side,elbow,frame(sub(hand.wr,elbow),n))
        leg('mc'+side,hand.wr,frame(sub(hand.p,hand.wr),right(hand.yaw)))
        leg('hand'+side,hand.p,rot(-.98*hand.fold,hand.yaw))
        hands.push(hand.down)
        metrics[k].push(reach/(l+m))
        continue
      }
      const back=rad*(32+2*s+6*s*sway/.12+5*low-18*sit)
      const arm=unit(vec(M.d4[0],[s*sin(.108),-sin(back),-cos(back)]))
      const front=vec(M.d4[0],[0,1,0])
      const tangent=unit(sub(front,mul(arm,dot(front,arm))))
      const flex=deg=>add(mul(arm,-cos(rad*deg)),mul(tangent,sin(rad*deg)))
      const angle=98+3*s+3*air+3*low-31*sit
      const elbow=add(gl,mul(arm,b.lengths.humerus)),fore=flex(angle),hand=flex(angle+12)
      const wrist=add(elbow,mul(fore,b.lengths.forearm))
      const n=cross(fore,arm)
      leg('hum'+side,gl,frame(arm,n));leg('fore'+side,elbow,frame(fore,n))
      leg('mc'+side,wrist,frame(hand,n));leg('hand'+side,add(wrist,mul(hand,b.lengths.mc)),frame(hand,n))
    }
    const blink=ease(sin(.627*t+.65*sin(.23*t)),.995,.9997)
    const nostril=clamp(.08+.47*air+.57*breathSniff+.56*watch.brace*(.5+.5*cos(5*t))**4,0,1)
    const shape=[(.58+.42*work)*air,max(0,.8*breathSniff),blink,blink,nostril,nostril,
      ...pads.map(f=>ease(f.fold,0,.26)),min(1,gape/25),0]
    const bones=new Float32Array(12*b.names.length)
    b.names.forEach((k,i)=>{
      const [r,p]=M[k]
      for(let j=0;j<3;j++) {
        const o=12*i+4*j
        bones.set(r[j],o);bones[o+3]=p[j]
      }
    })
    if(this.size!==1)for(let i=0;i<bones.length;i++)bones[i]*=this.size
    return {bones,shape,metrics,down:pads.map(p=>p.down).concat(hands),flat:pads.map(p=>p.flat).concat(hands),
      x:this.p[0]*this.size,z:-this.p[1]*this.size,turn:h,speed:this.speed*this.size,time:this.time,
      kind:this.step?.kind??(sit?'rest':sip?'drink':c?'call':work>.2?'recover':'stand'),
      low,high,gape,work,sit,sip,call}
  }

}
