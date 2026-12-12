import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db, UserRow, ScoreRow } from './db';

const PORT = 3001;
const SESSION_COOKIE = 'session';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const app = express();
app.use(express.json());
app.use(cookieParser());

function createSession(res: Response, userId: number) {
  const token = crypto.randomUUID();
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE_MS,
  });
}

function getSessionUser(req: Request): UserRow | undefined {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return undefined;
  return db
    .prepare(
      'SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token = ?',
    )
    .get(token) as UserRow | undefined;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = getSessionUser(req);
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

app.post('/api/signup', (req, res) => {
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
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(name);
  if (existing) {
    res.status(409).json({ error: 'Username already taken' });
    return;
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
    .run(name, hash);
  const userId = Number(result.lastInsertRowid);
  createSession(res, userId);
  res.json({ user: { id: userId, username: name } });
});

app.post('/api/signin', (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }

  const user = db
    .prepare('SELECT * FROM users WHERE username = ?')
    .get(username.trim()) as UserRow | undefined;
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid username or password' });
    return;
  }

  createSession(res, user.id);
  res.json({ user: publicUser(user) });
});

app.post('/api/signout', (req, res) => {
  const token = req.cookies[SESSION_COOKIE];
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  res.clearCookie(SESSION_COOKIE);
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const user = getSessionUser(req);
  res.json({ user: user ? publicUser(user) : null });
});

app.post('/api/scores', requireAuth, (req, res) => {
  const user = res.locals.user as UserRow;
  const { score, result } = req.body ?? {};
  if (typeof score !== 'number' || !['Win', 'Tie', 'Loss'].includes(result)) {
    res.status(400).json({ error: 'Invalid score payload' });
    return;
  }
  db.prepare('INSERT INTO scores (user_id, score, result) VALUES (?, ?, ?)').run(
    user.id,
    score,
    result,
  );
  res.json({ ok: true });
});

app.get('/api/scores', requireAuth, (req, res) => {
  const user = res.locals.user as UserRow;
  const recent = db
    .prepare(
      'SELECT id, score, result, played_at FROM scores WHERE user_id = ? ORDER BY id DESC LIMIT 10',
    )
    .all(user.id) as ScoreRow[];
  const stats = db
    .prepare(
      'SELECT COUNT(*) AS gamesPlayed, MAX(score) AS bestScore FROM scores WHERE user_id = ?',
    )
    .get(user.id) as { gamesPlayed: number; bestScore: number | null };
  res.json({
    recent,
    gamesPlayed: stats.gamesPlayed,
    bestScore: stats.bestScore,
  });
});

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
