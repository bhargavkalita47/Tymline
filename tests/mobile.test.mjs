import test from 'node:test'
import assert from 'node:assert/strict'
import {parseBackup} from '../src/mobile.mjs'
import {start,change,emptyNote,record,markDate} from '../src/model.mjs'

test('backup preserves tasks, completion, marked dates, sleep, journal and haptics',()=>{
  const d='2026-12-30'
  const task={title:'Walk',time:550,len:10,from:d,days:[],color:0,notes:'',event:false}
  let s=change(start(),d,null,task,'new')
  s=record(s,d,s.tasks[0].id,1)
  s=markDate(s,d)
  s.sleep[d]={bed:'23:00',wake:'07:00',diff:480}
  const entry=emptyNote(d)
  entry.blocks[0].text='Morning 🌅'
  s.notes.push(entry)
  s.prefs.haptics=false
  assert.deepEqual(parseBackup(JSON.stringify(s)),s)
})
test('reject unreadable, unsupported or incomplete restores',()=>{
  for(const x of ['{','{}','null',JSON.stringify({...start(),version:3}),JSON.stringify({...start(),notes:[{}]}),JSON.stringify({...start(),tasks:[{}]})])
    assert.throws(()=>parseBackup(x))
})
test('haptic bridge respects the switch and limits rapid ticks',async()=>{
  const received=[]
  globalThis.window={TymlineFeedback:{pulse:k=>received.push(k)}}
  globalThis.document={addEventListener(){}}
  try{
    const {feedback,pulse}=await import('../src/mobile.mjs?mock')
    feedback(false);pulse(1)
    assert.deepEqual(received,[])
    feedback(true);pulse(2);pulse(2)
    assert.deepEqual(received,[2])
  }finally{delete globalThis.window;delete globalThis.document}
})
