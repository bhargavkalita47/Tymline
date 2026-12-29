import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,shift,month,monday,plan,total,record,change,settle,remaining,openSlot,archive,markDate,blank,emptyNote,hasText,streak} from '../src/model.mjs'

const today='2026-12-29', next='2026-12-30', future='2027-01-12'
test('dates follow local calendar days, including leap years and time changes',()=>{
  assert.equal(shift('2026-12-31',1),'2027-01-01')
  assert.equal(shift('2026-03-08',1),'2026-03-09')
  assert.equal(monday('2027-01-03'),'2026-12-28')
  assert.equal(month('2028-01-31',1),'2028-02-29')
  assert.equal(month('2028-03-31',-1),'2028-02-29')
  assert.equal(month('2026-12-12',1),future)
})
test('starter tasks are editable, with no fabricated completions or past history',()=>{
  const s=start(today)
  assert.equal(plan(s,'2026-12-28').length,0)
  assert.deepEqual(total(plan(s,today)),{done:0,count:8,pct:0,duration:555})
  assert.equal(openSlot(plan(s,today)),690)
  assert.equal(openSlot([{time:0,len:1440}]),null)
})
test('one-time untimed task is isolated to the chosen date and contributes no scheduled time',()=>{
  const s=start(today)
  const task={...s.tasks[0],title:'Call',days:[],time:null,from:future}
  const state=change(s,future,null,task)
  assert.equal(plan(state,future).at(-1).title,'Call')
  assert.equal(total(plan(state,future)).duration,555)
  for (const d of [today,shift(future,-1),shift(future,1)]) assert.equal(plan(state,d).length,8)
})
test('completion and undo are idempotent and independent per date',()=>{
  const s=start(today),id=s.tasks[0].id
  const checked=record(record(s,today,id,1),today,id,1)
  assert.equal(plan(checked,today)[0].done,true)
  assert.equal(plan(checked,next)[0].done,false)
  assert.equal(total(plan(record(checked,today,id,0),today)).done,0)
  assert.equal(streak(record(checked,next,id,1),next),2)
})
test('custom weekdays recur only on their chosen weekdays from the start date',()=>{
  const s=start(today)
  const state=change(s,today,null,{...s.tasks[0],title:'Weekly',days:[2]})
  assert.equal(plan(state,today).length,9)
  assert.equal(plan(state,next).length,8)
  assert.equal(plan(state,future).length,9)
})
test('one-off edits to recurring tasks preserve original dates and progress',()=>{
  const s=start(today),t=s.tasks[0]
  const state=change(record(s,next,t.id,1),next,t,{...t,from:next,time:360,days:[]})
  assert.equal(plan(state,today)[0].time,420)
  assert.equal(plan(state,next)[0].time,360)
  assert.equal(plan(state,next)[0].done,true)
  assert.equal(plan(state,future)[0].time,420)
})
test('series edits retain historical labels and future single-day exceptions',()=>{
  const s=start(today),t=s.tasks[0]
  let state=change(s,future,t,{...t,title:'Long walk',from:future,days:[]})
  state=change(state,next,t,{...t,title:'Run',from:next},'series')
  assert.equal(plan(state,today)[0].title,t.title)
  assert.equal(plan(state,next)[0].title,'Run')
  assert.equal(plan(state,future)[0].title,'Long walk')
  assert.equal(plan(state,future).length,8)
  assert.equal(plan(state,shift(future,1))[0].title,'Run')
})
test('removing one occurrence preserves all other dates',()=>{
  const s=start(today),state=change(s,next,s.tasks[0],null)
  assert.equal(plan(state,next).length,7)
  assert.equal(plan(state,today).length,8)
  assert.equal(plan(state,future).length,8)
})
test('archive and restore retain past logs and the gap',()=>{
  const s=start(today),t=s.tasks[0]
  let state=archive(record(s,today,t.id,1),t,today)
  assert.equal(plan(state,today)[0].done,true)
  assert.equal(plan(state,next).length,7)
  state=archive(state,state.tasks[0],future)
  assert.equal(plan(state,next).length,7)
  assert.equal(plan(state,future).length,8)
})
test('pausing, expiration and manual completion resolve a single timer',()=>{
  const s=start(today),t=s.tasks[1]
  s.timer={day:today,id:t.id,goal:t.goal,end:60000}
  assert.equal(remaining(s.timer,59500),1)
  assert.equal(settle(s,59000),s)
  assert.equal(settle(s,60000).timer,null)
  assert.equal(plan(settle(s,70000),today)[1].done,true)
  assert.equal(record(s,today,t.id,1).timer,null)
  s.timer={...s.timer,end:null,seconds:33}
  assert.equal(settle(s,99999),s)
})
test('journal title and blocks survive serialization without interpreting markup',()=>{
  const note=emptyNote(next)
  assert.equal(hasText(note),false)
  note.blocks=[blank('heading','<Hi>'),{...blank('todo','Read'),checked:true}]
  assert.equal(hasText(note),true)
  assert.deepEqual(JSON.parse(JSON.stringify(note)),note)
})
test('date markers are independent from task completion',()=>{
  const s=start(today),one=markDate(s,future)
  assert.equal(one.marked[future],true)
  assert.equal(total(plan(one,future)).done,0)
  assert.deepEqual(markDate(one,future).marked,{})
})

import {sharedTime} from '../src/model.mjs'
test('only the shared minutes change colour, including nested and identical tasks',()=>{
  const a={time:60,len:60},b={time:90,len:60}
  assert.deepEqual(sharedTime([a,b]),[[90,120]])
  assert.deepEqual(sharedTime([a,a]),[[60,120]])
  assert.deepEqual(sharedTime([a,b,{time:95,len:5}]),[[90,120]])
  assert.deepEqual(sharedTime([a,{time:120,len:30},{time:null,len:90}]),[])
  assert.deepEqual(sharedTime([a,{time:61,len:5},{time:90,len:10}]),[[61,66],[90,100]])
})
