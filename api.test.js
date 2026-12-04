const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('./server');

function startApp(options = {}) {
  const { app, db, initDb } = createServer({ dbPath: ':memory:', ...options });
  return initDb().then(
    () =>
      new Promise((resolve) => {
        const server = app.listen(0, () => {
          const { port } = server.address();
          resolve({ server, db, baseUrl: `http://127.0.0.1:${port}` });
        });
      })
  );
}

function stopApp(server, db) {
  return new Promise((resolve) => {
    server.closeAllConnections?.();
    server.close(() => {
      db.close(() => resolve());
    });
  });
}

describe('Secure Internship Application API', () => {
  let server;
  let db;
  let baseUrl;

  before(async () => {
    const started = await startApp({ apiLimitMax: 100, applyLimitMax: 20 });
    server = started.server;
    db = started.db;
    baseUrl = started.baseUrl;
  });

  after(async () => {
    await stopApp(server, db);
  });

  it('sets secure HTTP headers and hides x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('content-security-policy'));
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  it('loads all 5 seeded internships and supports filtering', async () => {
    const allRes = await fetch(`${baseUrl}/api/internships`);
    assert.equal(allRes.status, 200);
    const allBody = await allRes.json();
    assert.equal(allBody.data.length, 5);

    const remoteRes = await fetch(`${baseUrl}/api/internships?mode=Remote`);
    assert.equal(remoteRes.status, 200);
    const remoteBody = await remoteRes.json();
    assert.equal(remoteBody.data.length, 3);
    assert.ok(remoteBody.data.every((item) => item.mode === 'Remote'));
  });

  it('returns 503 when error state is simulated for retry testing', async () => {
    const res = await fetch(`${baseUrl}/api/internships?simulateError=1`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.ok(body.error);
  });

  it('protects search queries against SQL injection with parameterized SQL', async () => {
    const payload = encodeURIComponent("' OR '1'='1");
    const res = await fetch(`${baseUrl}/api/internships?q=${payload}`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.data, []);
  });

  it('rejects invalid application input and unsafe URLs with 400', async () => {
    const res = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        internshipId: 'INT-101',
        fullName: 'A',
        email: 'not-an-email',
        portfolioUrl: 'javascript:alert(1)',
        coverNote: 'Too short'
      })
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.fields.fullName);
    assert.ok(body.fields.email);
    assert.ok(body.fields.portfolioUrl);
    assert.ok(body.fields.coverNote);
  });

  it('creates a valid application and blocks duplicate submissions', async () => {
    const validPayload = {
      internshipId: 'INT-101',
      fullName: 'Jatin Sharma',
      email: 'jatin.test@example.com',
      portfolioUrl: 'https://github.com/Jatin-siuu',
      coverNote: 'I have built full-stack Node.js and SQLite projects and want to contribute.'
    };

    const firstRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload)
    });
    assert.equal(firstRes.status, 201);
    const firstBody = await firstRes.json();
    assert.equal(firstBody.data.internshipId, 'INT-101');

    const dupRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload)
    });
    assert.equal(dupRes.status, 409);
  });

  it('enforces rate limiting on application submissions (429)', async () => {
    const limited = await startApp({ apiLimitMax: 50, applyLimitMax: 2 });
    try {
      const sendReq = () =>
        fetch(`${limited.baseUrl}/api/applications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });

      const r1 = await sendReq();
      const r2 = await sendReq();
      const r3 = await sendReq();

      assert.equal(r1.status, 400);
      assert.equal(r2.status, 400);
      assert.equal(r3.status, 429);
    } finally {
      await stopApp(limited.server, limited.db);
    }
  });
});