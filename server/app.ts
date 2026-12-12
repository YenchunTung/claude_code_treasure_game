import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db, dbReady, get, all, UserRow, ScoreRow } from './db';

const SESSION_COOKIE = 'session';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Origins allowed to call this API cross-site (e.g. the GitHub Pages frontend).
// Override with a comma-separated ALLOWED_ORIGINS env var.
const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000,https://yenchuntung.github.io'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const app = express();

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json());
app.use(cookieParser());
app.use(async (_req, _res, next) => {
  try {
    await dbReady;
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function createSession(res: Response, userId: number): Promise<string> {
  const token = crypto.randomUUID();
  await db.execute({
    sql: 'INSERT INTO sessions (token, user_id) VALUES (?, ?)',
    args: [token, userId],
  });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE_MS,
  });
  return token;
}

// The cross-site frontend (GitHub Pages) sends the token as a Bearer header,
// since browsers block third-party cookies; local dev still uses the cookie.
function getToken(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice('Bearer '.length).trim() || undefined;
  return req.cookies[SESSION_COOKIE];
}

async function getSessionUser(req: Request): Promise<UserRow | undefined> {
  const token = getToken(req);
  if (!token) return undefined;
  return get<UserRow>(
    'SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token = ?',
    [token],
  );
}

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = await getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not signed in' });
    return;
  }
  res.locals.user = user;
  next();
}

function publicUser(user: UserRow) {
  return { id: user.id, username: user.username };
}

app.post('/api/signup', async (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || username.trim().length < 3) {
    res.status(400).json({ error: 'Username must be at least 3 characters' });
    return;
  }
  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }

  const name = username.trim();
  const existing = await get('SELECT id FROM users WHERE username = ?', [name]);
  if (existing) {
    res.status(409).json({ error: 'Username already taken' });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = await db.execute({
    sql: 'INSERT INTO users (username, password_hash) VALUES (?, ?)',
    args: [name, hash],
  });
  const userId = Number(result.lastInsertRowid);
  const token = await createSession(res, userId);
  res.json({ user: { id: userId, username: name }, token });
});

app.post('/api/signin', async (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }

  const user = await get<UserRow>('SELECT * FROM users WHERE username = ?', [username.trim()]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid username or password' });
    return;
  }

  const token = await createSession(res, user.id);
  res.json({ user: publicUser(user), token });
});

app.post('/api/signout', async (req, res) => {
  const token = getToken(req);
  if (token) {
    await db.execute({ sql: 'DELETE FROM sessions WHERE token = ?', args: [token] });
  }
  res.clearCookie(SESSION_COOKIE);
  res.json({ ok: true });
});

app.get('/api/me', async (req, res) => {
  const user = await getSessionUser(req);
  res.json({ user: user ? publicUser(user) : null });
});

app.post('/api/scores', requireAuth, async (req, res) => {
  const user = res.locals.user as UserRow;
  const { score, result } = req.body ?? {};
  if (typeof score !== 'number' || !['Win', 'Tie', 'Loss'].includes(result)) {
    res.status(400).json({ error: 'Invalid score payload' });
    return;
  }
  await db.execute({
    sql: 'INSERT INTO scores (user_id, score, result) VALUES (?, ?, ?)',
    args: [user.id, score, result],
  });
  res.json({ ok: true });
});

app.get('/api/scores', requireAuth, async (_req, res) => {
  const user = res.locals.user as UserRow;
  const recent = await all<ScoreRow>(
    'SELECT id, score, result, played_at FROM scores WHERE user_id = ? ORDER BY id DESC LIMIT 10',
    [user.id],
  );
  const stats = await get<{ gamesPlayed: number; bestScore: number | null }>(
    'SELECT COUNT(*) AS gamesPlayed, MAX(score) AS bestScore FROM scores WHERE user_id = ?',
    [user.id],
  );
  res.json({
    recent,
    gamesPlayed: stats?.gamesPlayed ?? 0,
    bestScore: stats?.bestScore ?? null,
  });
});

// Express 5 forwards rejected async handlers here.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});
