import type { GameMode, HighScoreEntry, SavedRunData } from './types';

const SCORES_KEY = 'bubble_duel_rpg_scores_v1';
const STATS_KEY = 'bubble_duel_rpg_stats_v1';
const SAVED_RUNS_KEY = 'bubble_duel_rpg_saved_runs_v2';
const LEGACY_SAVED_RUN_KEY = 'bubble_duel_rpg_saved_run_v1';

export type SavedRunsMap = Partial<Record<GameMode, SavedRunData>>;

export interface PlayerStats {
  bestScore: number;
  bestEndlessWave: number;
  totalBossesDefeated: number;
  totalEarlyExits: number;
  campaignCleared: boolean;
  materiCompleted: boolean;
}

const DEFAULT_STATS: PlayerStats = {
  bestScore: 0,
  bestEndlessWave: 0,
  totalBossesDefeated: 0,
  totalEarlyExits: 0,
  campaignCleared: false,
  materiCompleted: false,
};

export function loadStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...(JSON.parse(raw) as Partial<PlayerStats>) };
  } catch {
    return DEFAULT_STATS;
  }
}

export function markMateriCompleted(): PlayerStats {
  const prev = loadStats();
  const next: PlayerStats = { ...prev, materiCompleted: true };
  localStorage.setItem(STATS_KEY, JSON.stringify(next));
  return next;
}

export function loadHighScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as HighScoreEntry[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function loadAllSavedRuns(): SavedRunsMap {
  try {
    const raw = localStorage.getItem(SAVED_RUNS_KEY);
    if (raw) {
      return JSON.parse(raw) as SavedRunsMap;
    }
    // Migrate single-slot v1 save if present
    const legacy = localStorage.getItem(LEGACY_SAVED_RUN_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as SavedRunData;
      if (parsed?.run?.mode) {
        const migrated: SavedRunsMap = { [parsed.run.mode]: parsed };
        localStorage.setItem(SAVED_RUNS_KEY, JSON.stringify(migrated));
        localStorage.removeItem(LEGACY_SAVED_RUN_KEY);
        return migrated;
      }
    }
    return {};
  } catch {
    return {};
  }
}

export function saveActiveRun(data: SavedRunData): SavedRunsMap {
  const all = loadAllSavedRuns();
  all[data.run.mode] = data;
  localStorage.setItem(SAVED_RUNS_KEY, JSON.stringify(all));
  return all;
}

export function clearSavedRun(mode: GameMode): SavedRunsMap {
  const all = loadAllSavedRuns();
  delete all[mode];
  localStorage.setItem(SAVED_RUNS_KEY, JSON.stringify(all));
  return all;
}

export function recordRunFinish(params: {
  mode: GameMode;
  score: number;
  stageReached: number;
  victory: boolean;
  surrendered?: boolean;
  relicCount: number;
  bossesDefeated: number;
  earlyExits: number;
}): void {
  const prevStats = loadStats();
  const nextStats: PlayerStats = {
    bestScore: Math.max(prevStats.bestScore, params.score),
    bestEndlessWave:
      params.mode === 'endless'
        ? Math.max(prevStats.bestEndlessWave, params.stageReached)
        : prevStats.bestEndlessWave,
    totalBossesDefeated: prevStats.totalBossesDefeated + params.bossesDefeated,
    totalEarlyExits: prevStats.totalEarlyExits + params.earlyExits,
    campaignCleared: prevStats.campaignCleared || (params.mode === 'campaign' && params.victory),
    materiCompleted: prevStats.materiCompleted,
  };
  localStorage.setItem(STATS_KEY, JSON.stringify(nextStats));

  const entry: HighScoreEntry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    mode: params.mode,
    score: params.score,
    stageReached: params.stageReached,
    victory: params.victory,
    surrendered: params.surrendered,
    relicCount: params.relicCount,
    date: new Date().toLocaleDateString('id-ID'),
  };

  const scores = [...loadHighScores(), entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
}
