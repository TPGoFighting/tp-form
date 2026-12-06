import { Router, type RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import type { AuthUser } from '../../src/shared/schema.ts';
import { db, LEGACY_WORKSPACE_ID } from '../db.ts';
import { getClientIp, TokenBucketLimiter } from '../ratelimit.ts';
import {
  clearSessionCookie,
  createUserSession,
  getSessionFromRequest,
  hashPassword,
  setSessionCookie,
  toAuthUser,
  verifyPassword,
  type RequestAuth,
} from '../security.ts';

// Express exposes this namespace even when pnpm keeps its core types transitive.
declare global {
  namespace Express {
    interface Request {
      auth?: RequestAuth;
    }
  }
}

const router = Router();
const limiter = new TokenBucketLimiter(12, 0.2);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const limitAuthAttempts: RequestHandler = (req, res, next) => {
  const rate = limiter.consume(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    res.status(429).json({ error: '操作过于频繁，请稍后再试' });
    return;
  }
  next();
};

function hasAnyUser(): boolean {
  return Boolean(db.prepare('SELECT 1 FROM users LIMIT 1').get());
}

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

router.use('/auth', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.get('/auth/status', (_req, res) => {
  const { count } = db.prepare(
    'SELECT COUNT(*) AS count FROM forms WHERE workspace_id = ? AND deleted_at IS NULL'
  ).get(LEGACY_WORKSPACE_ID) as { count: number };
  res.json({ hasAnyUser: hasAnyUser(), legacyFormCount: count });
});

router.get('/auth/me', (req, res) => {
  const session = getSessionFromRequest(req);
  res.json({ user: session ? toAuthUser(session) : null });
});

router.post('/auth/register', limitAuthAttempts, (req, res) => {
  const { email: rawEmail, password, name: rawName, workspaceName: rawWorkspaceName } = req.body ?? {};
  const email = normalizeEmail(rawEmail);
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  if (!emailPattern.test(email) || typeof password !== 'string' || password.length < 6 || !name) {
    return res.status(400).json({ error: '请输入有效的邮箱、姓名和至少 6 位密码' });
  }

  const workspaceName = (typeof rawWorkspaceName === 'string' && rawWorkspaceName.trim()) || `${name} 的工作区`;
  const workspaceId = `ws_${randomUUID().slice(0, 12)}`;
  const user: AuthUser = {
    id: `usr_${randomUUID().slice(0, 12)}`,
    email,
    name,
    role: 'owner',
    workspaceId,
    workspaceName,
    createdAt: new Date().toISOString(),
  };

  let claimedLegacyForms = 0;
  let token: string;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      db.exec('ROLLBACK');
      return res.status(409).json({ error: '该邮箱已注册' });
    }

    db.prepare('INSERT INTO workspaces (id, name, created_at) VALUES (?, ?, ?)').run(
      workspaceId, workspaceName, user.createdAt
    );
    db.prepare(
      'INSERT INTO users (id, email, name, password_hash, role, workspace_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(user.id, email, name, hashPassword(password), user.role, workspaceId, user.createdAt);

    ({ token } = createUserSession(user.id, workspaceId));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  setSessionCookie(res, req, token);
  const includeToken = req.get('x-auth-mode')?.toLowerCase() === 'bearer';
  res.status(201).json(includeToken ? { user, claimedLegacyForms, token } : { user, claimedLegacyForms });
});

router.post('/auth/login', limitAuthAttempts, (req, res) => {
  const { email: rawEmail, password } = req.body ?? {};
  const email = normalizeEmail(rawEmail);
  const row = emailPattern.test(email) && typeof password === 'string' && password.length >= 6
    ? db.prepare(
      `SELECT u.id, u.email, u.name, u.role, u.workspace_id AS workspaceId, w.name AS workspaceName,
              u.created_at AS createdAt, u.password_hash
       FROM users u JOIN workspaces w ON w.id = u.workspace_id
       WHERE u.email = ?`
    ).get(email) as (AuthUser & { password_hash: string }) | undefined
    : undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: '邮箱或密码错误' });
  }

  const { password_hash: _passwordHash, ...user } = row;
  const { token } = createUserSession(user.id, user.workspaceId);
  setSessionCookie(res, req, token);
  const includeToken = req.get('x-auth-mode')?.toLowerCase() === 'bearer';
  res.json(includeToken ? { user, token } : { user });
});

router.post('/auth/logout', (req, res) => {
  const session = getSessionFromRequest(req);
  if (session) db.prepare('DELETE FROM sessions WHERE id = ?').run(session.sessionId);
  clearSessionCookie(res, req);
  res.json({ ok: true });
});

export default router;
