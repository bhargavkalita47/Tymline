import {GlassLayer} from './glass-layer'
export {GlassCard as Card} from './glass-card'
export {GlassButton as Button} from './glass-button'
import {GlassInput} from './glass-input'
const fieldOptics={frostMix:1,saturation:1.1,dark:{tintColor:'#383942',tint:0.86}}
export function Input(props){
  return <GlassInput surface="liquid" blur={15} tint={0.86} optics={fieldOptics} {...props}/>
}
export {Checkbox} from './controls/Checkbox'
export {Switch} from './controls/Switch'
export {GlassTabs as Tabs} from './glass-tabs'

export function Finish({tinted=false,floating=false,field=false}){
  if(field)return <GlassLayer surface="liquid" blur={15} tint={0.86} optics={fieldOptics}/>
  return <GlassLayer material={tinted?'tinted':'clear'} floating={floating}/>
}
