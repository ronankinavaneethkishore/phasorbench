/* PhasorBench | shared browser and Node.js analysis core | MIT
 * Input is a steady, uniformly sampled phase-to-neutral capture, in volts.
 * Complex values in the transform are RMS, with a cosine reference.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PhasorBench = factory();
})(globalThis, function () {
  'use strict';
  const TAU = 2 * Math.PI;
  const MAX_ROWS = 100000;
  const MAX_BYTES = 8 * 1024 * 1024;
  const PHASES = ['A', 'B', 'C'];
  const numeric = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  const norm = z => Math.hypot(z.re, z.im);
  const angle = z => Math.atan2(z.im, z.re) * 360 / TAU;
  const wrap = deg => ((deg + 540) % 360) - 180;
  const polar = (mag, rad) => ({re: mag * Math.cos(rad), im: mag * Math.sin(rad)});

  function parseCSV(text) {
    if (typeof text !== 'string' || text.length > MAX_BYTES) throw Error('Use a CSV under 8 MiB.');
    const rows = text.replace(/^\uFEFF/, '').trim().split(/\r\n?|\n/);
    const header = rows.shift().trim();
    const sep = header.includes('\t') ? '\t' : header.includes(';') ? ';' : ',';
    const fields = s => s.split(sep).map(v => v.trim().replace(/^"([^"]*)"$/, '$1').trim());
    const names = fields(header).map(x => x.toLowerCase().replace(/\s/g, ''));
    const t = names.findIndex(x => ['time_s','time_ms','t','time','t_s','t_ms'].includes(x));
    const indices = [t, ...['va','vb','vc'].map(name => names.indexOf(name))];
    if (names.length !== 4 || indices.includes(-1))
      throw Error('Use four columns named time_s (or time_ms), Va, Vb and Vc. See the CSV guide.');
    if (rows.length > MAX_ROWS) throw Error('Trim your capture to 100,000 samples or fewer.');
    const scale = names[t].endsWith('_ms') ? 0.001 : 1;
    const data = [[], [], [], []];
    for (let i = 0; i < rows.length; i++) {
      const cells = fields(rows[i]);
      if (cells.length !== 4) throw Error('Row ' + (i+2) + ' must contain exactly four fields.');
      indices.forEach((idx, j) => {
        const raw = cells[idx], value = Number(raw);
        if (!numeric.test(raw) || !Number.isFinite(value) || Math.abs(value) > 1e12)
          throw Error('Row ' + (i+2) + ' has a blank or invalid value in ' + names[idx] + '.');
        data[j].push(j ? value : value * scale);
      });
    }
    return {time: data[0], volts: data.slice(1)};
  }

  function validate({time, volts}) {
    const n = time.length;
    if (n < 64 || n > MAX_ROWS) throw Error('Use 64 to 100,000 samples.');
    if (volts.length !== 3 || volts.some(v => v.length !== n))
      throw Error('Provide three phase arrays of equal length.');
    for (const v of [time,...volts]) {
      for (const x of v) if (!Number.isFinite(x) || Math.abs(x)>1e12) throw Error('Invalid sample.');
    }
    const dt = (time[n-1]-time[0]) / (n-1);
    if (!(dt > 0)) throw Error('Time must increase. Check the time units.');
    for (let i = 1; i < n; i++) {
      if (Math.abs(time[i]-time[i-1]-dt) > 0.005 * dt)
        throw Error('Uneven time step near row ' + (i+2) + '. Check for missing or duplicate samples.');
    }
    if (n * dt > 2.000001) throw Error('Use at most 2 seconds. For milliseconds use time_ms.');
    if (n * dt < 4/65 - 1e-9) throw Error('Capture at least four cycles. Check the time unit.');
    if (1/dt < 359.999) throw Error('Sample at 360 Hz or higher.');
    return 1/dt;
  }

  // Estimate the mains frequency by maximizing the joint, Hann-windowed
  // single-tone energy. The oscillator recurrence avoids trig per sample.
  function estimate(volts, fs) {
    const n = volts[0].length;
    const window = volts.map(v => {
      const mean = v.reduce((a,b)=>a+b,0)/n;
      return Float64Array.from(v, (x,i) => (x-mean)*(1-Math.cos(TAU*i/(n-1))));
    });
    function energy(hz) {
      const w = TAU*hz/fs, k = 2*Math.cos(w);
      let result = 0;
      for (const v of window) {
        let p=0, q=0;
        for (let i=0;i<n;i++) {
          const next = v[i] + k*p - q;
          q=p; p=next;
        }
        result += p*p + q*q - k*p*q;
      }
      return result;
    }
    const step = Math.min(1, fs/n/4);
    let best=45, score=-Infinity;
    for (let f=45; f<65+step; f+=step) {
      const value=energy(Math.min(f,65));
      if (value>score) {score=value; best=Math.min(65,f);}
    }
    let lo=Math.max(45,best-step), hi=Math.min(65,best+step);
    for (let i=0;i<29;i++) {
      const a=lo+(hi-lo)/3, b=hi-(hi-lo)/3;
      if (energy(a)>energy(b)) hi=b;
      else lo=a;
    }
    return (lo+hi)/2;
  }

  // Rectangular least-squares design [1, cos(wt), sin(wt), ...].
  // Solve the small augmented normal system for all three channels at once.
  // A floor on samples per cycle and a Nyquist margin limit collinearity.
  function fit(volts,fs,hz,order) {
    const size=1+order*2, n=volts[0].length;
    const matrix=Array.from({length:size},()=>new Float64Array(size+3));
    const b=new Float64Array(size);
    b[0]=1;
    for(let i=0; i<n; i++) {
      const w=TAU*hz*i/fs;
      const c=Math.cos(w), s=Math.sin(w);
      let x=1,y=0;
      for(let j=1;j<size;j+=2) {
        const next=c*x-s*y;
        y=s*x+c*y; x=next;
        b[j]=x; b[j+1]=y;
      }
      for(let r=0;r<size;r++) {
        const row=matrix[r];
        for(let col=0;col<=r;col++) row[col]+=b[r]*b[col];
        for(let p=0;p<3;p++) row[size+p]+=b[r]*volts[p][i];
      }
    }
    const rhs = matrix.map(row => row.slice(size));
    for(let r=0;r<size;r++)
      for(let col=r+1;col<size;col++) matrix[r][col]=matrix[col][r];
    for(let j=0;j<size;j++) {
      const row=matrix[j], pivot=row[j];
      if (pivot<1e-9*n) throw Error('Unstable fit. Try a longer or faster capture.');
      for(let col=j;col<size+3;col++) row[col]/=pivot;
      for(let r=0;r<size;r++) if (r!==j) {
        const target=matrix[r], factor=target[j];
        for(let col=j;col<size+3;col++) target[col]-=factor*row[col];
      }
    }
    return volts.map((v,p)=>{
      const get=r=>matrix[r][size+p];
      const components=Array.from({length:order},(_,k)=>({
        re:get(2*k+1)/Math.SQRT2, im:-get(2*k+2)/Math.SQRT2
      }));
      const harmonics=components.map(norm);
      const rms=Math.sqrt(v.reduce((sum,z)=>sum+z*z,0)/n);
      // ||v-Xb||² = ||v||² - bᵀXᵀv at a least-squares solution.
      const explained=rhs.reduce((sum,row,r)=>sum+get(r)*row[p],0)/n;
      const residualRms=Math.sqrt(Math.max(0,rms*rms-explained));
      return {name:PHASES[p], rms, dc:get(0), phasor:components[0], harmonics,
              fundamental:harmonics[0], residualRms};
    });
  }

  function sequences(phasors) {
    const one = sign => {
      const z={re:0,im:0};
      phasors.forEach(({re,im},i)=>{
        const a=polar(1,sign*i*TAU/3);
        z.re+=(a.re*re-a.im*im)/3;
        z.im+=(a.re*im+a.im*re)/3;
      });
      return z;
    };
    return {positive:one(1), negative:one(-1), zero:one(0)};
  }

  function analyse(capture, frequency='auto') {
    const fs=validate(capture), n=capture.time.length;
    const hz=frequency==='auto' ? estimate(capture.volts,fs) : Number(frequency);
    if (!(hz>=45 && hz<=65)) throw Error('Use auto or a frequency from 45 to 65 Hz.');
    if (n*hz/fs < 3.995) throw Error('Capture at least four cycles at the selected frequency.');
    const order=Math.min(13,Math.floor(0.48*fs/hz));
    const phases=fit(capture.volts,fs,hz,order);
    const max=Math.max(...phases.map(p=>p.fundamental));
    const peakRms=Math.max(...phases.map(p=>p.rms));
    if (max<1e-7 || max<peakRms*0.01)
      throw Error('No clear 45–65 Hz fundamental. Check signal levels, frequency and time units.');
    const tol=max*1e-6, reference=phases.find(p=>p.fundamental>tol);
    const refAngle=angle(reference.phasor);
    const warnings=[];
    phases.forEach(p=>{
      const valid=p.fundamental>tol;
      p.angleDeg=valid ? wrap(angle(p.phasor)-refAngle) : null;
      p.thdPct=valid ? 100*Math.hypot(...p.harmonics.slice(1))/p.fundamental : null;
      if (p.residualRms>Math.max(0.05*p.rms,tol))
        warnings.push('Phase '+p.name+' has over 5% residual RMS. Check for transients, noise or a frequency mismatch.');
      if (!valid) warnings.push('Phase '+p.name+' has no usable fundamental. Check the input channel.');
    });
    const seq=sequences(phases.map(p=>p.phasor));
    const sequence={};
    for(const [name,z] of Object.entries(seq)) {
      sequence[name]={rms:norm(z),angleDeg:norm(z)>tol?wrap(angle(z)-refAngle):null};
    }
    const pos=sequence.positive.rms, neg=sequence.negative.rms;
    const dominant=Math.abs(pos-neg)<=0.01*max ? 'mixed' : pos>neg ? 'ABC':'ACB';
    const vufPct=pos>tol ? 100*neg/pos : null;
    if (dominant==='ACB') warnings.push('Negative sequence dominates. Verify phase labels before interpreting the ratio.');
    if (dominant==='mixed') warnings.push('No clear sequence dominance. Check the phasors and channel assignments.');
    if (order<13) warnings.push('The sampling rate limits the fit to harmonic '+order+'. Compare THD only at the same order.');
    if (frequency==='auto' && (hz<45.02 || hz>64.98))
      warnings.push('Frequency estimate touches the search boundary. Verify frequency manually.');
    return {version:'0.2.0', samples:n, sampleRateHz:fs, durationS:n/fs, frequencyHz:hz,
      frequencyMode:frequency==='auto'?'auto':'fixed', order, reference:reference.name,
      phases, sequence, dominant, vufPct, warnings};
  }
  return {parseCSV, analyse, sequences, MAX_BYTES};
});
