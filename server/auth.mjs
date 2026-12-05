import crypto from 'node:crypto';
import { db } from './db.mjs';

const SESSION_DAYS = 30;

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password, salt, storedHash) {
  const derived = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    expires.toISOString(),
    now.toISOString()
  );
  return token;
}

export function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function getUserFromRequest(req) {
  const auth = req.headers.authorization || '';
  const match = auth.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
  if (!match) return null;
  const token = match[1];
  const row = db
    .prepare(`
      SELECT u.*, s.expires_at
      FROM sessions s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `)
    .get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    deleteSession(token);
    return null;
  }
  return { user: row, token };
}

export function validateUsername(raw) {
  const clean = String(raw || '').trim();
  if (clean.length < 3 || clean.length > 24) {
    return { ok: false, error: 'Username harus 3–24 karakter.' };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(clean)) {
    return { ok: false, error: 'Username hanya boleh berisi huruf, angka, titik, strip, atau underscore.' };
  }
  return { ok: true, value: clean };
}

export function validatePassword(raw) {
  const pw = String(raw || '');
  if (pw.length < 4 || pw.length > 72) {
    return { ok: false, error: 'Password minimal 4 karakter.' };
  }
  return { ok: true, value: pw };
}
