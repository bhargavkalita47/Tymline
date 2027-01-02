import {test} from 'node:test'
import assert from 'node:assert/strict'
import {plannerEncoder,schedule} from '../src/projection.mjs'
import {plannerRows} from '../src/life.mjs'
import {start,record,shift} from '../src/model.mjs'

test('completion reuses the face and untouched rows, including midnight and linked recordings',()=>{
  const d='2027-01-02',prev=shift(d,-1),now=+new Date(d+'T14:00:00')
  let s=start()
  s.tasks=[{id:'work',days:[5,6],from:prev,time:1380,len:120,goal:2},
    {id:'normal',days:[],from:d,time:240,len:30},{id:'anytime',days:[],from:d,time:null,len:30}]
  s.activities=[{id:'a',start:now-900000,end:now},{id:'b',start:now-200000,end:now,planId:'normal'}]
  s.running={id:'current',start:now-120000}
  const view=schedule(s,d,now)
  const first=view.progress(s.log)
  for(const [day,value] of [[prev,1],[prev,2],[d,2],[prev,0],[d,0]]){
    s=record(s,day,'work',value)
    const next=view.progress(s.log)
    assert.deepEqual(next,plannerRows(s,d,now))
    for(const t of first)if(t.source!=='work')assert.equal(next.find(row=>row.id===t.id),t)
    assert.deepEqual(view.rows,first)
  }
})
test('incremental encoder keeps the existing format across edits, lock, restore and undo',()=>{
  const encode=plannerEncoder(),s=start()
  const note={id:'n',title:'秘密',blocks:[{kind:'text',text:'text, "quote" 🗓️'}]}
  const a={...s,notes:[note],marks:undefined}
  const b=record(a,'2027-01-02','work',1)
  const locked={...b,notes:[{id:'n',title:'',blocks:[],sealed:'opaque'}]}
  for(const state of [s,a,b,locked,JSON.parse(JSON.stringify(locked)),s,a]){
    assert.equal(encode(state),JSON.stringify(state))
  }
  assert.ok(!encode(locked).includes('秘密'))
})
