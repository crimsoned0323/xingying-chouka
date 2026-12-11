'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname,index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const localFiles=[...index.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
for(const file of localFiles){
 assert(!/^(?:https?:|file:|[a-z]:)/i.test(file),'entry must use relative assets');
 assert(fs.existsSync(path.join(root,file)),`missing entry asset ${file}`);
}
const context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'people-data.js'),'utf8'),context);
const data=context.window.HOSHI_DATA,photos=new Set();
assert.equal(data.people.length,3980,'expected catalog size');
assert.equal(new Set(data.people.map(p=>p.id)).size,data.people.length,'unique identities');
for(const p of data.people){
 for(const image of [p.portrait,...p.gallery||[]].filter(Boolean)){
  assert(image.reviewed,'only approved portraits');
  assert(/^assets\/portraits\/Q\d+(?:-[a-f0-9]+)?\.(jpg|png|webp)$/.test(image.localPath),'safe relative photo');
  assert(fs.statSync(path.join(root,image.localPath)).size>0,`missing portrait ${p.id}`);
  photos.add(image.localPath);
 }
}
for(const entry of fs.readdirSync(path.join(root,'assets/portraits'))){
 assert(photos.has('assets/portraits/'+entry),'unreferenced portrait must not be published');
}
console.log(`网页资源完整：${data.people.length} 位人物，${photos.size} 张已引用肖像。`);
