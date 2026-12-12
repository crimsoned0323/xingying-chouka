'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROOT=__dirname;
const pick=(value,keys)=>Object.fromEntries(keys.filter(k=>value?.[k]!==undefined).map(k=>[k,value[k]]));
const photo=p=>p?pick(p,['localPath','reviewed','sha256','preferred','horizontalPosition','verticalPosition','artLabel','width','height']):null;
function prepare(data){
 const rated=require('./catalog-model.js').rate(data.people,data.profiles||[]);
 const people=require('./person-identity.js').mergePeople(rated);
 const themes=require('./collection-design.js').createCatalog(people);
 const full=people.map(p=>({...p,displayAttributes:require('./special-attributes.js').build(p)}));
 return {full,themes};
}
function compact(p){
 const result=pick(p,['id','name','jp','en','aliases','eligible','rarity','ratingStatus','score','metrics','specialAttributes']);
 result.displayAttributes=p.displayAttributes;
 result.evidenceRating=pick(p.evidenceRating,['scoreRange']);
 result.portrait=photo(p.portrait);result.gallery=(p.gallery||[]).map(photo);
 result.publicFacts={height:pick(p.publicFacts?.height,['value','unit']),birthplace:pick(p.publicFacts?.birthplace,['value'])};
 const b=p.biography||{};
 result.biography={careerStart:pick(b.careerStart,['value','sourceUrl','status']),measurements:b.measurements?pick(b.measurements,['value','asOf','unit']):null,labels:(b.labels||[]).map(x=>pick(x,['value','sourceUrl','status','basis']))};
 result.profile={quote:p.profile?.quote,entranceLine:p.profile?.entranceLine};
 return result;
}
// Intern repeated long strings (especially source URLs) without changing any
// values. The decoder restores ordinary objects before the game starts.
function packStrings(value){
 const counts=new Map();
 function scan(v){if(typeof v==='string'&&v.length>24)counts.set(v,(counts.get(v)||0)+1);else if(v&&typeof v==='object')Object.values(v).forEach(scan);}
 scan(value);const strings=[...counts].filter(([,n])=>n>1).map(([s])=>s),ids=new Map(strings.map((s,i)=>[s,i]));
 function encode(v){if(typeof v==='string'&&ids.has(v))return {$s:ids.get(v)};if(Array.isArray(v))return v.map(encode);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]));return v;}
 return {strings,value:encode(value)};
}
function writeRuntime(output,data,resources){
 const {full,themes}=prepare(data),people=full.map(compact),files=[];
 function write(prefix,ext,content){const bytes=Buffer.from(content),hash=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,24),file=`assets/runtime/${prefix}-${hash}.${ext}`;fs.mkdirSync(path.join(output,'assets/runtime'),{recursive:true});fs.writeFileSync(path.join(output,file),bytes);files.push(file);return file;}
 const details=[];
 for(let i=0;i<full.length;i+=64){const file=write('details','json',JSON.stringify(full.slice(i,i+64)));details.push(file);for(const p of people.slice(i,i+64))p.detailFile=file;}
 const boot={precomputed:1,meta:data.meta,people,themes};
 const payload=packStrings(boot);
 const bootFile=write('catalog','js',`(()=>{const packed=${JSON.stringify(payload)};const expand=v=>{if(Array.isArray(v))return v.map(expand);if(v&&typeof v==='object'){if(Object.keys(v).length===1&&Object.hasOwn(v,'$s'))return packed.strings[v.$s];for(const k of Object.keys(v))v[k]=expand(v[k]);}return v;};window.HOSHI_DATA=expand(packed.value);})();\n`);
 const css=resources.filter(f=>f.endsWith('.css'));
 const cssFile=write('styles','css',css.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n'));
 const js=resources.filter(f=>f.endsWith('.js')&&f!=='people-data.js');
 const appFile=write('app','js',["'use strict'; if(window.HOSHI_DATA?.precomputed!==1)throw new Error('启动资料尚未加载，请重试');",fs.readFileSync(path.join(ROOT,'visitor-gate/visit-guard.js'),'utf8'),fs.readFileSync(path.join(ROOT,'detail-loader.js'),'utf8'),...js.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8'))].join('\n;\n'));
 return {bootFile,cssFile,appFile,files,details,full,boot};
}
module.exports={prepare,compact,packStrings,writeRuntime};
