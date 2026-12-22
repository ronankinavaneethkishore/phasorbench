'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/phasor');
const E = require('../src/events');
const ex = require('../src/examples');

function run(data, nominal = 230, f=50) {
  return E.scan(data,P.analyse(data,f),nominal);
}
test('balanced baseline and bounded event thresholds',()=>{
  assert.deepEqual(run(ex.create('balanced')).events,[]);
  const d=ex.create('balanced');
  d.volts[1]=d.volts[1].map(x=>0.90*x);
  d.volts[2]=d.volts[2].map(x=>1.10*x);
  assert.deepEqual(run(d).events,[]);
});
test('a short B depression is localized instead of averaged away',()=>{
  const result=run(ex.create('dip'));
  assert.equal(result.events.length,1);
  const {phase,kind,firstCycle,lastCycle,startMs,endMs,extremeV}=result.events[0];
  assert.deepEqual([phase,kind,firstCycle,lastCycle,startMs,endMs],['B','low',4,6,60,120]);
  assert.ok(Math.abs(extremeV-138)<1e-8);
});
test('different polarities and gaps split adjacent events',()=>{
  const d=ex.create('balanced');
  d.volts[0]=d.volts[0].map((v,i)=>v*[0.5,1.2,1,1.3,1,1,1,1,1,1][Math.floor(i/64)]);
  assert.deepEqual(run(d).events.map(e=>e.kind),['low','high','high']);
});
test('each channel has independent timing',()=>{
  const d=ex.create('dip');d.volts[2].fill(0);
  const e=run(d).events;
  assert.equal(e[0].phase,'C');assert.equal(e[0].lastCycle,10);
  assert.equal(e[1].firstCycle,4);
});
test('non-integer samples per cycle do not accumulate drift',()=>{
  const r=run(ex.create('balanced',{fs:4000,hz:60,n:4033}),230,60);
  assert.equal(r.windows.length,60);assert.equal(r.unusedSamples,33);
  assert.equal(r.windows.at(-1).endMs,1000);
  assert.equal(E.csv(r).trim().split('\n').length,61);
});
test('nominal voltage changes threshold and is validated',()=>{
  const d=ex.create('balanced');
  assert.equal(run(d,200).events.length,3);
  for(const ref of [-1,0,NaN,Infinity]) assert.throws(()=>run(d,ref),/reference/);
});
