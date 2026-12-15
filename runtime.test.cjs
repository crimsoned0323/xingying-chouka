'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),z=require('node:zlib');
const {boot}=require('./test-support/ui-fixture.cjs');
const builder=require('./build-pages.cjs'),runtime=require('./build-runtime.cjs');
const raw=builder.sourceData(),prepared=runtime.prepare(raw),root=builder.OUTPUT;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),scripts=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
const parsed={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,scripts[0]),'utf8'),parsed);const data=JSON.parse(JSON.stringify(parsed.window.HOSHI_DATA));
const globals={HoshiIdentity:require('./person-identity.js'),HoshiCollection:require('./collection-design.js'),HoshiAchievements:require('./achievements.js'),setInterval(){},fetch:async()=>({ok:true,json:async()=>({open:true})}),AbortController};
const legacy=boot({}, {data:raw,evidence:true,globals});
const bundle=fs.readFileSync(path.join(root,scripts[1]),'utf8');
const fast=boot({}, {data,source:bundle,globals});
const normalized=value=>JSON.parse(JSON.stringify(value));
assert.equal(fast.read('PEOPLE.length'),3977);assert.equal(fast.read('THEMES.length'),93);
assert.deepEqual(normalized(fast.read('THEMES')),normalized(legacy.read('THEMES')));
const snapshots=`PEOPLE.map(p=>({id:p.id,name:p.name,jp:p.jp,rarity:p.rarity,eligible:p.eligible,rows:cardBasicRows(p),labels:labelTagsHtml(p),attrs:specialAttributesHtml(p),tags:catalogTags(p),photo:photo(p),selected:selectedArt(p)?.sha256,quote:p.profile?.quote,entranceLine:p.profile?.entranceLine}))`;
assert.deepEqual(normalized(fast.read(snapshots)),normalized(legacy.read(snapshots)));
for(const app of [fast,legacy]){
 const save=app.read('JSON.stringify(state)');
 app.read("query='雨宫琴音';filter='all';tier='all';selectedTags=[];");
 assert.deepEqual(normalized(app.read('filtered().map(p=>p.id)')),['Q9371737']);
 app.read("query='雨宮琴音';");
 assert.deepEqual(normalized(app.read('filtered().map(p=>p.id)')),['Q9371737']);
 app.read("query='雨宫琴音';filter='owned';");
 assert.match(app.read('catalogResults()'),/全部图鉴中有 1 位/);
 app.click('filter',{filter:'all'});
 assert.match(app.read('catalogResults()'),/雨宮琴音/);
 app.read("marketSearch='雨宫琴音';");
 assert.match(app.read('marketPickerResults()'),/Q9371737/);
 assert.equal(app.read('JSON.stringify(state)'),save);
 app.read("query='';filter='owned';marketSearch='';");
}
const search=require('./person-search.js');
assert(search.matches('櫻空桃','樱空桃'));
assert(search.matches('吉澤明步','吉泽明步'));
assert(search.matches('Ｒｉｏ','rio'));
assert(search.matches('Kotone Amamiya','kotone amamiya'));
assert.equal(search.normalize('㐀𠮷あべみかこ'),'㐀𠮷あべみかこ');
for(const app of [fast,legacy]){
 assert.equal(app.read("BY_ID.get('Q6543770').rarity"),'SSR');
 assert.deepEqual(normalized(app.read("BY_ID.get('Q6543770').specialAttributes.map(a=>[a.id,a.rarity])")),[['fanza-nominee','R'],['releases-50','R']]);
 assert.equal(app.read("BY_ID.get('Q6543770').profile.entranceLine.kind"),'original');
}
// Large batches remain fully browsable; presentation never awards cards again.
for(const app of [fast,legacy]){
 app.read("state.pending=PEOPLE.slice(0,81).map(p=>({id:p.id,revealed:true,entranceSeen:true}));state.pending.push({...state.pending[0]});page='results';focus=-1;resultTier='all';resultLimit=24;");
 const before=app.read('JSON.stringify(state)');
 assert.equal(app.read('resultEntries().length'),81);
 assert.equal(app.read('resultEntries().reduce((n,e)=>n+e.batchCount,0)'),82);
 assert.equal(app.read('(results().match(/class="card /g)||[]).length'),24);
 app.read('resultLimit=96');
 assert.equal(app.read('(results().match(/class="card /g)||[]).length'),81);
 app.read("resultTier='SSR';");
 assert.equal(app.read('(results().match(/class="card /g)||[]).length'),app.read("resultEntries().filter(e=>e.person.rarity==='SSR').length"));
 assert.equal(app.read('JSON.stringify(state)'),before);
 app.read("state.pending=[{id:PEOPLE.find(p=>p.rarity==='N').id,revealed:false}];resultTier='all';resultLimit=24;");
 app.click('reveal-grid',{index:'0'});
 assert.equal(app.read('focus'),-1);assert.equal(app.read('state.pending[0].revealed'),true);
 app.read("page='lineup';render();");
 assert.doesNotMatch(app.elements.get('#app').innerHTML,/aria-label="设置与存档"/);
 app.read("state.pending=[];page='home';render();");
 assert.doesNotMatch(app.elements.get('#app').innerHTML,/aria-label="设置与存档"/);
 for(const target of ['collection','trophies','market']){
  app.read(`page='${target}';render();`);
  assert.doesNotMatch(app.elements.get('#app').innerHTML,/data-action="settings"|class="dock"/);
 }
}
const newSsrLines={Q23948945:'不必追赶喧嚣，自有从容的光。',Q51574663:'把每一份喜欢，化作下一步的光。',Q233354:'世界很大，我的故事不止一面。',Q1073980:'旋律落下以后，我仍有自己的声音。',Q939313:'岁月翻过一页，名字仍在。',Q3545495:'霓虹会散场，记忆里的光不会。',Q48762442:'跨过语言，与你相遇。',Q11258486:'把甜美留在记忆，把下一页交给自己。',Q24836820:'小小的名字，也能装下很大的梦。',Q54867661:'沿着自己的方向，让花继续盛开。',Q6739477:'从容，是时光赠予我的光芒。'};
for(const app of [fast,legacy])for(const [id,line] of Object.entries(newSsrLines)){
 assert.equal(app.read(`BY_ID.get('${id}').rarity`),'SSR');
 app.read(`state.pending=[{id:'${id}',revealed:true,entranceSeen:false}];page='results';presentEntrance();`);
 const entrance=app.elements.get('#ur-entrance');
 assert.equal(entrance.open,true);assert(entrance.classList.contains('ssr-entrance'));
 assert(entrance.innerHTML.includes(line));assert(entrance.innerHTML.includes('星影图鉴 · 原创登场词'));
 assert.doesNotMatch(entrance.innerHTML,/lang="ja"|本人原话/);
 app.click('entrance-next');assert.equal(entrance.open,false);
 app.read("state.pending=[];page='home';");
}
for(const app of [fast,legacy]){
 assert.equal(app.read("BY_ID.get('Q3275477').rarity"),'UR');
 assert.equal(app.read("attributesFor(BY_ID.get('Q3275477'))[0].label"),'韩姓作家实名推荐');
 app.read("state.pending=[{id:'Q3275477',revealed:true,entranceSeen:false}];page='results';presentEntrance();");
 const entrance=app.elements.get('#ur-entrance');
 assert.equal(entrance.open,true);assert.equal(entrance.classList.contains('ssr-entrance'),false);
 assert.match(entrance.innerHTML,/枫色未褪，故事未完。/);
 assert.match(entrance.innerHTML,/星影图鉴 · 原创登场词/);
 assert.doesNotMatch(entrance.innerHTML,/lang="ja"|本人原话/);
 app.click('entrance-next');assert.equal(entrance.open,false);
 app.read("state.pending=[];page='home';");
}
assert.deepEqual(normalized(fast.read('achievementProgress()')),normalized(legacy.read('achievementProgress()')));
const owned=Object.fromEntries(data.people.map(p=>[p.id,1]));
for(const app of [fast,legacy])app.read(`state.counts=${JSON.stringify(owned)};state.total=3977;`);
assert.deepEqual(normalized(fast.read('achievementProgress()')),normalized(legacy.read('achievementProgress()')));
assert.deepEqual(normalized(fast.read('catalogTagInventory()')),normalized(legacy.read('catalogTagInventory()')));
assert.deepEqual(normalized(fast.read('filtered().map(p=>p.id)')),normalized(legacy.read('filtered().map(p=>p.id)')));
const saved=require('./game.js').fresh();Object.assign(saved,{counts:{Q4383213:2},total:2,favorites:['Q4383213'],level:192,xp:8,chests:19});
const oldSave=JSON.stringify(saved),resumed=boot({'hoshi-cards-v2':oldSave},{data,source:bundle,globals});
assert.equal(resumed.read('state.counts.Q1155826'),2);assert.equal(resumed.read('state.level'),192);assert.equal(resumed.read('state.xp'),8);assert.equal(resumed.read('state.chests'),19);
assert.throws(()=>boot({'hoshi-cards-v2':oldSave},{data:{},source:bundle,globals}),/启动资料尚未加载/);
const initialFiles=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);assert.equal(initialFiles.length,3);
const sizes=initialFiles.map(f=>{const b=fs.readFileSync(path.join(root,f));return {file:f,raw:b.length,gzip:z.gzipSync(b).length};});
assert(sizes.reduce((n,s)=>n+s.gzip,0)<1200000,'Startup compressed budget');
assert(!/data\/people-\d/.test(html));assert(html.includes('startup-loading')&&html.includes('startup-retry'));
console.log('PASS deployed bundle boots; all 3977 card identities, fields, badges, portraits, quotes, filters and 93 themes match legacy');
console.log('PASS empty/full collection achievements match; alias saves and earned progress survive; missing catalog cannot start game');
(async()=>{
 let calls=0,fail=true;const context={window:{},AbortController,setTimeout,clearTimeout,fetch:async file=>{calls++;if(fail)throw Error('offline');return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))};}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'detail-loader.js'),'utf8'),context);
 const file=data.people[0].detailFile;
 await assert.rejects(context.window.HoshiDetails.load(file));fail=false;
 const [first,second]=await Promise.all([context.window.HoshiDetails.load(file),context.window.HoshiDetails.load(file)]);
 assert.equal(first,second);assert.equal(calls,2);assert.deepEqual(normalized(first.get(data.people[0].id)),prepared.full[0]);
 await assert.rejects(context.window.HoshiDetails.load('https://example.com/elsewhere'));
 let finish;fast.context.window.HoshiDetails={load:()=>new Promise(resolve=>{finish=resolve;})};
 const id=data.people[0].id;fast.click('score',{id});fast.click('nav',{page:'home'});finish(first);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(fast.elements.get('#modal').open,false,'navigation cancels delayed evidence dialog');
 assert.equal(fast.read(`BY_ID.get('${id}').detailFile`),undefined);assert.deepEqual(normalized(fast.read(`BY_ID.get('${id}').profile`)),prepared.full[0].profile);
 console.log('PASS on-demand details deduplicate downloads, retry offline failures, preserve complete evidence, and cannot reopen a stale dialog');
 console.log(JSON.stringify({startupRequests:initialFiles.length,sizes,gzipTotal:sizes.reduce((n,s)=>n+s.gzip,0)},null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
