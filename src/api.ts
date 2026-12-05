import type { PlayerStats, SavedRunsMap } from './storage';
import type { GameMode, SavedRunData } from './types';

const TOKEN_KEY = 'bubble_duel_auth_token_v1';

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  stats: PlayerStats;
  createdAt: string;
}

export interface GlobalLeaderboardEntry {
  id: string;
  userId?: number;
  username?: string;
  playerName: string;
  mode: GameMode | null;
  score: number;
  stageReached: number;
  victory: boolean;
  surrendered?: boolean;
  inProgress?: boolean;
  relicCount: number;
  date: string;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`./api${path}`, { ...options, headers });
    const text = await res.text();
    const parsed = text ? JSON.parse(text) : {};
    if (!res.ok) {
      return { ok: false, status: res.status, error: parsed?.error || `HTTP ${res.status}` };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, status: 0, error: 'Server tidak terjangkau (mode offline).' };
  }
}

export async function apiCheckHealth(): Promise<boolean> {
  const res = await requestJson<{ ok: boolean }>('/health');
  return res.ok && res.data.ok;
}

export async function apiRegister(params: {
  username: string;
  displayName: string;
  password: string;
  materiCompleted: boolean;
}) {
  const res = await requestJson<{ token: string; user: AuthUser; savedRuns: SavedRunsMap }>(
    '/auth/register',
    { method: 'POST', body: JSON.stringify(params) }
  );
  if (res.ok) setAuthToken(res.data.token);
  return res;
}

export async function apiLogin(username: string, password: string) {
  const res = await requestJson<{ token: string; user: AuthUser; savedRuns: SavedRunsMap }>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify({ username, password }) }
  );
  if (res.ok) setAuthToken(res.data.token);
  return res;
}

export async function apiLogout() {
  await requestJson('/auth/logout', { method: 'POST' });
  setAuthToken(null);
}

export async function apiMe() {
  const res = await requestJson<{ user: AuthUser; savedRuns: SavedRunsMap }>('/me');
  if (!res.ok && res.status === 401) {
    setAuthToken(null);
  }
  return res;
}

export async function apiMarkMateri() {
  return requestJson<{ user: AuthUser }>('/profile/materi', { method: 'POST' });
}

export async function apiSaveRun(mode: GameMode, payload: SavedRunData) {
  return requestJson<{ savedRuns: SavedRunsMap; user?: AuthUser }>(`/saves/${mode}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function apiDeleteSave(mode: GameMode) {
  return requestJson<{ savedRuns: SavedRunsMap }>(`/saves/${mode}`, { method: 'DELETE' });
}

export async function apiRecordRun(params: {
  mode: GameMode;
  score: number;
  stageReached: number;
  victory: boolean;
  surrendered?: boolean;
  relicCount: number;
  bossesDefeated: number;
  earlyExits: number;
}) {
  return requestJson<{ user: AuthUser; savedRuns: SavedRunsMap }>('/runs', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function apiGetLeaderboard(mode: 'all' | GameMode = 'all', limit = 200) {
  return requestJson<{ entries: GlobalLeaderboardEntry[]; totalPlayers?: number }>(
    `/leaderboard?mode=${encodeURIComponent(mode)}&limit=${limit}`
  );
}
