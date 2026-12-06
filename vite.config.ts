import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function getNodeModulePackage(id: string): string | null {
  if (!id || id.includes('\0') || id.includes('commonjsHelpers') || id.includes('vite/preload-helper')) {
    return null;
  }
  const normalized = id.replaceAll('\\', '/');
  const marker = '/node_modules/';
  const lastIdx = normalized.lastIndexOf(marker);
  if (lastIdx === -1) return null;
  const rest = normalized.slice(lastIdx + marker.length);
  if (!rest || rest.startsWith('.')) return null;
  const parts = rest.split('/');
  if (rest.startsWith('@')) {
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null;
  }
  return parts[0] || null;
}

const REACT_PKGS = new Set(['react', 'react-dom', 'scheduler']);
const MOTION_PKGS = new Set(['framer-motion', 'motion-dom', 'motion-utils']);
const ASSISTANT_UI_PKGS = new Set(['assistant-stream', 'react-textarea-autosize']);
const STREAMDOWN_EXACT_PKGS = new Set([
  'streamdown',
  'remend',
  'marked',
  'unified',
  'vfile',
  'micromark',
]);
const STREAMDOWN_PREFIXES = [
  '@streamdown/',
  'remark-',
  'rehype-',
  'mdast',
  'hast',
  'micromark-',
  'unist-',
  'vfile-',
];

function isPackageIn(id: string, predicate: (pkg: string) => boolean): boolean {
  const pkg = getNodeModulePackage(id);
  return pkg !== null && predicate(pkg);
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              priority: 60,
              test: (id) =>
                id.includes('vite/preload-helper') || isPackageIn(id, (pkg) => REACT_PKGS.has(pkg)),
            },
            {
              name: 'vendor-motion',
              priority: 50,
              test: (id) => isPackageIn(id, (pkg) => MOTION_PKGS.has(pkg)),
            },
            {
              name: 'vendor-ui',
              priority: 40,
              test: (id) => isPackageIn(id, (pkg) => pkg === 'zustand' || pkg.startsWith('@radix-ui/')),
            },
            {
              name: 'vendor-gsap',
              priority: 30,
              test: (id) => isPackageIn(id, (pkg) => pkg === 'gsap'),
            },
            {
              name: 'vendor-dnd',
              priority: 30,
              test: (id) => isPackageIn(id, (pkg) => pkg.startsWith('@dnd-kit/')),
            },
            {
              name: 'vendor-assistant-ui',
              priority: 20,
              test: (id) =>
                isPackageIn(id, (pkg) => pkg.startsWith('@assistant-ui/') || ASSISTANT_UI_PKGS.has(pkg)),
            },
            {
              name: 'vendor-streamdown',
              priority: 10,
              test: (id) =>
                isPackageIn(
                  id,
                  (pkg) =>
                    STREAMDOWN_EXACT_PKGS.has(pkg) || STREAMDOWN_PREFIXES.some((prefix) => pkg.startsWith(prefix)),
                ),
            },
          ],
        },
      },
    },
  },
});
