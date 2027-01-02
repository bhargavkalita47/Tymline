import test from 'node:test'
import assert from 'node:assert/strict'
import {start,shift} from '../src/model.mjs'
import {calendarCounts,plannerRows,marksOn} from '../src/life.mjs'
import {reminderData} from '../src/reminders.mjs'

test('monthly counts match individual days with overnight work, skips, linked activities and private notes',()=>{
 const s=start(),first='2026-12-28',now=+new Date('2027-01-01T11:00:00')
 s.tasks=[{id:'a',from:shift(first,-1),time:1380,len:120,days:[]},{id:'b',from:first,time:480,len:90,days:[1,2,3,4,5]}]
 s.skip[first]=['b']
 s.activities=[{planId:'a',start:+new Date(first+'T00:00:00'),end:+new Date(first+'T00:30:00')}]
 s.running={id:'live',start:now-7200000}
 s.notes=[{day:first,sealed:true},{day:first}]
 s.marks=[{unit:'once',from:first,payment:true},{unit:'day',from:first,step:2}]
 s.marked={[first]:true}
 const days=calendarCounts(s,first,42,now)
 assert.equal(days.size,42)
 for(const [d,counts] of days){
  const marks=marksOn(s,d),bills=marks.filter(m=>m.payment).length
  assert.deepEqual(counts,[plannerRows(s,d,now).length,bills,marks.length-bills+Number(!!s.marked[d]),s.notes.filter(n=>n.day===d).length])
 }
})
test('reminder index distinguishes skips, completion thresholds, events and disabled alerts',()=>{
 const s=start(),from='2027-01-01',next=shift(from,1)
 s.tasks=['a','b','c'].map(id=>({id,from,days:[],notify:id!=='c',goal:2,event:id==='b'}))
 s.skip[from]=['b','c']
 s.log[from]={a:1}
 s.log[next]={a:2,b:2,c:2}
 assert.deepEqual(reminderData(s).map(r=>[r.id,r.paid]),[['a',{[next]:true}],['b',{[from]:true}]])
})
