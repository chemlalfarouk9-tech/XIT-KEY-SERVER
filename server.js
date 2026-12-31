const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
// CORS: allow the hosted web portal to call this API, including preflight requests.
const corsOptions = {
  origin: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
  maxAge: 86400
};
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

app.use(express.json({ limit: '10kb' }));

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_SECRET = process.env.ADMIN_SECRET || '';
const APP_VERSION = process.env.APP_VERSION || '1.0';
const DATA_DIR = process.env.DATA_DIR || '/data';
const DB = path.join(DATA_DIR, 'keys.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

function loadKeys() {
  if (!fs.existsSync(DB)) return [];
  const raw = fs.readFileSync(DB, 'utf8').trim();
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('KEY_DATABASE_INVALID');
  return parsed;
}

function saveKeys(keys) {
  const temp = DB + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(keys, null, 2), 'utf8');
  fs.renameSync(temp, DB);
}

function generateKey() {
  return 'XIT-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

function sendServerError(res, error) {
  console.error('Request error:', error);
  if (!res.headersSent) {
    res.status(500).json({ success: false, valid: false, error: 'SERVER_ERROR' });
  }
}

function adminOnly(req, res, next) {
  if (!ADMIN_SECRET) {
    return res.status(503).json({ success: false, error: 'ADMIN_NOT_CONFIGURED' });
  }
  if (req.get('authorization') !== ADMIN_SECRET) {
    return res.status(401).json({ success: false, error: 'UNAUTHORIZED' });
  }
  next();
}

app.get('/', (req, res) => res.status(200).json({ success: true, message: 'XIT KEY SERVER ONLINE', version: APP_VERSION }));
app.get('/health', (req, res) => res.status(200).json({ success: true, status: 'ok' }));

app.post('/admin/create', adminOnly, (req, res) => {
  try {
    const keys = loadKeys();
    let key;
    do { key = generateKey(); } while (keys.some(item => item.key === key));
    keys.push({ key, deviceId: null, blocked: false, createdAt: new Date().toISOString() });
    saveKeys(keys);
    return res.json({ success: true, key, permanent: true });
  } catch (error) { return sendServerError(res, error); }
});

for (const action of ['block', 'unblock', 'delete']) {
  app.post(`/admin/${action}`, adminOnly, (req, res) => {
    try {
      const key = req.body && req.body.key;
      if (typeof key !== 'string' || !key) return res.status(400).json({ success: false, error: 'INVALID_KEY' });
      const keys = loadKeys();
      const item = keys.find(entry => entry.key === key);
      if (!item) return res.status(404).json({ success: false, error: 'KEY_NOT_FOUND' });
      if (action === 'delete') {
        saveKeys(keys.filter(entry => entry.key !== key));
        return res.json({ success: true, deleted: true });
      }
      item.blocked = action === 'block';
      saveKeys(keys);
      return res.json({ success: true, blocked: item.blocked });
    } catch (error) { return sendServerError(res, error); }
  });
}

const issueAttempts = new Map();
app.post('/issue', (req, res) => {
  try {
    const body = req.body || {};
    const { deviceId, version } = body;
    if (typeof deviceId !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(deviceId) || version !== APP_VERSION) {
      return res.status(400).json({ success: false, error: 'INVALID_REQUEST' });
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const previous = issueAttempts.get(ip) || 0;
    if (now - previous < 10000) {
      return res.status(429).json({ success: false, error: 'PLEASE_WAIT' });
    }

    const keys = loadKeys();
    const existing = keys.find(item => item.deviceId === deviceId);
    if (existing) {
      if (existing.blocked) return res.status(403).json({ success: false, error: 'KEY_BLOCKED' });
      issueAttempts.set(ip, now);
      return res.json({ success: true, key: existing.key, permanent: true });
    }

    let key;
    do { key = generateKey(); } while (keys.some(item => item.key === key));
    keys.push({ key, deviceId, blocked: false, createdAt: new Date().toISOString() });
    saveKeys(keys);
    issueAttempts.set(ip, now);
    return res.status(200).json({ success: true, key, permanent: true });
  } catch (error) { return sendServerError(res, error); }
});

app.post('/verify', (req, res) => {
  try {
    const body = req.body || {};
    const { key, version, deviceId } = body;
    if (typeof key !== 'string' || typeof deviceId !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(deviceId) || version !== APP_VERSION) {
      return res.status(400).json({ valid: false, error: 'INVALID_REQUEST' });
    }
    const keys = loadKeys();
    const item = keys.find(entry => entry.key === key);
    if (!item) return res.json({ valid: false, error: 'KEY_NOT_FOUND' });
    if (item.blocked) return res.json({ valid: false, error: 'KEY_BLOCKED' });
    if (item.deviceId === null || item.deviceId === undefined) {
      item.deviceId = deviceId;
      saveKeys(keys);
    } else if (item.deviceId !== deviceId) {
      return res.json({ valid: false, error: 'DEVICE_MISMATCH' });
    }
    return res.json({ valid: true, permanent: true });
  } catch (error) { return sendServerError(res, error); }
});

// Return JSON for malformed JSON bodies and unexpected server errors.
app.use((error, req, res, next) => {
  if (error && error.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, valid: false, error: 'INVALID_JSON' });
  }
  return sendServerError(res, error);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`XIT KEY SERVER running on port ${PORT}; version ${APP_VERSION}; data ${DATA_DIR}`);
});
