import {GlassLayer} from './glass-layer'
export {GlassCard as Card} from './glass-card'
export {GlassButton as Button} from './glass-button'
export {GlassInput as Input} from './glass-input'
export {Checkbox} from './controls/Checkbox'
export {Switch} from './controls/Switch'
export {GlassTabs as Tabs} from './glass-tabs'

export function Finish({tinted=false,floating=false}){
  return <GlassLayer material={tinted?'tinted':'clear'} floating={floating}/>
}
