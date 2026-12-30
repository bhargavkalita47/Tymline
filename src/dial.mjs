// Rounded annular sector. The duration controls the angle, never the thickness.
export const point=(m,r)=>[180+Math.sin(m*Math.PI/720)*r,180-Math.cos(m*Math.PI/720)*r]
export function sector(start,len){
  const end=start+Math.min(len,1439.99)
  const corner=Math.min(16.9,len*.22)
  const turn=r=>corner*720/(Math.PI*r)
  const outer=turn(152),inner=turn(118)
  return [
    'M',point(start+outer,152),
    'A 152 152 0',+(end-start-2*outer>720),1,point(end-outer,152),
    'Q',point(end,152),point(end,152-corner),
    'L',point(end,118+corner),'Q',point(end,118),point(end-inner,118),
    'A 118 118 0',+(end-start-2*inner>720),0,point(start+inner,118),
    'Q',point(start,118),point(start,118+corner),
    'L',point(start,152-corner),'Q',point(start,152),point(start+outer,152),'Z'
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
