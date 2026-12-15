'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const HoshiGame=require(path.join(ROOT,'game.js')),HoshiRating=require(path.join(ROOT,'rating.js')),HoshiEvidenceRating=require(path.join(ROOT,'evidence-rating.js')),HoshiCatalog=require(path.join(ROOT,'catalog-model.js'));
const source=fs.readFileSync(path.join(ROOT,'app-v2.js'),'utf8'),people=[];
function boot(initial={},options={}){
  const values=new Map(Object.entries(initial)),handlers={},listeners={},elements=new Map(),timers=[];
  let activeElement=null,hitElement=null,timerSeq=0;const writes=[];
  const element=selector=>{
    if(!elements.has(selector)){
      const classes=new Set(),properties=new Map(),captures=new Set();
      elements.set(selector,{innerHTML:'',textContent:'',open:false,disabled:false,dataset:{},handlers:{},offsetWidth:220,
        classList:{toggle(name,on){if(on===undefined)on=!classes.has(name);on?classes.add(name):classes.delete(name);},add(name){classes.add(name);},remove(name){classes.delete(name);},contains:name=>classes.has(name)},
        style:{setProperty:(name,value)=>properties.set(name,value),getPropertyValue:name=>properties.get(name)},
        setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),
        showModal(){this.open=true;},close(){this.open=false;},focus(){activeElement=this;},addEventListener(type,fn){this.handlers[type]=fn;}});
    }
    return elements.get(selector);
  };
  const dispatch=(type,event={})=>{
    const e={target:{closest:()=>null},preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;},...event};
    for(const item of (listeners[type]||[]).slice().sort((a,b)=>Number(b.capture)-Number(a.capture))){if(e.stopped)break;item.fn(e);}
    return e;
  };
  const context=vm.createContext({
    window:{HOSHI_DATA:{people:structuredClone(options.people||people),meta:{},profiles:options.profiles||[],...options.data},scrollTo(){},matchMedia:()=>({matches:!!options.reducedMotion}),addEventListener(){}},HoshiGame,HoshiRating,...(options.evidence?{HoshiEvidenceRating,HoshiCatalog}:{}),
    HoshiSpecialAttributes:require(path.join(ROOT,'special-attributes.js')),HoshiSearch:require(path.join(ROOT,'person-search.js')),
    document:{querySelector:element,elementFromPoint:()=>hitElement,body:element('body'),addEventListener(type,fn,options){(handlers[type]??=[]).push(fn);(listeners[type]??=[]).push({fn,capture:options===true||options?.capture===true});}},
    localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>{if(options.failSaves||options.failBackups&&key.endsWith('-unmatched-backup'))throw new Error('Storage quota');values.set(key,value);writes.push({key,value});}},
    setTimeout:(fn,ms)=>{const id=++timerSeq;timers.push({id,fn,ms});return id;},clearTimeout:id=>{const index=timers.findIndex(timer=>timer.id===id);if(index>=0)timers.splice(index,1);},URL,console,...options.globals
  });
  vm.runInContext(options.source||source,context);
  return {context,handlers,elements,values,writes,hit:element=>{hitElement=element;},emit:dispatch,active:()=>activeElement,read:code=>vm.runInContext(code,context),
    click:(action,data={})=>{const button={dataset:{action,...data}};return dispatch('click',{target:{closest:selector=>selector==='[data-action]'||selector==='.pack'&&action==='draw'?button:null}});},
    runTimer:ms=>{const index=timers.findIndex(timer=>timer.ms===ms);assert.notEqual(index,-1,`Expected ${ms} ms timer`);timers.splice(index,1)[0].fn();}};
}

module.exports={boot};
