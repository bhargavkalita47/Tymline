import {memo} from 'react'
import {GlassLayer} from './glass-layer'
import {GlassCard} from './glass-card'

// One shared WebGL engine, with plain parent colours for stationary surfaces.
// Floating layers still sample the local scene, after scrolling comes to rest.
export const Finish=memo(function Finish({tinted=false,floating=false}){
  return <GlassLayer surface="hybrid" material={tinted?'tinted':'clear'}
    uniformBackdrop={!floating} floating={floating} settleScroll={floating}
    pull={false} swell={false} flash={0}/>
})
export function Card(props){
  return <GlassCard {...props} uniformBackdrop adaptive={false} surface="frosted"/>
}
export function GlassToggle({on}){
  return <i className="glass-track" aria-hidden="true">
    <span className="glass-knob" data-glass-host=""><Finish tinted/></span>
  </i>
}

import {surfaceCard} from './glass-popup'
import {PANEL_DARK} from './glass-surface'
const panel=surfaceCard(PANEL_DARK.controls)
export function Panel(props){
  return <GlassCard {...panel} {...props}/>
}
