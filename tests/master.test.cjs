'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {ROOMS, MASTER_ROOMS}=require('../js/rooms.js'),{solve}=require('../tools/solve.cjs'),R=require('../js/rules.js');
const original=require('./solutions.cjs');
const answers={
 'master-staggered':'right right pour left pour stop',
 'master-two-trips':'fetch right pour left fetch left pour stop',
 'master-scenic-route':'right fetch left left pour right pour stop',
 'master-too-full':'pour left fetch right right fetch pour stop',
 'master-never-ending':'pour left right fetch left',
 'master-upside-down':'fetch left pour left fetch pour stop',
 'master-two-jobs':'fetch pour right left fetch right',
 'master-last-word':'right fetch left fetch pour right',
};
test('master variants are real, different and uniquely solvable extensions, not campaign mutations',()=>{
  const prior=JSON.stringify(ROOMS);
  assert.equal(MASTER_ROOMS.length,8);assert.deepEqual(MASTER_ROOMS.map(r=>r.id),Object.keys(answers));
  for(const r of MASTER_ROOMS){
    const base=ROOMS.find(q=>q.id===r.source);
    assert.ok(base);assert.notEqual(r.id,base.id);
    assert.equal(r.loop,base.loop);assert.equal(r.spell.length,base.spell.length);
    assert.equal(R.gaps(r).length,R.gaps(base).length+(MASTER_ROOMS.indexOf(r)<4?1:0));
    assert.notDeepEqual(r.lanes,base.lanes);
    assert.deepEqual(r.lanes.map(l=>l.tiles),base.lanes.map(l=>l.tiles));
    const solved=solve(r);
    assert.deepEqual(solved.answers,[answers[r.id]],r.id);assert.ok(solved.uneven>=2);
    assert.notEqual(answers[r.id],original[base.id],r.id);
    if (r.loop) assert.ok(solved.rounds >= 2, 'loop exercises take multiple rounds');
    const check=R.newTest(r,original[base.id].split(' '));
    while(!check.state.outcome && !check.last?.repeated && R.stepTest(check));
    assert.notEqual(check.state.outcome,'win',r.id+' original solution no longer works');
    const t=R.newTest(r,answers[r.id].split(' '));while(R.stepTest(t));
    assert.equal(t.state.outcome,'win');
    const h=r.hints[1].match(/Word (\d+) is (\w+)/);assert.equal(answers[r.id].split(' ')[Number(h[1])-1],h[2].toLowerCase());
  }
  assert.equal(JSON.stringify(ROOMS),prior);
});
test('master progress has its own standalone and profile-scoped key, and invalid launches cannot save it',()=>{
  const {createStore}=require('../js/store.js');
  const db=new Map(), storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  const a=createStore({mode:'profile',id:'a'.repeat(32)},storage), b=createStore({mode:'profile',id:'b'.repeat(32)},storage),
    alone=createStore({mode:'standalone'},storage),bad=createStore({mode:'invalid'},storage);
  const story={done:['staggered'],current:'two-trips'};a.write('progress',story);
  a.write('master',{done:['master-staggered']});assert.deepEqual(a.read('progress'),story);
  assert.equal(b.read('master'),null);assert.equal(alone.read('master'),null);assert.equal(bad.write('master',{}),false);
});
