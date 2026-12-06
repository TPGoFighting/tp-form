#!/usr/bin/env node
/**
 * Fast static preflight gate for TP Form (Web + Server + Expo Mobile + CI).
 * Prevents recurring defects documented in docs/POSTMORTEM_2026-12-06.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WECHAT_SQ_LIMIT_BYTES = 32 * 1024;

const failures = [];
const checks = [];

function fail(check, detail) {
  failures.push({ check, detail });
}

function pass(check, info) {
  checks.push({ check, info });
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.expo') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, exts, out);
    else if (exts.includes(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function rel(filePath) {
  return path.relative(ROOT, filePath);
}

// 1. Forbidden user-facing copy on Mobile (strict: zero matches)
{
  const files = [
    ...walkFiles(path.join(ROOT, 'mobile/app'), ['.ts', '.tsx']),
    ...walkFiles(path.join(ROOT, 'mobile/src/components'), ['.ts', '.tsx']),
  ];
  const bad = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/\bAntigravity\b|\bDAG\b|⌘K/.test(line)) {
        bad.push(`${rel(f)}:${i + 1}: ${line.trim().slice(0, 90)}`);
      }
    });
  }
  if (bad.length) fail('mobile-copy', bad.join('\n  '));
  else pass('mobile-copy', `${files.length} files clean`);
}

// 2. Forbidden user-facing copy on Web components (allow devMode-gated ⌘K in TopBar & regex sanitizer)
{
  const files = walkFiles(path.join(ROOT, 'src/components'), ['.ts', '.tsx']);
  const bad = [];
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    const lines = content.split('\n');
    lines.forEach((line, i) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('{/*') || trimmed.startsWith('*')) return;
      if (/\.replace\(\/Antigravity\//.test(line)) return;
      if (/\bAntigravity\b|\bDAG\b/.test(line)) {
        bad.push(`${rel(f)}:${i + 1}: ${trimmed.slice(0, 90)}`);
      }
      if (line.includes('⌘K')) {
        const isTopBarDevGated =
          rel(f) === 'src/components/TopBar.tsx' &&
          /\{devMode\s*&&[\s\S]{0,600}⌘K/.test(lines.slice(Math.max(0, i - 15), i + 2).join('\n'));
        if (!isTopBarDevGated) {
          bad.push(`${rel(f)}:${i + 1}: un-gated ⌘K: ${trimmed.slice(0, 90)}`);
        }
      }
    });
  }
  if (bad.length) fail('web-copy', bad.join('\n  '));
  else pass('web-copy', `${files.length} files clean`);
}

// 3. Raw React Native <Switch> outside UiPrimitives.tsx (Android Fabric teal thumb trap)
{
  const files = [
    ...walkFiles(path.join(ROOT, 'mobile/app'), ['.ts', '.tsx']),
    ...walkFiles(path.join(ROOT, 'mobile/src'), ['.ts', '.tsx']),
  ];
  const bad = [];
  for (const f of files) {
    if (rel(f) === 'mobile/src/components/UiPrimitives.tsx') continue;
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/<Switch\b/.test(line)) bad.push(`${rel(f)}:${i + 1}: use AppSwitch instead of raw <Switch>`);
    });
  }
  if (bad.length) fail('rn-app-switch', bad.join('\n  '));
  else pass('rn-app-switch', 'only UiPrimitives.tsx wraps native <Switch>');
}

// 4. WeChat share square thumbnails <= 32 KB and valid JPEG SOI marker
{
  const dirs = [
    path.join(ROOT, 'public/brand/share'),
    path.join(ROOT, 'mobile/assets/share'),
  ];
  let count = 0;
  const bad = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const name of fs.readdirSync(d)) {
      if (!/^sq-.*\.jpg$/i.test(name)) continue;
      count++;
      const fp = path.join(d, name);
      const buf = fs.readFileSync(fp);
      if (buf.length > WECHAT_SQ_LIMIT_BYTES) {
        bad.push(`${rel(fp)}: ${buf.length} B exceeds 32768 B WeChat limit`);
      }
      if (buf.length < 2 || buf[0] !== 0xff || buf[1] !== 0xd8) {
        bad.push(`${rel(fp)}: invalid JPEG header`);
      }
    }
  }
  if (count === 0) fail('wechat-thumbs', 'no sq-*.jpg assets found');
  else if (bad.length) fail('wechat-thumbs', bad.join('\n  '));
  else pass('wechat-thumbs', `${count} sq-*.jpg files <= 32 KB`);
}

// 5. Broken static /brand/... references in src/
{
  const files = walkFiles(path.join(ROOT, 'src'), ['.ts', '.tsx', '.css']);
  const checked = new Set();
  const bad = [];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    for (const match of text.matchAll(/['"](\/brand\/[a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+)['"]/g)) {
      const ref = match[1];
      checked.add(ref);
      const diskPath = path.join(ROOT, 'public', ref.slice(1));
      if (!fs.existsSync(diskPath)) {
        bad.push(`${rel(f)}: missing public asset ${ref}`);
      }
    }
  }
  if (bad.length) fail('brand-assets', bad.join('\n  '));
  else pass('brand-assets', `${checked.size} unique /brand/* paths exist`);
}

// 6. fetch() ...init spread must not follow headers: in API wrappers
{
  const targets = ['src/core/api.ts', 'mobile/src/lib/api.ts'];
  const bad = [];
  for (const t of targets) {
    const fp = path.join(ROOT, t);
    if (!fs.existsSync(fp)) continue;
    const text = fs.readFileSync(fp, 'utf8');
    if (/fetch\s*\([^)]*\{[\s\S]{0,280}headers\s*:[\s\S]{0,200}\.\.\.(init|options)\b/.test(text)) {
      bad.push(`${t}: found ...init spread after headers: inside fetch()`);
    }
  }
  if (bad.length) fail('fetch-headers-order', bad.join('\n  '));
  else pass('fetch-headers-order', `${targets.length} API clients safe`);
}

// 7. Mobile version & OTA config parity
{
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'mobile/package.json'), 'utf8'));
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'mobile/app.json'), 'utf8')).expo;
  const bad = [];
  if (pkg.version !== app.version) {
    bad.push(`version mismatch: mobile/package.json (${pkg.version}) !== app.json (${app.version})`);
  }
  if (Number(app.ios?.buildNumber) !== Number(app.android?.versionCode)) {
    bad.push(`build number mismatch: ios.buildNumber (${app.ios?.buildNumber}) !== android.versionCode (${app.android?.versionCode})`);
  }
  if (!app.updates?.enabled || typeof app.updates?.url !== 'string' || !app.updates.url.startsWith('https://')) {
    bad.push('expo.updates must be enabled with an https:// manifest url');
  }
  if (typeof app.runtimeVersion !== 'string' || !app.runtimeVersion.trim()) {
    bad.push('expo.runtimeVersion must be a non-empty string');
  }
  if (bad.length) fail('mobile-ota-config', bad.join('\n  '));
  else pass('mobile-ota-config', `v${app.version} (build ${app.android.versionCode}, runtime ${app.runtimeVersion})`);
}

// 8. OTA multipart Buffer.from + Android CI lintVital exclusion completeness
{
  const otaPath = path.join(ROOT, 'server/routes/ota.ts');
  const otaText = fs.readFileSync(otaPath, 'utf8');
  const wfPath = path.join(ROOT, '.github/workflows/release.yml');
  const wfText = fs.readFileSync(wfPath, 'utf8');
  const bad = [];
  if (/\.send\(\s*mp\.body\s*\)/.test(otaText)) {
    bad.push('server/routes/ota.ts: send Buffer.from(mp.body, "utf8") to avoid Express appending "; charset=utf-8"');
  }
  if (wfText.includes('lintVitalReportRelease') && !wfText.includes('lintVitalRelease')) {
    bad.push('.github/workflows/release.yml: excluding lintVitalReportRelease without lintVitalRelease triggers WorkValidationException');
  }
  if (wfText.includes('android-actions/setup-android@v3')) {
    bad.push('.github/workflows/release.yml: android-actions/setup-android@v3 breaks on Node 24 runners');
  }
  if (bad.length) fail('ota-and-ci', bad.join('\n  '));
  else pass('ota-and-ci', 'RFC 2046 Buffer send + CI Gradle flags valid');
}

for (const c of checks) {
  console.log(`PASS [${c.check}] ${c.info}`);
}
if (failures.length) {
  for (const f of failures) {
    console.error(`FAIL [${f.check}]\n  ${f.detail}`);
  }
  process.exit(1);
}
console.log(`GUARD_OK: ${checks.length}/${checks.length} checks passed`);
