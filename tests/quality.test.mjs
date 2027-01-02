import test from 'node:test'
import assert from 'node:assert/strict'
import {start,shift,month,plan,total,emptyNote} from '../src/model.mjs'
import {due,payments,report} from '../src/life.mjs'
import {reminderData} from '../src/reminders.mjs'
import {parseBackup} from '../src/mobile.mjs'
const bill={id:'rent',from:'2028-01-31',title:'Rent',color:2,payment:true,kind:'Rent',unit:'month',step:1,paid:{'2028-01-31':{amount:'500',on:'2028-01-31'}},amount:'650',alert:3,until:'2028-03-01'}
const s={...start(),marks:[bill]}
const round=x=>parseBackup(JSON.stringify(x))
test('cutoff after February 29 retains January payment and stops March alarm',()=>{
 const saved=round(s)
 assert.deepEqual(payments(saved,'2028-01-01','2028-12-31','2028-02-01').map(r=>[r.d,r.upcoming]),[['2028-01-31',false],['2028-02-29',true]])
 assert.equal(reminderData(saved)[0].until,bill.until)
 assert.equal(saved.marks[0].paid[bill.from].amount,'500')
 assert.equal(due({...bill,until:undefined},'2028-03-31'),true)
})
test('all repeat units respect exclusive end',()=>{
 for(const unit of ['day','week','month','year'])for(const step of [1,2,4,12]){
  const d=unit==='day'||unit==='week'?shift(bill.from,step*(unit==='week'?7:1)):month(bill.from,step*(unit==='year'?12:1))
  assert.equal(due({...bill,unit,step,until:d},d),false)
  assert.equal(due({...bill,unit,step,until:shift(d,1)},d),true)
 }
})
test('reject malformed dates, duplicate records and inconsistent sleep',()=>{
 const n=emptyNote(bill.from)
 for(const data of [{marks:[bill,bill]},{notes:[n,n]},{notes:[{...n,blocks:[...n.blocks,...n.blocks]}]},{marks:[{...bill,until:'2028-02-30'}]},{sleep:{[bill.from]:{bed:'23:00',wake:'07:00',diff:90}}}])assert.throws(()=>round({...s,...data}))
 assert.ok(round({...s,sleep:{[bill.from]:{bed:'23:00',wake:'07:00',diff:480}}}))
})
test('overnight plan counts once and splits minutes over New Year',()=>{
 const x={...start(),tasks:[{id:'one',from:'2026-12-31',time:1439,len:30,color:0,title:'Read',days:[]}]}
 const next='2027-01-01'
 assert.equal(total(plan(x,next)).count,0)
 assert.equal(report(x,next,next,'Day').planned,29)
})
