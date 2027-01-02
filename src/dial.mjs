// Rounded annular sector. The duration controls the angle, never the thickness.
export const point=(m,r)=>[180+Math.sin(m*Math.PI/720)*r,180-Math.cos(m*Math.PI/720)*r]
export function sector(start,len,r=135,w=34){
  const hi=r+w/2,lo=r-w/2
  const end=start+Math.min(len,1439.99)
  const corner=Math.min(w*.49,len*.18)
  const turn=r=>corner*720/(Math.PI*r)
  const outer=turn(hi),inner=turn(lo)
  return [
    'M',point(start+outer,hi),
    'A '+hi+' '+hi+' 0',+(end-start-2*outer>720),1,point(end-outer,hi),
    'Q',point(end,hi),point(end,hi-corner),
    'L',point(end,lo+corner),'Q',point(end,lo),point(end-inner,lo),
    'A '+lo+' '+lo+' 0',+(end-start-2*inner>720),0,point(start+inner,lo),
    'Q',point(start,lo),point(start,lo+corner),
    'L',point(start,hi-corner),'Q',point(start,hi),point(start+outer,hi),'Z'
  ].join(' ')
}
export function adjust(t,edge,delta){
  const shift=5*Math.round(delta/5)
  const end=t.time+t.len
  const a=edge==='end'?t.time:Math.max(0,Math.min(edge==='start'?end-5:1440-t.len,t.time+shift))
  const b=edge==='start'?end:edge==='end'?Math.max(a+5,Math.min(1440,end+shift)):a+t.len
  return {...t,time:a,len:b-a}
}
export const deltaAngle=(last,next)=>((next-last+2160)%1440)-720

// The single track stays lighter than the full stack. Keep the clock scale concentric.
export function visibleLayout(hidden=[]){
  let ids=[0,1,2].filter(i=>!hidden.includes(i))
  if(!ids.length)ids=[1]
  const [outer,width,gap]=({1:[145,32,0],2:[150,22,4],3:[152,16,3]})[ids.length]
  return ids.map((id,index)=>({id,width,r:outer-width/2-index*(width+gap)}))
}
export function changeRings(hidden,id){
  const active=visibleLayout(hidden).map(row=>row.id)
  if(active.includes(id)&&active.length===1)return [0,1,2].filter(i=>i!==id)
  return [0,1,2].filter(i=>i===id?active.includes(id):!active.includes(i))
}

// Dial coordinates use a 360-unit viewBox. Keep the invisible controls finger-sized
// on small phones, independently of the number of displayed rings.
export function dialTargets(t,r,diameter) {
  const unit=360/diameter
  const handleRadius=19*unit
  const moveRadius=20*unit
  // Chord distance (not arc length) keeps the centre clear of both handles.
  const halfGap=2*Math.asin(Math.min(1,(handleRadius+moveRadius+2*unit)/(2*r)))*720/Math.PI
  const short=Math.min(t.len,1440-t.len)
  const spread=Math.max(0,halfGap-short/2)*(t.len>720?-1:1)
  const mid=t.time+t.len/2
  const reach=Math.max(t.len/2,Math.asin(Math.min(1,moveRadius/r))*720/Math.PI)
  return {
    handleRadius,moveRadius,mid,spread,
    start:t.time-spread,end:t.time+t.len+spread,
    hitStart:mid-reach,hitEnd:mid+reach
  }
}
