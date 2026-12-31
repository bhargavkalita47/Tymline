import test from 'node:test'
import assert from 'node:assert/strict'
import {plan,start,record,total,change,restoreDate,repeatConflict,shift,spanMinutes} from '../src/model.mjs'
import {report,dayRows} from '../src/life.mjs'
import {parseBackup} from '../src/mobile.mjs'
import {reminderData} from '../src/reminders.mjs'
const mon='2026-12-28',wed=shift(mon,2),sat=shift(mon,5),sun=shift(mon,6)
const office={id:'work',title:'Office',from:mon,days:[1,2,3,4,5,6],time:540,len:480,color:2,notify:true}
const initial=(t=office)=>({...start(),tasks:[t]})
test('restore one Wednesday without duplicating subsequent weeks or reviving other skips',()=>{
  const later=shift(wed,7)
  let s=change(change(initial(),wed,office,null),later,office,null)
  assert.equal(plan(s,wed).length,0)
  const next={...office,from:wed,title:' OFFICE ',color:4,days:[6,5,4,3,2,1]}
  const {restore}=repeatConflict(s,next)
  s=restoreDate(s,wed,restore)
  assert.equal(s.tasks.length,1)
  assert.equal(plan(s,wed).length,1)
  assert.equal(plan(s,later).length,0)
  assert.equal(repeatConflict(s,next).duplicate,true)
  assert.equal(repeatConflict(s,{...next,time:800}),null)
  assert.equal(reminderData(s).length,6)
})
test('stopping includes future edits and overrides but preserves completed history and separate plans',()=>{
  let s=record(initial(),mon,office.id,1)
  s=change(s,sat,office,{...office,from:sat,title:'New role'},'series')
  s=change(s,shift(mon,8),s.tasks.at(-1),{...office,from:shift(mon,8),days:[]})
  s=change(s,sun,null,{...office,from:sun,days:[]})
  s=change(parseBackup(JSON.stringify(s)),wed,office,null,'series')
  assert.equal(plan(s,mon)[0].done,true)
  assert.equal(plan(s,sun).length,1)
  for(let i=2;i<730;i++)if(i!==6)assert.equal(plan(s,shift(mon,i)).length,0)
  assert.ok(reminderData(s).every(r=>r.unit==='once'||r.until===wed))
})
test('Saturday night shift spills to Sunday once and has a single completion and reminder',()=>{
  const t={...office,time:1380,len:spanMinutes(1380,60),days:[6]}
  const s=record(initial(t),sat,t.id,1)
  const a=dayRows(s,sat),b=dayRows(s,sun)
  assert.equal(a[0].len,60)
  assert.equal(b[0].len,60)
  assert.equal(b[0].on,sat)
  assert.equal(b[0].done,true)
  assert.equal(total(b).count,0)
  const stats=report(s,sun,sun,'Week')
  assert.deepEqual([stats.done,stats.count,stats.planned],[1,1,120])
  assert.equal(reminderData(s).length,1)
  assert.equal(plan(change(s,sat,t,null),sun).length,0)
})
test('consecutive overnight shifts have distinct identities across New Year',()=>{
  const s=initial({...office,time:1380,len:120})
  const [a,b]=plan(s,'2027-01-01')
  assert.notEqual(a.id,b.id)
  assert.equal(a.on,'2026-12-31')
  assert.equal(b.on,'2027-01-01')
  assert.equal(total([a,b]).count,1)
})
test('midnight boundary leaves no empty continuation and equal times yield zero',()=>{
  assert.equal(spanMinutes(420,420),0)
  assert.equal(plan(initial({...office,time:1380,len:spanMinutes(1380,0)}),sun).length,0)
})
test('backup validation rejects impossible dates, invalid colours and duplicate task IDs',()=>{
  for(const t of [{...office,from:'2027-02-29'},{...office,color:-1},{...office,until:'bad'}])
    assert.throws(()=>parseBackup(JSON.stringify(initial(t))))
  assert.throws(()=>parseBackup(JSON.stringify({...start(),tasks:[office,office]})))
})
