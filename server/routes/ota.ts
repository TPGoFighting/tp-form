import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePublicOrigin } from './share.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_RELEASE_URL = 'https://github.com/TPGoFighting/tp-form/releases/latest';
const DEFAULT_NATIVE_VERSION = '1.0.2';
const SAFE_SEGMENT = /^[a-zA-Z0-9._-]{1,64}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type OtaPlatform = 'ios' | 'android';

export interface StoredOtaAsset {
  hash: string; // RFC 4648 base64url unpadded SHA-256
  key: string; // Hex MD5 (matches Metro/RN asset hash, safe filename without slashes)
  fileExtension: string; // Leading dot, e.g. ".png", ".bundle"
  contentType: string;
  relPath: string; // Relative path under update directory
}

export interface StoredOtaRecord {
  kind?: 'update';
  id: string; // UUID v4 lowercase
  createdAt: string; // ISO-8601 UTC with .SSSZ
  runtimeVersion: string;
  channel: string;
  platform: OtaPlatform;
  appVersion: string;
  message?: string;
  launchAsset: StoredOtaAsset;
  assets: StoredOtaAsset[];
  expoClient?: Record<string, unknown>;
}

export interface StoredOtaRollback {
  kind: 'rollback';
  commitTime: string; // ISO-8601 UTC with .SSSZ
  runtimeVersion: string;
  channel: string;
  platform: OtaPlatform;
  message?: string;
}

export type StoredOtaPointer = StoredOtaRecord | StoredOtaRollback;

export interface OtaReleaseInfo {
  latestNativeVersion: string;
  minRuntimeVersion?: string;
  releaseUrl: string;
  notes?: string;
}

const MIME_BY_EXT: Record<string, string> = {
  '.bundle': 'application/javascript',
  '.hbc': 'application/javascript',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
};

export function mimeForExtension(ext: string): string {
  const normalized = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  return MIME_BY_EXT[normalized] ?? 'application/octet-stream';
}

export function getOtaRootDir(): string {
  return process.env.OTA_DIR
    ? path.resolve(process.env.OTA_DIR)
    : path.resolve(__dirname, '../../data/ota');
}

export function isSafeSegment(value: string): boolean {
  return SAFE_SEGMENT.test(value) && value !== '.' && value !== '..' && !value.includes('..');
}

export function normalizePlatform(raw: unknown): OtaPlatform | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return v === 'ios' || v === 'android' ? v : null;
}

export function parseFailedUpdateIds(rawHeader: string | undefined): Set<string> {
  const result = new Set<string>();
  if (!rawHeader) return result;
  for (const match of rawHeader.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi)) {
    result.add(match[0].toLowerCase());
  }
  return result;
}

export function readPointer(
  rootDir: string,
  channel: string,
  runtimeVersion: string,
  platform: OtaPlatform
): StoredOtaPointer | null {
  if (!isSafeSegment(channel) || !isSafeSegment(runtimeVersion)) return null;
  const pointerPath = path.join(rootDir, channel, runtimeVersion, `latest-${platform}.json`);
  if (!fs.existsSync(pointerPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(pointerPath, 'utf8')) as StoredOtaPointer;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.kind === 'rollback') {
      return typeof parsed.commitTime === 'string' ? parsed : null;
    }
    if (
      typeof parsed.id === 'string' &&
      UUID_PATTERN.test(parsed.id) &&
      typeof parsed.createdAt === 'string' &&
      parsed.launchAsset?.relPath
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function readReleaseInfo(rootDir: string): OtaReleaseInfo {
  const releasePath = path.join(rootDir, 'release.json');
  if (fs.existsSync(releasePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(releasePath, 'utf8')) as Partial<OtaReleaseInfo>;
      return {
        latestNativeVersion:
          typeof parsed.latestNativeVersion === 'string' && parsed.latestNativeVersion.trim()
            ? parsed.latestNativeVersion.trim()
            : DEFAULT_NATIVE_VERSION,
        minRuntimeVersion:
          typeof parsed.minRuntimeVersion === 'string' ? parsed.minRuntimeVersion.trim() : undefined,
        releaseUrl:
          typeof parsed.releaseUrl === 'string' && /^https?:\/\//i.test(parsed.releaseUrl)
            ? parsed.releaseUrl
            : DEFAULT_RELEASE_URL,
        notes: typeof parsed.notes === 'string' ? parsed.notes : undefined,
      };
    } catch {
      // Fall back to defaults below if release.json is malformed.
    }
  }
  return {
    latestNativeVersion: DEFAULT_NATIVE_VERSION,
    releaseUrl: DEFAULT_RELEASE_URL,
  };
}

function buildAssetUrl(
  origin: string,
  channel: string,
  runtimeVersion: string,
  updateId: string,
  relPath: string
): string {
  const encodedRel = relPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${origin}/api/ota/assets/${encodeURIComponent(channel)}/${encodeURIComponent(runtimeVersion)}/${encodeURIComponent(updateId)}/${encodedRel}`;
}

export function buildExpoManifest(record: StoredOtaRecord, origin: string) {
  const toManifestAsset = (asset: StoredOtaAsset) => ({
    hash: asset.hash,
    key: asset.key,
    fileExtension: asset.fileExtension.startsWith('.') ? asset.fileExtension : `.${asset.fileExtension}`,
    contentType: asset.contentType || mimeForExtension(asset.fileExtension),
    url: buildAssetUrl(origin, record.channel, record.runtimeVersion, record.id, asset.relPath),
  });

  const metadata: Record<string, string> = {
    channel: record.channel,
    appVersion: record.appVersion,
  };
  if (record.message) metadata.message = record.message;

  const extra: Record<string, unknown> = {
    scopeKey: `${origin}/api/ota/manifest`,
  };
  if (record.expoClient) {
    extra.expoClient = record.expoClient;
  }

  return {
    id: record.id.toLowerCase(),
    createdAt: record.createdAt,
    runtimeVersion: record.runtimeVersion,
    launchAsset: toManifestAsset(record.launchAsset),
    assets: record.assets.map(toManifestAsset),
    metadata,
    extra,
  };
}

export function buildMultipartMixed(
  parts: Array<{ name: string; contentType: string; body: string; extraHeaders?: Record<string, string> }>,
  boundary = `tp-ota-${crypto.randomBytes(12).toString('hex')}`
): { contentType: string; body: string } {
  const chunks: string[] = [];
  for (const part of parts) {
    const headerLines = [
      `--${boundary}`,
      `content-disposition: inline; name="${part.name}"`,
      `content-type: ${part.contentType}`,
    ];
    if (part.extraHeaders) {
      for (const [k, v] of Object.entries(part.extraHeaders)) {
        headerLines.push(`${k}: ${v}`);
      }
    }
    chunks.push(`${headerLines.join('\r\n')}\r\n\r\n${part.body}\r\n`);
  }
  chunks.push(`--${boundary}--\r\n`);
  return {
    contentType: `multipart/mixed; boundary=${boundary}`,
    body: chunks.join(''),
  };
}

function setCommonProtocolHeaders(res: Response, protocolVersion: number) {
  res.setHeader('expo-protocol-version', String(protocolVersion));
  res.setHeader('expo-sfv-version', '0');
  res.setHeader('expo-manifest-filters', '');
  res.setHeader('expo-server-defined-headers', '');
  res.setHeader('cache-control', 'private, max-age=0');
  res.setHeader('vary', 'expo-platform, expo-runtime-version, expo-channel-name, expo-protocol-version');
}

function sendDirective(res: Response, protocolVersion: number, directive: Record<string, unknown>) {
  if (protocolVersion < 1) {
    res.status(404).json({ error: 'No update available' });
    return;
  }
  const mp = buildMultipartMixed([
    {
      name: 'directive',
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify(directive),
    },
  ]);
  setCommonProtocolHeaders(res, protocolVersion);
  res.setHeader('content-type', mp.contentType);
  res.status(200).send(Buffer.from(mp.body, 'utf8'));
}

export function createOtaRouter(rootDirOverride?: string): Router {
  const router = Router();
  const resolveRoot = () => (rootDirOverride ? path.resolve(rootDirOverride) : getOtaRootDir());

  router.get('/ota/manifest', (req: Request, res: Response) => {
    const rawProto = req.get('expo-protocol-version') ?? '1';
    const protocolVersion = Number(rawProto);
    if (!Number.isInteger(protocolVersion) || (protocolVersion !== 0 && protocolVersion !== 1)) {
      res.status(406).json({ error: `Unsupported expo-protocol-version: ${rawProto}` });
      return;
    }

    const platform = normalizePlatform(req.get('expo-platform') ?? req.query.platform);
    if (!platform) {
      res.status(400).json({ error: 'Missing or invalid expo-platform (expected ios or android)' });
      return;
    }

    const runtimeVersion = String(req.get('expo-runtime-version') ?? req.query['runtime-version'] ?? '').trim();
    if (!runtimeVersion || !isSafeSegment(runtimeVersion)) {
      res.status(400).json({ error: 'Missing or invalid expo-runtime-version' });
      return;
    }

    const channel = String(req.get('expo-channel-name') ?? req.query.channel ?? 'production').trim() || 'production';
    if (!isSafeSegment(channel)) {
      res.status(400).json({ error: 'Invalid expo-channel-name' });
      return;
    }

    const currentUpdateId = (req.get('expo-current-update-id') ?? '').trim().toLowerCase();
    const embeddedUpdateId = (req.get('expo-embedded-update-id') ?? '').trim().toLowerCase();
    const failedUpdateIds = parseFailedUpdateIds(req.get('expo-recent-failed-update-ids'));

    const rootDir = resolveRoot();
    const pointer = readPointer(rootDir, channel, runtimeVersion, platform);
    if (!pointer) {
      sendDirective(res, protocolVersion, { type: 'noUpdateAvailable' });
      return;
    }

    if (pointer.kind === 'rollback') {
      if (currentUpdateId && embeddedUpdateId && currentUpdateId === embeddedUpdateId) {
        sendDirective(res, protocolVersion, { type: 'noUpdateAvailable' });
        return;
      }
      sendDirective(res, protocolVersion, {
        type: 'rollBackToEmbedded',
        parameters: { commitTime: pointer.commitTime },
      });
      return;
    }

    const targetId = pointer.id.toLowerCase();
    if (targetId === currentUpdateId || failedUpdateIds.has(targetId)) {
      sendDirective(res, protocolVersion, { type: 'noUpdateAvailable' });
      return;
    }

    // Verify launch asset exists on disk before advertising the update
    const updateDir = path.resolve(rootDir, channel, runtimeVersion, pointer.id);
    const launchFile = path.resolve(updateDir, pointer.launchAsset.relPath);
    if (!launchFile.startsWith(updateDir + path.sep) || !fs.existsSync(launchFile)) {
      sendDirective(res, protocolVersion, { type: 'noUpdateAvailable' });
      return;
    }

    const origin = resolvePublicOrigin(req);
    const manifest = buildExpoManifest(pointer, origin);
    const manifestJson = JSON.stringify(manifest);

    setCommonProtocolHeaders(res, protocolVersion);
    if (protocolVersion === 0 && !String(req.get('accept') ?? '').includes('multipart/mixed')) {
      res.setHeader('content-type', 'application/expo+json; charset=utf-8');
      res.status(200).send(manifestJson);
      return;
    }

    const mp = buildMultipartMixed([
      {
        name: 'manifest',
        contentType: 'application/json; charset=utf-8',
        body: manifestJson,
      },
      {
        name: 'extensions',
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify({ assetRequestHeaders: {} }),
      },
    ]);
    res.setHeader('content-type', mp.contentType);
    res.status(200).send(Buffer.from(mp.body, 'utf8'));
  });

  router.get('/ota/assets/:channel/:runtimeVersion/:updateId/{*assetPath}', (req: Request, res: Response) => {
    const channel = String(req.params.channel ?? '');
    const runtimeVersion = String(req.params.runtimeVersion ?? '');
    const updateId = String(req.params.updateId ?? '');
    const rawAssetPath = req.params.assetPath;
    const relPath = Array.isArray(rawAssetPath) ? rawAssetPath.join('/') : String(rawAssetPath ?? '');

    if (!isSafeSegment(channel) || !isSafeSegment(runtimeVersion) || !UUID_PATTERN.test(updateId) || !relPath) {
      res.status(400).json({ error: 'Invalid asset path' });
      return;
    }

    const updateDir = path.resolve(resolveRoot(), channel, runtimeVersion, updateId);
    const filePath = path.resolve(updateDir, relPath);
    if (!filePath.startsWith(updateDir + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }

    const ext = path.extname(filePath);
    res.setHeader('content-type', mimeForExtension(ext || '.bin'));
    res.setHeader('content-length', String(stat.size));
    res.setHeader('cache-control', 'public, max-age=31536000, immutable');
    fs.createReadStream(filePath).pipe(res);
  });

  router.get('/ota/status', (req: Request, res: Response) => {
    const rootDir = resolveRoot();
    const channel = String(req.query.channel ?? 'production').trim() || 'production';
    const runtimeVersion = String(req.query.runtimeVersion ?? DEFAULT_NATIVE_VERSION).trim();
    const platform = normalizePlatform(req.query.platform);
    const release = readReleaseInfo(rootDir);

    const summarize = (p: OtaPlatform) => {
      const ptr = readPointer(rootDir, channel, runtimeVersion, p);
      if (!ptr) return null;
      if (ptr.kind === 'rollback') {
        return { kind: 'rollback', commitTime: ptr.commitTime, message: ptr.message ?? null };
      }
      return {
        kind: 'update',
        id: ptr.id,
        shortId: ptr.id.slice(0, 8),
        createdAt: ptr.createdAt,
        appVersion: ptr.appVersion,
        message: ptr.message ?? null,
        assetCount: ptr.assets.length,
      };
    };

    res.setHeader('cache-control', 'no-cache');
    res.json({
      channel,
      runtimeVersion,
      platform: platform ?? 'all',
      latestUpdate: platform
        ? summarize(platform)
        : { ios: summarize('ios'), android: summarize('android') },
      latestNativeVersion: release.latestNativeVersion,
      minRuntimeVersion: release.minRuntimeVersion ?? null,
      releaseUrl: release.releaseUrl,
      notes: release.notes ?? null,
    });
  });

  return router;
}

export default createOtaRouter();
