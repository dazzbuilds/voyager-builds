const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
const limit=(x,d)=>Math.max(-d,Math.min(x,d))

export class Room {
  side=0
  lean=0
  remaining=0
  held=false

  wish(body,w){
    const action=w.do??w.action,back=action==='back'
    if(back && !this.held && !this.remaining && body.step?.kind!=='back'){
      this.remaining=Math.max(1,Math.min(3,Math.floor(w.steps||1)))
      this.order={...w}
    }
    this.held=back
    if(!back && (this.remaining || body.step?.kind==='back'))w=this.order
    const side=w.noRoom==='right'?1:w.noRoom==='left'?-1:0
    if(side!==this.side)this.start=body.h
    this.side=side
    const retreat=back || this.remaining || body.step?.kind==='back'
    if(!side && !retreat && action!=='pivot')return w
    let heading=w.heading??body.h
    // A side flag is not a swept-volume query. Wait for clearance before a larger turn.
    if(side)heading=this.start+limit(wrap(heading-this.start),.105)
    if(retreat || action==='pivot'){
      const key=retreat?'back':'pivot'
      return {...w,action:key,heading:retreat?body.h:heading,speed:0,bearing:body.h,noRoom:w.noRoom}
    }
    return {...w,heading,speed:w.speed??0,bearing:body.h}
  }

  tick(){
    this.lean+=(this.side-this.lean)*(1-Math.exp(-1/32))
  }

  plan(body,w,stride,seconds,angle){
    if(w.action!=='back' && w.action!=='pivot')return
    const h=body.h,from=body.p
    const dist=this.remaining?stride:0
    const delta=dist?0:limit(wrap(w.heading-h),angle)
    if(!dist && (Math.abs(delta)<.001 || (this.side && Math.abs(this.lean)<.75)))return
    if(dist)this.remaining--
    const ticks=Math.round(120*seconds*Math.sqrt(body.size))
    const to=[from[0]+dist*Math.sin(h),from[1]-dist*Math.cos(h),0]
    return {kind:dist?'back':'pivot',from,to,h,delta,dist,ticks,sec:ticks/120,
      k:0,foot:body.next,v:0,end:0,fast:0}
  }
}
