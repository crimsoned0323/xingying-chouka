'use strict';
const assert=require('node:assert/strict'),{boot}=require('./test-support/ui-fixture.cjs'),runtime=require('./build-runtime.cjs'),builder=require('./build-pages.cjs');
const {full}=runtime.prepare(builder.sourceData());
for(const [id,rarity] of [['Q38276540','SR'],['Q1155826','SR'],['Q22130041','SR']]){
 const p=full.find(p=>p.id===id);assert.equal(p.rarity,rarity);assert.deepEqual(p.specialAttributes,[]);assert.deepEqual(p.displayAttributes,[]);
}
for(const id of ['Q23948945','Q131910762','Q67498529','Q17160115','Q27918212','Q48762442','Q38276540']){
 const p=full.find(p=>p.id===id),photo=p.gallery.find(p=>p.preferred);assert(photo);assert.equal(photo.verticalPosition,0);assert.equal(runtime.compact(p).gallery.find(p=>p.preferred).verticalPosition,0);
}
const data={precomputed:1,meta:{},themes:[],people:[{id:'QoldUr',name:'A',rarity:'N',eligible:true,displayAttributes:[]},{id:'Qmana',name:'B',rarity:'R',eligible:true,displayAttributes:[]}]};
const app=boot({},{data});app.read('state.counts={QoldUr:6,Qmana:2};state.pending=[{id:"QoldUr",revealed:true},{id:"Qmana",revealed:true},{id:"QoldUr",revealed:true}];page="results";focus=-1;');
const before=app.read('JSON.stringify(state)'),html=app.read('results()');
assert.equal((html.match(/data-action="detail"/g)||[]).length,2);assert.match(html,/本次 ×2/);assert.match(html,/共持有 6 张/);assert.equal(app.read('JSON.stringify(state)'),before);
app.read('state.pending[2].revealed=false');assert.equal(app.read('resultEntries().length'),3,'unrevealed copies retain their individual reveal slots');
console.log('PASS requested downgrades, empty attributes, portrait framing metadata, duplicate result grouping and unchanged inventory.');
