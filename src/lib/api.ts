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

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  me: () => request<{ user: User | null }>('/api/me'),
  signup: (username: string, password: string) =>
    request<{ user: User }>('/api/signup', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  signin: (username: string, password: string) =>
    request<{ user: User }>('/api/signin', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  signout: () => request<{ ok: true }>('/api/signout', { method: 'POST' }),
  saveScore: (score: number, result: 'Win' | 'Tie' | 'Loss') =>
    request<{ ok: true }>('/api/scores', {
      method: 'POST',
      body: JSON.stringify({ score, result }),
    }),
  getScores: () => request<ScoreSummary>('/api/scores'),
};
