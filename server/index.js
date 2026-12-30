import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const DATA_FILE = process.env.KITS_DATA_FILE || path.join(ROOT, 'data', 'kits.json');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const PATTERNS = new Set([
  'solid',
  'stripes',
  'pinstripes',
  'hoops',
  'sash',
  'halves',
  'quarters',
  'checks',
  'gradient',
  'diagonal',
  'yoke',
]);
const SLOTS = new Set(['primary', 'secondary', 'accent']);
const HEX = /^#[0-9a-f]{6}$/i;
const LIMITS = { name: 40, team: 32, sponsor: 18, number: 3, kitId: 48 };
const MAX_KITS = 500;

let kits = [];
let memoryOnly = false;

function isStoredKit(value) {
  return Boolean(
    value &&
      typeof value.id === 'string' &&
      typeof value.name === 'string' &&
      HEX.test(typeof value.primary === 'string' ? value.primary : '') &&
      PATTERNS.has(value.pattern),
  );
}

async function loadKits() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      kits = parsed.filter(isStoredKit);
    } else if (parsed && Array.isArray(parsed.kits)) {
      kits = parsed.kits.filter(isStoredKit);
    }
  } catch (err) {
    if (err && err.code !== 'ENOENT') {
      console.warn(`[kits] could not read ${DATA_FILE} (${err.code || err.message}); starting empty`);
      memoryOnly = true;
    }
  }
}

async function persist() {
  if (memoryOnly) return;
  try {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(kits, null, 2), 'utf8');
  } catch (err) {
    console.warn(`[kits] could not persist to ${DATA_FILE} (${err.code || err.message}); keeping kits in memory`);
    memoryOnly = true;
  }
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validateKit(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object' };
  }
  const name = cleanText(body.name, LIMITS.name);
  if (!name) return { error: 'name is required' };

  const colors = {};
  for (const field of ['primary', 'secondary', 'accent']) {
    const value = body[field];
    if (typeof value !== 'string' || !HEX.test(value)) {
      return { error: `${field} must be a hex colour like #1d3fbf` };
    }
    colors[field] = value.toLowerCase();
  }

  const pattern = body.pattern ?? 'solid';
  if (!PATTERNS.has(pattern)) return { error: 'pattern is not supported' };

  const modes = {};
  for (const field of ['sleeveMode', 'collarMode', 'shortsMode', 'socksMode']) {
    const value = body[field] ?? 'primary';
    if (!SLOTS.has(value)) return { error: `${field} must be primary, secondary or accent` };
    modes[field] = value;
  }

  const number = cleanText(body.number, LIMITS.number);
  if (number && !/^[0-9]{1,3}$/.test(number)) return { error: 'number must be 1 to 3 digits' };

  return {
    kit: {
      name,
      team: cleanText(body.team, LIMITS.team),
      sponsor: cleanText(body.sponsor, LIMITS.sponsor).toUpperCase(),
      number,
      pattern,
      ...colors,
      ...modes,
    },
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, kits: kits.length, storage: memoryOnly ? 'memory' : 'file' });
});

app.get('/api/kits', (_req, res) => {
  const sorted = [...kits].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  res.json({ kits: sorted });
});

app.get('/api/kits/:id', (req, res) => {
  const kit = kits.find((k) => k.id === req.params.id);
  if (!kit) return res.status(404).json({ error: 'Kit not found' });
  return res.json({ kit });
});

app.post('/api/kits', async (req, res) => {
  const { kit: payload, error } = validateKit(req.body);
  if (error) return res.status(400).json({ error });

  const requestedId = typeof req.body?.id === 'string' && req.body.id.length <= LIMITS.kitId ? req.body.id : null;
  const existing = requestedId ? kits.find((k) => k.id === requestedId) : null;

  let saved;
  if (existing) {
    saved = { ...existing, ...payload, id: existing.id, createdAt: existing.createdAt, updatedAt: Date.now() };
    kits = kits.map((k) => (k.id === existing.id ? saved : k));
  } else {
    if (kits.length >= MAX_KITS) return res.status(507).json({ error: 'Kit storage is full' });
    saved = {
      ...payload,
      id: crypto.randomBytes(6).toString('base64url'),
      createdAt: Date.now(),
    };
    kits = [saved, ...kits];
  }
  await persist();
  return res.status(existing ? 200 : 201).json({ kit: saved });
});

app.delete('/api/kits/:id', async (req, res) => {
  const before = kits.length;
  kits = kits.filter((k) => k.id !== req.params.id);
  if (kits.length === before) return res.status(404).json({ error: 'Kit not found' });
  await persist();
  return res.status(204).end();
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Unknown API route' });
});

app.use(express.static(DIST, { index: 'index.html', maxAge: '1h' }));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  res.sendFile(path.join(DIST, 'index.html'), (err) => {
    if (err) {
      res.status(503).type('text/plain').send('Client bundle has not been built yet. Run "npm run build" first.');
    }
  });
});

app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Body is not valid JSON' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large' });
  }
  console.error('[kits] unexpected error', err);
  return res.status(500).json({ error: 'Unexpected server error' });
});

await loadKits();
const server = app.listen(PORT, HOST, () => {
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : PORT;
  console.log(`[kits] DLS kits server listening at http://${HOST}:${port} (storage: ${memoryOnly ? 'memory' : 'file'})`);
});
