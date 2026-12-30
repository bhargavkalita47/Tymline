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
