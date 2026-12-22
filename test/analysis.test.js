'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {spawnSync}=require('node:child_process');
const {analyse,parseCSV,sequences}=require('../src/phasor');
const {create,csv,cases}=require('../src/examples');
const near=(actual,expected,tol=1e-7)=>{
  assert.ok(Number.isFinite(actual)&&Math.abs(expected-actual)<tol,
    'Expected '+expected+' ± '+tol+', received '+actual);
};

test('balanced 50 Hz fundamental and phase reference',()=>{
  const m=analyse(create('balanced'),50);
  near(m.sequence.positive.rms,230); near(m.sequence.negative.rms,0);
  near(m.sequence.zero.rms,0); near(m.vufPct,0);
  assert.equal(m.dominant,'ABC');
  m.phases.forEach((p,i)=>{
    near(p.rms,230); near(p.fundamental,230); near(p.thdPct,0);
    near(p.angleDeg,[0,-120,120][i]);
  });
});
test('equal RMS can hide a 12 degree phase error',()=>{
  const m=analyse(create('angle'),50);
  const d=12*Math.PI/180;
  near(m.vufPct,100*2*Math.sin(d/2)/Math.sqrt(5+4*Math.cos(d)));
  near(m.phases[1].angleDeg,-108);
  m.phases.forEach(p=>near(p.rms,230));
});
test('a reduced phase gives an analytical ratio of 1/14',()=>{
  const m=analyse(create('low'),50);
  near(m.vufPct,100/14); near(m.sequence.zero.rms,46/3);
  near(m.sequence.negative.rms,46/3);
});
test('reverse sequence leaves VUF undefined, never Infinity',()=>{
  const m=analyse(create('reverse'));
  assert.equal(m.dominant,'ACB'); assert.equal(m.vufPct,null);
  near(m.sequence.negative.rms,230,0.001);
});
test('swapping two channels interchanges sequence magnitudes',()=>{
  const d=create('angle');
  const first=analyse(d,50);
  d.volts=[d.volts[0],d.volts[2],d.volts[1]];
  const second=analyse(d,50);
  near(first.sequence.negative.rms,second.sequence.positive.rms);
  near(first.sequence.positive.rms,second.sequence.negative.rms);
  near(first.vufPct*second.vufPct,10000);
});
test('harmonic sum excludes DC and is normalized to fundamental RMS',()=>{
  const d=create('distortion');
  d.volts[1]=d.volts[1].map(v=>v+35);
  const m=analyse(d,50);
  near(m.phases[1].dc,35); near(m.phases[1].harmonics[4],11.5);
  near(m.phases[1].harmonics[6],6.9);
  near(m.phases[1].thdPct,Math.sqrt(34));
  near(m.phases[1].rms,Math.hypot(230,35,11.5,6.9));
});
test('the three components reconstruct phase A, including common mode',()=>{
  const x=[{re:30,im:22},{re:18,im:-99},{re:-23,im:31}];
  const s=sequences(x);
  for(const k of ['re','im']) near(s.positive[k]+s.negative[k]+s.zero[k],x[0][k]);
});
test('identical channels produce pure zero sequence',()=>{
  const d=create('balanced');
  d.volts.fill(d.volts[0]); const m=analyse(d,50);
  assert.equal(m.dominant,'mixed'); assert.equal(m.vufPct,null);
  near(m.sequence.zero.rms,230); near(m.sequence.positive.rms,0);
});
test('missing phase A references B and suppresses undefined angles',()=>{
  const d=create('balanced');d.volts[0].fill(0);
  const m=analyse(d,50);
  assert.equal(m.reference,'B');assert.equal(m.phases[0].angleDeg,null);
  assert.equal(m.phases[0].thdPct,null); assert.ok(m.warnings.length);
});
for (const hz of [46.2,49.73,50,59.94,60,64.2]) {
  test('automatic estimate at '+hz+' Hz with a partial last cycle',()=>{
    const d=create('angle',{fs:4000,n:1319,hz});
    const m=analyse(d);
    near(m.frequencyHz,hz,0.003);
    near(m.phases[1].angleDeg,-108,0.002);near(m.phases[0].fundamental,230,0.01);
  });
}
test('low sample rate reduces harmonic count',()=>{
  const m=analyse(create('balanced',{fs:500}),50);
  assert.equal(m.order,4);assert.ok(m.warnings.some(w=>w.includes('sampling rate')));
});
test('bad fixed frequency produces a warning or rejects the fit',()=>{
  const m=analyse(create('angle',{n:647}),51);
  assert.ok(m.warnings.some(w=>w.includes('residual RMS')));
});
test('a nonzero timestamp origin does not change relative angles',()=>{
  const d=create('low'); d.time=d.time.map(t=>t+77);
  near(analyse(d,50).vufPct,100/14);
});
test('CSV accepts quoted fields, BOM, CRLF, millisecond units and reordered phases',()=>{
  const c=parseCSV('\uFEFF"Vc";time_ms;Vb;Va\r\n3;0.25;2;1\r\n');
  assert.deepEqual(c,{time:[0.00025],volts:[[1],[2],[3]]});
  assert.deepEqual(parseCSV('t\tVa\tVb\tVc\n0\t1e-2\t+.2\t-1').volts,[[0.01],[0.2],[-1]]);
});
test('fixtures exactly match their generator and survive round trip',()=>{
  for (const key of Object.keys(cases)) {
    const raw=readFileSync('examples/'+key+'.csv','utf8').replace(/\r\n/g,'\n');
    assert.equal(raw,csv(create(key)));
    near(analyse(parseCSV(raw),50).phases[0].fundamental,230,1e-6);
  }
});
for(const [label,body] of Object.entries({
  missing:'0,1,,2',extra:'0,1,2,3,4',text:'0,a,2,3',formula:'0,=3,2,3',
  infinite:'0,Infinity,2,3',overflow:'0,1e309,2,3',hex:'0,0x10,2,3'
})) test('reject '+label+' CSV value',()=>assert.throws(()=>parseCSV('time_s,Va,Vb,Vc\n'+body),/Row 2/));
test('reject bad columns, duplicates and too few samples',()=>{
  assert.throws(()=>parseCSV('t,Va,Va,Vc\n0,1,1,1'),/four columns/);
  assert.throws(()=>analyse(create('low',{n:18})),/64/);
  assert.throws(()=>analyse(create('low',{n:210})),/four cycles/);
});
test('reject out-of-order, duplicate or missing samples',()=>{
  for(const t of [0,0.00125,0.012]) {
    const d=create('balanced');d.time[5]=t;
    assert.throws(()=>analyse(d),/Uneven/);
  }
});
test('reject DC-only or silent captures',()=>{
  for(const v of [0,100]) {
    const d=create('balanced'); d.volts.forEach(p=>p.fill(v));
    assert.throws(()=>analyse(d),/fundamental/);
  }
});
test('unsupported rates, durations, frequencies, and nonfinite samples',()=>{
  assert.throws(()=>analyse(create('low',{fs:330})),/360/);
  assert.throws(()=>analyse(create('low',{n:6450})),/seconds/);
  assert.throws(()=>analyse(create('low'),110),/frequency/);
  const d=create('low');d.volts[0][0]=NaN;
  assert.throws(()=>analyse(d),/Invalid/);
});
test('CLI reports clean JSON and returns an error status on invalid data',()=>{
  const cli=(...args)=>spawnSync(process.execPath,['cli.js',...args],{encoding:'utf8'});
  const ok=cli('examples/low.csv','50');
  assert.equal(ok.status,0);near(JSON.parse(ok.stdout).vufPct,100/14);
  const bad=cli('examples/low.csv','40');
  assert.equal(bad.status,1);assert.equal(bad.stdout,'');assert.match(bad.stderr,/frequency/);
});
