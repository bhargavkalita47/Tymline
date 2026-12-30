import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,shift,change} from '../src/model.mjs'
import {dayRows,allocation,finish,begin,midnight} from '../src/life.mjs'
const d='2026-12-30'
test('overlapping commitments and plans share each minute once',()=>{
 const rows=[{time:0,len:60,major:true,title:'Office'},{time:30,len:60,title:'Call'}]
 assert.equal(allocation(rows).total,90)
 assert.deepEqual(allocation(rows).items.map(t=>t.minutes),[45,45])
})
test('restart, midnight split and repeated stop',()=>{
 const a=midnight(d)
 const s=JSON.parse(JSON.stringify({...start(),running:{...begin(),start:a-15000}}))
 const result=finish(s,a+45000)
 assert.equal(dayRows(result,d)[0].len,.75)
 assert.equal(dayRows(result,shift(d,-1))[0].len,.25)
 assert.equal(finish(result),result)
})
import {due,payments} from '../src/life.mjs'
test('month end, leap years and custom intervals',()=>{
 const e={from:'2024-01-31',unit:'month',step:1}
 assert.ok(due(e,'2024-02-29')&&due(e,'2024-03-31')&&!due(e,'2024-03-29'))
 assert.ok(due({...e,from:'2024-02-29',unit:'year'},'2025-02-28'))
 assert.ok(due({...e,unit:'week',step:2},'2024-02-14'))
 assert.ok(!due({...e,unit:'week',step:2},'2024-02-07'))
 const rows=payments({marks:[{...e,payment:true,paid:{'2024-01-31':{on:d}}}]},e.from,'2024-02-29',e.from)
 assert.deepEqual(rows.map(r=>r.upcoming),[false,true])
})
import {report} from '../src/life.mjs'
test('reported hours stay independent across rings',()=>{
 const s=start()
 s.tasks=[{id:'a',from:d,title:'Work',time:540,len:120,days:[],major:true,event:true},{id:'b',from:d,title:'Study',time:600,len:60,days:[]}]
 const a=midnight(d)+540*60000
 s.activities=[{id:'c',title:'Work',start:a,end:a+90*60000}]
 const r=report(s,d,d,'Day',a+90*60000)
 assert.deepEqual([r.planned,r.actual,r.free,r.missing,r.accuracy],[120,90,1320,540,100])
})
import {parseBackup} from '../src/mobile.mjs'
test('backup restores new fields and rejects incomplete activity data',()=>{
 const s={...start(),running:begin(),marks:[{id:'bill',title:'EMI',kind:'EMI',payment:true,color:3,step:1,unit:'month',from:d,alert:1,paid:{[d]:{on:d,amount:'500'}}}]}
 assert.deepEqual(parseBackup(JSON.stringify(s)),s)
 assert.throws(()=>parseBackup(JSON.stringify({...s,activities:[s.running]})))
 assert.throws(()=>parseBackup(JSON.stringify({...s,marks:[{}]})))
})
test('one-day override keeps the original commitment on the next week',()=>{
 const c={id:'gym',title:'Gym',time:420,len:60,days:[3],major:true,event:true,from:d,color:2}
 const s=change({...start(),tasks:[c]},d,c,{...c,days:[],time:600},'one')
 assert.deepEqual(dayRows(s,d).map(t=>t.time),[600])
 assert.deepEqual(dayRows(s,shift(d,7)).map(t=>t.time),[420])
})
