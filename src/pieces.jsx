import {GlassDialog,GlassDialogContent,GlassDialogTitle} from './components/liquid-glass/glass-dialog'
import {Button,Checkbox} from './components/liquid-glass/finish'
import {X} from 'lucide-react'
import {native} from './mobile.mjs'

const paneOptics={frostMix:1,saturation:1.05,dark:{tintColor:'#25262b'}}
export function Pane({title,close,children,picker=false}){
  return <GlassDialog open onOpenChange={v=>{if(!v)close()}}>
    <GlassDialogContent dim={0.5} tint={0.84} blur={19} optics={paneOptics} className={'planner-pane'+(picker?' picker':'')} aria-label={title}>
      <div className="section-title pane-top">
        <GlassDialogTitle>{title}</GlassDialogTitle>
        <Button className="round cap" aria-label={picker?'Close picker':'Close'} onClick={close}><X size={19}/></Button>
      </div>
      <div className={picker?'picker-body':'sheet'}>{children}</div>
    </GlassDialogContent>
  </GlassDialog>
}

export function Notify({on,change,detail,children}){
  const blocked=on&&native?.alertStatus?.()==='blocked'
  return <div className="notify">
    <Checkbox label="Notify me" description={detail} checked={!!on} color="#488aff" theme="dark"
      onChange={v=>{change(v);if(v)native?.requestAlerts?.()}}/>
    {blocked&&<Button className="allow-alert" size="sm" onClick={()=>native.openAlerts()}>Notifications off · Open settings</Button>}
    {on&&children}
    {on&&!blocked&&native?.precise&&!native.precise()&&<button type="button" className="timing-tip" onClick={()=>native.openTiming()}>Android may delay alerts. Allow precise timing</button>}
  </div>
}

export function RingKey({index}){
  return <svg width="29" height="29" viewBox="0 0 32 32" aria-hidden="true">
    {[13,9,5].map((r,i)=><circle key={i} cx="16" cy="16" r={r} stroke={index===i?'#74abff':'currentColor'}
      opacity={index===i?1:.3} strokeWidth={index===i?3:1.4} fill="none"/>)}
  </svg>
}
