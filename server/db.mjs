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

  // Sync live best score / wave to users table so mid-run saves also reflect on stats & leaderboard
  const baseScore = Number(payload?.run?.score) || 0;
  const battleGain = Number(payload?.battleSnapshot?.scoreGained) || 0;
  const liveScore = Math.max(0, Math.min(9999999, Math.round(baseScore + battleGain)));
  const liveStage = Math.max(1, Math.min(999, Math.round((Number(payload?.run?.stageIndex) || 0) + 1)));

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (userRow) {
    const nextBestScore = Math.max(userRow.best_score, liveScore);
    const nextBestWave =
      mode === 'endless' ? Math.max(userRow.best_endless_wave, liveStage) : userRow.best_endless_wave;
    if (nextBestScore !== userRow.best_score || nextBestWave !== userRow.best_endless_wave) {
      db.prepare('UPDATE users SET best_score = ?, best_endless_wave = ? WHERE id = ?').run(
        nextBestScore,
        nextBestWave,
        userId
      );
    }
  }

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

function isBetterCandidate(a, b) {
  if (!b) return true;
  if (a.score !== b.score) return a.score > b.score;
  if (a.stageReached !== b.stageReached) return a.stageReached > b.stageReached;
  if (a.victory !== b.victory) return a.victory;
  if (a.inProgress !== b.inProgress) return !a.inProgress;
  return a.createdAt < b.createdAt;
}

/**
 * Returns global leaderboard backed by ALL registered users in `users`,
 * combining completed `run_history` AND live active `saved_runs` so every
 * registered player is stored and visible immediately.
 */
export function getLeaderboard(mode = 'all', limit = 200) {
  const safeLimit = Math.max(1, Math.min(500, Number(limit) || 200));
  const filterMode = mode === 'campaign' || mode === 'endless' ? mode : 'all';

  const users = db
    .prepare(
      'SELECT id, username, display_name, best_score, best_endless_wave, total_bosses_defeated, created_at FROM users ORDER BY id ASC'
    )
    .all();

  const runs =
    filterMode === 'all'
      ? db
          .prepare(
            'SELECT id, user_id, mode, score, stage_reached, victory, surrendered, relic_count, created_at FROM run_history'
          )
          .all()
      : db
          .prepare(
            'SELECT id, user_id, mode, score, stage_reached, victory, surrendered, relic_count, created_at FROM run_history WHERE mode = ?'
          )
          .all(filterMode);

  const saves =
    filterMode === 'all'
      ? db.prepare('SELECT user_id, mode, payload_json, saved_at FROM saved_runs').all()
      : db.prepare('SELECT user_id, mode, payload_json, saved_at FROM saved_runs WHERE mode = ?').all(filterMode);

  /** @type {Map<number, any>} */
  const bestByUser = new Map();

  for (const r of runs) {
    const cand = {
      mode: r.mode,
      score: Number(r.score) || 0,
      stageReached: Number(r.stage_reached) || 1,
      victory: Boolean(r.victory),
      surrendered: Boolean(r.surrendered),
      inProgress: false,
      relicCount: Number(r.relic_count) || 0,
      createdAt: r.created_at,
    };
    if (isBetterCandidate(cand, bestByUser.get(r.user_id))) {
      bestByUser.set(r.user_id, cand);
    }
  }

  for (const s of saves) {
    try {
      const payload = JSON.parse(s.payload_json);
      const baseScore = Number(payload?.run?.score) || 0;
      const battleGain = Number(payload?.battleSnapshot?.scoreGained) || 0;
      const liveScore = Math.max(0, Math.round(baseScore + battleGain));
      const liveStage = Math.max(1, Math.round((Number(payload?.run?.stageIndex) || 0) + 1));
      const cand = {
        mode: s.mode,
        score: liveScore,
        stageReached: liveStage,
        victory: false,
        surrendered: false,
        inProgress: true,
        relicCount: Array.isArray(payload?.run?.relics) ? payload.run.relics.length : 0,
        createdAt: s.saved_at,
      };
      if (isBetterCandidate(cand, bestByUser.get(s.user_id))) {
        bestByUser.set(s.user_id, cand);
      }
    } catch {
      // ignore corrupted save json
    }
  }

  const rows = [];
  for (const u of users) {
    const best = bestByUser.get(u.id);
    if (!best && filterMode !== 'all') {
      continue;
    }
    const entry = best
      ? {
          id: `user_${u.id}_${best.mode}`,
          userId: u.id,
          username: u.username,
          playerName: u.display_name,
          mode: best.mode,
          score: best.score,
          stageReached: best.stageReached,
          victory: best.victory,
          surrendered: best.surrendered,
          inProgress: best.inProgress,
          relicCount: best.relicCount,
          date: new Date(best.createdAt).toLocaleDateString('id-ID'),
          _sortTime: u.created_at,
        }
      : {
          id: `user_${u.id}_new`,
          userId: u.id,
          username: u.username,
          playerName: u.display_name,
          mode: null,
          score: Number(u.best_score) || 0,
          stageReached: 0,
          victory: false,
          surrendered: false,
          inProgress: false,
          relicCount: 0,
          date: new Date(u.created_at).toLocaleDateString('id-ID'),
          _sortTime: u.created_at,
        };
    rows.push(entry);
  }

  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.stageReached !== a.stageReached) return b.stageReached - a.stageReached;
    if (a.victory !== b.victory) return a.victory ? -1 : 1;
    return a._sortTime < b._sortTime ? -1 : a._sortTime > b._sortTime ? 1 : 0;
  });

  const entries = rows.slice(0, safeLimit).map(({ _sortTime, ...rest }) => rest);
  return {
    entries,
    totalPlayers: users.length,
  };
}
