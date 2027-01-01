import {Roarer} from '../voice/roarer.mjs'
import {adjust,read,write,chain,pivot,rot,point,world,unit,lerp,add,wrap,ease,clamp,rad,sin,cos,exp} from '../contact/space.mjs'
export {writeSkin,channels} from '../voice/roarer.mjs'

const dt=1/120, head=[11,12,43,44], neck=[5,6,7,8,9,10,...head]
const trunk=[1,2,3,4,...neck,26,27,28,29,30,36,37,38,39,40,41,42]
const tail=[13,14,15,16,17,18,19,20]
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
const outlet=f=>{
  const h=read(f.bones,11),j=read(f.bones,12)
  return {time:f.time,gape:f.gape,at:world(lerp(point(h,[0,4.93,3.22]),point(j,[0,4.91,3.12]),.5)),
    dir:world(unit(add(h[0].map(r=>r[1]),j[0].map(r=>r[1]))))}
}

// GUESS. All envelopes use the gait clock, including when the mind holds a wish.
export class Charge extends Roarer {
  constructor(bind,ground,options={}){
    super(bind,ground,options)
    this.terrain=ground
    this.seed39=options.seed??39
    this.hits=[];this.used=new Set()
    this.mode='idle';this.age=0;this.serial=0
    this.drive=this.heat=this.bankLean=this.track=this.blow=this.kick=this.air=0
    this.padAge=10;this.slideAge=10;this.side39=1;this.grudge=0
  }
  drainContacts(){return this.hits.splice(0)}
  plan(){
    super.plan()
    const s=this.step
    // Shorten the unloaded reset, never the travelling stride or its reach.
    if(s&&this.mode!=='idle'&&s.dist===0&&Math.abs(s.delta)>.08){
      s.ticks=Math.min(s.ticks,60)
      s.sec=s.ticks*dt
      s.landing.hit=this.time+s.sec
    }
  }
  advance(seconds,w=this.request39??{}){
    const action=w.do??w.action??'charge'
    if(this.mode==='idle'&&!['charge','strike','miss','giveUp'].includes(action))return super.advance(seconds,w)
    if(w!==this.request39){
      this.request39=w
      this.forecast=(w.contacts??[]).map(o=>({...o,due:this.time+o.eta}))
    }
    let left=this.bank+seconds,f
    this.bank=0
    while(left+1e-10>=dt){
      left-=dt
      const target=w.target??w.look
      const aim=target?Math.atan2(this.p[0]-target[0],-this.p[1]-target[2]):w.heading??this.h
      if(action!==this.edge39){
        this.edge39=action
        const mode=['charge','strike','miss','giveUp'].includes(action)?action:'giveUp'
        if(mode==='miss'){
          this.past=this.h;this.grudge=.38
          this.cut=wrap(aim-this.h)<0?-1:1
        }
        if(mode==='charge'&&this.mode!=='charge'){
          this.nextCry=this.time+.28
          if(this.mode!=='miss')this.grudge=0
        }
        if(mode!=='charge'&&this.cry)this.cutCry=this.cry
        if(mode!=='charge')this.cry=null
        this.mode=mode;this.age=0
      }
      const t=this.age+=dt
      const miss=this.mode==='miss',stop=this.mode==='giveUp'
      if(miss&&t>1.55){this.mode='charge';this.age=0;this.nextCry=this.time+.08}
      const heading=miss?(t<.46?this.past:this.past+this.cut*clamp(this.cut*wrap(aim-this.past)<-.5?Math.PI:this.cut*wrap(aim-this.past),1.5,Math.PI)):w.heading??aim
      this.goal=target
      this.range=w.distance??(target?Math.hypot(target[0]-this.p[0],target[2]+this.p[1]):25)
      const follow=(k,v,tau)=>this[k]+=(v-this[k])*(1-exp(-dt/tau))
      follow('heat',clamp((w.fury??.8)+this.grudge),.16)
      follow('drive',stop?0:1,stop?.43:.15)
      follow('track',clamp(wrap(aim-this.h),-.43,.43),.19)
      const turn=clamp(wrap(heading-this.h)*1.7,-1,1)*ease(this.speed,1,5)
      follow('bankLean',turn,.21)
      this.padAge+=dt;this.slideAge+=dt
      this.blow*=exp(-dt/.14);this.kick*=exp(-dt/.19)
      this.air*=exp(-dt/.065)
      if(this.mode==='charge'&&!this.cry&&this.time>=this.nextCry){
        const n=++this.serial,u=.5+.5*sin(n*4.1+this.seed39)
        const length=.71+.64*u+.18*this.heat
        this.cry={name:`rush-${n}`,start:this.time+dt,length,peak:.18+.16*u}
        this.nextCry=this.time+length+.35+.43*(1-u)
      }
      const c=this.cry
      if(c){
        const u=(this.time+dt-c.start)/c.length
        this.air=pulse(u,0,c.peak,.66,1)*(.94+.06*sin(18*u+c.peak*30))
      }
      const s=this.step
      if(this.slider&&this.slideAge<.17){
        const d=.115*(ease(this.slideAge,0,.16)-ease(this.slideAge-dt,0,.16))*this.skidSign
        const p=this.slider.p
        p[0]+=d*cos(this.skidH);p[1]+=d*sin(this.skidH)
        p[2]+=this.terrain(p[0],-p[1]).height-this.oldHeight
        this.oldHeight=this.terrain(p[0],-p[1]).height
      }
      for(const o of this.forecast??[]){
        const id=o.id??o.point.join(',')
        if(o.due>this.time+dt+1e-8||this.used.has(id)||o.thickness>.14||stop)continue
        this.used.add(id)
        const [x,y,z]=o.point,side=(x-this.p[0])*cos(this.h)-(z+this.p[1])*sin(this.h)
        const part=o.height>2.2&&Math.abs(side)<.44?'snout':Math.abs(side)>.32?'shoulder':'chest'
        const force=clamp((.23+.77*o.thickness/.14)*(.23+this.speed/8))
        this.blow=force;this.kick=(side<0?-1:1)*force
        this.hits.push({id,part,time:this.time+dt,at:[x,y+Math.min(o.height,part==='snout'?2.48:1.99),z],force})
      }
      f=super.advance(dt,{action:this.grudge&&this.speed<1?'walk':'rush',heading:stop?this.h:heading,bearing:stop?this.h:heading,speed:stop?0:miss&&t>.46?3.6:w.speed??7.15})
      if(s&&!this.step&&s.landing){
        this.padAge=0;this.side39=s.sign
        if(Math.abs(turn)>.58&&this.slideAge>1.35&&this.speed>3.5){
          this.slider=s.landing;this.slideAge=0;this.skidSign=Math.sign(turn);this.skidH=this.h
          const [x,z]=this.slider.p
          this.oldHeight=this.terrain(x,-z).height
          this.hits.push({part:'skid',time:this.time,at:world(this.slider.p),force:Math.abs(turn),foot:s.foot})
        }
      }
      const emit=(state,call)=>{if(f&&f.bones)this.voice.push({state,...call,...outlet(f)})} /* W-film: no picture while he steps over a log (timber.ts): no call then, not a crash */
      if(this.cutCry){emit('cut',this.cutCry);this.cutCry=null}
      if(c){
        const a=this.time-c.start
        if(a<dt-.00001)emit('open',c)
        if(a>=c.length*c.peak&&a-dt<c.length*c.peak)emit('peak',c)
        if(this.padAge===0&&a>0)emit('break',c)
        if(a>=c.length){emit('out',c);this.cry=null}
      }else if(this.padAge===0||stop&&Math.floor(t*2)!==Math.floor((t-dt)*2))emit('breath',{name:'pant',length:.25})
      if(stop&&t>2.6&&!this.speed&&action!=='giveUp'){
        this.mode='idle';this.edge39=null;this.drive=0
        this.bank=left
        return super.advance(0,w)
      }
    }
    this.bank=left
    return f??this.sample()
  }
  sample(){
    if(!this.mode||this.mode==='idle')return super.sample()
    const t=this.age,d=this.drive,h=this.heat,v=ease(this.speed,1,7),a=this.padAge
    const catchUp=pulse(this.slideAge,0,.14,.15,.46)
    const lean=this.bankLean*(1+.45*catchUp)
    const wave=(lag)=>sin(22*(a-lag))*exp(-7*Math.max(0,a-lag))*ease(a,lag,lag+.045)
    const load=d*v*(.68+.32*h),hit=wave(0)*load,late=wave(.065)*load
    const set=this.mode==='charge'?pulse(t,0,.18,.2,.62):0
    const wind=this.mode==='giveUp'?pulse(t,0,.32,1.6,2.6):0
    const bite=this.mode==='strike'?ease(t,0,.55):0
    const dip=this.dip,weight=this.weight
    this.dip-=.075*hit+.118*set+.09*wind+.052*catchUp
    this.weight-=.079*lean*d
    const f=super.sample()
    this.dip=dip;this.weight=weight
    const B=f.bones,J=this.bind.joint,R=rot(0,f.turn),I=rot(0,-f.turn),O=[0,0,0]
    const bend=(ids,p,y=0,r=0)=>{
      const q=point(read(B,ids[0]),J[this.bind.names[ids[0]]])
      adjust(B,ids,pivot(chain([R,O],chain([rot(p,y,r),O],[I,O]))[0],q))
    }
    const voice=this.air*(1-.24*wave(.03)),near=1-ease(this.range,5,18)
    bend(trunk,-d*(.067+.047*near)-.066*set-.031*hit+.06*this.blow-.041*wind,
      .037*this.kick+.026*this.side39*hit,-.24*lean*d+.055*this.side39*hit)
    bend(neck,.113*voice-.047*late+.09*this.blow-.04*set,.61*d*this.track+.084*this.kick)
    bend(head,.07*voice-.08*d*near+.04*wind*sin(10*t),.28*d*this.track,.097*lean*d+.071*late*this.side39)
    bend(tail,-.074*d+.031*late,-.21*lean*d-.067*hit*this.side39)
    bend(tail.slice(3),.035*late,-.097*this.side39*late-.1*d*lean)
    for(const i of [41,42]){
      const sag=.059*wave(i===41?.055:.09)*load+.023*wind*sin(10*t)
      B[i*12+11]-=sag
      B[i*12+3]+=sag*this.side39*cos(f.turn)
      B[i*12+7]+=sag*this.side39*sin(f.turn)
    }
    if(bite&&this.goal){
      const [x,y,z]=this.goal
      const tip=point(read(B,11),[0,5.002,3.19])
      bend(trunk,clamp((y-tip[2])/4.5,-.26,.13)*bite,clamp(((tip[0]-x)*cos(f.turn)+(tip[1]+z)*sin(f.turn))/4.5,-.27,.27)*bite)
    }
    const gape=clamp((1-d)*f.gape+d*(10+4*h+2.2*sin(10*this.time))+voice*(21+6*h)+wind*(9+5*sin(10*t))+36*ease(bite,0,.6),0,41)
    write(B,12,chain(read(B,11),pivot(rot(-gape*rad),J.jaw)))
    f.shape[8]=clamp(gape/25);f.shape[9]=clamp(.27*d+.68*voice+.17*late+.31*wind)
    return {...f,gape,wide:clamp((gape-25)/20),charge:this.mode,fury:h,pressure:voice,
      mouth:world(point(read(B,11),[0,4.72,3.17])),spit:clamp(voice*late+this.blow),skid:catchUp}
  }
}
