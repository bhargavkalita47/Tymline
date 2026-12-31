import test from 'node:test'
import assert from 'node:assert/strict'
import {journalGroups,stamp} from '../src/journal-time.mjs'
import {emptyNote} from '../src/model.mjs'
const day='2026-12-31'
const created=+new Date(2026,11,31,15,5)
test('new journal entries retain creation time when modified',()=>{
  const note=emptyNote(day)
  assert.equal(note.created,note.updated)
  assert.equal(stamp({...note,created,updated:created+3600000},false),'3:05 PM')
  assert.equal(stamp({...note,created},true),'15:05')
})
test('selected day first, then descending dates and stable creation order',()=>{
  const a={day,created,updated:created+1000},b={day,created:created+500}
  const c={day:'2026-12-29',created},d={day:'2026-12-30',created}
  assert.deepEqual(journalGroups([a,c,d,b],c.day),[[c.day,[c]],[day,[b,a]],[d.day,[d]]])
})
test('legacy entries use original ID timestamp or labelled edit time',()=>{
  assert.equal(stamp({id:created.toString(36)+'-abcd1234',updated:created+60000},true),'15:05')
  assert.equal(stamp({id:'older',updated:created},true),'Edited 15:05')
  assert.equal(stamp({id:'unknown'},true),'')
})
