import {add,sub,scale,unit,dot,norm,transpose,mm,point,pivot,write,chain,read,rot,wrap,
  clamp,world,max,sqrt,exp,sin,cos} from '../contact/space.mjs'

export const dt=1/120
export const mix=(x,y,t)=>x+(y-x)*t
export function axisAngle(axis,a){
  const [x,y,z]=unit(axis),s=sin(a),c=cos(a),d=1-c
  return [[c+x*x*d,x*y*d-z*s,x*z*d+y*s],[x*y*d+z*s,c+y*y*d,y*z*d-x*s],
          [x*z*d-y*s,y*z*d+x*s,c+z*z*d]]
}
export function knee(base,end,pole,l,m){
  const v=sub(end,base),D=norm(v),u=unit(v),a=(l*l-m*m+D*D)/(2*D)
  return [add(base,add(scale(u,a),scale(unit(sub(pole,scale(u,dot(u,pole)))),sqrt(max(0,l*l-a*a))))),D/(l+m)]
}
export function segment(M,b,n,p,R){
  const [j,basis]=b.rest?.[n]??[b.joint[n],b.basis[n]]
  M[n]=pivot(mm(R,transpose(basis)),j,p)
}
export class Bank {
  constructor(bind,terrain=()=>({height:0}),{x=0,z=0,turn=0,phase=0,seed=1}={}){
    this.bind=bind;this.terrain=terrain;this.phase=phase;this.seed=seed
    this.p=[x,-z,0];this.h=turn;this.time=this.bank=this.v=0
    this.distance=Infinity;this.pressure=this.dwell=this.closeRate=0
    this.events=[];this.step=null;this.next=0
  }
  random(){return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296}
  ground(p){return this.terrain(p[0],-p[1]).height}
  follow(key,target,tau){this[key]=mix(this[key],target,1-exp(-dt/tau))}
  advance(seconds,w={}){
    this.bank+=seconds
    const action=w.do??w.action??'stand',heading=w.heading??this.h
    while(this.bank+1e-10>=dt){
      this.bank-=dt;this.time+=dt
      const [x,,z]=w.look??[]
      const d=w.look?Math.hypot(x-this.p[0],z+this.p[1]):Infinity
      const bearing=w.look?Math.atan2(this.p[0]-x,-z-this.p[1]):w.bearing??heading
      const rate=Number.isFinite(d+this.distance)?(this.distance-d)/dt:0
      this.follow('closeRate',clamp(rate,-480,480),.32)
      this.distance=d
      this.tick(action,heading,bearing,w)
    }
    return this.sample()
  }
  drain(){return this.events.splice(0)}
  pose(M,down,metrics,extra){
    const bones=new Float32Array(this.bind.names.length*12)
    this.bind.names.forEach((n,i)=>write(bones,i,M[n]))
    return {bones,x:this.p[0],z:-this.p[1],turn:this.h,speed:this.v,time:this.time,
      down,flat:down,metrics,kind:this.kind,...extra}
  }
}
