'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {verify}=require('../verify');
const {spawnSync}=require('node:child_process');

test('the shipped manifest verifies all six files',()=>{
  const r=verify('examples/checks.json');
  assert.ok(r.ok);assert.equal(r.results.length,6);
});
function temporary(t) {
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pb-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.copyFileSync('examples/low.csv',path.join(dir,'low.csv'));
  return (check,file='low.csv')=>{
    const target=path.join(dir,'test.json');
    fs.writeFileSync(target,JSON.stringify([{file,checks:[check]}]));
    return target;
  };
}
test('a regression causes a nonzero process exit and shows the measured value',t=>{
  const manifest=temporary(t)({key:'phases.1.rms',expected:230,atol:0.1});
  const p=spawnSync(process.execPath,['verify.js',manifest],{encoding:'utf8'});
  assert.equal(p.status,1);const r=JSON.parse(p.stdout);
  assert.ok(Math.abs(r.results[0].checks[0].actual-184)<0.01);
});
test('unknown result key, negative tolerance and unsafe paths are refused',t=>{
  const manifest=temporary(t);
  assert.throws(()=>verify(manifest({key:'xyz',expected:0})),/Unknown/);
  assert.throws(()=>verify(manifest({key:'vufPct',expected:7,atol:-1})));
  assert.throws(()=>verify(manifest({key:'vufPct',expected:7},'../low.csv')));
});
