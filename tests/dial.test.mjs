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
import {visibleLayout,changeRings} from '../src/dial.mjs'
test('rings maintain optical spacing, block the last deselection and recover old empty filters',()=>{
 for(let mask=0;mask<8;mask++){
  const hidden=[0,1,2].filter(i=>mask&(1<<i))
  const layout=visibleLayout(hidden)
  const n=layout.length
  assert.equal(layout[0].r+layout[0].width/2,[0,145,150,152][n])
  assert.equal(layout.at(-1).r-layout[0].width/2,[0,113,102,98][n])
  for(const v of layout)assert.ok(v.width<=32&&v.width>=16)
  for(const id of [0,1,2])assert.ok(changeRings(hidden,id).length<=2)
 }
 assert.deepEqual(visibleLayout([0,1,2]).map(v=>v.id),[1])
})
