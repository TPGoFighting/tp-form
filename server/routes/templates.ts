import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db.ts';
import { requireAuth } from '../security.ts';
import { BUILTIN_TEMPLATES } from '../../src/shared/templates.ts';

const router = Router();

// Templates
router.get('/templates', requireAuth, (req, res) => {
  const customRows = db.prepare(
    'SELECT * FROM templates WHERE workspace_id = ? AND is_custom = 1 ORDER BY created_at DESC'
  ).all(req.auth!.workspaceId) as Array<{
    id: string;
    name: string;
    category: string;
    description: string;
    schema_json: string;
  }>;
  const custom = customRows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    description: r.description,
    isCustom: true,
    schema: JSON.parse(r.schema_json),
  }));
  res.json([...custom, ...BUILTIN_TEMPLATES]);
});

router.post('/templates', requireAuth, (req, res) => {
  const { name = '自定义模板', category = '个人模板', description = '', schema } = (req.body ?? {}) as {
    name?: string;
    category?: string;
    description?: string;
    schema: unknown;
  };
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    return res.status(400).json({ error: '无效的模板内容' });
  }
  const id = 'tpl_custom_' + crypto.randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const template = { id, name: name || '自定义模板', category: category || '个人模板', description: description || '', isCustom: true, schema };
  db.prepare(
    'INSERT INTO templates (id, workspace_id, name, category, description, schema_json, is_custom, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
  ).run(id, req.auth!.workspaceId, template.name, template.category, template.description, JSON.stringify(schema), now);
  res.status(201).json(template);
});

router.delete<{ id: string }>('/templates/:id', requireAuth, (req, res) => {
  const { changes } = db.prepare('DELETE FROM templates WHERE id = ? AND workspace_id = ? AND is_custom = 1')
    .run(req.params.id, req.auth!.workspaceId);
  if (!changes) return res.status(404).json({ error: '模板不存在' });
  res.json({ ok: true });
});

export default router;
