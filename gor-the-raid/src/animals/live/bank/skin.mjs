import {writeSkin} from '../hunter.mjs'
import {axisAngle} from './bank.mjs'
import {rot,mm,vec,world,add,sub} from '../contact/space.mjs'

const swap=[[1,0,0],[0,0,1],[0,-1,0]]
export function palette(bind){
  const inv=new Float32Array(bind.names.length*12)
  bind.names.forEach((_,k)=>{
    const a=bind.inverse?.[k]??[[1,0,0,0],[0,1,0,0],[0,0,1,0]]
    const r=mm(mm(swap,a.map(x=>x.slice(0,3))),rot(Math.PI/2))
    const v=world(a.map(x=>x[3]))
    for(let j=0;j<3;j++)inv.set([...r[j],v[j]],12*k+4*j)
  })
  return (pose,rows,offset=0)=>writeSkin(pose,inv,rows,offset)
}

// Run once before constructing the Anzu BufferAttributes, on the original packed parts.
export function unfold(part,patch){
  const count=part('p').length/4
  if(count!==17350)throw Error('Expected the original 59-bone nest skin')
  const parts={}
  for(const key of ['p','n','c','i','w','b','s0','s1','s2']){
    const src=part(key)
    parts[key]=new src.constructor(src.length+4*patch.v.length)
    parts[key].set(src)
  }
  patch.ids.forEach((id,j)=>{
    parts.b.set(patch.i[j],4*id)
    parts.w.set(patch.w[j],4*id)
  })
  patch.v.forEach((p,k)=>{
    const j=(count+k)*4
    parts.p.set(world(p).map(v=>Math.round(v*32767/2)),j)
    parts.n.set(world(patch.normals[k]).map(v=>Math.round(v*127)),j)
    parts.c.set([117,101,85,32],j)
    parts.i.set([160,0,0,220],j)
    parts.b[j]=patch.bones[k];parts.w[j]=255
  })
  const tri=part('x')
  parts.x=new Uint16Array(tri.length+3*patch.t.length)
  parts.x.set(tri)
  patch.t.forEach((t,i)=>parts.x.set(t.map(j=>j+count),tri.length+3*i))
  return key=>parts[key]??part(key)
}

// Rotate from immutable rest data, so an interruption never accumulates drift.
export function eggDriver(meta,part,bind){
  const {index,center,axis}=bind.shell
  const p=part('mp'),n=part('mn')
  const size=(p.length/4-meta.eggs_from)/30
  if(size!==130)throw Error('Unexpected clutch layout')
  const start=4*(meta.eggs_from+index*size),end=start+4*size
  const P=p.slice(start,end),N=n.slice(start,end)
  const c=world(center),a=world(axis)
  let old=0
  return pose=>{
    if(old===pose.egg)return false
    const r=axisAngle(a,pose.egg)
    for(let j=0;j<P.length;j+=4){
      const v=Array.from(P.subarray(j,j+3),x=>x*meta.half/32767)
      p.set(add(c,vec(r,sub(v,c))).map(x=>Math.round(x*32767/meta.half)),start+j)
      n.set(vec(r,N.subarray(j,j+3)).map(Math.round),start+j)
    }
    old=pose.egg
    return true
  }
}
