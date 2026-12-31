'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../js/rules.js'),{ROOMS,MASTER_ROOMS,PRACTICE_ROOMS}=require('../js/rooms.js');
function allAnswers(room){
  const results=[],gaps=R.gaps(room),spell=room.spell.slice();
  function visit(i){
    if(i<gaps.length){for(const w of R.wordsFor(room)){spell[gaps[i]]=w;visit(i+1);}return;}
    const t=R.newTest(room,spell);
    for(let step=0;step<200&&!t.state.outcome;step++){
      R.stepTest(t);if(t.last.repeated)break;
    }
    if(t.state.outcome==='win')results.push({spell:spell.slice(),steps:t.past.length});
  }
  visit(0);return results;
}
test('both practice rooms are independent and each has one solution',()=>{
  assert.equal(ROOMS.length,42);assert.equal(MASTER_ROOMS.length,4);assert.equal(PRACTICE_ROOMS.length,2);
  const [loop,mirror]=PRACTICE_ROOMS;
  assert.equal(new Set([...ROOMS,...MASTER_ROOMS,...PRACTICE_ROOMS].map(r=>r.id)).size,48);
  assert.equal(loop.loop,true);assert.ok(!R.wordsFor(loop).includes('stop'));
  assert.deepEqual(allAnswers(loop),[{spell:['left','fetch','right','pour'],steps:8}]);
  assert.equal(mirror.lanes[1].mirror,true);assert.equal(mirror.lanes[0].mirror,undefined);
  assert.deepEqual(allAnswers(mirror),[{spell:['left','fetch','right','pour','stop'],steps:5}]);
});
test('practice record is separately namespaced for each valid profile',()=>{
  const {createStore,keyFor}=require('../js/store.js');
  const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const a={mode:'profile',id:'a'.repeat(32)},b={mode:'profile',id:'b'.repeat(32)};
  const A=createStore(a,storage),B=createStore(b,storage),standalone=createStore({mode:'standalone'},storage);
  assert.equal(A.write('practice',{done:['practice-loop']}),true);
  assert.equal(keyFor(a,'practice'),'switch-hub-save-v1:'+a.id+':broom:practice');
  assert.deepEqual(A.read('practice'),{done:['practice-loop']});
  assert.equal(A.read('progress'),null);assert.equal(A.read('master'),null);
  assert.equal(B.read('practice'),null);assert.equal(standalone.read('practice'),null);
  assert.equal(createStore({mode:'invalid'},storage).write('practice',{done:[]}),false);
});
