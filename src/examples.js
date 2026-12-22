/* Synthetic fixtures with known phasors. All angles use a cosine reference. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BenchExamples = factory();
})(globalThis, function(){
  'use strict';
  const cases = {
    angle: 'Angle error',
    balanced: 'Balanced',
    reverse: 'B / C reversed',
    low: 'Low phase B',
    dip: 'Short dip',
    distortion: 'Harmonics'
  };
  function create(key='angle', options={}) {
    if (!Object.hasOwn(cases,key)) throw Error('Unknown example.');
    const {fs=3200,hz=50,n=Math.round(fs*0.2)} = options;
    const time=Array.from({length:n},(_,i)=>i/fs);
    const angles=key==='reverse' ? [0,120,-120] : [0,key==='angle'?-108:-120,120];
    const volts=angles.map((deg,i)=>time.map(t=>{
      const w=2*Math.PI*hz*t+deg*Math.PI/180;
      const harmonic=key==='distortion' ? 0.05*Math.cos(5*w)+0.03*Math.cos(7*w):0;
      const gain=key==='dip' && i===1 && hz*t>=3 && hz*t<6 ? 0.6:1;
      return gain*Math.SQRT2*(i===1&&key==='low'?184:230)*(Math.cos(w)+harmonic);
    }));
    return {time,volts};
  }
  function csv({time,volts}) {
    return ['time_s,Va,Vb,Vc',...time.map((t,i)=>
      [t,...volts.map(v=>v[i].toFixed(9))].join(','))].join('\n')+'\n';
  }
  return {cases,create,csv};
});
