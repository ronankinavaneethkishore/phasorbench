#!/usr/bin/env node
'use strict';
// Regression checker for small reference captures. Exit 0: matched, 1: mismatch,
// 2: malformed contract or unreadable input. Writes machine-readable JSON.
const fs = require('node:fs');
const path = require('node:path');
const bench = require('./src/phasor');
const {scan} = require('./src/events');

function verify(manifest) {
  const base=path.dirname(fs.realpathSync(manifest));
  if(fs.statSync(manifest).size>524288)throw Error('Limit manifest to 512 KiB.');
  const cases=JSON.parse(fs.readFileSync(manifest,'utf8').replace(/^\uFEFF/,''));
  if(!Array.isArray(cases)||!cases.length||cases.length>100)throw Error('Provide 1 to 100 checks.');
  const results=cases.map(spec=>{
    if(!spec || typeof spec.file!=='string' || !/^[a-z0-9_.-]+\.csv$/i.test(spec.file))
      throw Error('Use CSV filenames beside the manifest.');
    const file=fs.realpathSync(path.join(base,spec.file));
    if(path.dirname(file)!==base || !fs.statSync(file).isFile() || fs.statSync(file).size>bench.MAX_BYTES)
      throw Error('Check CSV location and size.');
    if(!Array.isArray(spec.checks)||!spec.checks.length||spec.checks.length>200)
      throw Error('Include 1 to 200 checks per file.');
    const capture=bench.parseCSV(fs.readFileSync(file,'utf8'));
    const result=bench.analyse(capture,spec.hz??'auto');
    result.cycleScreen=scan(capture,result,spec.nominal??230);
    const rows=spec.checks.map(check=>{
      if(!check||typeof check.key!=='string'||!Object.hasOwn(check,'expected'))
        throw Error('Each check needs key and expected.');
      const {key,expected,atol=0}=check;
      if(!Number.isFinite(atol)||atol<0 || !(expected===null||typeof expected==='string'||Number.isFinite(expected)))
        throw Error('Expected must be numeric, text or null and tolerance nonnegative.');
      let actual=result;
      for(const part of key.split('.')) {
        if(actual===null || typeof actual!=='object' || !Object.hasOwn(actual,part))
          throw Error('Unknown measurement: '+key);
        actual=actual[part];
      }
      if(actual!==null && typeof actual==='object')throw Error('Select a scalar measurement.');
      const ok=typeof expected==='number' ? Number.isFinite(actual)&&Math.abs(actual-expected)<=atol : actual===expected;
      return {key,expected,actual,atol,ok};
    });
    return {file:spec.file,checks:rows,ok:rows.every(x=>x.ok)};
  });
  return {ok:results.every(r=>r.ok),results};
}

if(require.main===module) {
  try {
    const report=verify(process.argv[2] || path.join(__dirname,'examples','checks.json'));
    console.log(JSON.stringify(report,null,2));
    if(!report.ok)process.exitCode=1;
  } catch(err) {
    console.error(JSON.stringify({error:err.message}));
    process.exitCode=2;
  }
}
module.exports={verify};
