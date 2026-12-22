'use strict';
// Lightweight UI logic test. These minimal stand-ins do not measure CSS or pixels.
// Exercise the same handlers users invoke, without a browser dependency.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const {create, csv} = require('../src/examples');

function mount() {
  const html=fs.readFileSync('index.html','utf8');
  const plots=[];
  const context = new Proxy({}, {get:(_,name)=>(...args)=>{
    for (const value of args) if (typeof value==='number') assert.ok(Number.isFinite(value));
    if (name==='lineTo') plots.push(args);
  }});
  function element(){
    return {
      textContent:'',innerHTML:'',style:{},dataset:{},children:[],clientWidth:350,clientHeight:240,
      append(el){this.children.push(el);}, replaceChildren(...items){this.children=items;},
      getContext(){return context;}, setAttribute(k,v){this[k]=v;}, getBoundingClientRect(){return {left:0};},
      click(){this.onclick?.();}, remove(){}, showModal(){this.open=true;}, close(){this.open=false;}
    };
  }
  const elements={};
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){
    assert.ok(!elements[id],'Duplicate ID '+id);
    elements[id]=element();
  }
  elements.window.value='2';
  const browser={
    document:{getElementById:id=>elements[id],createElement:element,body:element()},
    addEventListener(){}, devicePixelRatio:1
  };
  browser.window=browser;
  vm.createContext(browser);
  for(const [,path] of html.matchAll(/<script src="([^"]+)"/g)){
    vm.runInContext(fs.readFileSync(path,'utf8'),browser,{filename:path});
  }
  return {els:elements,plots,choose:key=>elements.presets.children.find(b=>b.dataset.key===key).click()};
}

test('example switches, custom values, reset, and undo swap',()=>{
  const {els,plots,choose}=mount();
  assert.ok(plots.length>300);
  assert.match(els.metrics.innerHTML,/7\.00 /);
  els.phase.value='-120';els.phase.oninput();
  assert.match(els.headline.textContent,/120°/);
  els.reset.click();
  assert.match(els.headline.textContent,/angle error/);
  choose('reverse');assert.match(els.metrics.innerHTML,/ACB/);
  els.swap.click();assert.match(els.metrics.innerHTML,/ABC/);
  els.swap.click();assert.match(els.metrics.innerHTML,/ACB/);
  choose('distortion');assert.match(els.metrics.innerHTML,/5\.83/);
  choose('low');assert.match(els.metrics.innerHTML,/7\.14/);
});
test('cursor, chart window, and help controls',()=>{
  const {els}=mount();
  const previous=els.cursor.innerHTML;
  els.trace.onkeydown({key:'ArrowLeft',preventDefault(){}});
  assert.notEqual(els.cursor.innerHTML,previous);
  els.window.value='all';els.window.onchange();els.trace.onpointerdown({clientX:43});
  assert.match(els.cursor.innerHTML,/0\.00 ms/);
  els.learn.click();assert.equal(els.guide.open,true);assert.equal(els.mathInfo.hidden,false);
  els.close.click();assert.equal(els.guide.open,false);
  els.help.click();assert.equal(els.importInfo.hidden,false);
});
test('bad import retains previous results and file names are shown as text',async()=>{
  const {els}=mount();
  const send=async raw=>{
    els.file.files=[{name:'<example>.csv',size:raw.length,text:async()=>raw}];
    els.file.onchange();await new Promise(resolve=>setImmediate(resolve));
  };
  await send(csv(create('low')));
  assert.match(els.source.textContent,/<example>/);
  assert.equal(els.frequency.disabled,false);
  assert.match(els.metrics.innerHTML,/7\.14/);
  await send('incorrect,columns');
  assert.equal(els.error.hidden,false);
  assert.match(els.metrics.innerHTML,/7\.14/);
});
test('a pending file read cannot overwrite a newer example selection',async()=>{
  const {els,choose}=mount();
  let finish;
  els.file.files=[{name:'slow.csv',size:1,text:()=>new Promise(resolve=>{finish=resolve;})}];
  els.file.onchange();choose('reverse');finish(csv(create('low')));
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(els.metrics.innerHTML,/ACB/);
});
