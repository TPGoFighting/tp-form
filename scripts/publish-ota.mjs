#!/usr/bin/env node
/**
 * Self-hosted Expo Updates (Protocol v1) publisher for TP Form Mobile.
 *
 * Examples:
 *   pnpm run ota:publish -- -m "修复按钮样式"
 *   pnpm run ota:publish -- --platform android --dry-run
 *   pnpm run ota:rollback -- -m "回滚至内置包"
 *   pnpm run ota:publish -- --native-only --native-version 1.0.2
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const MOBILE_DIR = path.join(REPO_ROOT, 'mobile');
const DEFAULT_REMOTE = process.env.OTA_REMOTE || 'tp:/var/www/tp-form/data/ota';
const DEFAULT_RELEASE_URL = 'https://github.com/TPGoFighting/tp-form/releases/latest';
const SAFE_SEGMENT = /^[a-zA-Z0-9._-]{1,64}$/;

const MIME_BY_EXT = {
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

function parseArgs(argv) {
  const opts = {
    platform: 'all',
    channel: 'production',
    runtimeVersion: '',
    message: '',
    remote: DEFAULT_REMOTE,
    localDir: '',
    nativeVersion: '',
    releaseUrl: DEFAULT_RELEASE_URL,
    rollback: false,
    nativeOnly: false,
    dryRun: false,
    keep: 5,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') continue;
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Missing value for ${arg}`);
      return v;
    };
    if (arg === '-m' || arg === '--message') opts.message = next();
    else if (arg === '-p' || arg === '--platform') opts.platform = next();
    else if (arg === '-c' || arg === '--channel') opts.channel = next();
    else if (arg === '-r' || arg === '--runtime') opts.runtimeVersion = next();
    else if (arg === '--remote') opts.remote = next();
    else if (arg === '--local-dir') opts.localDir = next();
    else if (arg === '--native-version') opts.nativeVersion = next();
    else if (arg === '--release-url') opts.releaseUrl = next();
    else if (arg === '--keep') opts.keep = Math.max(1, Number.parseInt(next(), 10) || 5);
    else if (arg === '--rollback') opts.rollback = true;
    else if (arg === '--native-only') opts.nativeOnly = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '-h' || arg === '--help') {
      console.log(
        [
          'Usage: node scripts/publish-ota.mjs [options]',
          '  -m, --message <text>         Release note saved in manifest metadata',
          '  -p, --platform <all|ios|android>  Target platform (default: all)',
          '  -c, --channel <name>         Update channel (default: production)',
          '  -r, --runtime <version>      Override app.json runtimeVersion',
          '  --remote <host:/dir>         SSH/rsync target (default: tp:/var/www/tp-form/data/ota)',
          '  --local-dir <dir>            Write directly to a local OTA root instead of SSH',
          '  --rollback                   Emit rollBackToEmbedded directive',
          '  --native-only                Only update release.json latestNativeVersion',
          '  --native-version <semver>    Native version written to release.json',
          '  --keep <n>                   Keep latest N OTA directories on remote (default: 5)',
          '  --dry-run                    Build and validate bundle locally without uploading',
        ].join('\n')
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  return opts;
}

function sha256Base64Url(buf) {
  return crypto.createHash('sha256').update(buf).digest('base64url');
}

function md5Hex(buf) {
  return crypto.createHash('md5').update(buf).digest('hex');
}

function mimeForExt(ext) {
  const norm = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  return MIME_BY_EXT[norm] || 'application/octet-stream';
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function splitRemote(remote) {
  const idx = remote.indexOf(':');
  if (idx <= 0) throw new Error(`Invalid --remote (expected host:/path): ${remote}`);
  return { host: remote.slice(0, idx), dir: remote.slice(idx + 1).replace(/\/+$/, '') };
}

function resolvePlatforms(raw) {
  if (raw === 'all') return ['android', 'ios'];
  if (raw === 'android' || raw === 'ios') return [raw];
  throw new Error(`Invalid --platform: ${raw} (expected all, ios, or android)`);
}

function readExpoConfig() {
  const appJson = JSON.parse(fs.readFileSync(path.join(MOBILE_DIR, 'app.json'), 'utf8'));
  const mobilePkg = JSON.parse(fs.readFileSync(path.join(MOBILE_DIR, 'package.json'), 'utf8'));
  const expo = appJson.expo;
  const appVersion = expo.version || mobilePkg.version;
  const runtimeVersion = typeof expo.runtimeVersion === 'string' ? expo.runtimeVersion : appVersion;
  const rawExpoRange = mobilePkg.dependencies?.expo || '54.0.0';
  const sdkMatch = /(\d+\.\d+\.\d+)/.exec(rawExpoRange);
  const sdkVersion = sdkMatch ? sdkMatch[1] : '54.0.0';
  return { expo: { ...expo, sdkVersion }, appVersion, runtimeVersion };
}

function syncReleaseJson(opts, releasePayload) {
  const tmpFile = path.join(os.tmpdir(), `tp-ota-release-${Date.now()}.json`);
  fs.writeFileSync(tmpFile, JSON.stringify(releasePayload, null, 2) + '\n');
  try {
    if (opts.localDir) {
      fs.mkdirSync(opts.localDir, { recursive: true });
      fs.copyFileSync(tmpFile, path.join(opts.localDir, 'release.json'));
      console.log(`Updated local ${path.join(opts.localDir, 'release.json')}`);
      return;
    }
    const { host, dir } = splitRemote(opts.remote);
    execFileSync('ssh', [host, `mkdir -p ${shellQuote(dir)}`], { stdio: 'inherit' });
    execFileSync('rsync', ['-az', tmpFile, `${host}:${dir}/release.json.next`], { stdio: 'inherit' });
    execFileSync(
      'ssh',
      [host, `mv -f ${shellQuote(`${dir}/release.json.next`)} ${shellQuote(`${dir}/release.json`)}`],
      { stdio: 'inherit' }
    );
    console.log(`Updated remote ${host}:${dir}/release.json (v${releasePayload.latestNativeVersion})`);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { expo, appVersion, runtimeVersion: cfgRuntime } = readExpoConfig();
  const runtimeVersion = opts.runtimeVersion || cfgRuntime;
  const channel = opts.channel;
  const platforms = resolvePlatforms(opts.platform);

  if (!SAFE_SEGMENT.test(channel) || !SAFE_SEGMENT.test(runtimeVersion)) {
    throw new Error(`Unsafe channel (${channel}) or runtimeVersion (${runtimeVersion})`);
  }

  const releasePayload = {
    latestNativeVersion: opts.nativeVersion || appVersion,
    minRuntimeVersion: runtimeVersion,
    releaseUrl: opts.releaseUrl,
  };

  if (opts.nativeOnly) {
    if (opts.dryRun) {
      console.log('[dry-run] release.json:', JSON.stringify(releasePayload, null, 2));
      return;
    }
    syncReleaseJson(opts, releasePayload);
    return;
  }

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-ota-publish-'));
  const exportDir = path.join(workDir, 'export');
  const stageDir = path.join(workDir, 'stage');
  const targetSubdir = path.join(channel, runtimeVersion);
  const stageChannelDir = path.join(stageDir, targetSubdir);
  fs.mkdirSync(stageChannelDir, { recursive: true });

  try {
    const pointers = [];

    if (opts.rollback) {
      const commitTime = new Date().toISOString();
      for (const platform of platforms) {
        const record = {
          kind: 'rollback',
          commitTime,
          runtimeVersion,
          channel,
          platform,
          message: opts.message || undefined,
        };
        const fileName = `latest-${platform}.json`;
        fs.writeFileSync(path.join(stageChannelDir, `${fileName}.next`), JSON.stringify(record, null, 2) + '\n');
        pointers.push({ platform, fileName, summary: `rollback @ ${commitTime}` });
      }
    } else {
      const exportArgs = ['exec', 'expo', 'export', '--output-dir', exportDir];
      for (const p of platforms) exportArgs.push('--platform', p);
      console.log(`Exporting Expo bundle (${platforms.join(', ')}) for runtime ${runtimeVersion}...`);
      execFileSync('pnpm', exportArgs, {
        cwd: MOBILE_DIR,
        env: { ...process.env, CI: '1' },
        stdio: 'inherit',
      });

      const metaPath = path.join(exportDir, 'metadata.json');
      if (!fs.existsSync(metaPath)) {
        throw new Error(`Missing ${metaPath} after expo export`);
      }
      const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const createdAt = new Date().toISOString();

      for (const platform of platforms) {
        const platMeta = metadata.fileMetadata?.[platform];
        if (!platMeta?.bundle) {
          throw new Error(`Missing fileMetadata.${platform}.bundle in metadata.json`);
        }

        const updateId = crypto.randomUUID().toLowerCase();
        const updateDir = path.join(stageChannelDir, updateId);
        fs.mkdirSync(path.join(updateDir, 'bundles'), { recursive: true });
        fs.mkdirSync(path.join(updateDir, 'assets'), { recursive: true });

        const bundleSrc = path.join(exportDir, platMeta.bundle);
        const bundleBuf = fs.readFileSync(bundleSrc);
        const bundleExt = path.extname(platMeta.bundle) || '.hbc';
        const bundleRel = `bundles/entry${bundleExt}`;
        fs.writeFileSync(path.join(updateDir, bundleRel), bundleBuf);

        const launchAsset = {
          hash: sha256Base64Url(bundleBuf),
          key: md5Hex(bundleBuf),
          fileExtension: '.bundle',
          contentType: 'application/javascript',
          relPath: bundleRel,
        };

        const seen = new Set();
        const assets = [];
        for (const item of platMeta.assets || []) {
          const src = path.join(exportDir, item.path);
          if (!fs.existsSync(src)) continue;
          const buf = fs.readFileSync(src);
          const ext = String(item.ext || path.extname(src).slice(1) || 'bin').toLowerCase().replace(/^\./, '');
          const key = md5Hex(buf);
          const dedupeKey = `${key}.${ext}`;
          if (seen.has(dedupeKey)) continue;
          seen.add(dedupeKey);
          const relPath = `assets/${key}.${ext}`;
          fs.writeFileSync(path.join(updateDir, relPath), buf);
          assets.push({
            hash: sha256Base64Url(buf),
            key,
            fileExtension: `.${ext}`,
            contentType: mimeForExt(ext),
            relPath,
          });
        }

        const record = {
          kind: 'update',
          id: updateId,
          createdAt,
          runtimeVersion,
          channel,
          platform,
          appVersion,
          message: opts.message || undefined,
          launchAsset,
          assets,
          expoClient: expo,
        };
        const fileName = `latest-${platform}.json`;
        fs.writeFileSync(path.join(stageChannelDir, `${fileName}.next`), JSON.stringify(record, null, 2) + '\n');
        const mb = (bundleBuf.length / 1024 / 1024).toFixed(2);
        pointers.push({
          platform,
          fileName,
          updateId,
          summary: `${updateId.slice(0, 8)} (${mb} MB bundle, ${assets.length} assets)`,
        });
      }
    }

    if (opts.dryRun) {
      console.log(`[dry-run] Validated OTA payload for ${channel}/${runtimeVersion}:`);
      for (const p of pointers) console.log(`  - ${p.platform}: ${p.summary}`);
      return;
    }

    if (opts.localDir) {
      const destChannelDir = path.join(opts.localDir, targetSubdir);
      fs.mkdirSync(destChannelDir, { recursive: true });
      fs.cpSync(stageChannelDir, destChannelDir, { recursive: true });
      for (const p of pointers) {
        fs.renameSync(path.join(destChannelDir, `${p.fileName}.next`), path.join(destChannelDir, p.fileName));
      }
      if (!fs.existsSync(path.join(opts.localDir, 'release.json')) || opts.nativeVersion) {
        syncReleaseJson(opts, releasePayload);
      }
      console.log(`Published local OTA to ${destChannelDir}:`);
      for (const p of pointers) console.log(`  - ${p.platform}: ${p.summary}`);
      return;
    }

    const { host, dir } = splitRemote(opts.remote);
    const remoteChannelDir = `${dir}/${channel}/${runtimeVersion}`;
    execFileSync('ssh', [host, `mkdir -p ${shellQuote(remoteChannelDir)}`], { stdio: 'inherit' });

    // 1. Upload immutable update directories first (never point manifests at partial uploads)
    execFileSync('rsync', ['-az', '--exclude=*.json.next', `${stageChannelDir}/`, `${host}:${remoteChannelDir}/`], {
      stdio: 'inherit',
    });

    // 2. Upload staged pointer files and atomically swap
    const swapCmds = [];
    for (const p of pointers) {
      execFileSync(
        'rsync',
        ['-az', path.join(stageChannelDir, `${p.fileName}.next`), `${host}:${remoteChannelDir}/${p.fileName}.next`],
        { stdio: 'inherit' }
      );
      swapCmds.push(
        `mv -f ${shellQuote(`${remoteChannelDir}/${p.fileName}.next`)} ${shellQuote(`${remoteChannelDir}/${p.fileName}`)}`
      );
    }

    // 3. Keep only latest N update dirs (preserving active pointer IDs)
    const activeIds = pointers.map((p) => p.updateId).filter(Boolean);
    const pruneScript = [
      `cd ${shellQuote(remoteChannelDir)}`,
      ...swapCmds,
      `ACTIVE=$(node -e 'const fs=require("fs"); const ids=new Set(${JSON.stringify(activeIds)}); for (const f of ["latest-android.json","latest-ios.json"]) { try { const j=JSON.parse(fs.readFileSync(f,"utf8")); if (j.id) ids.add(j.id); } catch {} } console.log([...ids].join("\\n"));')`,
      `ls -1dt */ 2>/dev/null | sed 's:/$::' | tail -n +${opts.keep + 1} | while read d; do echo "$ACTIVE" | grep -Fxq "$d" || rm -rf -- "$d"; done`,
    ].join(' && ');
    execFileSync('ssh', [host, pruneScript], { stdio: 'inherit' });

    // Initialize release.json if missing or explicitly updated
    const hasRelease = execFileSync(
      'ssh',
      [host, `test -f ${shellQuote(`${dir}/release.json`)} && echo yes || echo no`],
      { encoding: 'utf8' }
    ).trim();
    if (hasRelease !== 'yes' || opts.nativeVersion) {
      syncReleaseJson(opts, releasePayload);
    }

    console.log(`Published live OTA to ${host}:${remoteChannelDir}:`);
    for (const p of pointers) console.log(`  - ${p.platform}: ${p.summary}`);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main();
