const COOKIE = '__Host-hoshi-visitor';
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NO_STORE = { 'Cache-Control': 'no-store, private', 'CDN-Cache-Control': 'no-store', 'Cloudflare-CDN-Cache-Control': 'no-store' };

function maintenance(status) {
  const until = Number(status.reopensAt) || 0;
  const title = until ? '星影小憩中' : '星影暂时休息';
  const text = until ? '本轮 100 个体验名额已满，休息一天后再相遇。' : '暂时无法连接，请稍后再来。';
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · 星影抽卡</title><style>*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;background:radial-gradient(ellipse at 75% 80%,#ddeaff,transparent 65%),linear-gradient(140deg,#efebff,#faf7ff);font:16px/1.7 system-ui,sans-serif;color:#292744;padding:24px}main{max-width:520px;text-align:center;padding:48px 30px;border:1px solid #fff;background:#ffffffa8;border-radius:32px;box-shadow:0 22px 70px #7960af18}.star{font-size:58px;color:#8864df}h1{font-size:30px;margin:12px 0}p{color:#7d7894}strong{display:block;font-size:32px;font-variant-numeric:tabular-nums;letter-spacing:3px;margin:25px 0 8px}small{color:#7d7894}button{font:inherit;padding:10px 26px;border-radius:24px;border:1px solid #cbbcf1;background:#fff;color:#7652ce;cursor:pointer;margin-top:24px}</style></head><body><main><div class="star">✦</div><h1>${title}</h1><p>${text}</p>${until ? '<strong id="remaining"></strong><small id="when"></small><p>收藏进度仍保存在你的浏览器里</p>' : ''}<div><button onclick="location.reload()">再看一眼</button></div></main><script>const end=${until},serverNow=${Number(status.serverTime) || Date.now()},started=Date.now();if(end){document.getElementById('when').textContent=new Date(end).toLocaleString('zh-CN',{hour12:false})+' 恢复开放';function tick(){const left=Math.max(0,Math.ceil((end-serverNow-(Date.now()-started))/1000));document.getElementById('remaining').textContent=[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(n=>String(n).padStart(2,'0')).join(' : ');if(!left)location.reload()}tick();setInterval(tick,1000)}</script></body></html>`;
  return new Response(html, { status: 503, headers: { ...NO_STORE, 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': String(until ? Math.max(1, Math.ceil((until - status.serverTime) / 1000)) : 60), 'X-Robots-Tag': 'noindex' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!env.GATE_OBJECT_NAME && url.hostname !== 'xingying-chouka.pages.dev') {
      url.hostname = 'xingying-chouka.pages.dev';
      return Response.redirect(url.href, 302);
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: NO_STORE });
    const home = url.pathname === '/' || url.pathname === '/index.html';
    const statusOnly = url.pathname === '/__access/status';
    const prefetch = /prefetch|prerender/i.test((request.headers.get('Purpose') || '') + (request.headers.get('Sec-Purpose') || ''));
    const destination = request.headers.get('Sec-Fetch-Dest');
    const documentRequest = destination === 'document' || (!destination && /text\/html/.test(request.headers.get('Accept') || ''));
    // Pages falls back to index.html for unknown paths. Route every document
    // entry through the counted homepage instead of exposing an uncounted SPA.
    if (documentRequest && !home && !statusOnly) {
      url.pathname = '/';
      return new Response(null, { status: 302, headers: { ...NO_STORE, Location: url.href } });
    }
    const robot = /bot\b|crawler|spider|preview|facebookexternalhit/i.test(request.headers.get('User-Agent') || '');
    const documentVisit = home && request.method === 'GET' && !prefetch && !robot && documentRequest;
    const rawCookie = (request.headers.get('Cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
    const validCookie = ID_PATTERN.test(rawCookie || '');
    const visitor = validCookie ? rawCookie : documentVisit ? crypto.randomUUID() : null;
    // A tab can sleep through a whole pause. Its next visible heartbeat must
    // register its existing browser ID in the newly opened cycle.
    const resumedVisit = statusOnly && validCookie && !robot && request.headers.get('X-Hoshi-Active') === '1';
    // Deployment aliases must share the production counter as well.
    const objectName = env.GATE_OBJECT_NAME || 'production-v1';
    let status;
    try {
      const stub = env.VISITOR_GATE.getByName(objectName);
      const result = await stub.fetch('https://gate.internal/check', { method: 'POST', body: JSON.stringify({ visitor, countVisit: documentVisit || resumedVisit }) });
      if (!result.ok) throw new Error('Gate unavailable');
      status = await result.json();
      if (typeof status.open !== 'boolean') throw new Error('Invalid gate state');
    } catch {
      status = { open: false, reopensAt: null, serverTime: Date.now() };
    }
    let response;
    if (statusOnly) response = Response.json(status, { headers: NO_STORE });
    else if (!status.open) {
      response = home || /text\/html/.test(request.headers.get('Accept') || '') ? maintenance(status) : Response.json(status, { status: 503, headers: NO_STORE });
    } else {
      const asset = await env.ASSETS.fetch(request);
      response = new Response(asset.body, asset);
      if (home) Object.entries(NO_STORE).forEach(([name, value]) => response.headers.set(name, value));
      // Content-addressed display copies can be reused without another download.
      // Document and status requests still enforce the live visitor gate.
      else if (asset.ok && (/^\/assets\/portrait-display\/[a-f0-9]{24}-(thumb|display)\.webp$/.test(url.pathname) || /^\/assets\/runtime\/(catalog|app|styles|details)-[a-f0-9]{24}\.(js|css|json)$/.test(url.pathname))) response.headers.set('Cache-Control', 'private, max-age=31536000, immutable');
    }
    if (documentVisit && !validCookie) response.headers.append('Set-Cookie', `${COOKIE}=${visitor}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax`);
    if (request.method === 'HEAD') return new Response(null, response);
    return response;
  }
};
