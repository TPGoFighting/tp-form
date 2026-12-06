import express, { type Request, type RequestHandler, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, UPLOADS_DIR } from '../db.ts';
import { createRateLimitMiddleware, TokenBucketLimiter } from '../ratelimit.ts';
import { collectionAccessError, findPublicFormRow, getOwnedFormRow, readPublishedSchema, requireAuth } from '../security.ts';

const router = express.Router();
const limiter = new TokenBucketLimiter(15, 0.5);
const rasterTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const megabyte = 1024 * 1024;

const limitUploads = createRateLimitMiddleware(limiter, '上传过于频繁，请稍后再试');
const ensureContentType: RequestHandler = (req, _res, next) => {
  req.headers['content-type'] ??= 'application/octet-stream';
  next();
};

function readFileName(req: Request): string {
  let name = req.get('X-File-Name') ?? '';
  try {
    name = decodeURIComponent(name);
  } catch {
    // Keep the original header when it contains an invalid percent escape.
  }
  const clean = name.replace(/[\\/\u0000-\u001f\u007f-\u009f]/g, '').trim();
  return Array.from(clean).slice(0, 160).join('') || 'file';
}

function readMimeType(req: Request): string {
  return req.get('Content-Type')?.split(';')[0].trim().toLowerCase() || 'application/octet-stream';
}

function matchesRasterType(bytes: Buffer, mimeType: string): boolean {
  switch (mimeType) {
    case 'image/png':
      return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case 'image/jpeg':
      return bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
    case 'image/gif':
      return ['GIF87a', 'GIF89a'].includes(bytes.toString('latin1', 0, 6));
    case 'image/webp':
      return bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
    default:
      return false;
  }
}

function saveUpload(form: { id: string; workspace_id: string }, bytes: Buffer, req: Request, asset = false) {
  const id = (asset ? 'ast_' : 'upl_') + randomUUID().replace(/-/g, '').slice(0, 16);
  const name = readFileName(req);
  const type = readMimeType(req);
  const extension = path.extname(name).toLowerCase();
  const diskName = id + (/^\.[a-z0-9]{1,8}$/.test(extension) ? extension : '');
  const diskPath = path.join(UPLOADS_DIR, diskName);
  const file = fs.openSync(diskPath, 'wx');
  let saved = false;
  try {
    try {
      fs.writeFileSync(file, bytes);
    } finally {
      fs.closeSync(file);
    }
    const { changes } = db.prepare(
      `INSERT INTO uploads (id, form_id, workspace_id, original_name, mime_type, size_bytes, disk_name, created_at)
       SELECT ?, id, workspace_id, ?, ?, ?, ?, ? FROM forms WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL`
    ).run(id, name, type, bytes.length, diskName, new Date().toISOString(), form.id, form.workspace_id);
    saved = Boolean(changes);
  } finally {
    if (!saved) fs.rmSync(diskPath, { force: true });
  }
  if (!saved) return null;
  return { id, name, size: bytes.length, type, url: '/api/' + (asset ? 'assets/' : 'uploads/') + id };
}

router.post<{ id: string }>('/api/public/forms/:id/uploads', limitUploads, ensureContentType, express.raw({ limit: '11mb', type: '*/*' }), (req, res) => {
  const form = findPublicFormRow(req.params.id);
  const schema = readPublishedSchema(form);
  if (!form || !schema) {
    return res.status(404).json({ error: '表单不存在或尚未发布' });
  }
  const submissionCount = typeof schema.settings?.maxSubmissions === 'number' && schema.settings.maxSubmissions > 0
    ? (db.prepare('SELECT COUNT(*) AS count FROM submissions WHERE form_id = ?').get(form.id) as { count: number }).count
    : 0;
  const providedPassword = req.get('X-Form-Password') ?? (typeof req.query.password === 'string' ? req.query.password : undefined);
  const accessErr = collectionAccessError(schema, { submissionCount, providedPassword });
  if (accessErr) {
    return res.status(accessErr.status).json(accessErr.code ? { error: accessErr.error, code: accessErr.code } : { error: accessErr.error });
  }
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: '请选择要上传的文件' });
  }
  if (req.body.length > 10 * megabyte) {
    return res.status(413).json({ error: '文件大小不能超过 10 MB' });
  }
  const upload = saveUpload(form, req.body, req);
  if (!upload) return res.status(404).json({ error: '表单不存在或尚未发布' });
  res.status(201).json(upload);
});

router.post<{ id: string }>('/api/forms/:id/assets', requireAuth, limitUploads, ensureContentType, express.raw({ limit: '6mb', type: '*/*' }), (req, res) => {
  const form = getOwnedFormRow(req.params.id, req.auth!.workspaceId);
  if (!form) return res.status(404).json({ error: '表单不存在' });
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: '请选择要上传的图片' });
  }
  if (req.body.length > 5 * megabyte) {
    return res.status(413).json({ error: '图片大小不能超过 5 MB' });
  }
  if (!matchesRasterType(req.body, readMimeType(req))) {
    return res.status(415).json({ error: '仅支持 PNG、JPEG、WebP 或 GIF 图片' });
  }
  const upload = saveUpload(form, req.body, req, true);
  if (!upload) return res.status(404).json({ error: '表单不存在' });
  res.status(201).json(upload);
});

interface UploadRow {
  original_name: string;
  disk_name: string;
  mime_type: string;
}

function sendUpload(res: Response, row: UploadRow) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', row.mime_type);
  return res.sendFile(path.basename(row.disk_name), { root: UPLOADS_DIR });
}

router.get<{ id: string }>('/api/uploads/:id', requireAuth, (req, res) => {
  const row = db.prepare(
    'SELECT original_name, disk_name, mime_type FROM uploads WHERE id = ? AND workspace_id = ?'
  ).get(req.params.id, req.auth!.workspaceId) as UploadRow | undefined;
  if (!row) return res.status(404).json({ error: '文件不存在' });

  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.vary('Cookie');
  res.vary('Authorization');
  if (req.query.preview === '1' && rasterTypes.has(row.mime_type)) {
    res.setHeader('Content-Disposition', 'inline');
  } else {
    const encodedName = encodeURIComponent(row.original_name).replace(/['()*]/g, (char) =>
      '%' + char.charCodeAt(0).toString(16).toUpperCase()
    );
    res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodedName);
  }
  return sendUpload(res, row);
});

router.get('/api/assets/:id', (req, res) => {
  const row = db.prepare(
    "SELECT disk_name, mime_type FROM uploads WHERE id = ? AND id GLOB 'ast_*'"
  ).get(req.params.id) as UploadRow | undefined;
  if (!row || !rasterTypes.has(row.mime_type)) return res.status(404).json({ error: '图片不存在' });

  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  return sendUpload(res, row);
});

export default router;
