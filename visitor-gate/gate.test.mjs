import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import { VisitorGate } from './worker.mjs';
import pages from './pages-worker.js';

function context() {
  const db = new DatabaseSync(':memory:');
  return { storage: {
    sql: { exec(query, ...values) {
      const statement = db.prepare(query);
      const rows = statement.columns().length ? statement.all(...values) : (statement.run(...values), []);
      return { [Symbol.iterator]: () => rows[Symbol.iterator](), one() { assert.equal(rows.length, 1); return rows[0]; } };
    } },
    transactionSync(fn) {
      db.exec('BEGIN IMMEDIATE');
      try { const result = fn(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    }
  } };
}

let passed = 0;
function check(label, fn) { fn(); passed++; console.log('PASS ' + label); }
const day = 86400000, now = 1800000000000;
const ctx = context(), gate = new VisitorGate(ctx), id = randomUUID();
check('刷新同一浏览器只计一次，资源与状态请求不计数', () => {
  assert.equal(gate.check(id, false, now).total, 0);
  assert.equal(gate.check(id, true, now).total, 1);
  assert.equal(gate.check(id, true, now + 1).total, 1);
  assert.equal(gate.check(randomUUID(), false, now + 2).total, 1);
  assert.equal(gate.check('invalid', true, now + 3).total, 1);
});
check('第100个不同浏览器触发整整24小时暂停', () => {
  for (let i = 1; i < 99; i++) assert.equal(gate.check(randomUUID(), true, now).open, true);
  const state = gate.check(randomUUID(), true, now);
  assert.equal(state.total, 100);
  assert.equal(state.open, false);
  assert.equal(state.reopensAt, now + day);
});
check('关服期间刷新不延期，冷启动仍保持状态', () => {
  const restored = new VisitorGate(ctx);
  const state = restored.check(randomUUID(), true, now + day - 1);
  assert.equal(state.total, 100);
  assert.equal(state.open, false);
  assert.equal(state.reopensAt, now + day);
});
check('到期自动开启新轮，旧访客在新轮重新计一次', () => {
  assert.equal(gate.check(null, false, now + day).total, 0);
  const state = gate.check(id, true, now + day);
  assert.equal(state.open, true);
  assert.equal(state.cycle, 2);
  assert.equal(state.total, 1);
});
check('暂停可以连续重复触发且互不叠加', () => {
  for (let i = 1; i < 100; i++) gate.check(randomUUID(), true, now + day);
  assert.equal(gate.check(null, false, now + day).reopensAt, now + 2 * day);
});

const concurrent = new VisitorGate(context());
check('管理员提前开放仅作用于指定暂停轮次，后续仍正常触发暂停', () => {
  const ctx = context(), initial = new VisitorGate(ctx);
  for(let i=0;i<100;i++)initial.check(randomUUID(),true,now);
  assert.equal(new VisitorGate(ctx,{REOPEN_CYCLE:'2'}).check(null,false,now+1).open,false);
  const reopened = new VisitorGate(ctx,{REOPEN_CYCLE:'1'});
  assert.deepEqual(reopened.check(null,false,now+1),{open:true,total:0,limit:100,cycle:2,reopensAt:null,serverTime:now+1});
  assert.equal(new VisitorGate(ctx).check(null,false,now+2).open,true,'removing override retains the new cycle');
  for(let i=0;i<100;i++)reopened.check(randomUUID(),true,now+3);
  const pausedAgain = new VisitorGate(ctx,{REOPEN_CYCLE:'1'}).check(null,false,now+4);
  assert.equal(pausedAgain.cycle,2);assert.equal(pausedAgain.open,false);assert.equal(pausedAgain.reopensAt,now+3+day);
});
await Promise.all(Array.from({ length: 150 }, (_, i) => concurrent.fetch(new Request('https://internal/', { method: 'POST', body: JSON.stringify({ visitor: randomUUID(), countVisit: true }) }))));
check('150个并发请求最多只计入100人', () => assert.equal(concurrent.check(null, false).total, 100));
assert.equal((await concurrent.fetch(new Request('https://internal/', {method:'GET'}))).status, 405);
assert.equal((await concurrent.fetch(new Request('https://internal/', {method:'POST',body:'not-json'}))).status, 400);

const objects = new Map();
const env = {
  VISITOR_GATE: { getByName(name) {
    if (!objects.has(name)) objects.set(name, new VisitorGate(context()));
    return { fetch: (url, options) => objects.get(name).fetch(new Request(url, options)) };
  } },
  ASSETS: { fetch: async () => new Response('game asset', { headers: { 'Content-Type': 'text/html' } }) }
};
const request = (path = '/', headers = {}, method = 'GET') => new Request('https://xingying-chouka.pages.dev' + path, { method, headers });
await pages.fetch(request(), env);
await pages.fetch(request('/', { 'Sec-Fetch-Dest': 'document' }, 'HEAD'), env);
await pages.fetch(request('/', { 'Sec-Fetch-Dest': 'document', Purpose: 'prefetch' }), env);
check('监测探测、HEAD与预取不消耗访客名额', () => assert.equal(objects.get('production-v1').check(null, false).total, 0));
const first = await pages.fetch(request('/', { 'Sec-Fetch-Dest': 'document' }), env);
const cookie = first.headers.get('Set-Cookie');
check('首页设置安全浏览器标识且不缓存', () => {
  assert.equal(first.status, 200);
  assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/);
  assert.match(first.headers.get('Cache-Control'), /no-store/);
});
await pages.fetch(request('/', { 'Sec-Fetch-Dest': 'document', Cookie: cookie.split(';')[0] }), env);
await pages.fetch(request('/data/people-000.js'), env);
check('携带cookie的刷新和数据下载不重复累计', () => assert.equal(objects.get('production-v1').check(null, false).total, 1));
for(const suffix of ['catalog-0123456789abcdef01234567.js','styles-0123456789abcdef01234567.css','details-0123456789abcdef01234567.json']){
  const asset=await pages.fetch(request('/assets/runtime/'+suffix),env);
  assert.equal(asset.status,200);assert.equal(asset.headers.get('Cache-Control'),'private, max-age=31536000, immutable');
}
check('内容哈希资源可在浏览器复用且不增加访客',()=>assert.equal(objects.get('production-v1').check(null,false).total,1));
const preview = await pages.fetch(new Request('https://test.xingying-chouka.pages.dev/', { headers: { 'Sec-Fetch-Dest': 'document' } }), {...env, GATE_OBJECT_NAME:'preview-test'});
check('仅服务器显式配置的测试环境隔离计数', () => {
  assert.equal(preview.status, 200);
  assert.equal(objects.get('production-v1').check(null, false).total, 1);
  assert.equal(objects.get('preview-test').check(null, false).total, 1);
});
const alias = await pages.fetch(new Request('https://deploy.xingying-chouka.pages.dev/', {headers:{'Sec-Fetch-Dest':'document',Cookie:cookie.split(';')[0]}}),env);
check('正式部署别名统一返回主站，不能分散计数',()=>{
  assert.equal(alias.status,302);
  assert.equal(alias.headers.get('Location'),'https://xingying-chouka.pages.dev/');
  assert.equal(objects.get('production-v1').check(null,false).total,1);
});
for(const path of ['/open','/%69ndex.html','/collection']){
  const alternate=await pages.fetch(request(path,{'Sec-Fetch-Dest':'document'}),env);
  assert.equal(alternate.status,302);
  assert.equal(alternate.headers.get('Location'),'https://xingying-chouka.pages.dev/');
  assert.match(alternate.headers.get('Cache-Control'),/no-store/);
}
check('未知路径与编码路径不能绕过首页登记',()=>assert.equal(objects.get('production-v1').check(null,false).total,1));
const resumeEnv={...env,GATE_OBJECT_NAME:'resume-test'},resumeId=randomUUID(),resumeCookie='__Host-hoshi-visitor='+resumeId;
const resumeGate=new VisitorGate(context());objects.set('resume-test',resumeGate);
const oldTime=Date.now()-2*day;
resumeGate.check(resumeId,true,oldTime);
for(let i=1;i<100;i++)resumeGate.check(randomUUID(),true,oldTime);
const resumed=await (await pages.fetch(request('/__access/status',{Cookie:resumeCookie,'X-Hoshi-Active':'1'}),resumeEnv)).json();
await pages.fetch(request('/__access/status',{Cookie:resumeCookie,'X-Hoshi-Active':'1'}),resumeEnv);
check('后台标签跨过整轮暂停后在新轮登记且只计一次',()=>{
 assert.equal(resumed.open,true);assert.equal(resumed.cycle,2);assert.equal(resumed.total,1);
 assert.equal(resumeGate.check(null,false).total,1);
});
for (let i = 1; i < 100; i++) await pages.fetch(request('/', { 'Sec-Fetch-Dest': 'document' }), env);
const paused = await pages.fetch(request('/'), env);
const pausedHtml = await paused.text();
const pausedAsset = await pages.fetch(request('/game.js'), env);
const pausedRuntime = await pages.fetch(request('/assets/runtime/catalog-0123456789abcdef01234567.js'), env);
const status = await (await pages.fetch(request('/__access/status'), env)).json();
check('关服首页、资源被服务器拦截，状态接口提供恢复时间', () => {
  assert.equal(paused.status, 503);
  assert.match(pausedHtml, /星影小憩中/);
  assert.equal(pausedAsset.status, 503);
  assert.equal(pausedRuntime.status, 503);
  assert.match(pausedRuntime.headers.get('Cache-Control'), /no-store/);
  assert.equal(status.open, false);
  assert(status.reopensAt > Date.now());
  assert(Number(paused.headers.get('Retry-After')) <= 86400);
});
const unavailable = await pages.fetch(request(), { ASSETS: env.ASSETS });
check('计数服务异常不会绕过关服', () => assert.equal(unavailable.status, 503));
let failureHandler,redirect;
vm.runInNewContext(fs.readFileSync(new URL('./startup-guard.js',import.meta.url),'utf8'),{
 window:{addEventListener:(event,fn)=>{if(event==='error')failureHandler=fn;}},
 fetch:async()=>Response.json({open:false}),location:{replace:path=>{redirect=path;}}
});
await failureHandler({target:{tagName:'SCRIPT'}});
check('启动期间资源被关服拦截时内联守卫显示暂停页',()=>assert.equal(redirect,'/?paused=1'));
console.log(`${passed} 组访问门禁验证通过。`);
