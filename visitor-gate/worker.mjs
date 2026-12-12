const LIMIT = 100;
const PAUSE_MS = 24 * 60 * 60 * 1000;
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// One SQLite-backed Durable Object serializes the whole site's visitor count.
export class VisitorGate {
  constructor(ctx, env = {}) {
    this.ctx = ctx;
    // Operator-only deployment setting, restricted to one exact paused cycle.
    this.reopenCycle = /^[1-9]\d*$/.test(String(env.REOPEN_CYCLE || '')) ? Number(env.REOPEN_CYCLE) : null;
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS gate (id INTEGER PRIMARY KEY CHECK(id=1), cycle INTEGER NOT NULL, total INTEGER NOT NULL, reopens_at INTEGER NOT NULL)');
    this.sql.exec('INSERT OR IGNORE INTO gate VALUES (1, 1, 0, 0)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS visitors (id TEXT PRIMARY KEY)');
  }

  check(visitor, countVisit, now = Date.now()) {
    return this.ctx.storage.transactionSync(() => {
      let state = this.sql.exec('SELECT cycle, total, reopens_at FROM gate WHERE id=1').one();
      if (state.reopens_at && (now >= state.reopens_at || state.cycle === this.reopenCycle)) {
        this.sql.exec('DELETE FROM visitors');
        this.sql.exec('UPDATE gate SET cycle=cycle+1, total=0, reopens_at=0 WHERE id=1');
        state = { cycle: state.cycle + 1, total: 0, reopens_at: 0 };
      }
      if (!state.reopens_at && countVisit && ID_PATTERN.test(visitor || '')) {
        const exists = [...this.sql.exec('SELECT id FROM visitors WHERE id=?', visitor)].length > 0;
        if (!exists) {
          this.sql.exec('INSERT INTO visitors (id) VALUES (?)', visitor);
          state.total += 1;
          if (state.total >= LIMIT) state.reopens_at = now + PAUSE_MS;
          this.sql.exec('UPDATE gate SET total=?, reopens_at=? WHERE id=1', state.total, state.reopens_at);
        }
      }
      return { open: !state.reopens_at, total: state.total, limit: LIMIT, cycle: state.cycle, reopensAt: state.reopens_at || null, serverTime: now };
    });
  }

  async fetch(request) {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    let input;
    try { input = await request.json(); } catch { return new Response('Invalid request', { status: 400 }); }
    if (!input || typeof input !== 'object') return new Response('Invalid request', { status: 400 });
    return Response.json(this.check(input.visitor, input.countVisit === true), { headers: { 'Cache-Control': 'no-store' } });
  }
}

// This Worker has no public endpoint; Pages reaches the object through a binding.
export default { fetch() { return new Response('Not found', { status: 404 }); } };
