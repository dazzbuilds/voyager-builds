import {Field} from '../field/field.mjs'
import {add,sub,scale,rot,point,pivot,chain,adjust,read,write,sin,cos,exp,PI,rad,clamp,ease,max,min,atan2} from './space.mjs'

const tail=[13,14,15,16,17,18,19,20]
export class Weight extends Field {
  constructor(...args){
    super(...args)
    this.impact=this.after=this.swing=this.drag=this.groundTail=0
    this.exertion=this.resist=this.load=this.buckle=this.struggle=0
  }
  update(){
    const s=this.step
    const f=(key,v,t)=>this[key]+=(v-this[key])*(1-exp(-1/(120*t)))
    const wave=s?cos(2*PI*(s.k+1)/s.ticks)*s.fast:0
    f('impact',wave,.028)
    f('after',this.impact,.054)
    f('swing',this.after,.076)
    f('drag',this.swing,.092)
    f('exertion',this.load,this.load>this.exertion?.31:7)
    super.update()
    this.effort=max(this.effort,this.exertion)
    f('groundTail',ease(this.sit,.16,.94),.26)
  }
  hand(k,gl){
    const f=super.hand(k,gl)
    const push=ease((k?1:-1)*this.resist,.09,.59)
    if(push && f.down){
      const move=[push*.109*sin(this.struggle),push*.046*cos(this.struggle),push*.143]
      f.p=add(f.p,move);f.wr=add(f.wr,move)
      f.fold=.31*push;f.down=false
    }
    return f
  }
  sample(){
    // Solve planted legs again under the shifting trunk, not after moving the skin.
    const dip=this.dip,weight=this.weight,tilt=this.tilt
    this.dip-=this.buckle*.42+this.load*.052
    this.weight+=this.resist*.145
    this.tilt-=this.load*.052
    const pose=super.sample()
    this.dip=dip;this.weight=weight;this.tilt=tilt
    if(this.herd)return pose
    const {bones:a,shape}=pose,J=this.bind.joint,time=pose.time+this.phase
    const joint=i=>point(read(a,i),J[this.bind.names[i]])
    const h=pose.turn,r=rot(0,h)
    const local=(p,y=0)=>chain([r,[0,0,0]],[rot(p,y),[0,0,0]])[0]
    const rotate=(p,y=0)=>chain([local(p,y),[0,0,0]],[rot(0,-h),[0,0,0]])[0]
    const idle=(1-this.lift)*(1-pose.sit)
    for(const [j,s] of [[27,-1],[37,1]]){
      const drift=idle*ease(sin(time*.57+s*1.31)+.34*sin(time*1.15),-.45,.77)
      const loose=drift+this.drive*.35
      const rest=pose.sit*(.55+.45*sin(time*.67+s))
      adjust(a,[j,j+1,j+2,j+3],pivot(rotate(-.17*loose+.043*rest),joint(j)))
      adjust(a,[j+1,j+2,j+3],pivot(rotate(.115*loose+.055*rest),joint(j+1)))
    }
    const base=joint(13)
    const tip=point(read(a,20),[0,-6.25,2.618])
    const floor=this.ground(tip[0],-tip[1]).height
    const lower=atan2(tip[2]-floor+.01,5.57)*this.groundTail
    for(let i=0;i<3;i++){
      const delta=[.51,.31,.18][i]*(lower*1.12+.057*this.groundTail)+[.027*this.after,.031*this.swing,.038*this.drag][i]
      adjust(a,tail.slice(i),pivot(rotate(delta),i?joint(13+i):base))
    }
    if(this.groundTail)for(let i=3;i<=5;i++)
      adjust(a,tail.slice(i),pivot(rotate(-.034*this.groundTail),joint(13+i)))
    const belly=this.bind.names.indexOf('belly')
    const down=-.124*this.after+.049*this.swing
    adjust(a,[belly],[rot(),[0,0,down]])
    adjust(a,[belly+1],[rot(),[0,0,-.038*this.impact]])
    shape[0]=clamp(shape[0]+.31*(this.after+.48*this.drive))
    pose.response=[down,this.swing,this.drag]
    return pose
  }
}
