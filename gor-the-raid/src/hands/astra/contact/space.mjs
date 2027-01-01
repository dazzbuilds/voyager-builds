// Internal positions: X, forward, height. Angular inputs are radians.
export const rad=Math.PI/180
export const {sin,cos,hypot,atan2,abs,min,max,sqrt,exp,PI}=Math
export const clamp=(x,a=0,b=1)=>max(a,min(b,x))
export const ease=(x,a=0,b=1)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const wrap=x=>atan2(sin(x),cos(x))
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
export const lerp=(a,b,k)=>add(a,scale(sub(b,a),k))
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const norm=a=>hypot(...a)
export const unit=a=>scale(a,1/max(1e-9,norm(a)))
export const transpose=m=>m[0].map((_,j)=>m.map(r=>r[j]))
export const vec=(m,x)=>m.map(r=>dot(r,x))
export const mm=(a,b)=>transpose(transpose(b).map(x=>vec(a,x)))
export const rot=(p=0,h=0,r=0)=>{
  const a=cos(p),b=sin(p),c=cos(h),d=sin(h),e=cos(r),f=sin(r)
  return [[c*e-d*b*f,-d*a,c*f+d*b*e],[d*e+c*b*f,c*a,d*f-c*b*e],[-a*f,b,a*e]]
}
export const pivot=(r,p,q=p)=>[r,sub(q,vec(r,p))]
export const chain=([r,t],[s,p])=>[mm(r,s),add(vec(r,p),t)]
export const point=([r,t],p)=>add(vec(r,p),t)
export const right=h=>[cos(h),sin(h),0],forward=h=>[-sin(h),cos(h),0]
export const world=p=>[p[0],p[2],-p[1]]
export function read(a,i){
  const r=[],t=[]
  for(let j=12*i;j<12*i+12;j+=4){r.push([a[j],a[j+1],a[j+2]]);t.push(a[j+3])}
  return [r,t]
}
export function write(a,i,[r,t]){
  for(let k=0;k<3;k++){const j=i*12+k*4;a.set(r[k],j);a[j+3]=t[k]}
}
export function adjust(a,indices,m){
  for(const i of indices)write(a,i,chain(m,read(a,i)))
}
export function skin(a,[,influences]){
  const p=[0,0,0]
  for(const [i,w,x,y,z] of influences)for(let k=0;k<3;k++){
    const j=i*12+4*k
    p[k]+=w*(a[j]*x+a[j+1]*y+a[j+2]*z+a[j+3])
  }
  return p
}
