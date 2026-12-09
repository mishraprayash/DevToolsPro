import fs from 'node:fs';
import path from 'node:path';

/**
 * Copies the framework assets that the HTML Live Sandbox can inject into its
 * preview iframe. They are served from /vendor so the app keeps its strict CSP
 * (script-src/style-src 'self') and works offline — no CDN requests.
 *
 * Runs on postinstall/predev/prebuild, like copy-monaco.mjs.
 */

const rootDir = process.cwd();
const vendorDir = path.join(rootDir, 'public', 'vendor');

const copies = [
  {
    label: 'tailwind-browser',
    from: path.join(rootDir, 'node_modules', '@tailwindcss', 'browser', 'dist', 'index.global.js'),
    to: path.join(vendorDir, 'tailwind-browser.js'),
  },
  {
    label: 'bootstrap',
    from: path.join(rootDir, 'node_modules', 'bootstrap', 'dist', 'css', 'bootstrap.min.css'),
    to: path.join(vendorDir, 'bootstrap.min.css'),
  },
  {
    label: 'fontawesome css',
    from: path.join(rootDir, 'node_modules', '@fortawesome', 'fontawesome-free', 'css', 'all.min.css'),
    to: path.join(vendorDir, 'fontawesome', 'css', 'all.min.css'),
  },
];

const webfontsDir = path.join(rootDir, 'node_modules', '@fortawesome', 'fontawesome-free', 'webfonts');
const webfontsDest = path.join(vendorDir, 'fontawesome', 'webfonts');

const missing = copies.filter((c) => !fs.existsSync(c.from)).map((c) => c.label);
if (missing.length) {
  console.warn(`[copy-vendor] missing sources for ${missing.join(', ')}; skipping (run npm install).`);
  process.exit(0);
}

fs.rmSync(vendorDir, { recursive: true, force: true });

for (const { from, to } of copies) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// Only woff2: it is the first source in the generated @font-face rules, so
// browsers that support it (every target of this app) never request the .ttf.
if (fs.existsSync(webfontsDir)) {
  fs.mkdirSync(webfontsDest, { recursive: true });
  for (const file of fs.readdirSync(webfontsDir)) {
    if (file.endsWith('.woff2')) {
      fs.copyFileSync(path.join(webfontsDir, file), path.join(webfontsDest, file));
    }
  }
} else {
  console.warn('[copy-vendor] fontawesome webfonts not found; icons may not render.');
}

console.log('[copy-vendor] copied tailwind/bootstrap/fontawesome assets -> public/vendor');
