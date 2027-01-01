import {sub,cross} from '../contact/space.mjs'

const fingers=['index','middle','ring','pinky']
export const joints=['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip',
  ...fingers.flatMap(name=>['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']
    .map(bone=>`${name}-finger-${bone}`))]
const offset=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d,p[2]+v[2]*d]
const norm=p=>Math.sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2])
function unit(p){
  const l=1/(norm(p)||1)
  return [p[0]*l,p[1]*l,p[2]*l]
}
const lengths=[[.043,.026,.018],[.046,.029,.019],[.043,.027,.018],[.034,.02,.016]]
const widths=[-.0315,-.0105,.0105,.0305],bases=[.1,.105,.099,.088]
const rest=[.09,.146,.125,.125],bend=[.39,1.23,1.81,1.81]
const thumbR=[.016,.014,.012,.01],fingerR=[.0104,.0096,.0084,.0076]
export function palette(hand,b){
  const {w,f,n}=hand.frame,side=hand.side
  const r=cross(f,n),L=b.length/.19,B=b.width/.088
  const points=new Array(25),axes=new Array(25),radii=new Array(25)
  let index=0
  function put(p,d,radius,x=unit(cross(d,n))){
    points[index]=p
    axes[index]=[x[0],x[1],x[2],x[1]*d[2]-x[2]*d[1],x[2]*d[0]-x[0]*d[2],x[0]*d[1]-x[1]*d[0],-d[0],-d[1],-d[2]]
    radii[index++]=radius*B
  }
  const at=(x,y,z)=>{
    x*=side*B;y*=L;z*=B
    return [w[0]+r[0]*x+f[0]*y+n[0]*z,w[1]+r[1]*x+f[1]*y+n[1]*z,w[2]+r[2]*x+f[2]*y+n[2]*z]
  }
  put(w,f,.02)
  const grip=hand.grip
  const thumb=[at(-.022,.023,-.003),at(-.045,.051,-.007),at(-.055,.078,-.009),at(-.063,.1,-.01)]
  let p=thumb[0]
  for(let i=0;i<4;i++){
    const ray=sub(thumb[Math.min(i+1,3)],thumb[Math.min(i,2)])
    const dir=unit(offset(offset(ray,r,side*grip*.011*i),n,-grip*.011))
    put(p,dir,thumbR[i])
    if(i<3)p=offset(p,dir,norm(ray))
  }
  for(let k=0;k<4;k++){
    const x=widths[k]
    const base=at(x*.56,.019,.001),knuckle=at(x,bases[k],-.002)
    put(base,unit(sub(knuckle,base)),.011)
    const len=lengths[k]
    const straight=unit(offset(f,r,side*(k-1.4)*(.055+.058*hand.load)))
    const axis=cross(straight,n)
    let q=knuckle
    for(let j=0;j<3;j++){
      const curl=hand.curls?.[k]??grip
      const angle=rest[j]*B/L+curl*(1+.07*k)*bend[j]
      const c=Math.cos(angle),s=-Math.sin(angle)
      const dir=[straight[0]*c+n[0]*s,straight[1]*c+n[1]*s,straight[2]*c+n[2]*s]
      const tangent=c<0?[-axis[0],-axis[1],-axis[2]]:axis
      put(q,dir,fingerR[j]*(k===3?.88:1),tangent)
      q=offset(q,dir,len[j]*L)
      if(j===2)put(q,dir,fingerR[3]*(k===3?.88:1),tangent)
    }
  }
  return {points,axes,radii}
}
