import {Sleeper} from '../sleeper/sleeper.mjs'
import {angle,upper} from '../contact/pair.mjs'
import {adjust,chain,read,write,pivot,rot,point,world,wrap,clamp,ease,rad,abs,sin,max,min,unit,add,lerp} from '../contact/space.mjs'
export {writeSkin,channels} from '../field/field.mjs'

// Offsets from notice, in 120 Hz ticks. Five ticks per original cue picture.
const clock=new Map([[0,'notice'],[285,'in'],[435,'open'],[490,'peak'],[800,'close'],[880,'out']])
const trunk=[1,2,3,4,...upper,26,27,28,29,30,36,37,38,39,40,41,42]
const tail=[13,14,15,16,17,18,19,20]
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
const dt=1/120

export class Roarer extends Sleeper {
  constructor(...args){
    super(...args)
    this.voice=[]
    this.roared=false
    this.aimAt=null
    this.beat=-1
    this.steady=0
    this.wish={action:'stand',speed:0,heading:this.h}
  }
  drainRoar(){return this.voice.splice(0)}
  advance(seconds,w=this.wish){
    this.wish=w
    const request=(w.do??w.action)==='roar'
    if(request&&!this.roared){
      this.aimAt=w.look?[...w.look]:w.bearing??w.heading??this.h
    }
    if(this.aimAt===null&&!request)return super.advance(seconds,w)
    // A one-decision request survives a long rise or braking step. Do not
    // freeze or restart the locomotion clock while waiting for both pads.
    let left=this.bank+seconds
    this.bank=0
    let f
    while(left+1e-10>=dt){
      left-=dt
      if(this.aimAt===null){
        f=super.advance(dt,request?{action:'inspect',speed:0,heading:this.h,bearing:w.bearing??this.h}:w)
        continue
      }
      const aim=this.aimAt
      const bearing=typeof aim==='number'?aim:Math.atan2(this.p[0]-aim[0],-this.p[1]-aim[2])
      const delta=wrap(bearing-this.h)
      const turning=this.beat<0&&abs(delta)>.48
      if(this.beat>=0)this.beat++
      f=super.advance(dt,{action:'inspect',speed:0,heading:turning?bearing:this.h,bearing,interest:'none'})
      if(this.beat<0){
        this.steady=!turning&&!this.step&&!this.sit&&!this.sip&&!this.vocal&&
          !this.speed&&f.flat.every(Boolean)?this.steady+1:0
        if(this.steady<24)continue
        this.beat=0
        this.roared=true
        this.sign=delta<0?-1:1
        f=this.sample()
      }
      const state=clock.get(this.beat)
      if(state){
        const head=read(f.bones,11),jaw=read(f.bones,12)
        const at=lerp(point(head,[0,4.93,3.22]),point(jaw,[0,4.91,3.12]),.5)
        const dir=unit(add(head[0].map(row=>row[1]),jaw[0].map(row=>row[1])))
        this.voice.push({state,time:this.time,at:world(at),dir:world(dir),gape:f.gape})
      }
      if(this.beat===1320){
        this.aimAt=null;this.beat=-1
        f=this.sample()
      }
    }
    this.bank=left
    return f??this.sample()
  }
  sample(){
    if(!(this.beat>=0))return super.sample()
    const t=this.beat/120,s=this.sign
    const inhale=pulse(t,2.375,3.52,3.62,6.68)
    const brace=pulse(t,1.92,3.37,3.53,4.19)
    const drive=pulse(t,3.44,4.12,4.56,6.45)
    const fall=pulse(t,5.68,6.8,7.03,8.89)
    const tremor=pulse(t,5.9,6.47,6.95,7.58)*sin(15.6*(t-6.03))
    const after=pulse(t,7.32,7.92,8,8.78)+.76*pulse(t,8.91,9.61,9.75,10.94)
    const held=pulse(t,0,1.26,8.79,11)
    const dip=this.dip,weight=this.weight,tilt=this.tilt
    this.dip+=-.305*brace+.061*drive-.267*fall+.043*after
    this.weight+=s*(.119*brace-.089*drive-.048*fall)
    this.tilt+=-.058*brace+.092*drive-.084*fall
    const f=super.sample()
    this.dip=dip;this.weight=weight;this.tilt=tilt
    const B=f.bones,J=this.bind.joint
    const swing=(ids,p,y,r=0)=>{
      const base=point(read(B,ids[0]),J[this.bind.names[ids[0]]])
      adjust(B,ids,pivot(angle(rot(p,y,r),this.h),base))
    }
    swing(trunk,.031*inhale+.025*drive-.037*fall,-s*.082*drive,s*.024*(brace-drive))
    for(let j=0;j<6;j++){
      swing(upper.slice(j),(.065*drive-.076*brace-.048*fall+.027*after)/6,
        (-s*.23*drive+.054*tremor)/6)
    }
    swing(upper.slice(6),.112*drive-.044*fall+.041*tremor,-s*.108*drive+.048*tremor,.092*tremor)
    swing(tail,-.135*brace+.131*drive-.115*fall,s*(.128*brace-.167*drive+.094*fall))
    for(const j of [41,42]){
      const center=point(read(B,j),J[this.bind.names[j]])
      const air=(j===41?.049:.062)*inhale+.031*after
      adjust(B,[j],pivot(angle([[1+air,0,0],[0,1,0],[0,0,1+.66*air]],this.h),center))
    }
    const voice=4.8*pulse(t,3.11,3.625,5.98,6.7)+36.7*pulse(t,3.625,490/120,490/120,6.67)
      +15*pulse(t,4.75,5.74,5.96,6.65)
    const gape=(1-held)*f.gape+voice+7*after
    write(B,12,chain(read(B,11),pivot(rot(-gape*rad),J.jaw)))
    f.shape[0]=clamp(f.shape[0]*(1-held)+.78*inhale+.55*after)
    f.shape[8]=min(1,gape/25)
    f.shape[9]=clamp(.34*inhale+(.64+.043*sin(36*t))*drive+.39*fall)
    for(const j of [2,3]){
      f.shape[j]=max(f.shape[j],pulse(t,6.58,6.68,6.76,6.97))
      f.shape[j+2]=max(f.shape[j+2],inhale,after)
    }
    return {...f,kind:'roar',gape,wide:clamp((gape-25)/20),roar:t,brace,drive,fall,after}
  }
}
