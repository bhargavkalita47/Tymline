import {memo} from 'react'
import {GlassLayer} from './glass-layer'
import {GlassCard} from './glass-card'

export const Finish=memo(function Finish({tinted=false,floating=false}){
  return <GlassLayer surface="hybrid" material={tinted?'tinted':'clear'} floating={floating}/>
})
export const Card=GlassCard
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
