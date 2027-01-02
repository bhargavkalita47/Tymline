import {colors,colorNames,paletteIds} from './model.mjs'
import {Check} from 'lucide-react'
import {useLayoutEffect,useRef} from 'react'
export function FormError({children,name=false}){
  const ref=useRef(null)
  useLayoutEffect(()=>{
    const el=ref.current
    if(name)el.closest('form').querySelector('input[aria-invalid=true]')?.focus({preventScroll:true})
    el.scrollIntoView({block:'nearest'})
  },[children,name])
  return <small ref={ref} id={name?'name-error':undefined} role="alert" className="warn">{children}</small>
}
import {GlassDialog,GlassDialogContent,GlassDialogTitle} from './components/liquid-glass/glass-dialog'
import {Card,Button,Checkbox} from './components/liquid-glass/finish'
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

export function RingKey({index,visible=[0,1,2]}){
  return <svg width="29" height="29" viewBox="0 0 32 32" aria-hidden="true">
    {visible.map((i,k)=><circle key={i} cx="16" cy="16" r={visible.length===1?11:visible.length===2?[12,6][k]:[13,9,5][k]} stroke={index===i?'#74abff':'currentColor'}
      opacity={index===i?1:.3} strokeWidth={index===i?3:1.4} fill="none"/>)}
  </svg>
}

const choiceOptics={frostMix:1,saturation:1,borderAlpha:0.16,dark:{tintColor:'#37383f'}}
export function ChoiceCard({children}){
  return <Card className="choice-card" surface="liquid" tint={0.91} blur={18} optics={choiceOptics}>{children}</Card>
}

export function Palette({value,choose}){
  const strip=useRef(null)
  const ids=useRef(paletteIds.includes(value)?paletteIds:[...paletteIds.slice(0,-1),value])
  useLayoutEffect(()=>{
    const row=strip.current
    const selected=row.querySelector('[aria-pressed=true]')
    if(!selected)return
    const item=selected.getBoundingClientRect(),bounds=row.getBoundingClientRect()
    if(item.right>bounds.right-4)row.scrollLeft+=item.right-bounds.right+5
    if(item.left<bounds.left+4)row.scrollLeft+=item.left-bounds.left-5
  },[value])
  return <div className="colour-field"><span>Colour</span>
    <div className="palette" ref={strip} role="group" aria-label="Colour">
      {ids.current.map(i=><button key={i} type="button" aria-pressed={value===i} aria-label={colorNames[i]}
        style={{background:colors[i],color:[7,16,17].includes(i)?'white':undefined}} onClick={()=>choose(i)}>
        {value===i&&<Check size={18}/>}
      </button>)}
    </div>
  </div>
}

export function NotesField({value,change}){
  return <label className="direct-notes">Notes<Card className="note-field">
    <textarea aria-label="Notes" placeholder="Optional" rows={value?2:1} value={value??''} onChange={e=>change(e.target.value)}/>
  </Card></label>
}
