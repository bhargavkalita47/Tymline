import test from 'node:test'
import assert from 'node:assert/strict'
import {plan,change,start,elapsedPlan,finishPlan,total,openSlot} from '../src/model.mjs'
import {allocation} from '../src/life.mjs'
import {parseBackup} from '../src/mobile.mjs'
const day='2026-12-31'
const state=change(start(),day,null,{from:day,days:[4],time:1380,openEnd:true,len:0,title:'Trip',color:1,notify:true})
const [row]=plan(state,day)
test('open plans survive backup and reserve no minutes',()=>{
  assert.deepEqual(parseBackup(JSON.stringify(state)),state)
  assert.equal(total([row]).duration,0)
  assert.equal(allocation([row]).total,0)
  assert.equal(openSlot([{...row,time:550}]),540)
})
test('finish one overnight occurrence and keep future start times open',()=>{
  const updated=finishPlan(state,day,row,new Date('2027-01-01T01:15'))
  assert.equal(plan(updated,day)[0].len,60)
  const next=plan(updated,'2027-01-01')[0]
  assert.ok(next.done&&next.carry)
  assert.equal(next.len,75)
  assert.ok(plan(updated,'2027-01-07')[0].openEnd)
  assert.deepEqual(parseBackup(JSON.stringify(updated)),updated)
})
test('avoid guessing an end for a future or stale task',()=>{
  for(const t of ['2026-12-31T22:59','2027-01-02T00:01'])assert.equal(elapsedPlan(day,row,new Date(t)),null)
  assert.equal(elapsedPlan(day,row,new Date('2026-12-31T23:01')),1)
})
