import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import type { AuthUser, FormSchema } from '../src/shared/schema.ts';

export const SESSION_COOKIE_NAME = 'tp_form_session';
export const SESSION_TTL_DAYS = 14;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RequestAuth {
  sessionId: string;
  userId: string;
  workspaceId: string;
  workspaceName: string;
  email: string;
  name: string;
  role: 'owner' | 'editor' | 'viewer';
  createdAt: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: RequestAuth;
    }
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function matchesSecret(expected: string, actual: string): boolean {
  return crypto.timingSafeEqual(
    Buffer.from(sha256Hex(expected), 'hex'),
    Buffer.from(sha256Hex(actual), 'hex')
  );
}

export function readPublishedSchema(
  row: { status: string; published_schema_json: string | null } | null | undefined
): FormSchema | null {
  if (!row || row.status !== 'published' || !row.published_schema_json) return null;
  try {
    return JSON.parse(row.published_schema_json) as FormSchema;
  } catch {
    return null;
  }
}

export function computeCompletionRate(views: number, starts: number, completions: number): number {
  const denom = Math.max(views, starts, completions);
  return denom > 0 ? Math.round((completions / denom) * 100) : 0;
}

export function collectionAccessError(
  schema: FormSchema,
  opts: { submissionCount: number; providedPassword?: string }
): { status: number; error: string; code?: 'PASSWORD_REQUIRED' } | null {
  const settings = schema.settings;
  const now = Date.now();
  if (settings?.acceptingResponses === false) {
    return { status: 403, error: settings.closedMessage || '该表单已暂停收集回复' };
  }
  if (settings?.openAt && Date.parse(settings.openAt) > now) {
    return { status: 403, error: '该表单尚未开放' };
  }
  if (settings?.closeAt && Date.parse(settings.closeAt) < now) {
    return { status: 403, error: '该表单已过截止时间，停止收集' };
  }
  if (typeof settings?.maxSubmissions === 'number' && settings.maxSubmissions > 0 && opts.submissionCount >= settings.maxSubmissions) {
    return { status: 403, error: '该表单提交名额已满' };
  }
  if (
    typeof settings?.accessPassword === 'string' &&
    settings.accessPassword.length > 0 &&
    (typeof opts.providedPassword !== 'string' || !matchesSecret(settings.accessPassword, opts.providedPassword))
  ) {
    return { status: 403, error: '访问密码错误', code: 'PASSWORD_REQUIRED' };
  }
  return null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const map: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        map[key] = decodeURIComponent(val);
      } catch {
        map[key] = val;
      }
    }
  }
  return map;
}

export function isHttpsRequest(req: Request): boolean {
  const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  if (proto === 'https') return true;
  if (req.secure) return true;
  const host = req.headers.host || '';
  return process.env.NODE_ENV === 'production' && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
}

export function setSessionCookie(res: Response, req: Request, token: string): void {
  const maxAge = SESSION_TTL_DAYS * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isHttpsRequest(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response, req: Request): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createUserSession(userId: string, workspaceId: string): { token: string; expiresAt: string } {
  const id = `sess_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    'INSERT INTO sessions (id, user_id, workspace_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, userId, workspaceId, tokenHash, expiresAt, now.toISOString());
  return { token, expiresAt };
}

function lookupValidSession(rawToken: string): RequestAuth | null {
  if (!rawToken || rawToken.length < 16) return null;

  const tokenHash = sha256Hex(rawToken);
  const row = db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at, u.id AS user_id, u.email, u.name, u.role, u.workspace_id, u.created_at,
              w.name AS workspace_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN workspaces w ON w.id = s.workspace_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        session_id: string;
        expires_at: string;
        user_id: string;
        email: string;
        name: string;
        role: 'owner' | 'editor' | 'viewer';
        workspace_id: string;
        workspace_name: string;
        created_at: string;
      }
    | undefined;

  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }

  return {
    sessionId: row.session_id,
    userId: row.user_id,
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
    email: row.email,
    name: row.name,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function getSessionFromRequest(req: Request): RequestAuth | null {
  const cookieToken = parseCookies(req)[SESSION_COOKIE_NAME] || '';
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (cookieToken) {
    const cookieSession = lookupValidSession(cookieToken);
    if (cookieSession) return cookieSession;
  }
  if (bearerToken && bearerToken !== cookieToken) {
    return lookupValidSession(bearerToken);
  }
  return null;
}

export function toAuthUser(auth: RequestAuth): AuthUser {
  return {
    id: auth.userId,
    email: auth.email,
    name: auth.name,
    role: auth.role,
    workspaceId: auth.workspaceId,
    workspaceName: auth.workspaceName,
    createdAt: auth.createdAt,
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const session = getSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: '请先登录后继续操作', code: 'UNAUTHORIZED' });
    return;
  }
  req.auth = session;
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const session = getSessionFromRequest(req);
  if (session) req.auth = session;
  next();
}

export function getOwnedFormRow(formId: string, workspaceId: string, includeDeleted = false) {
  const sql = includeDeleted
    ? 'SELECT * FROM forms WHERE id = ? AND workspace_id = ?'
    : 'SELECT * FROM forms WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL';
  return db.prepare(sql).get(formId, workspaceId) as
    | {
        id: string;
        workspace_id: string;
        slug: string | null;
        folder: string;
        title: string;
        status: 'draft' | 'published';
        version: number;
        schema_json: string;
        published_schema_json: string | null;
        published_version: number;
        published_at: string | null;
        has_unpublished: number;
        deleted_at: string | null;
        created_at: string;
        updated_at: string;
      }
    | undefined;
}

export function findPublicFormRow(idOrSlug: string) {
  const key = idOrSlug.trim();
  if (!key) return undefined;
  return db
    .prepare(
      `SELECT * FROM forms
       WHERE (id = ? OR slug = ?) AND deleted_at IS NULL
       LIMIT 1`
    )
    .get(key, key.toLowerCase()) as
    | {
        id: string;
        workspace_id: string;
        slug: string | null;
        title: string;
        status: 'draft' | 'published';
        version: number;
        schema_json: string;
        published_schema_json: string | null;
        published_version: number;
        published_at: string | null;
        updated_at: string;
      }
    | undefined;
}

/** Strips webhook secrets, custom headers, spreadsheets, notifications, and access passwords from public form DTOs. */
export function sanitizePublicFormSchema(schema: FormSchema): FormSchema {
  const copy = structuredClone(schema);
  copy.integrations = {
    webhooks: [],
    googleSheets: { enabled: false, spreadsheetId: '', sheetName: '', columnMap: {} },
    stripe: {
      enabled: Boolean(schema.integrations?.stripe?.enabled),
      publishableKey: '',
      mode: schema.integrations?.stripe?.mode ?? 'test',
      currency: schema.integrations?.stripe?.currency ?? 'CNY',
    },
  };
  if (copy.settings) {
    delete copy.settings.accessPassword;
  }
  delete copy.workspaceId;
  delete copy.archivedFields;
  return copy;
}

/** Strictly checks whether an IPv4 or IPv6 address belongs to a private, loopback, link-local, metadata, or reserved range. */
export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (clean.startsWith('::ffff:')) {
    const mapped = clean.slice(7);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
  }

  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    const firstHex = clean.split(':')[0] || '0';
    const first = Number.parseInt(firstHex, 16);
    if (Number.isNaN(first)) return true;
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((first & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    if (clean.startsWith('64:ff9b::') || clean.startsWith('100::')) return true;
    return false;
  }

  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

/**
 * Validates that a user-supplied URL is a safe public HTTPS target (preventing SSRF against
 * localhost, private LANs, internal ports, and cloud metadata endpoints).
 */
export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('无效的 URL 格式');
  }

  const allowUnsafeLocal = process.env.ALLOW_UNSAFE_LOCAL_URLS === '1';
  if (parsed.protocol !== 'https:' && !(allowUnsafeLocal && parsed.protocol === 'http:')) {
    throw new Error('出于安全限制，外部回调地址仅支持 HTTPS 协议');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL 不允许包含内嵌账号密码');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!hostname) throw new Error('无效的主机名');

  if (!allowUnsafeLocal) {
    if (
      BLOCKED_HOSTNAMES.has(hostname) ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.localhost')
    ) {
      throw new Error('禁止访问本地或内网地址');
    }

    if (net.isIP(hostname.replace(/^\[|\]$/g, ''))) {
      if (isPrivateOrReservedIp(hostname)) {
        throw new Error('禁止访问私有或保留 IP 网段');
      }
      return parsed;
    }

    let records: Array<{ address: string }>;
    try {
      records = await dns.lookup(hostname, { all: true });
    } catch {
      throw new Error('目标域名 DNS 解析失败');
    }
    if (!records || records.length === 0) {
      throw new Error('目标域名未返回有效 IP');
    }
    for (const r of records) {
      if (isPrivateOrReservedIp(r.address)) {
        throw new Error('目标域名解析到了受限的内网或保留 IP');
      }
    }
  }

  return parsed;
}

/** Performs an SSRF-safe external fetch with redirect blocking (no 30x jump to internal IPs). */
export async function safeFetchExternal(rawUrl: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<globalThis.Response> {
  const safeUrl = await assertSafeExternalUrl(rawUrl);
  const { timeoutMs = 8000, signal, ...rest } = init;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  return fetch(safeUrl.href, {
    ...rest,
    redirect: 'error',
    signal: combinedSignal,
  });
}

export function normalizeSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return cleaned.length >= 3 ? cleaned : null;
}

export function generateReceiptCode(): string {
  const d = new Date();
  const ym = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  return `TP-${ym}-${rand}`;
}
