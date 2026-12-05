import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.resolve(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'bubble_duel.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    materi_completed INTEGER NOT NULL DEFAULT 0,
    best_score INTEGER NOT NULL DEFAULT 0,
    best_endless_wave INTEGER NOT NULL DEFAULT 0,
    total_bosses_defeated INTEGER NOT NULL DEFAULT 0,
    total_early_exits INTEGER NOT NULL DEFAULT 0,
    campaign_cleared INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS saved_runs (
    user_id INTEGER NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('campaign', 'endless')),
    payload_json TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    PRIMARY KEY (user_id, mode),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS run_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    player_name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('campaign', 'endless')),
    score INTEGER NOT NULL,
    stage_reached INTEGER NOT NULL,
    victory INTEGER NOT NULL DEFAULT 0,
    surrendered INTEGER NOT NULL DEFAULT 0,
    relic_count INTEGER NOT NULL DEFAULT 0,
    bosses_defeated INTEGER NOT NULL DEFAULT 0,
    early_exits INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_runs_mode_score ON run_history(mode, score DESC);
  CREATE INDEX IF NOT EXISTS idx_runs_user ON run_history(user_id);
`);

export function formatUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    stats: {
      bestScore: row.best_score,
      bestEndlessWave: row.best_endless_wave,
      totalBossesDefeated: row.total_bosses_defeated,
      totalEarlyExits: row.total_early_exits,
      campaignCleared: Boolean(row.campaign_cleared),
      materiCompleted: Boolean(row.materi_completed),
    },
    createdAt: row.created_at,
  };
}

export function getSavedRunsForUser(userId) {
  const rows = db
    .prepare('SELECT mode, payload_json FROM saved_runs WHERE user_id = ?')
    .all(userId);
  const result = {};
  for (const r of rows) {
    try {
      result[r.mode] = JSON.parse(r.payload_json);
    } catch {
      // ignore corrupted save row
    }
  }
  return result;
}

export function upsertSavedRun(userId, mode, payload) {
  const now = new Date().toISOString();
  const payloadStr = JSON.stringify({ ...payload, savedAt: now });
  db.prepare(`
    INSERT INTO saved_runs (user_id, mode, payload_json, saved_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, mode) DO UPDATE SET
      payload_json = excluded.payload_json,
      saved_at = excluded.saved_at
  `).run(userId, mode, payloadStr, now);
  return getSavedRunsForUser(userId);
}

export function deleteSavedRunForUser(userId, mode) {
  db.prepare('DELETE FROM saved_runs WHERE user_id = ? AND mode = ?').run(userId, mode);
  return getSavedRunsForUser(userId);
}

export function recordUserRun(userRow, runData) {
  const now = new Date().toISOString();
  const mode = runData.mode === 'endless' ? 'endless' : 'campaign';
  const score = Math.max(0, Math.min(9999999, Math.round(Number(runData.score) || 0)));
  const stageReached = Math.max(1, Math.min(999, Math.round(Number(runData.stageReached) || 1)));
  const victory = runData.victory ? 1 : 0;
  const surrendered = runData.surrendered ? 1 : 0;
  const relicCount = Math.max(0, Math.min(20, Math.round(Number(runData.relicCount) || 0)));
  const bossesDefeated = Math.max(0, Math.min(999, Math.round(Number(runData.bossesDefeated) || 0)));
  const earlyExits = Math.max(0, Math.min(9999, Math.round(Number(runData.earlyExits) || 0)));

  db.prepare(`
    INSERT INTO run_history (
      user_id, player_name, mode, score, stage_reached,
      victory, surrendered, relic_count, bosses_defeated, early_exits, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userRow.id,
    userRow.display_name,
    mode,
    score,
    stageReached,
    victory,
    surrendered,
    relicCount,
    bossesDefeated,
    earlyExits,
    now
  );

  const nextBestScore = Math.max(userRow.best_score, score);
  const nextBestWave =
    mode === 'endless' ? Math.max(userRow.best_endless_wave, stageReached) : userRow.best_endless_wave;
  const nextBosses = userRow.total_bosses_defeated + bossesDefeated;
  const nextEarly = userRow.total_early_exits + earlyExits;
  const nextCleared = userRow.campaign_cleared || (mode === 'campaign' && victory === 1) ? 1 : 0;

  db.prepare(`
    UPDATE users
    SET best_score = ?, best_endless_wave = ?, total_bosses_defeated = ?,
        total_early_exits = ?, campaign_cleared = ?
    WHERE id = ?
  `).run(nextBestScore, nextBestWave, nextBosses, nextEarly, nextCleared, userRow.id);

  // Clear saved run for this mode once run concludes
  db.prepare('DELETE FROM saved_runs WHERE user_id = ? AND mode = ?').run(userRow.id, mode);

  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
  return {
    user: formatUserRow(updatedUser),
    savedRuns: getSavedRunsForUser(userRow.id),
  };
}

export function getLeaderboard(mode = 'all', limit = 15) {
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 15));
  if (mode === 'campaign' || mode === 'endless') {
    return db
      .prepare(`
        SELECT r.id, r.player_name, r.mode, r.score, r.stage_reached,
               r.victory, r.surrendered, r.relic_count, r.created_at
        FROM run_history r
        INNER JOIN (
          SELECT user_id, MAX(score) AS max_score
          FROM run_history
          WHERE mode = ?
          GROUP BY user_id
        ) best ON r.user_id = best.user_id AND r.score = best.max_score AND r.mode = ?
        GROUP BY r.user_id
        ORDER BY r.score DESC, r.stage_reached DESC, r.created_at ASC
        LIMIT ?
      `)
      .all(mode, mode, safeLimit)
      .map(mapLeaderboardRow);
  }

  return db
    .prepare(`
      SELECT r.id, r.player_name, r.mode, r.score, r.stage_reached,
             r.victory, r.surrendered, r.relic_count, r.created_at
      FROM run_history r
      INNER JOIN (
        SELECT user_id, MAX(score) AS max_score
        FROM run_history
        GROUP BY user_id
      ) best ON r.user_id = best.user_id AND r.score = best.max_score
      GROUP BY r.user_id
      ORDER BY r.score DESC, r.stage_reached DESC, r.created_at ASC
      LIMIT ?
    `)
    .all(safeLimit)
    .map(mapLeaderboardRow);
}

function mapLeaderboardRow(r) {
  return {
    id: String(r.id),
    playerName: r.player_name,
    mode: r.mode,
    score: r.score,
    stageReached: r.stage_reached,
    victory: Boolean(r.victory),
    surrendered: Boolean(r.surrendered),
    relicCount: r.relic_count,
    date: new Date(r.created_at).toLocaleDateString('id-ID'),
  };
}
