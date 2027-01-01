// The mind supplies a visible point or a free slot beside a companion.
// Do not snap the body to a destination when it is already mid-step.
export function approach(pose,point,{gap=1,pace=1.15,action='walk',interest='none'}={}) {
  const dx=point.x-pose.x,dz=point.z-pose.z
  const range=Math.hypot(dx,dz)
  const heading=range>.1?Math.atan2(-dx,-dz):pose.turn
  const speed=Math.min(pace,Math.max(0,(range-gap-.5*pose.speed)*.76))
  return {heading,speed,action,interest,bearing:heading}
}
