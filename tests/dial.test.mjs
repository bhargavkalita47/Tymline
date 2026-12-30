import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sector,adjust,deltaAngle} from '../src/dial.mjs'

test('short blocks span the entire ring with their true angular boundaries',()=>{
  for(const len of [5,10,15,30,60,720,1440]){
    const path=sector(750,len)
    assert.match(path,/A 152 152/)
    assert.match(path,/A 118 118/)
    assert.ok(!path.includes('NaN'))
    if(len===1440)continue
    const angles=[...path.matchAll(/([\d.]+),([\d.]+)/g)].map(([,x,y])=>
      (Math.atan2(x-180,180-y)*720/Math.PI+1440-750+0.00001)%1440)
    assert.ok(Math.min(...angles)<.001)
    assert.ok(Math.abs(Math.max(...angles)-len)<.001)
  }
})
test('end handle extends ten minute tasks and respects midnight',()=>{
  const t={time:750,len:10}
  assert.deepEqual(adjust(t,'end',21),{time:750,len:30})
  assert.equal(adjust(t,'end',-30).len,5)
  assert.equal(adjust(t,'end',800).len,690)
})
test('start handle preserves end and drag preserves length',()=>{
  const t={time:750,len:10}
  assert.deepEqual(adjust(t,'start',-15),{time:735,len:25})
  assert.deepEqual(adjust(t,null,55),{time:805,len:10})
  assert.equal(deltaAngle(1438,3),5)
  assert.equal(deltaAngle(3,1438),-5)
})
