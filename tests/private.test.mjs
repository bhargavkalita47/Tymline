import test from 'node:test'
import assert from 'node:assert/strict'
import {protect,reveal} from '../src/private-entry.mjs'
import {emptyNote,start,journalStats} from '../src/model.mjs'
import {parseBackup} from '../src/mobile.mjs'

test('only metadata and ciphertext survive backup and restore',()=>{
 const n=emptyNote('2027-01-01')
 n.title='confidential'
 n.blocks[0].text='hidden body'
 const row=protect({seal:()=> 'ciphertext'},n)
 const json=JSON.stringify({...start(),notes:[row]})
 assert.doesNotMatch(json,/confidential|hidden body/)
 assert.deepEqual(parseBackup(json).notes,[row])
 assert.deepEqual(journalStats([row],n.day),journalStats([n],n.day))
 assert.throws(()=>protect({seal:()=>null},n))
 assert.throws(()=>reveal({begin:()=>null},row))
 assert.throws(()=>reveal({begin:()=>JSON.stringify({...n,id:'other'})},row))
 assert.deepEqual(reveal({begin:()=>JSON.stringify(n)},row),n)
})
