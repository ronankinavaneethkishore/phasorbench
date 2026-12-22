/* Educational event screen. Non-overlapping records aligned to sample zero.
 * Threshold values are user settings, not instrument or regulatory limits.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CycleScreen = factory();
})(globalThis, function () {
  'use strict';

  function scan(capture, measurement, nominal = 230, lower = 0.90, upper = 1.10) {
    if (![nominal, lower, upper].every(Number.isFinite) ||
        !(nominal > 0 && nominal <= 1e9 && lower > 0 && lower < 1 && upper > 1))
      throw Error('Check the reference voltage and lower/upper ratios.');
    const {sampleRateHz: fs, frequencyHz: f, samples} = measurement;
    if (!(Number.isFinite(fs) && Number.isFinite(f) && fs >= 359 && f >= 45 && f <= 65) ||
        samples !== capture.time.length || !Number.isInteger(samples) || samples > 100000 ||
        capture.volts.length !== 3 || capture.volts.some(v => v.length !== samples))
      throw Error('Use a matching PhasorBench measurement.');
    const windows = [], events = [], active = [null,null,null];
    const boundary = k => Math.round(k * fs / f);
    // Round cumulative boundaries, not the period. Non-integer periods
    // alternate between neighbouring sample counts rather than drifting.
    let start = 0;
    for (let cycle = 1; cycle <= 131 && boundary(cycle) <= samples; cycle++) {
      const end = boundary(cycle);
      const rms = capture.volts.map((channel, p) => {
        let sum = 0;
        for (let j = start; j < end; j++) sum += channel[j] ** 2;
        const value = Math.sqrt(sum / (end - start));
        if (!Number.isFinite(value)) throw Error('Invalid sample.');
        const ratio = value / nominal;
        const kind = ratio < lower - 1e-10 ? 'low' : ratio > upper + 1e-10 ? 'high' : null;
        if (!kind) active[p] = null;
        else {
          if (active[p]?.kind !== kind) {
            active[p] = {phase:'ABC'[p], kind, firstCycle:cycle,
              startMs:1000*start/fs, extremeV:value};
            events.push(active[p]);
          }
          const event = active[p];
          event.lastCycle = cycle;
          event.endMs = 1000*end/fs;
          event.extremeV = (kind === 'low' ? Math.min : Math.max)(event.extremeV,value);
        }
        return value;
      });
      windows.push({cycle, startMs:1000*start/fs, endMs:1000*end/fs, rms});
      start = end;
    }
    return {nominal, lower, upper, windows, events, unusedSamples:samples-start};
  }

  function csv(screen) {
    return ['cycle,start_ms,end_ms,A_rms_V,B_rms_V,C_rms_V',
      ...screen.windows.map(w=>[w.cycle,w.startMs,w.endMs,...w.rms].join(','))].join('\n')+'\n';
  }
  return {scan,csv};
});
