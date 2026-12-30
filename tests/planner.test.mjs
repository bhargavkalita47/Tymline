import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,shift,month,monday,plan,total,record,change,openSlot,repeatDays,overlaps,markDate,blank,emptyNote,hasText,journalStats} from '../src/model.mjs'

function legacy(day) {
  const templates = [
    ['Morning walk',420,60,0,'walk'],
    ['Deep work',540,150,1,'focus','minutes',90],
    ['Lunch break',750,60,2,'eat'],
    ['Design session',870,120,3,'pen','minutes',60],
    ['Workout',1080,75,4,'gym'],
    ['Wind down',1275,90,1,'moon'],
    ['Read a book',null,30,6,'book','minutes',20],
    ['Drink water',null,30,5,'water','count',8]
  ]
  return {version:1, tasks:templates.map(([title,time,len,color,icon,unit='check',goal=1],i)=>({
    id:'starter'+i,title,time,len,color,icon,unit,goal,from:day,days:repeatDays,starter:true,notes:''
  })), log:{}, skip:{}, sleep:{}, notes:[], timer:null, prefs:{full:false,plus:false}}
}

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
  const s=legacy(today)
  assert.equal(plan(s,'2026-12-28').length,0)
  assert.deepEqual(total(plan(s,today)),{done:0,count:8,pct:0,duration:555})
  assert.equal(openSlot(plan(s,today)),690)
  assert.equal(openSlot([{time:0,len:1440}]),null)
})
test('one-time untimed task is isolated to the chosen date and contributes no scheduled time',()=>{
  const s=legacy(today)
  const task={...s.tasks[0],title:'Call',days:[],time:null,from:future}
  const state=change(s,future,null,task)
  assert.equal(plan(state,future).at(-1).title,'Call')
  assert.equal(total(plan(state,future)).duration,555)
  for (const d of [today,shift(future,-1),shift(future,1)]) assert.equal(plan(state,d).length,8)
})
test('completion and undo are idempotent and independent per date',()=>{
  const s=legacy(today),id=s.tasks[0].id
  const checked=record(record(s,today,id,1),today,id,1)
  assert.equal(plan(checked,today)[0].done,true)
  assert.equal(plan(checked,next)[0].done,false)
  assert.equal(total(plan(record(checked,today,id,0),today)).done,0)
  assert.equal(journalStats(checked.notes,next).streak,0)
})
test('custom weekdays recur only on their chosen weekdays from the start date',()=>{
  const s=legacy(today)
  const state=change(s,today,null,{...s.tasks[0],title:'Weekly',days:[2]})
  assert.equal(plan(state,today).length,9)
  assert.equal(plan(state,next).length,8)
  assert.equal(plan(state,future).length,9)
})
test('one-off edits to recurring tasks preserve original dates and progress',()=>{
  const s=legacy(today),t=s.tasks[0]
  const state=change(record(s,next,t.id,1),next,t,{...t,from:next,time:360,days:[]})
  assert.equal(plan(state,today)[0].time,420)
  assert.equal(plan(state,next)[0].time,360)
  assert.equal(plan(state,next)[0].done,true)
  assert.equal(plan(state,future)[0].time,420)
})
test('series edits retain historical labels and future single-day exceptions',()=>{
  const s=legacy(today),t=s.tasks[0]
  let state=change(s,future,t,{...t,title:'Long walk',from:future,days:[]})
  state=change(state,next,t,{...t,title:'Run',from:next},'series')
  assert.equal(plan(state,today)[0].title,t.title)
  assert.equal(plan(state,next)[0].title,'Run')
  assert.equal(plan(state,future)[0].title,'Long walk')
  assert.equal(plan(state,future).length,8)
  assert.equal(plan(state,shift(future,1))[0].title,'Run')
})
test('removing one occurrence preserves all other dates',()=>{
  const s=legacy(today),state=change(s,next,s.tasks[0],null)
  assert.equal(plan(state,next).length,7)
  assert.equal(plan(state,today).length,8)
  assert.equal(plan(state,future).length,8)
})
test('journal title and blocks survive serialization without interpreting markup',()=>{
  const note=emptyNote(next)
  assert.equal(hasText(note),false)
  note.blocks=[blank('heading','<Hi>'),{...blank('todo','Read'),checked:true}]
  assert.equal(hasText(note),true)
  assert.deepEqual(JSON.parse(JSON.stringify(note)),note)
})
test('date markers are independent from task completion',()=>{
  const s=legacy(today),one=markDate(s,future)
  assert.equal(one.marked[future],true)
  assert.equal(total(plan(one,future)).done,0)
  assert.deepEqual(markDate(one,future).marked,{})
})

test('journal rewards ignore blank, duplicate and future dates',()=>{
  const note=day=>({...emptyNote(day),blocks:[blank('text','Hello')]})
  const notes=[note(today),note(today),note(next),emptyNote('2026-12-28'),note(future)]
  assert.deepEqual(journalStats(notes,next),{points:20,streak:2})
  assert.equal(journalStats(notes,shift(next,1)).streak,2)
  assert.equal(journalStats(notes,shift(next,2)).streak,0)
})
test('overlaps depend on the exact active colours, independently of order',()=>{
  const a={time:60,len:60,color:0},b={time:90,len:60,color:1},c={time:95,len:5,color:2}
  const parts=overlaps([a,b,c])
  assert.deepEqual(parts.map(p=>[p.start,p.end]),[[90,95],[95,100],[100,120]])
  assert.deepEqual(parts,overlaps([c,b,a]))
  assert.notEqual(parts[0].color,parts[1].color)
  assert.notEqual(parts[0].color,overlaps([a,c])[0].color)
  assert.deepEqual(overlaps([a,{...b,time:120},{...b,time:null}]),[])
  assert.equal(overlaps([a,a]).length,1)
})
test('a new calendar starts empty and events do not count toward completion',()=>{
  const s=start()
  assert.deepEqual(plan(s,today),[])
  const event={event:true,from:today,time:540,len:60,days:[]}
  assert.deepEqual(total(plan(change(s,today,null,event),today)),{done:0,count:0,pct:0,duration:60})
})
