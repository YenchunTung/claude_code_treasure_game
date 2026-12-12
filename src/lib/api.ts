export interface User {
  id: number;
  username: string;
}

export interface ScoreEntry {
  id: number;
  score: number;
  result: 'Win' | 'Tie' | 'Loss';
  played_at: string;
}

export interface ScoreSummary {
  recent: ScoreEntry[];
  gamesPlayed: number;
  bestScore: number | null;
}

// Empty in dev (Vite proxies /api); set VITE_API_BASE to the deployed API origin for production builds.
const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
const TOKEN_KEY = 'treasure_session_token';

function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage unavailable (private mode): fall back to the cookie session
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(API_BASE + path, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

async function authRequest(path: string, username: string, password: string) {
  const data = await request<{ user: User; token?: string }>(path, {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  if (data.token) setToken(data.token);
  return { user: data.user };
}

export const api = {
  me: () => request<{ user: User | null }>('/api/me'),
  signup: (username: string, password: string) => authRequest('/api/signup', username, password),
  signin: (username: string, password: string) => authRequest('/api/signin', username, password),
  signout: async () => {
    try {
      return await request<{ ok: true }>('/api/signout', { method: 'POST' });
    } finally {
      setToken(null);
    }
  },
  saveScore: (score: number, result: 'Win' | 'Tie' | 'Loss') =>
    request<{ ok: true }>('/api/scores', {
      method: 'POST',
      body: JSON.stringify({ score, result }),
    }),
  getScores: () => request<ScoreSummary>('/api/scores'),
};
