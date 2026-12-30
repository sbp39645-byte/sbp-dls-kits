import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const sampleKit = {
  name: 'Test Stripes',
  team: 'Test FC',
  sponsor: 'appjet',
  number: '10',
  pattern: 'stripes',
  primary: '#112233',
  secondary: '#FFFFFF',
  accent: '#FFCC00',
  sleeveMode: 'accent',
  collarMode: 'secondary',
  shortsMode: 'primary',
  socksMode: 'primary',
};

async function startServer() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dls-kits-'));
  const dataFile = path.join(dir, 'kits.json');
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: root,
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', KITS_DATA_FILE: dataFile },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (c) => (log += c.toString()));
  child.stderr.on('data', (c) => (log += c.toString()));
  const baseUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`server did not start in time: ${log}`)), 10000);
    const check = setInterval(() => {
      const match = log.match(/listening at (http:\/\/[^\s]+)/);
      if (match) {
        clearInterval(check);
        clearTimeout(timer);
        resolve(match[1]);
      }
    }, 25);
    child.on('exit', (code) => {
      clearInterval(check);
      clearTimeout(timer);
      reject(new Error(`server exited early with code ${code}: ${log}`));
    });
  });
  const stop = async () => {
    child.kill('SIGTERM');
    await new Promise((resolve) => child.once('exit', resolve));
    await rm(dir, { recursive: true, force: true });
  };
  return { baseUrl, dataFile, stop };
}

test('kit API creates, lists, updates, persists and deletes kits', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());

  const health = await (await fetch(`${server.baseUrl}/api/health`)).json();
  assert.equal(health.ok, true);

  const created = await fetch(`${server.baseUrl}/api/kits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sampleKit),
  });
  assert.equal(created.status, 201);
  const { kit } = await created.json();
  assert.equal(kit.name, 'Test Stripes');
  assert.equal(kit.sponsor, 'APPJET');
  assert.equal(kit.secondary, '#ffffff');
  assert.match(kit.id, /^[\w-]+$/);

  const list = await (await fetch(`${server.baseUrl}/api/kits`)).json();
  assert.equal(list.kits.length, 1);
  assert.equal(list.kits[0].id, kit.id);

  const fetched = await (await fetch(`${server.baseUrl}/api/kits/${kit.id}`)).json();
  assert.equal(fetched.kit.name, 'Test Stripes');

  const updated = await fetch(`${server.baseUrl}/api/kits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...sampleKit, id: kit.id, name: 'Renamed Kit', sponsor: 'new sponsor' }),
  });
  assert.equal(updated.status, 200);
  const { kit: saved } = await updated.json();
  assert.equal(saved.id, kit.id);
  assert.equal(saved.name, 'Renamed Kit');
  assert.equal(saved.sponsor, 'NEW SPONSOR');

  const onDisk = JSON.parse(await readFile(server.dataFile, 'utf8'));
  assert.equal(onDisk.length, 1);
  assert.equal(onDisk[0].name, 'Renamed Kit');

  const removed = await fetch(`${server.baseUrl}/api/kits/${kit.id}`, { method: 'DELETE' });
  assert.equal(removed.status, 204);
  assert.equal((await fetch(`${server.baseUrl}/api/kits/${kit.id}`)).status, 404);
  assert.equal((await fetch(`${server.baseUrl}/api/kits/${kit.id}`, { method: 'DELETE' })).status, 404);
});

test('kit API rejects invalid payloads', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());

  const post = (body) =>
    fetch(`${server.baseUrl}/api/kits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });

  assert.equal((await post({ ...sampleKit, name: '   ' })).status, 400);
  assert.equal((await post({ ...sampleKit, primary: 'red' })).status, 400);
  assert.equal((await post({ ...sampleKit, pattern: 'plaid' })).status, 400);
  assert.equal((await post({ ...sampleKit, socksMode: 'rainbow' })).status, 400);
  assert.equal((await post({ ...sampleKit, number: 'abc' })).status, 400);
  assert.equal((await post('{not json')).status, 400);

  const list = await (await fetch(`${server.baseUrl}/api/kits`)).json();
  assert.equal(list.kits.length, 0);
  assert.equal((await fetch(`${server.baseUrl}/api/unknown`)).status, 404);
});

test('server serves the built client', async (t) => {
  try {
    await access(path.join(root, 'dist', 'index.html'));
  } catch {
    t.skip('dist/index.html not present (run npm run build first)');
    return;
  }
  const server = await startServer();
  t.after(() => server.stop());

  const res = await fetch(`${server.baseUrl}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<div id="root">/);
  assert.match(html, /src="\/assets\//);

  const deepLink = await fetch(`${server.baseUrl}/?kit=abc123`);
  assert.equal(deepLink.status, 200);
  assert.match(await deepLink.text(), /DLS Kits Studio/);
});
