#!/usr/bin/env node
/**
 * Sync canonical shared TypeScript modules (src/shared -> mobile/src/shared)
 * and WeChat share images (public/brand/share -> mobile/assets/share).
 * Source of truth: src/shared/ and public/brand/share/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export const SHARED_MOBILE_MODULES = [
  'brandCopy.ts',
  'crypto.ts',
  'logicEngine.ts',
  'piping.ts',
  'schema.ts',
  'shareMeta.ts',
  'submissionAnalytics.ts',
  'templates.ts',
];

export const SHARE_ASSET_PATTERN = /^(?:sq|og)-.*\.jpg$/i;

function isMain() {
  return process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMain()) {
  const checkOnly = process.argv.includes('--check');
  const srcShared = path.join(ROOT, 'src/shared');
  const mobShared = path.join(ROOT, 'mobile/src/shared');
  const diffs = [];

  for (const name of SHARED_MOBILE_MODULES) {
    const src = path.join(srcShared, name);
    const dst = path.join(mobShared, name);
    const srcBuf = fs.readFileSync(src);
    const dstBuf = fs.existsSync(dst) ? fs.readFileSync(dst) : null;
    if (!dstBuf || !srcBuf.equals(dstBuf)) {
      if (checkOnly) {
        diffs.push(`mobile/src/shared/${name} differs from src/shared/${name}`);
      } else {
        fs.mkdirSync(mobShared, { recursive: true });
        fs.writeFileSync(dst, srcBuf);
        console.log(`SYNCED mobile/src/shared/${name}`);
      }
    }
  }

  // Remove stale/unlisted files in mobile/src/shared (e.g. dead aiPatch.ts)
  if (fs.existsSync(mobShared)) {
    const allowed = new Set(SHARED_MOBILE_MODULES);
    for (const name of fs.readdirSync(mobShared)) {
      if (!name.endsWith('.ts') || allowed.has(name)) continue;
      const fp = path.join(mobShared, name);
      if (checkOnly) {
        diffs.push(`unexpected file mobile/src/shared/${name} (not in SHARED_MOBILE_MODULES)`);
      } else {
        fs.rmSync(fp);
        console.log(`REMOVED stale mobile/src/shared/${name}`);
      }
    }
  }

  const pubShare = path.join(ROOT, 'public/brand/share');
  const mobShare = path.join(ROOT, 'mobile/assets/share');
  if (fs.existsSync(pubShare)) {
    for (const name of fs.readdirSync(pubShare).sort()) {
      if (!SHARE_ASSET_PATTERN.test(name)) continue;
      const srcBuf = fs.readFileSync(path.join(pubShare, name));
      const dst = path.join(mobShare, name);
      const dstBuf = fs.existsSync(dst) ? fs.readFileSync(dst) : null;
      if (!dstBuf || !srcBuf.equals(dstBuf)) {
        if (checkOnly) {
          diffs.push(`mobile/assets/share/${name} differs from public/brand/share/${name}`);
        } else {
          fs.mkdirSync(mobShare, { recursive: true });
          fs.writeFileSync(dst, srcBuf);
          console.log(`SYNCED mobile/assets/share/${name}`);
        }
      }
    }
  }

  if (diffs.length) {
    for (const d of diffs) console.error(`DRIFT: ${d}`);
    console.error('Run `pnpm run sync:shared` to synchronize.');
    process.exit(1);
  }
  console.log(checkOnly ? 'SHARED_SYNC_OK' : 'SYNC_COMPLETE');
}
