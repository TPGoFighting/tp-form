import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createOtaRouter, type StoredOtaRecord } from '../../../server/routes/ota.ts';

function parseMultipart(contentType: string, body: string): Record<string, { headers: Record<string, string>; body: string }> {
  const match = /boundary=([^;\s]+)/i.exec(contentType);
  if (!match) throw new Error(`Missing boundary in ${contentType}`);
  const boundary = match[1];
  const rawParts = body.split(`--${boundary}`).slice(1, -1);
  const out: Record<string, { headers: Record<string, string>; body: string }> = {};
  for (const raw of rawParts) {
    const trimmed = raw.replace(/^\r\n/, '').replace(/\r\n$/, '');
    const sep = trimmed.indexOf('\r\n\r\n');
    const head = trimmed.slice(0, sep);
    const content = trimmed.slice(sep + 4);
    const headers: Record<string, string> = {};
    for (const line of head.split('\r\n')) {
      const idx = line.indexOf(':');
      if (idx > 0) headers[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
    }
    const cd = headers['content-disposition'] ?? '';
    const nameMatch = /name="([^"]+)"/.exec(cd);
    if (nameMatch) out[nameMatch[1]] = { headers, body: content };
  }
  return out;
}

describe('Self-hosted Expo Updates Protocol v1 (/api/ota)', () => {
  let tmpDir: string;
  let server: http.Server;
  let baseUrl: string;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-ota-test-'));
    const app = express();
    app.use('/api', createOtaRouter(tmpDir));
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function writeUpdate(platform: 'android' | 'ios', overrides: Partial<StoredOtaRecord> = {}) {
    const id = overrides.id ?? '11111111-2222-4333-8444-555555555555';
    const channel = overrides.channel ?? 'production';
    const runtimeVersion = overrides.runtimeVersion ?? '1.0.2';
    const updateDir = path.join(tmpDir, channel, runtimeVersion, id);
    fs.mkdirSync(path.join(updateDir, 'bundles'), { recursive: true });
    fs.mkdirSync(path.join(updateDir, 'assets'), { recursive: true });

    const bundleBuf = Buffer.from('hermes-mock-bundle-v1');
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    fs.writeFileSync(path.join(updateDir, 'bundles', `${platform}.hbc`), bundleBuf);
    fs.writeFileSync(path.join(updateDir, 'assets', 'icon.png'), pngBuf);

    const record: StoredOtaRecord = {
      kind: 'update',
      id,
      createdAt: '2026-12-06T13:30:00.000Z',
      runtimeVersion,
      channel,
      platform,
      appVersion: '1.0.2',
      message: 'fix: button polish',
      launchAsset: {
        hash: crypto.createHash('sha256').update(bundleBuf).digest('base64url'),
        key: crypto.createHash('md5').update(bundleBuf).digest('hex'),
        fileExtension: '.bundle',
        contentType: 'application/javascript',
        relPath: `bundles/${platform}.hbc`,
      },
      assets: [
        {
          hash: crypto.createHash('sha256').update(pngBuf).digest('base64url'),
          key: crypto.createHash('md5').update(pngBuf).digest('hex'),
          fileExtension: '.png',
          contentType: 'image/png',
          relPath: 'assets/icon.png',
        },
      ],
      expoClient: { name: 'TP Form', slug: 'tp-form', sdkVersion: '54.0.0' },
      ...overrides,
    };

    fs.writeFileSync(
      path.join(tmpDir, channel, runtimeVersion, `latest-${platform}.json`),
      JSON.stringify(record)
    );
    return { record, bundleBuf, pngBuf };
  }

  it('returns noUpdateAvailable multipart directive when no OTA is published', async () => {
    const res = await fetch(`${baseUrl}/api/ota/manifest`, {
      headers: {
        'expo-protocol-version': '1',
        'expo-platform': 'android',
        'expo-runtime-version': '1.0.2',
        'expo-channel-name': 'production',
      },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('expo-protocol-version')).toBe('1');
    expect(res.headers.get('expo-sfv-version')).toBe('0');
    const parts = parseMultipart(res.headers.get('content-type') ?? '', await res.text());
    expect(JSON.parse(parts.directive.body)).toEqual({ type: 'noUpdateAvailable' });
  });

  it('rejects unsupported protocol version with 406 and invalid platform with 400', async () => {
    const badProto = await fetch(`${baseUrl}/api/ota/manifest`, {
      headers: { 'expo-protocol-version': '2', 'expo-platform': 'ios', 'expo-runtime-version': '1.0.2' },
    });
    expect(badProto.status).toBe(406);

    const badPlat = await fetch(`${baseUrl}/api/ota/manifest`, {
      headers: { 'expo-protocol-version': '1', 'expo-platform': 'web', 'expo-runtime-version': '1.0.2' },
    });
    expect(badPlat.status).toBe(400);
  });

  it('serves a valid multipart manifest + extensions and streams verified SHA-256 assets', async () => {
    const { record, bundleBuf, pngBuf } = writeUpdate('android');
    const res = await fetch(`${baseUrl}/api/ota/manifest`, {
      headers: {
        'expo-protocol-version': '1',
        'expo-platform': 'android',
        'expo-runtime-version': '1.0.2',
        'expo-channel-name': 'production',
      },
    });
    expect(res.status).toBe(200);
    const parts = parseMultipart(res.headers.get('content-type') ?? '', await res.text());
    expect(parts.manifest).toBeDefined();
    expect(parts.extensions).toBeDefined();

    const manifest = JSON.parse(parts.manifest.body);
    expect(manifest.id).toBe(record.id);
    expect(manifest.runtimeVersion).toBe('1.0.2');
    expect(manifest.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(manifest.launchAsset.hash).toBe(crypto.createHash('sha256').update(bundleBuf).digest('base64url'));
    expect(manifest.launchAsset.hash).not.toMatch(/[+/=]/);
    expect(manifest.assets[0].fileExtension).toBe('.png');
    expect(manifest.extra.scopeKey).toBe(`${baseUrl}/api/ota/manifest`);

    // Download launchAsset and verify bytes + immutable cache header
    const bundleRes = await fetch(manifest.launchAsset.url);
    expect(bundleRes.status).toBe(200);
    expect(bundleRes.headers.get('cache-control')).toContain('immutable');
    const downloaded = Buffer.from(await bundleRes.arrayBuffer());
    expect(downloaded.equals(bundleBuf)).toBe(true);

    // Download image asset and verify MIME type
    const imgRes = await fetch(manifest.assets[0].url);
    expect(imgRes.status).toBe(200);
    expect(imgRes.headers.get('content-type')).toBe('image/png');
    expect(Buffer.from(await imgRes.arrayBuffer()).equals(pngBuf)).toBe(true);
  });

  it('returns noUpdateAvailable when device already runs latest or failed that update ID', async () => {
    const { record } = writeUpdate('ios');
    const cases: Array<Record<string, string>> = [
      { 'expo-current-update-id': record.id },
      { 'expo-recent-failed-update-ids': `"${record.id}"` },
    ];
    for (const extra of cases) {
      const res = await fetch(`${baseUrl}/api/ota/manifest`, {
        headers: {
          'expo-protocol-version': '1',
          'expo-platform': 'ios',
          'expo-runtime-version': '1.0.2',
          ...extra,
        },
      });
      const parts = parseMultipart(res.headers.get('content-type') ?? '', await res.text());
      expect(JSON.parse(parts.directive.body)).toEqual({ type: 'noUpdateAvailable' });
    }
  });

  it('serves rollBackToEmbedded directive unless already on embedded update', async () => {
    const dir = path.join(tmpDir, 'production', '1.0.2');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'latest-android.json'),
      JSON.stringify({
        kind: 'rollback',
        commitTime: '2026-12-06T14:00:00.000Z',
        runtimeVersion: '1.0.2',
        channel: 'production',
        platform: 'android',
      })
    );

    const res1 = await fetch(`${baseUrl}/api/ota/manifest`, {
      headers: {
        'expo-protocol-version': '1',
        'expo-platform': 'android',
        'expo-runtime-version': '1.0.2',
        'expo-current-update-id': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'expo-embedded-update-id': 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      },
    });
    const parts1 = parseMultipart(res1.headers.get('content-type') ?? '', await res1.text());
    expect(JSON.parse(parts1.directive.body)).toEqual({
      type: 'rollBackToEmbedded',
      parameters: { commitTime: '2026-12-06T14:00:00.000Z' },
    });

    const res2 = await fetch(`${baseUrl}/api/ota/manifest`, {
      headers: {
        'expo-protocol-version': '1',
        'expo-platform': 'android',
        'expo-runtime-version': '1.0.2',
        'expo-current-update-id': 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        'expo-embedded-update-id': 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      },
    });
    const parts2 = parseMultipart(res2.headers.get('content-type') ?? '', await res2.text());
    expect(JSON.parse(parts2.directive.body)).toEqual({ type: 'noUpdateAvailable' });
  });

  it('blocks path traversal on /api/ota/assets and exposes compact /api/ota/status', async () => {
    const { record } = writeUpdate('android');
    fs.writeFileSync(path.join(tmpDir, 'secret.txt'), 'nope');
    const trav = await fetch(
      `${baseUrl}/api/ota/assets/production/1.0.2/${record.id}/..%2F..%2F..%2Fsecret.txt`
    );
    expect([400, 404]).toContain(trav.status);

    const stRes = await fetch(`${baseUrl}/api/ota/status?platform=android&runtimeVersion=1.0.2`);
    expect(stRes.status).toBe(200);
    const st = await stRes.json();
    expect(st.latestUpdate.id).toBe(record.id);
    expect(st.latestUpdate.shortId).toBe(record.id.slice(0, 8));
    expect(st.releaseUrl).toContain('TPGoFighting/tp-form');
  });
});
