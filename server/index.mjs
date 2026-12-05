/**
 * Full-stack server untuk Code-Caster: Bubble Duel.
 * Menyediakan REST API (SQLite Auth, Cloud Save, Stats, Global Leaderboard)
 * sekaligus menyajikan frontend statis hasil build `dist/`.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createSession,
  deleteSession,
  getUserFromRequest,
  hashPassword,
  validatePassword,
  validateUsername,
  verifyPassword,
} from './auth.mjs';
import {
  db,
  DB_PATH,
  deleteSavedRunForUser,
  formatUserRow,
  getLeaderboard,
  getSavedRunsForUser,
  recordUserRun,
  upsertSavedRun,
} from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY_BYTES = 256 * 1024; // 256 KB

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ico': 'image/x-icon',
};

// Simple in-memory rate limiter for auth endpoints
const authHits = new Map();
function checkAuthRateLimit(ip) {
  const now = Date.now();
  const windowMs = 60_000;
  const maxAttempts = 25;
  const list = (authHits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= maxAttempts) return false;
  list.push(now);
  authHits.set(ip, list);
  return true;
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    });
    res.end();
    return;
  }

  try {
    // 1. Health check
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, db: 'sqlite', time: new Date().toISOString() });
    }

    // 2. Global Leaderboard (public — returns all registered players & total count)
    if (pathname === '/api/leaderboard' && method === 'GET') {
      const mode = url.searchParams.get('mode') || 'all';
      const limit = Number(url.searchParams.get('limit') || 200);
      const result = getLeaderboard(mode, limit);
      return sendJson(res, 200, result);
    }

    // 3. Register
    if (pathname === '/api/auth/register' && method === 'POST') {
      const ip = req.socket.remoteAddress || 'unknown';
      if (!checkAuthRateLimit(ip)) {
        return sendJson(res, 429, { error: 'Terlalu banyak percobaan. Tunggu 1 menit.' });
      }
      const body = await readJsonBody(req);
      const uCheck = validateUsername(body.username);
      if (!uCheck.ok) return sendJson(res, 400, { error: uCheck.error });
      const pCheck = validatePassword(body.password);
      if (!pCheck.ok) return sendJson(res, 400, { error: pCheck.error });

      const displayName = String(body.displayName || uCheck.value).trim().slice(0, 28) || uCheck.value;
      const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(uCheck.value);
      if (existing) {
        return sendJson(res, 409, { error: 'Username sudah dipakai pemain lain.' });
      }

      const { hash, salt } = hashPassword(pCheck.value);
      const now = new Date().toISOString();
      const materiDone = body.materiCompleted ? 1 : 0;

      const info = db
        .prepare(`
          INSERT INTO users (username, display_name, password_hash, salt, materi_completed, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `)
        .run(uCheck.value, displayName, hash, salt, materiDone, now);

      const userId = Number(info.lastInsertRowid);
      const token = createSession(userId);
      const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      return sendJson(res, 201, {
        token,
        user: formatUserRow(userRow),
        savedRuns: {},
      });
    }

    // 4. Login
    if (pathname === '/api/auth/login' && method === 'POST') {
      const ip = req.socket.remoteAddress || 'unknown';
      if (!checkAuthRateLimit(ip)) {
        return sendJson(res, 429, { error: 'Terlalu banyak percobaan. Tunggu 1 menit.' });
      }
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      if (!username || !password) {
        return sendJson(res, 400, { error: 'Username dan password wajib diisi.' });
      }

      const userRow = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      if (!userRow || !verifyPassword(password, userRow.salt, userRow.password_hash)) {
        return sendJson(res, 401, { error: 'Username atau password salah.' });
      }

      const token = createSession(userRow.id);
      return sendJson(res, 200, {
        token,
        user: formatUserRow(userRow),
        savedRuns: getSavedRunsForUser(userRow.id),
      });
    }

    // 5. Logout
    if (pathname === '/api/auth/logout' && method === 'POST') {
      const auth = getUserFromRequest(req);
      if (auth) deleteSession(auth.token);
      return sendJson(res, 200, { ok: true });
    }

    // --- Authenticated endpoints below ---
    const auth = getUserFromRequest(req);
    if (!auth) {
      return sendJson(res, 401, { error: 'Sesi tidak valid atau belum masuk.' });
    }

    // 6. Current User + Cloud Saves
    if (pathname === '/api/me' && method === 'GET') {
      return sendJson(res, 200, {
        user: formatUserRow(auth.user),
        savedRuns: getSavedRunsForUser(auth.user.id),
      });
    }

    // 7. Mark Materi Completed
    if (pathname === '/api/profile/materi' && method === 'POST') {
      db.prepare('UPDATE users SET materi_completed = 1 WHERE id = ?').run(auth.user.id);
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(auth.user.id);
      return sendJson(res, 200, { user: formatUserRow(updated) });
    }

    // 8. Cloud Saves (GET all / PUT mode / DELETE mode)
    if (pathname === '/api/saves' && method === 'GET') {
      return sendJson(res, 200, { savedRuns: getSavedRunsForUser(auth.user.id) });
    }

    const saveMatch = pathname.match(/^\/api\/saves\/(campaign|endless)$/);
    if (saveMatch) {
      const mode = saveMatch[1];
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        if (!body?.run || !body?.screenKind) {
          return sendJson(res, 400, { error: 'Payload save tidak lengkap.' });
        }
        const savedRuns = upsertSavedRun(auth.user.id, mode, body);
        const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(auth.user.id);
        return sendJson(res, 200, { savedRuns, user: formatUserRow(updatedUser) });
      }
      if (method === 'DELETE') {
        const savedRuns = deleteSavedRunForUser(auth.user.id, mode);
        return sendJson(res, 200, { savedRuns });
      }
    }

    // 9. Submit Finished Run (updates stats + Global Leaderboard + clears save)
    if (pathname === '/api/runs' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = recordUserRun(auth.user, body);
      return sendJson(res, 201, result);
    }

    return sendJson(res, 404, { error: 'Endpoint API tidak ditemukan.' });
  } catch (err) {
    if (err.message === 'INVALID_JSON') {
      return sendJson(res, 400, { error: 'Body JSON tidak valid.' });
    }
    if (err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Ukuran data terlalu besar.' });
    }
    console.error('[API ERROR]', err);
    return sendJson(res, 500, { error: 'Terjadi kesalahan internal server.' });
  }
}

function serveStatic(req, res, url) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Folder dist/ belum tersedia. Jalankan "npm run build" terlebih dahulu.');
    return;
  }

  const urlPath = decodeURIComponent(url.pathname);
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const isHashedApp = urlPath.startsWith('/app/');
  const isMediaAsset = urlPath.startsWith('/assets/');

  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isHashedApp
      ? 'public, max-age=2592000, immutable'
      : isMediaAsset
        ? 'public, max-age=3600'
        : 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url);
  } else {
    serveStatic(req, res, url);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Code-Caster: Bubble Duel (Full-Stack + SQLite) berjalan di http://localhost:${PORT}`);
  console.log(`Database SQLite: ${DB_PATH}`);
});
