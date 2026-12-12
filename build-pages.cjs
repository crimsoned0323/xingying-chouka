'use strict';

// Cloudflare Pages limits each uploaded file to 25 MiB. Keep the checked-in
// runtime untouched and split only its generated deployment copy.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = __dirname;
const OUTPUT = path.resolve(ROOT, '.pages-dist');
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const TARGET_CHUNK_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 20000;
const DATA_SCRIPT = 'people-data.js';
const runtime = require('./build-runtime.cjs');

function entryResources(html) {
  return [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
}

function localFile(root, relative) {
  assert(relative && !/[?#\\]/.test(relative), `Invalid local asset: ${relative}`);
  assert(!path.isAbsolute(relative) && !/^[a-z]+:/i.test(relative), `Asset must be relative: ${relative}`);
  const filename = path.resolve(root, relative);
  assert(filename.startsWith(path.resolve(root) + path.sep), `Asset escapes output: ${relative}`);
  return filename;
}

function sourceData() {
  const source = fs.readFileSync(path.join(ROOT, DATA_SCRIPT), 'utf8').trim();
  const assignment = /^window\.HOSHI_DATA\s*=\s*/u.exec(source.slice(0, 100));
  assert(assignment, 'Expected the generated HOSHI_DATA JSON assignment');
  const json = source.slice(assignment[0].length);
  return JSON.parse(json.endsWith(';') ? json.slice(0, -1) : json);
}

function portraitFiles(data) {
  const portraits = new Set();
  for (const person of data.people) {
    for (const portrait of [person.portrait, ...(person.gallery || [])].filter(Boolean)) {
      assert(portrait.reviewed, `Unreviewed portrait: ${person.id}`);
      assert(/^assets\/portraits\/Q\d+(?:-[a-f0-9]+)?\.(jpg|png|webp)$/.test(portrait.localPath), `Invalid portrait: ${person.id}`);
      portraits.add(portrait.localPath);
    }
  }
  return portraits;
}

function displayFiles() {
  const mapping=JSON.parse(fs.readFileSync(path.join(ROOT,'portrait-variants.js'),'utf8').replace(/^window\.HOSHI_IMAGE_VARIANTS\s*=\s*/,'').trim().replace(/;$/,''));
  return new Set(Object.values(mapping).flatMap(v=>Object.values(v).map(x=>{
    assert(/^assets\/portrait-display\/[a-f0-9]{24}-(thumb|display)\.webp$/.test(x.path));
    return x.path;
  })));
}

function allFiles(root, directory = root) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const filename = path.join(directory, entry.name);
    assert(!entry.isSymbolicLink(), `Deployment must not contain symlinks: ${filename}`);
    if (entry.isDirectory()) return allFiles(root, filename);
    assert(entry.isFile(), `Unexpected deployment entry: ${filename}`);
    return [path.relative(root, filename).split(path.sep).join('/')];
  });
}

function verifyPagesOutput(expectedData = sourceData()) {
  const html = fs.readFileSync(path.join(OUTPUT, 'index.html'), 'utf8');
  const resources = entryResources(html);
  assert(!resources.includes(DATA_SCRIPT), 'Oversized source must not be loaded');
  for (const resource of resources) {
    assert(fs.statSync(localFile(OUTPUT, resource)).isFile(), `Missing entry asset: ${resource}`);
  }

  const scripts = [...html.matchAll(/<script\s+(?:defer\s+)?src="([^"]+)"\s*><\/script>/g)].map(match => match[1]);
  const catalog = scripts.find(name => /^assets\/runtime\/catalog-[a-f0-9]{24}\.js$/.test(name));
  assert(catalog && scripts.length === 2, 'Only compact catalog and app bundle load at startup');
  assert.equal(scripts[0], catalog, 'Catalog executes before app');
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(localFile(OUTPUT, catalog), 'utf8'), context);
  const deployedData = JSON.parse(JSON.stringify(context.window.HOSHI_DATA));
  assert.equal(deployedData.precomputed, 1);
  const expected = runtime.prepare(expectedData);
  const detailFiles = [...new Set(deployedData.people.map(p=>p.detailFile))];
  const full = detailFiles.flatMap(file=>JSON.parse(fs.readFileSync(localFile(OUTPUT,file),'utf8')));
  assert.deepEqual(full, expected.full, 'On-demand archive preserves all prepared records and evidence');
  assert.deepEqual(deployedData.themes, expected.themes, 'Theme membership and tiers unchanged');
  assert.deepEqual(deployedData.people.map(({detailFile,...p})=>p), JSON.parse(JSON.stringify(expected.full.map(runtime.compact))), 'Startup fields match full records');
  assert.equal(new Set(deployedData.people.map(p=>p.id)).size,deployedData.people.length);
  const portraits = portraitFiles(expectedData);
  for (const portrait of portraits) assert(fs.statSync(localFile(OUTPUT, portrait)).size > 0, `Missing portrait: ${portrait}`);
  const files = allFiles(OUTPUT);
  assert(files.length < MAX_FILES, `Too many deployment files: ${files.length}`);
  assert(!files.includes(DATA_SCRIPT), 'Oversized source must not be uploaded');
  const allowed = new Set(['index.html', '.nojekyll', '_worker.js', '_routes.json', ...resources, ...detailFiles, ...entryResources(fs.readFileSync(path.join(ROOT,'index.html'),'utf8')).filter(f=>f!==DATA_SCRIPT), ...portraits, ...displayFiles(), 'visit-guard.js']);
  for (const file of ['_worker.js', '_routes.json', 'visit-guard.js']) assert(fs.existsSync(path.join(OUTPUT, file)), `Missing access gate: ${file}`);
  let largest = { name: '', bytes: 0 };
  let totalBytes = 0;
  for (const file of files) {
    assert(allowed.has(file), `Unexpected deployment file: ${file}`);
    const bytes = fs.statSync(localFile(OUTPUT, file)).size;
    assert(bytes < MAX_FILE_BYTES, `File exceeds the Pages limit: ${file} (${bytes} bytes)`);
    totalBytes += bytes;
    if (bytes > largest.bytes) largest = { name: file, bytes };
  }
  return { people: deployedData.people.length, portraits: portraits.size, chunks: 1, detailChunks: detailFiles.length, files: files.length, totalBytes, largest };
}

function buildPages() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const resources = entryResources(html);
  const data = sourceData();
  const portraits = portraitFiles(data);
  assert.equal(resources.filter(name => name === DATA_SCRIPT).length, 1, 'Expected one source data script');

  // The only directory this builder may replace is its own generated output.
  assert.equal(OUTPUT, path.join(fs.realpathSync(ROOT), '.pages-dist'));
  assert.equal(path.dirname(OUTPUT), path.resolve(ROOT));
  if (fs.existsSync(OUTPUT)) {
    assert(!fs.lstatSync(OUTPUT).isSymbolicLink(), 'Refusing to replace a linked output directory');
    assert.equal(fs.realpathSync(OUTPUT), OUTPUT, 'Refusing an unexpected resolved output directory');
    fs.rmSync(OUTPUT, { recursive: true, force: true });
  }
  fs.mkdirSync(path.join(OUTPUT, 'data'), { recursive: true });

  const optimized = runtime.writeRuntime(OUTPUT,data,resources);
  for (const relative of new Set([...resources.filter(name => name !== DATA_SCRIPT), ...portraits, ...displayFiles()])) {
    const target = localFile(OUTPUT, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(localFile(ROOT, relative), target);
  }
  const startupGuard = fs.readFileSync(path.join(ROOT, 'visitor-gate/startup-guard.js'), 'utf8');
  assert(!startupGuard.includes('</script'), 'Unexpected script terminator in startup guard');
  const loading = '<div id="startup-loading" role="status" style="min-height:85svh;display:grid;place-content:center;text-align:center;gap:16px;color:#7b5be0"><strong style="font-size:36px">星影图鉴</strong><span>正在展开星图…</span><button hidden id="startup-retry" class="pill" onclick="location.reload()">重新加载</button></div>';
  const deployedHtml = html.replace(/<link rel="stylesheet" href="[^"]+">/g,'').replace('</head>',`<link rel="stylesheet" href="${optimized.cssFile}"></head>`)
    .replace('<div id="app"></div>',`<div id="app">${loading}</div>`)
    .replace(/<script src="[^"]+"><\/script>/g,'')
    .replace('</body>',`<script>${startupGuard}</script><script defer src="${optimized.bootFile}"></script><script defer src="${optimized.appFile}"></script></body>`);
  fs.writeFileSync(path.join(OUTPUT, 'index.html'), deployedHtml);
  fs.writeFileSync(path.join(OUTPUT, '.nojekyll'), '');
  fs.copyFileSync(path.join(ROOT, 'visitor-gate/pages-worker.js'), path.join(OUTPUT, '_worker.js'));
  fs.copyFileSync(path.join(ROOT, 'visitor-gate/visit-guard.js'), path.join(OUTPUT, 'visit-guard.js'));
  fs.writeFileSync(path.join(OUTPUT, '_routes.json'), JSON.stringify({ version: 1, include: ['/*'], exclude: [] }));

  const result = verifyPagesOutput(data);
  console.log(`Cloudflare Pages 构建完成：${OUTPUT}`);
  console.log(`${result.people} 位人物，${result.portraits} 张肖像，${result.chunks} 个数据分块，${result.files} 个发布文件。`);
  console.log(`精简卡库与按需完整资料核对一致；最大文件 ${result.largest.name}：${result.largest.bytes} 字节。`);
  return result;
}

if (require.main === module) {
  if (process.argv.includes('--verify')) console.log(JSON.stringify(verifyPagesOutput(), null, 2));
  else buildPages();
}

module.exports = { buildPages, verifyPagesOutput, sourceData, OUTPUT };
