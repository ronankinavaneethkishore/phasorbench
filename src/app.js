/* UI only. All measurements come from the same module as the CLI. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const engine = window.PhasorBench, examples = window.BenchExamples;
  const colors=['#55e2c3','#ffb34d','#b3baff'];
  const ink=['#007f70','#ad5700','#5156ae'];
  const names=['A','B','C'];
  const fmt=(n,d=2)=>n==null?'—':(Math.abs(n)<0.5*10**-d?0:n).toFixed(d);
  const unit=(n,s,d=2)=>n==null?'—':fmt(n,d)+s;
  const tag=(i,palette=ink)=>'<span class="tag"><i class="dot" style="--color:'+palette[i]+'"></i>'+names[i]+'</span>';
  let selected='angle', original, capture, report, swap=false, fileName='', edited=false;
  let cursor=0.34, geometry, ticket=0;
  $('legend').innerHTML=names.map((_,i)=>tag(i,colors)).join('');
  for(const [key,label] of Object.entries(examples.cases)) {
    const b=document.createElement('button');
    b.textContent=label; b.dataset.key=key; b.onclick=()=>preset(key);
    $('presets').append(b);
  }
  function preset(key) {
    ticket++;
    selected=key; fileName=''; edited=false; swap=false;
    $('frequency').value='auto';
    original=examples.create(key);
    $('phase').value=key==='angle'?-108:-120;
    $('level').value=key==='low'?184:230;
    update();
  }
  function editable() {return ['angle','low','balanced'].includes(selected);}
  function tweak() {
    ticket++;
    edited=true;
    original=examples.create('balanced');
    const angle=+$('phase').value*Math.PI/180, level=+$('level').value;
    original.volts[1]=original.time.map(t=>Math.SQRT2*level*Math.cos(100*Math.PI*t+angle));
    update();
  }
  function fail(message) {
    $('error').hidden=false;
    $('error').textContent=message;
  }
  let screen;
  function showEvents() {
    if(!report)return;
    const ref=Number($('nominal').value);
    $('saveTrend').disabled=!(ref>=0.01&&ref<=1e6);
    if($('saveTrend').disabled) {
      screen=null;
      $('ribbon').innerHTML=$('eventList').innerHTML='';
      $('eventStatus').textContent='Use a reference from 0.01 to 1,000,000 V.';
      return;
    }
    screen=window.CycleScreen.scan(capture,report,ref);
    const {windows,events,unusedSamples}=screen;
    $('ribbon').innerHTML=names.map((n,p)=>'<div class="strip">'+tag(p)+windows.map(w=>{
      const ratio=w.rms[p]/ref, label=ratio<0.9-1e-10?'L':ratio>1.1+1e-10?'H':'·';
      return '<span data-band="'+label+'" title="Cycle '+w.cycle+' / '+fmt(w.rms[p])+' V">'+label+'</span>';
    }).join('')+'</div>').join('');
    $('eventStatus').textContent=events.length+' event'+(events.length===1?'':'s')+' across '+windows.length+
      ' complete cycles. L = low, H = high, · = in range.'+(unusedSamples?' '+unusedSamples+' trailing samples omitted.':'');
    $('eventList').innerHTML=events.length?
      '<table><thead><tr><th>Phase</th><th>Band</th><th>Cycles</th><th>Interval (ms)</th><th>Extreme</th></tr></thead><tbody>'+
      events.map(e=>'<tr><td>'+e.phase+'</td><td>'+e.kind+'</td><td>'+e.firstCycle+'–'+e.lastCycle+
        '</td><td>'+fmt(e.startMs,1)+'–'+fmt(e.endMs,1)+'</td><td>'+fmt(e.extremeV)+' V</td></tr>').join('')+
      '</tbody></table>':'';
  }
  $('nominal').value='230';
  $('nominal').oninput=showEvents;
  $('saveTrend').onclick=()=>{if(screen)save('cycles.csv','text/csv',window.CycleScreen.csv(screen));};
  function update() {
    const [a,b,c]=original.volts;
    capture={time:original.time,volts:swap?[a,c,b]:[a,b,c]};
    $('error').hidden=true;
    $('swap').setAttribute('aria-pressed',String(swap));
    $('swap').textContent=swap?'Undo B ↔ C':'Swap B ↔ C';
    $('lab').hidden=!editable()||swap;
    $('frequency').disabled=Boolean(selected);
    $('frequency').title=selected?'Examples use auto frequency. Import a CSV to select a fixed fit.':'Fit frequency';
    $('readPhase').textContent=$('phase').value+'°';
    $('readLevel').textContent=$('level').value+' V';
    for (const b of $('presets').children)
      b.setAttribute('aria-pressed',String(selected===b.dataset.key&&!edited));
    const source=selected?'Synthetic · '+(edited?'Custom example':examples.cases[selected]):fileName;
    $('source').textContent=source+(swap?' · B and C exchanged':'');
    try {report=engine.analyse(capture,$('frequency').value);}
    catch(err) {
      report=null; $('results').hidden=true; fail(err.message);
      $('json').disabled=$('print').disabled=true; return;
    }
    $('results').hidden=false; $('print').disabled=$('json').disabled=false;
    const m=report;
    showEvents();
    $('source').textContent+=' · '+m.samples.toLocaleString('en-US')+' samples · '+fmt(m.sampleRateHz,1)+' samples/s';
    const distortion=m.phases.map(p=>p.thdPct).filter(v=>v!==null);
    const metrics=[
      [m.frequencyMode==='auto'?'Estimated frequency':'Fixed frequency',fmt(m.frequencyHz),'Hz'],
      ['Dominant sequence',m.dominant==='mixed'?'Mixed':m.dominant,''],
      ['Voltage unbalance',m.vufPct!==null && m.vufPct>9999?'>9999':fmt(m.vufPct),m.vufPct===null?'':'%'],
      ['Highest phase THD',distortion.length?fmt(Math.max(...distortion)):'—',distortion.length?'%':'']
    ];
    $('metrics').innerHTML=metrics.map(([title,value,u])=>
      '<div class="metric"><div>'+title+'</div><b>'+value+' <small>'+u+'</small></b></div>').join('');
    $('relative').textContent='Relative to '+m.reference;
    $('order').textContent='H2–H'+m.order;
    const row=cells=>'<tr>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
    $('phaseTable').innerHTML=m.phases.map((p,i)=>row([tag(i),unit(p.rms,' V'),
      unit(p.fundamental,' V'),unit(p.angleDeg,'°',1),unit(p.thdPct,'%'),unit(p.residualRms,' V',3)])).join('');
    $('sequenceTable').innerHTML=['positive','negative','zero'].map((k,i)=>{
      const z=m.sequence[k];
      return row([['Positive V₁','Negative V₂','Zero V₀'][i],unit(z.rms,' V'),unit(z.angleDeg,'°',1)]);
    }).join('');
    $('harmonics').innerHTML='<thead><tr><th>Order</th><th>Frequency</th><th>A</th><th>B</th><th>C</th></tr></thead><tbody>'+
      m.phases[0].harmonics.map((v,i)=>row(['H'+(i+1),unit((i+1)*m.frequencyHz,' Hz'),
        ...m.phases.map(p=>unit(p.harmonics[i],' V',3))])).join('')+'</tbody>';
    const s=m.sequence;
    let headline='Read the sequence ratio';
    let explanation='Negative sequence is '+fmt(s.negative.rms)+' V and positive sequence is '+fmt(s.positive.rms)+' V. ';
    explanation+=m.vufPct===null?'The positive component is too small for a reliable ratio.':'Their magnitude ratio gives '+fmt(m.vufPct)+'% unbalance.';
    if (swap || selected==='reverse') {
      headline=swap?'B and C are exchanged in this view':'This example has reverse sequence';
      explanation+=' Check channel labels before drawing conclusions about a real system.';
    } else if (selected && editable() && +$('level').value===230 && +$('phase').value!==-120) {
      headline='Equal RMS voltages can hide an angle error';
      explanation='All three phases read 230 V. Phase B is '+Math.abs(120+Number($('phase').value))+'° away from −120°, giving '+fmt(m.vufPct)+'% unbalance. Set B to −120° to restore symmetry.';
    } else if (selected==='dip') {
      headline='Phase B drops to 138 V for three cycles';
      explanation='The record mixes two levels. Read the cycle table for timing. The whole-record fit can include apparent distortion from the change.';
    } else if (selected==='distortion') {
      headline='Distortion and unbalance are different';
      explanation='All three phases contain 5% fifth and 3% seventh harmonics. These combine to 5.83% THD while the fundamentals remain balanced.';
    } else if (selected&&editable()&&+$('level').value===230) {
      headline='Three equal voltages, spaced 120° apart';
      explanation='Only the positive sequence remains. Move the B angle or voltage slider to see the other two components appear.';
    } else if (selected&&editable()&&+$('phase').value===-120) {
      headline='An amplitude change breaks symmetry';
      explanation+=' Phase B differs from A by '+Math.abs(230-Number($('level').value))+' V.';
    }
    $('headline').textContent=headline; $('explain').textContent=explanation;
    $('warnings').replaceChildren(...m.warnings.map(w=>{const p=document.createElement('p'); p.textContent=w; return p;}));
    draw();
  }
  function surface(id) {
    const el=$(id), w=el.clientWidth, h=el.clientHeight, scale=Math.min(3,window.devicePixelRatio||1);
    if (el.width!==Math.round(w*scale)||el.height!==Math.round(h*scale)) {
      el.width=Math.round(w*scale); el.height=Math.round(h*scale);
    }
    const ctx=el.getContext('2d');
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.font='12px "Segoe UI", Arial, sans-serif';
    ctx.textBaseline='middle';
    const line=(x,y,X,Y,color,l=1)=>{
      ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=l;ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
    };
    const label=(str,x,y,color,align='center')=>{
      ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(str,x,y);
    };
    return {w,h,ctx,line,label};
  }
  function nice(x) {
    const k=10**Math.floor(Math.log10(x));
    return (x/k<=1?1:x/k<=2?2:x/k<=2.5?2.5:x/k<=5?5:10)*k;
  }
  function drawWave() {
    if(!report) return;
    const {w,h,ctx,line,label}=surface('trace');
    const fs=report.sampleRateHz, hz=report.frequencyHz;
    const count=$('window').value==='all'?report.samples-1:
      Math.min(report.samples-1,Math.round(+$('window').value*fs/hz));
    let peak=0;
    for (const v of capture.volts) for (let i=0;i<=count;i++) peak=Math.max(peak,Math.abs(v[i]));
    const max=2*nice(Math.max(peak,1e-8)/2);
    const left=peak>9999||peak<1?66:43, right=w-14, top=24, bottom=h-30;
    const pen='#345064', muted='#aec3cf';
    const X=i=>left+(right-left)*i/count, Y=v=>(top+bottom)/2-(bottom-top)*v/(2*max);
    geometry={left,right,count};
    for(let i=-2;i<=2;i++) {
      const val=max*i/2, y=Y(val);
      line(left,y,right,y,i===0?'#678295':pen);
      label(Number(val.toPrecision(3)).toString(),left-8,y,muted,'right');
    }
    const steps=w<440?4:8, endMs=count*1000/fs;
    for(let k=0;k<=steps;k++) {
      const x=X(count*k/steps);
      line(x,top,x,bottom,pen);
      label(String(+fmt(endMs*k/steps,1)),x,bottom+16,muted,k===steps?'right':'center');
    }
    label('V',left-8,9,muted,'right');
    label('ms',right,9,muted,'right');
    const at=Math.round(cursor*count);
    line(X(at),top,X(at),bottom,'#a7c3d9');
    capture.volts.forEach((v,p)=>{
      ctx.beginPath();ctx.lineWidth=1.95;ctx.strokeStyle=colors[p];
      for(let i=0;i<=count;i++) {
        if(i===0) ctx.moveTo(X(i),Y(v[i]));else ctx.lineTo(X(i),Y(v[i]));
      }
      ctx.stroke();
      ctx.beginPath();ctx.arc(X(at),Y(v[at]),4,0,Math.PI*2);
      ctx.fillStyle=colors[p];ctx.fill();ctx.lineWidth=1.4;ctx.strokeStyle='#10273a';ctx.stroke();
    });
    $('cursor').innerHTML='<span>'+fmt(1000*at/fs)+' ms</span>'+names.map((n,i)=>
      '<span style="color:'+colors[i]+'">'+n+' '+fmt(capture.volts[i][at],1)+' V</span>').join('');
  }
  function drawPolar() {
    const {w,h,ctx,line,label}=surface('vectors');
    const mid=w/2, y0=h/2+3,r=Math.min(mid-31,h/2-24);
    const max=Math.max(...report.phases.map(p=>p.fundamental));

    for (let i=1;i<=4;i++) {
      ctx.beginPath();ctx.arc(mid,y0,r*i/4,0,Math.PI*2);
      ctx.lineWidth=1;ctx.strokeStyle='#d6e1e7';ctx.stroke();
    }
    for (let deg=0;deg<360;deg+=30){
      const a=deg*Math.PI/180;
      line(mid,y0,mid+r*Math.cos(a),y0-r*Math.sin(a),'#dfe7ed');
    }
    ctx.setLineDash([4,4]);
    [0,120,-120].forEach(d=>line(mid,y0,mid+(r+6)*Math.cos(d*Math.PI/180),y0-(r+6)*Math.sin(d*Math.PI/180),'#91a6b3',1.2));
    ctx.setLineDash([]);
    label('+90°',mid+30,y0-r-10,'#647788');
    label('−90°',mid+30,y0+r+10,'#647788');
    label('180°',mid-r-12,y0-18,'#647788');
    const used=[];
    report.phases.forEach((p,i)=>{
      if(p.angleDeg===null)return;
      const theta=-p.angleDeg*Math.PI/180;
      ctx.save();ctx.translate(mid,y0);ctx.rotate(theta);
      const length=r*p.fundamental/max;
      const head=Math.min(11,length*0.5);
      line(0,0,length-head*0.7,0,ink[i],2.6);
      ctx.beginPath();ctx.moveTo(length,0);ctx.lineTo(length-head,-head*0.45);ctx.lineTo(length-head,head*0.45);
      ctx.closePath();ctx.fillStyle=ink[i];ctx.fill();ctx.restore();
      const x=mid+(length+12)*Math.cos(theta);
      let y=y0+(length+12)*Math.sin(theta);
      const dy=y>h/2?-17:17;
      while(used.some(pt=>Math.hypot(x-pt.x,y-pt.y)<15))y+=dy;
      used.push({x,y});
      ctx.font='bold 14px Arial, sans-serif';label(p.name,x,y,ink[i]);
    });
    ctx.beginPath();ctx.arc(mid,y0,3.5,0,2*Math.PI);ctx.fillStyle='#172c3f';ctx.fill();
    $('polarFoot').textContent='Outer ring = '+fmt(max,1)+' V RMS · 30° divisions';
  }
  function draw(){if(report){drawWave();drawPolar();}}
  $('trace').onpointermove=$('trace').onpointerdown=e=>{
    if(!geometry||!report)return;
    const {left,right}=geometry;
    cursor=Math.max(0,Math.min(1,(e.clientX-$('trace').getBoundingClientRect().left-left)/(right-left)));
    drawWave();
  };
  $('trace').onkeydown=e=>{
    if(!geometry||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    cursor=Math.max(0,Math.min(1,cursor+(e.key==='ArrowRight'?1:-1)/geometry.count));
    drawWave();
  };
  $('window').onchange=drawWave;
  $('swap').onclick=()=>{ticket++;swap=!swap; update();};
  $('reset').onclick=()=>preset(selected);
  $('frequency').onchange=()=>{ticket++;update();};
  $('phase').oninput=$('level').oninput=tweak;
  $('open').onclick=()=>$('file').click();
  async function load(file) {
    if(!file)return;
    const id=++ticket;
    try {
      if(file.size>engine.MAX_BYTES)throw Error('The file exceeds 8 MiB.');
      const raw=await file.text();
      if(id!==ticket)return;
      const parsed=engine.parseCSV(raw);
      engine.analyse(parsed);
      fileName=file.name; selected=null; edited=false;
      swap=false; original=parsed; $('frequency').value='auto'; update();
    }catch(e){if(id===ticket)fail('Import failed. '+e.message+' Previous recording retained.');}
  }
  $('file').onchange=()=>{load($('file').files[0]);$('file').value='';};
  window.ondragover=e=>{e.preventDefault();document.body.classList.add('dropping');};
  window.ondragleave=()=>document.body.classList.remove('dropping');
  window.ondrop=e=>{e.preventDefault();document.body.classList.remove('dropping');load(e.dataTransfer.files[0]);};
  function save(name,type,content) {
    const a=document.createElement('a'), url=URL.createObjectURL(new Blob([content],{type}));
    a.href=url; a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  $('csv').onclick=()=>save('phasorbench.csv','text/csv',examples.csv(capture));
  $('json').onclick=()=>save('phasorbench.json','application/json',JSON.stringify({...report,
    source:selected?(edited?'custom':selected):'import',swappedBC:swap,cycleScreen:screen},null,2));
  $('print').onclick=()=>window.print();
  function dialog(learn) {
    $('importInfo').hidden=learn; $('mathInfo').hidden=!learn;
    $('guideTitle').textContent=learn?'How it works':'CSV guide';
    $('guide').showModal();
  }
  $('help').onclick=()=>dialog(false); $('learn').onclick=()=>dialog(true);
  $('close').onclick=()=>$('guide').close();
  window.addEventListener('resize',draw);
  window.addEventListener('beforeprint',draw);
  window.addEventListener('afterprint',draw);
  preset('angle');
})();
