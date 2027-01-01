// Wish and terrain are browser X,Z; the rig solver uses X,forward,up internally.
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
function frame(axis,normal) {
  const x=unit(axis),y=unit(cross(normal,x))
  return trans([x,y,cross(x,y)])
}
const tick=1/120
export const channels=['throat_breath','sniff','blink.L','blink.R','nostril.L','nostril.R','lift.L','lift.R']

export class Hunter {
  constructor(bind,ground=()=>({height:0,mud:0}),{x=0,z=0,turn=0}={}) {
    this.bind=bind
    this.ground=ground
    this.p=[x,-z,0];this.h=turn;this.speed=0
    this.feet=[this.place(-1,this.p,turn,.27,.76),this.place(1,this.p,turn,.27,.29)]
    this.next=1;this.step=null;this.events=[];this.time=0;this.bank=0
    this.body=0;this.turnRate=0;this.lift=0;this.weight=-.045;this.dip=0
    this.nose=0;this.wind=0;this.focus=0;this.attend=0;this.trail=0
    this.breath=0;this.tail=0;this.tilt=0;this.tired=0
    this.floor=(this.feet[0].p[2]+this.feet[1].p[2])/2
    this.intent={speed:0,heading:turn,interest:'none',bearing:turn}
  }
  soil(p) {
    const g=this.ground(p[0],-p[1])
    return g.height-.033*clamp(g.mud??0,0,1)
  }
  place(sign,p,h,width,lead) {
    const at=add(p,xy(h,sign*width,lead))
    const yaw=h-sign*5*rad
    const slope=v=>clamp((this.soil(add(at,mul(v,.27)))-this.soil(sub(at,mul(v,.27))))/.54,-.16,.16)
    const pitch=Math.atan(slope(forward(yaw))),roll=-Math.atan(slope(right(yaw)))
    at[2]=this.soil(at)
    return {p:at,yaw,pitch,roll}
  }
  plan() {
    const w=this.intent
    const error=wrap(w.heading-this.h), v=this.speed
    const goal=abs(error)>1.1 ? 0 : clamp(w.speed,0,1.84)*(1-.52*ease(abs(error),.25,1.1))
    const home=this.feet[this.next]
    const rel=dot(sub(home.p,this.p),forward(this.h))
    const gather=rel<-.16 || abs(wrap(home.yaw-this.h))>.34
    if(v===0 && goal<.06 && abs(error)<.055 && !gather) return
    const end=clamp(goal,v-1.02,v+.88)
    const avg=(end+v)/2
    const kind=avg===0 ? (abs(error)<.055?'gather':'pivot') : !v?'start':!end?'brake':'walk'
    const duration=avg===0?1.13:clamp(1.76/max(.8,v,end),1.0,1.65)
    const ticks=Math.round(duration/tick), sec=ticks*tick
    const limit=.25-.067*ease(avg,.55,1.85)
    const delta=clamp(error,-limit,limit)
    const anchor=this.feet[1-this.next]
    const dist=sec*avg
    const dir=this.h+delta*.5
    const to=add(this.p,mul(forward(dir),dist)), heading=this.h+delta
    const sign=this.next?1:-1
    const wide=ease(abs(delta),.04,.31)
    const width=.185+.108*wide+.11*(1-ease(end,0,.8))
    const lead=end===0?.57:.54+min(.6,.58*end)
    // In a collecting step the two half-metre-wide pads may finish
    // abreast. Widen that print before committing it to the terrain.
    const separation=sub(add(to,xy(heading,sign*width,lead)),anchor.p)
    const gap=.688*(1-ease(abs(dot(separation,forward(heading))),.54,1.02))
    const extra=max(0,gap-sign*dot(separation,right(heading)))
    const landing=this.place(sign,to,heading,width+extra,lead)
    // When cadence slows, the previous stance was short. Keep the toe
    // down until at least 62% of this same-foot stride has support.
    const release=max(.27,.62-.38*(this.lastTicks??ticks)/ticks)
    this.step={kind,ticks,k:0,release,from:this.p,h:this.h,v,end,delta,dist,to,dir,sec,
               anchor,home,landing,sign,foot:this.next}
  }
  advance(dt,wish=this.intent) {
    this.intent=wish
    this.bank+=dt
    while(this.bank+1e-10>=tick) {
      this.bank-=tick
      if(!this.step) this.plan()
      this.update()
    }
    return this.sample()
  }
  update() {
    this.time+=tick
    const s=this.step,w=this.intent
    const follow=(key,goal,tau)=>this[key]+=(goal-this[key])*(1-exp(-tick/tau))
    let lateral=-.044,fall=0,turn=0,work=0
    if(s) {
      const u=++s.k/s.ticks, sign=s.sign
      const progress=s.kind==='back'?ease(u):s.v+s.end>0?(2*s.v*u+(s.end-s.v)*u*u)/(s.v+s.end):0
      // Match both velocity vectors at the step boundary even if
      // the next decision reverses the turn.
      const u0=sub(forward(s.h),forward(s.dir)),u1=sub(forward(s.h+s.delta),forward(s.dir))
      const bend=sub(mul(u0,1-progress),mul(u1,progress))
      this.p=add(lerp(s.from,s.to,progress),mul(bend,s.dist*progress*(1-progress)))
      this.h=s.h+s.delta*ease(u)
      this.speed=s.kind==='back'?6*u*(1-u)*s.dist/s.sec:mix(s.v,s.end,u)*s.dist/max(1e-8,s.sec*(s.v+s.end)/2)
      turn=s.delta*6*u*(1-u)/s.sec
      lateral=-sign*(.142-.044*ease(this.speed,.5,1.6))*sin(PI*u)
      fall=-.045*cos(2*PI*(u-.09))-.054*(s.kind==='start'?sin(PI*u):0)
      work=1
      if(s.k===s.ticks) {
        this.feet[s.foot]=s.landing
        this.events.push({time:this.time,foot:s.foot?'HR':'HL',kind:s.kind,
                          at:[s.landing.p[0],s.landing.p[2],-s.landing.p[1]]})
        this.next=1-s.foot
        this.lastTicks=s.ticks
        this.speed=s.end;this.step=null
      }
    }
    follow('weight',lateral,.105)
    follow('dip',fall,.12)
    follow('lift',work,.33)
    follow('turnRate',turn,.33)
    follow('body',this.speed,.32)
    follow('tired',this.body/2,4.5)
    this.breath+=tick*(.51+.87*this.tired)
    const trail=w.interest==='ground'?1-.45*ease(this.body,1.06,1.82):0
    follow('trail',trail,.35)
    follow('nose',this.trail,.55)
    follow('wind',w.interest==='air'?1:0,.47)
    const bearing=w.bearing??w.heading
    const gaze=clamp(wrap(bearing-this.h),-.76,.76)
    follow('focus',gaze,.19)
    follow('attend',this.focus,.32)
    follow('tail',-.52*this.turnRate+.44*this.weight,.42)
    const terrain=this.feet.map(f=>f.p[2])
    const here=this.soil(this.p)
    follow('floor',.45*here+.55*(terrain[0]+terrain[1])*.5,.35)
    const slope=this.soil(add(this.p,forward(this.h)))-here
    follow('tilt',clamp(slope,-.11,.11),.45)
  }
  pad(k) {
    const s=this.step, start=this.feet[k]
    let {p,yaw,pitch,roll}=start
    let lift=0,fold=0,heel=0,tip=0,down=true
    if(s && s.foot===k) {
      const phase=s.k/s.ticks, t=clamp((phase-s.release)/(1-s.release),0,1), end=s.landing
      const u=phase<=s.release?.27*phase/s.release:.27+.73*t
      const blend=ease(t)
      down=phase<=s.release
      fold=sin(PI*t)**2
      const travel=clamp(hypot(...sub(end.p,p))/3.4,.24,1)
      lift=(.098+.072*travel)*fold
      p=add(lerp(p,end.p,blend),xy(s.h+s.delta*blend,s.sign*(.21+.088*travel)*fold,0))
      yaw+=wrap(end.yaw-yaw)*blend
      pitch=mix(pitch,end.pitch,blend);roll=mix(roll,end.roll,blend)
      heel=travel*rad*38*ease(u,.055,.39)*(1-ease(u,.43,1))
      tip=travel*rad*19*ease(u,.27,.52)*(1-ease(u,.52,.98))
    }
    // Rotate the rear pad around the toe joint, and that joint around
    // the distal contact. The loaded toe must not orbit the ankle.
    const base=rot(pitch,yaw,roll),r=mm(base,rot(-heel)),toe=mm(base,rot(-tip))
    const ball=point([base,p],[0,0,.164+lift])
    const digit=[0,.235,-.08],pad=[0,.342,-.089]
    const joint=add(add(ball,vec(base,digit)),sub(vec(base,pad),vec(toe,pad)))
    return {ball:sub(joint,vec(r,digit)),joint,r,toe,yaw,fold,down,flat:down && heel===0}
  }
  sample() {
    const t=this.time,h=this.h,b=this.bind,J=b.joint
    const pads=[this.pad(0),this.pad(1)]
    const air=.5-.5*cos(this.breath)
    const low=.92*this.nose,high=this.wind
    const sniff=low+high
    const sway=this.weight+.014*sin(t*.96)
    const hips=add(this.p,xy(h,sway,-.104*low+.017*sin(t*.67)))
    hips[2]=this.floor-.048-.055*this.lift+this.dip-.077*low+.012*air
    const pitch=this.tilt*.74+rad*(.12-.67*this.body-13.6*low+1.35*high)
    const yaw=rad*1.84*dot(sub(pads[1].ball,pads[0].ball),forward(h))
    const roll=-.23*sway-.09*this.turnRate
    const hipR=rot(pitch,h+yaw,roll)
    const legs=pads.map((f,k)=>{
      const hp=point(pivot(hipR,J.pelvis,add(J.pelvis,hips)),[(k?1:-1)*b.hip[0],0,b.hip[2]])
      const reach=dot(sub(f.ball,hp),forward(h))
      const up=rad*clamp(20+17*reach-7*f.fold,-7,43)
      const ankle=add(f.ball,vec(rot(0,f.yaw),[0,-sin(up)*b.lengths.mt,cos(up)*b.lengths.mt]))
      // Uneven footprints limit the height of the pelvis before the
      // thigh and shin can straighten. Ease into that limit.
      const [x,y,z]=sub(hp,ankle)
      const extra=z-sqrt(max(0,2.219**2-x*x-y*y))
      hips[2]-=.5*(extra+hypot(extra,.026))
      return {ankle,reach}
    })
    const M={pelvis:pivot(hipR,J.pelvis,add(J.pelvis,hips))}
    const set=(k,p,y,r)=>M[k]=chain(M[b.parent[k]],pivot(rot(p,y,r),J[k]))
    for(let i=1;i<=4;i++)
      set('d'+i,rad*(.16+.16*air-1.96*low),(.13*this.attend-yaw)*.25,-.21*roll)
    const breathSniff=sniff*(.48+.52*cos(5.1*t+.65*sin(t)))
    const look=this.attend*(1-.65*low)+.064*sin(t*.72)+.062*low*sin(2.1*t)
    const neck=[-12,-10,-7,-4,1,2]
    const nod=rad*(1.25*breathSniff+1.7*high*sin(1.84*t))
    const damp=-.77*this.dip-.006*air
    for(let i=1;i<=6;i++)
      set('n'+i,rad*(neck[i-1]*low+high*1.52)+(i<=3?damp*.25:0)+nod*.12,
          .114*look,-.016*look)
    set('head',rad*(15*low+4.5*high-1.1)+nod*.35-.75*damp,.18*look+.12*(this.focus-this.attend),.07*look)
    M.jaw=M.head
    for(let i=1;i<=8;i++) {
      const w=[.49,.33,.18][i-1]??0
      set('t'+i,rad*.13+w*(-pitch+rad*(1.5*this.dip/.045+.38*air)),
          w*(-yaw+this.tail+.055*sin(t*.58)),w*(-.85*roll))
    }
    for(const [k,parent] of [['belly','d1'],['chest','d2']]) {
      const a=air*(k==='belly'?.017:.025)
      const p=add(J[k],[0,0,-.33*this.dip])
      M[k]=chain(M[parent],pivot([[1+a,0,0],[0,1,0],[0,0,1+.48*a]],J[k],p))
    }
    const leg=(k,p,r)=>{
      const [v,base]=b.rest[k]
      M[k]=pivot(mm(r,trans(base)),v,p)
    }
    const metrics=[]
    for(let k=0;k<2;k++) {
      const s=k?1:-1, side=k?'.R':'.L', mirror=v=>[s*v[0],v[1],v[2]]
      const eye='eye'+side
      M[eye]=chain(M.head,pivot(rot(0,s*rad*(11+4*sniff)+clamp(this.focus-this.attend,-.12,.12)),J[eye]))
      const f=pads[k],hip=point(M.pelvis,mirror(b.hip))
      const {ankle,reach}=legs[k]
      const ray=sub(ankle,hip),d=hypot(...ray),u=unit(ray)
      const l=b.lengths.femur,m=b.lengths.tibia
      const a=(l*l-m*m+d*d)/(2*d)
      const pole=vec(M.pelvis[0],[s*(.15+.055*f.fold),1,.1])
      const knee=add(hip,add(mul(u,a),mul(unit(sub(pole,mul(u,dot(pole,u)))),sqrt(max(0,l*l-a*a)))))
      let normal=cross(ray,pole)
      if(dot(normal,right(h))<0) normal=mul(normal,-1)
      leg('femur'+side,hip,frame(sub(knee,hip),normal))
      leg('tibia'+side,knee,frame(sub(ankle,knee),normal))
      leg('mt'+side,ankle,frame(sub(f.ball,ankle),right(f.yaw)))
      leg('foot'+side,f.ball,f.r);leg('toe'+side,f.joint,f.toe)
      metrics.push([reach,d/(l+m)])
      M['scap'+side]=M.d4
      const gl=point(M.d4,mirror(b.shoulder))
      const back=rad*(32+2*s+6*s*sway/.12+5*low)
      const arm=unit(vec(M.d4[0],[s*sin(.108),-sin(back),-cos(back)]))
      const front=vec(M.d4[0],[0,1,0])
      const tangent=unit(sub(front,mul(arm,dot(front,arm))))
      const flex=deg=>add(mul(arm,-cos(rad*deg)),mul(tangent,sin(rad*deg)))
      const angle=98+3*s+3*air+3*low
      const elbow=add(gl,mul(arm,b.lengths.humerus)),fore=flex(angle),hand=flex(angle+12)
      const wrist=add(elbow,mul(fore,b.lengths.forearm))
      const n=cross(fore,arm)
      leg('hum'+side,gl,frame(arm,n));leg('fore'+side,elbow,frame(fore,n))
      leg('mc'+side,wrist,frame(hand,n));leg('hand'+side,add(wrist,mul(hand,b.lengths.mc)),frame(hand,n))
    }
    const blink=ease(sin(.627*t+.65*sin(.23*t)),.995,.9997)
    const nostril=clamp(.08+.47*air+.57*breathSniff,0,1)
    const shape=[.58*air,.8*breathSniff,blink,blink,nostril,nostril,...pads.map(f=>ease(f.fold,0,.26))]
    const bones=new Float32Array(12*b.names.length)
    b.names.forEach((k,i)=>{
      const [r,p]=M[k]
      for(let j=0;j<3;j++) {
        const o=12*i+4*j
        bones.set(r[j],o);bones[o+3]=p[j]
      }
    })
    return {bones,shape,metrics,down:pads.map(p=>p.down),flat:pads.map(p=>p.flat),
      x:this.p[0],z:-this.p[1],turn:h,speed:this.speed,time:t,kind:this.step?.kind??'stand',
      low,high}
  }
  drain() {return this.events.splice(0)}
}

// Same world-space 3x4 palette as Animal.update, before extra skin channels.
export function writeSkin(sample,inv,image,offset=0) {
  const m=sample.bones
  for(let j=0;j<m.length;j+=12) {
    for(let k=0;k<3;k++) {
      const i=j+[0,8,4][k],o=offset+j+k*4,s=k===2?-1:1
      const a=s*m[i],b=s*m[i+2],c=-s*m[i+1]
      for(let l=0;l<4;l++)
        image[o+l]=a*inv[j+l]+b*inv[j+4+l]+c*inv[j+8+l]+(l===3?s*m[i+3]:0)
    }
  }
}
