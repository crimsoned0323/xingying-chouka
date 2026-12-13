'use strict';
const assert=require('node:assert/strict'),game=require('./game.js'),{boot}=require('./test-support/ui-fixture.cjs');
const people=[{id:'a',name:'Alice',rarity:'SR'},{id:'b',name:'Beth',rarity:'SSR'},{id:'c',name:'Cora',rarity:'R'}];
const old=game.fresh();delete old.bestEleven;old.counts={a:2,b:1};old.total=3;
assert.deepEqual(game.normalize(old,people).bestEleven,Array(11).fill(null));
const assigned=game.setEleven(old,0,'a',people),moved=game.setEleven(assigned,10,'a',people);
assert.equal(moved.bestEleven[0],null);assert.equal(moved.bestEleven[10],'a');assert.deepEqual(moved.counts,old.counts);assert.equal(old.bestEleven,undefined);
const replaced=game.setEleven(moved,10,'b',people);assert.equal(replaced.bestEleven[10],'b');assert(!replaced.bestEleven.includes('a'));
assert.equal(game.setEleven(replaced,10,null,people).bestEleven[10],null);
for(const [slot,id] of [[0,'c'],[-1,'a'],[11,'a'],[1.5,'a'],[0,'missing']])assert.throws(()=>game.setEleven(old,slot,id,people));
assert.deepEqual(game.normalize({...old,bestEleven:['a','a','c','missing',{},'b']},people).bestEleven,['a',null,null,null,null,'b',null,null,null,null,null]);
const alias=game.fresh();alias.counts={Q4383213:1};alias.bestEleven[2]='Q4383213';const merged=game.normalize(alias,[{id:'Q1155826',rarity:'SSR'}]);assert.equal(merged.bestEleven[2],'Q1155826');
assert.deepEqual(game.normalize(assigned).bestEleven,assigned.bestEleven,'other game actions that omit a catalog preserve the lineup');
const data={people:people.map((p,i)=>({...p,jp:p.name,eligible:true,aliases:[],hue:i,biography:{},metrics:{},specialAttributes:[],displayAttributes:[]})),themes:[],precomputed:1,meta:{}};
const saved=JSON.stringify(game.normalize(old,people)),app=boot({'hoshi-cards-v2':saved},{data});
app.click('nav',{page:'collection'});assert.match(app.elements.get('#app').innerHTML,/data-action="eleven-open"/);
app.click('eleven-open');assert.equal(app.read('page'),'lineup');assert.equal((app.elements.get('#app').innerHTML.match(/data-action="eleven-slot"/g)||[]).length,11);
app.click('eleven-slot',{slot:'0'});assert.match(app.elements.get('#modal').innerHTML,/Alice/);assert.doesNotMatch(app.elements.get('#modal').innerHTML,/Cora/);
app.click('eleven-pick',{id:'a'});assert.equal(app.read('state.bestEleven[0]'),'a');assert.equal(app.elements.get('#modal').open,false);
app.click('eleven-slot',{slot:'10'});app.click('eleven-pick',{id:'a'});assert.equal(app.read('state.bestEleven[0]'),null);assert.equal(app.read('state.bestEleven[10]'),'a');
assert.match(app.elements.get('#app').innerHTML,/data-action="eleven-remove-slot" data-slot="10"/);
const stored=app.values.get('hoshi-cards-v2'),reload=boot({'hoshi-cards-v2':stored},{data});assert.equal(reload.read('state.bestEleven[10]'),'a');
app.click('eleven-remove-slot',{slot:'10'});assert.equal(app.read('state.bestEleven[10]'),null);
app.click('eleven-slot',{slot:'0'});app.click('eleven-pick',{id:'c'});assert(!app.read('state.bestEleven.includes("c")'));
app.read("elevenQuery='Beth'");assert.doesNotMatch(app.read('elevenPickerResults()'),/Alice/);assert.match(app.read('elevenPickerResults()'),/Beth/);
app.read("elevenQuery='';elevenTier='SR'");assert.match(app.read('elevenPickerResults()'),/Alice/);assert.doesNotMatch(app.read('elevenPickerResults()'),/Beth/);
const failing=boot({'hoshi-cards-v2':stored},{data,failSaves:true});failing.click('eleven-slot',{slot:'1'});failing.click('eleven-pick',{id:'b'});assert.equal(failing.read('state.bestEleven[1]'),null);assert.equal(failing.read('state.bestEleven[10]'),'a');assert.equal(failing.values.get('hoshi-cards-v2'),stored);
console.log('PASS best eleven: 433 slots, owned-only selection, unique members, replacement/removal, aliases, old saves, reload, search/tier filters and atomic storage failure.');
// Restricted draw pools must never double as the roster's identity catalog.
const squad=game.fresh();squad.counts={a:1,b:1,c:1};squad.bestEleven[0]='a';squad.bestEleven[1]='b';squad.bestEleven[2]='c';
for(const kind of ['gold','superRare','rare3']){
 const stocked=game.addPacks(squad,kind,1),opened=game.openInventoryPack(stocked,people,stocked.packs.at(-1).id,()=>0);
 assert.deepEqual(opened.bestEleven,squad.bestEleven,kind+' preserves members outside its grade pool');
 assert.deepEqual(game.normalize(opened,people).bestEleven,squad.bestEleven,'reload preserves the lineup');
}
assert.deepEqual(game.draw(squad,[people[1]],1,()=>0).bestEleven,squad.bestEleven,'direct theme/subset draw preserves lineup');
const historyApp=boot({'hoshi-cards-v2':JSON.stringify({...game.fresh(),counts:{a:1},bestEleven:['a',...Array(10).fill(null)]})},{data});
historyApp.click('eleven-remove-slot',{slot:'0'});
assert.equal(JSON.parse(historyApp.values.get('hoshi-cards-v2-lineup-history'))[0].slots[0],'a');
historyApp.click('eleven-open');assert.match(historyApp.elements.get('#app').innerHTML,/恢复上次阵容/);
historyApp.click('eleven-restore');assert.equal(historyApp.read('state.bestEleven[0]'),'a');
console.log('PASS restricted grade/theme draws retain lineup; independent history restores removed lineup.');
async function checkImageSaving(){
 const {File}=require('node:buffer');
 const make=navigator=>{const ui=boot({'hoshi-cards-v2':stored},{data,globals:{navigator,File}});ui.read("elevenImageFile=new File(['png'],'星影图鉴-最佳11人.png',{type:'image/png'});elevenImageUrl='blob:preview';");return ui;};
 for(const navigator of [{},{share(){},canShare:()=>false},{share(){},canShare(){throw Error('unsupported');}}]){
  const ui=make(navigator),html=ui.read('elevenExportActions()');
  assert.doesNotMatch(html,/data-action="eleven-share"/);
  assert.match(html,/download="星影图鉴-最佳11人.png"/);assert.match(html,/target="_blank" rel="noopener">打开原图/);
  await ui.read('shareEleven()');assert.match(ui.elements.get('#eleven-save-help').textContent,/不支持/);
 }
 let resolveShare,calls=0,payload;
 const ui=make({canShare:({files})=>files.length===1&&files[0].type==='image/png',share:args=>{calls++;payload=args;return new Promise(resolve=>{resolveShare=resolve;});}});
 assert.match(ui.read('elevenExportActions()'),/data-action="eleven-share"/);
 const before=ui.read('JSON.stringify(state)'),writes=ui.writes.length,pending=ui.read('shareEleven()');
 assert.equal(calls,1,'share must run synchronously within the tap activation');
 assert.equal(payload.files[0],ui.read('elevenImageFile'));assert.equal(payload.files[0].name,'星影图鉴-最佳11人.png');
 assert.equal(ui.elements.get('[data-action="eleven-share"]').disabled,true);
 await ui.read('shareEleven()');assert.equal(calls,1,'ignore repeated taps while native menu is open');
 resolveShare();await pending;
 assert.equal(ui.elements.get('[data-action="eleven-share"]').disabled,false);
 assert.match(ui.elements.get('#eleven-save-help').textContent,/所选位置查看/);
 assert.equal(ui.read('JSON.stringify(state)'),before);assert.equal(ui.writes.length,writes,'saving an image cannot change the lineup or collection');
 for(const name of ['AbortError','NotAllowedError']){
  const failed=make({canShare:()=>true,share:()=>Promise.reject(Object.assign(Error('share failed'),{name}))});
  await failed.read('shareEleven()');assert.equal(failed.read('elevenSharing'),false);
  assert.equal(failed.elements.get('[data-action="eleven-share"]').disabled,false);
  assert.match(failed.elements.get('#eleven-save-help').textContent,name==='AbortError'?/已取消/:/下载文件或打开原图/);
 }
 console.log('PASS image saving: native PNG sharing, activation, repeated taps, cancellation, unsupported browsers, fallback links and unchanged saves.');
}
checkImageSaving().catch(error=>{console.error(error);process.exitCode=1;});
