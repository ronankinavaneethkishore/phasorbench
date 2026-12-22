#!/usr/bin/env node
'use strict';
// Pure Node command line interface. stdout is always a single JSON document.
const { readFileSync, statSync } = require('node:fs');
const { analyse, parseCSV, MAX_BYTES } = require('./src/phasor');
const [filename, frequency = 'auto', reference = '230', ...extra] = process.argv.slice(2);
const usage = 'Usage: node cli.js path/to/capture.csv [auto|45..65] [reference-volts]';
try {
  if (filename === '--help') console.log(usage);
  else {
    if (!filename || extra.length > 0) throw Error(usage);
    const file = statSync(filename);
    if (!file.isFile()) throw Error('Expected a regular CSV file.');
    if (file.size > MAX_BYTES) throw Error('CSV exceeds 8 MiB.');
    const capture = parseCSV(readFileSync(filename,'utf8'));
    const result = analyse(capture,frequency);
    result.cycleScreen = require('./src/events').scan(capture,result,Number(reference));
    console.log(JSON.stringify(result,null,2));
  }
} catch (error) {
  console.error('PhasorBench: '+error.message);
  process.exitCode = 1;
}
