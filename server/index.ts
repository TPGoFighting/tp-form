import './env.ts';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePublicOrigin } from './http.ts';
import { startOutboxWorker } from './outbox.ts';
import aiRouter from './routes/ai.ts';
import analyticsRouter from './routes/analytics.ts';
import authRouter from './routes/auth.ts';
import formsRouter from './routes/forms.ts';
import otaRouter from './routes/ota.ts';
import shareRouter, {
  injectShareMetaHtml,
  loadFormSchemaById,
  resolveHomeShareMeta,
} from './routes/share.ts';
import submissionsRouter from './routes/submissions.ts';
import templatesRouter from './routes/templates.ts';
import uploadsRouter from './routes/uploads.ts';
import webhooksAndFeedbackRouter from './routes/webhooksAndFeedback.ts';
import { resolveFormShareMeta } from '../src/shared/shareMeta.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.set('trust proxy', 1);
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) || origin.startsWith('exp://'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Auth-Mode, X-File-Name, X-Form-Password, If-Unmodified-Since-Version'
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});
// Must mount before express.json() so express.raw({ type: '*/*' }) receives unparsed binary bodies.
app.use(uploadsRouter);
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use(shareRouter);
app.use('/api', authRouter);
app.use('/api', formsRouter);
app.use('/api', templatesRouter);
app.use('/api', submissionsRouter);
app.use('/api', webhooksAndFeedbackRouter);
app.use('/api', analyticsRouter);
app.use('/api', aiRouter);
app.use('/api', otaRouter);

// Production static serving & SSR share-meta injection for social/WeChat crawlers
const distDir = path.resolve(__dirname, '../dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
  const indexHtmlPath = path.join(distDir, 'index.html');
  const readIndexHtml = () => fs.readFileSync(indexHtmlPath, 'utf8');

  const sendShareHtml = (req: express.Request, res: express.Response, meta: ReturnType<typeof resolveHomeShareMeta>) => {
    const html = readIndexHtml();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Vary', 'User-Agent');
    res.send(injectShareMetaHtml(html, meta, { userAgent: req.get('user-agent') }));
  };

  app.get('/f/:id', (req, res) => {
    const origin = resolvePublicOrigin(req);
    const schema = loadFormSchemaById(String(req.params.id || ''));
    const meta = schema ? resolveFormShareMeta(schema, origin) : resolveHomeShareMeta(origin);
    sendShareHtml(req, res, meta);
  });

  app.get('/', (req, res) => {
    const origin = resolvePublicOrigin(req);
    sendShareHtml(req, res, resolveHomeShareMeta(origin));
  });

  app.use(
    '/brand/share',
    express.static(path.join(distDir, 'brand/share'), {
      maxAge: '1d',
      setHeaders: (res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    })
  );
  app.use(express.static(distDir, { index: false }));
  app.get('/{*splat}', (req, res) => {
    const origin = resolvePublicOrigin(req);
    sendShareHtml(req, res, resolveHomeShareMeta(origin));
  });
}

startOutboxWorker();

app.listen(PORT, () => {
  console.log(`FormCraft server running on http://localhost:${PORT}`);
});
