import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'node_modules', 'monaco-editor', 'min', 'vs');
const destDir = path.join(rootDir, 'public', 'monaco', 'vs');

if (!fs.existsSync(srcDir)) {
  console.warn('[copy-monaco] node_modules/monaco-editor/min/vs not found; skipping.');
  process.exit(0);
}

fs.rmSync(destDir, { recursive: true, force: true });
fs.mkdirSync(path.dirname(destDir), { recursive: true });
fs.cpSync(srcDir, destDir, { recursive: true });

console.log('[copy-monaco] copied monaco-editor/min/vs -> public/monaco/vs');
