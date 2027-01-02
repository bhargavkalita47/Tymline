import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,plan,finishPlan,record,elapsedPlan} from '../src/model.mjs'
import {report,dayRows} from '../src/life.mjs'
import {parseBackup} from '../src/mobile.mjs'
const day='2026-12-01'
const t={id:'walk',from:day,title:'Walk',time:600,days:[],len:30,color:3}
const state=(item=t)=>({...start(),tasks:[item]})
const open={...t,openEnd:true,len:0,startedAt:+new Date(day+'T10:00:10')}
test('monthly completion ignores future dates without removing scheduled time',()=>{
 const r=report(record(state({...t,days:[0,1,2,3,4,5,6]}),day,t.id,1),day,day,'Month')
 assert.deepEqual([r.done,r.count,r.upcomingCount,r.planned],[1,1,30,930])
})
test('wake-date split deducts both sleep sections without double counting an overlap',()=>{
 const s=state({...t,time:390,len:60})
 s.sleep={[day]:{bed:'23:00',wake:'07:00',diff:480},'2026-12-02':{bed:'23:00',wake:'07:00',diff:480}}
 assert.equal(report(s,day,day,'Day').free,930)
 s.tasks=[{...t,len:60}]
 assert.equal(report(s,day,day,'Day').free,900)
})
test('an explicit start records the true seconds and survives backup',()=>{
 const next=finishPlan(state(open),day,open,new Date(day+'T10:00:27'))
 const [a]=next.activities
 assert.equal(a.end-a.start,17000)
 assert.equal(a.planId,next.tasks[0].id)
 assert.equal(plan(next,day)[0].done,true)
 assert.equal(finishPlan(next,day,open),next)
 assert.equal(parseBackup(JSON.stringify(next)).activities.length,1)
})
test('no inferred activity for a scheduled open appointment',()=>{
 const item={...open,event:true,startedAt:undefined}
 assert.equal(finishPlan(state(item),day,item,new Date(day+'T10:30')).activities,undefined)
})
test('explicit late start finishes on Today with one recording across midnight',()=>{
 const item={...open,time:1439,startedAt:+new Date(day+'T23:59:40')}
 const now=new Date('2026-12-02T00:02:10')
 assert.equal(elapsedPlan(day,item,now),3)
 const next=finishPlan(state(item),day,item,now)
 assert.equal(next.activities.length,1)
 assert.equal(next.activities[0].end-next.activities[0].start,150000)
 assert.ok(dayRows(next,'2026-12-02').some(v=>v.carry&&v.done))
 assert.equal(report(next,'2026-12-02','2026-12-02','Day').planned,2)
})
import {timelineRows} from '../src/life.mjs'
import {change} from '../src/model.mjs'
test('linked recording stays measurable without duplicating its plan',()=>{
 const s=finishPlan(state(open),day,open,new Date(day+'T10:01:10'))
 const rows=dayRows(s,day)
 assert.equal(rows.length,2)
 assert.equal(timelineRows(rows).length,1)
 assert.ok(timelineRows(rows)[0].done)
 assert.equal(timelineRows(rows.filter(r=>r.actual)).length,1)
 const edited=change(s,day,s.tasks[0],{...s.tasks[0],title:'Walk outside'})
 assert.equal(timelineRows(dayRows(edited,day)).length,1)
 const independent={...s.activities[0],id:'other',planId:undefined}
 assert.equal(timelineRows(dayRows({...s,activities:[...s.activities,independent]},day)).length,2)
})
test('linked overnight activity only appears once on each day',()=>{
 const night={...open,time:1439,startedAt:+new Date(day+'T23:59:20')}
 const s=finishPlan(state(night),day,night,new Date('2026-12-02T00:02:00'))
 for(const d of [day,'2026-12-02'])assert.equal(timelineRows(dayRows(s,d)).length,1)
})
import {colors,colorNames,paletteIds} from '../src/model.mjs'
import {ring} from '../src/life.mjs'
test('all colour IDs survive backup and quick tasks use only the inner ring',()=>{
 assert.equal(new Set(paletteIds).size,14)
 assert.equal(colorNames.length,colors.length)
 assert.equal(colors[colorNames.indexOf('Red')],'#E50914')
 for (const color of colors.keys()){
  const s=state({...t,color})
  s.activities=[{id:'a',title:'Quick task',start:open.startedAt,end:open.startedAt+60000,color}]
  const restored=parseBackup(JSON.stringify(s))
  assert.equal(restored.tasks[0].color,color)
  assert.equal(restored.activities[0].color,color)
  assert.equal(ring(dayRows(restored,day).find(row=>row.actual)),2)
 }
})
import {plannerRows} from '../src/life.mjs'
test('finished slider entries belong to their originating ring, including restored backups',()=>{
 for(const [major,event,expected] of [[false,false,1],[true,true,0],[false,true,1]]){
  const item={...open,major,event}
  const s=finishPlan(state(item),day,item,new Date(day+'T10:34:10'))
  const restored=parseBackup(JSON.stringify(s))
  assert.deepEqual(plannerRows(restored,day).map(ring),[expected])
  assert.equal(dayRows(restored,day).filter(r=>r.actual).length,1)
  restored.activities.push({...s.activities[0],planId:undefined,id:'quick'})
  assert.deepEqual(plannerRows(restored,day).map(ring),[expected,2])
 }
})
