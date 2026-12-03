#!/usr/bin/env node
/** Copy static SPA + PWA assets into www/ for Capacitor. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const www = path.join(root, 'www');

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}
function mkdirp(p) {
  fs.mkdirSync(p, { recursive: true });
}
function copyFile(src, dest) {
  mkdirp(path.dirname(dest));
  fs.copyFileSync(src, dest);
}
function copyDir(src, dest) {
  mkdirp(dest);
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else copyFile(s, d);
  }
}

rmrf(www);
mkdirp(www);

for (const f of ['index.html', 'robots.txt', '.nojekyll', 'manifest.webmanifest', 'sw.js']) {
  const src = path.join(root, f);
  if (fs.existsSync(src)) copyFile(src, path.join(www, f));
}
if (fs.existsSync(path.join(root, 'embeds'))) copyDir(path.join(root, 'embeds'), path.join(www, 'embeds'));
if (fs.existsSync(path.join(root, 'mobile'))) copyDir(path.join(root, 'mobile'), path.join(www, 'mobile'));

console.log('www ready for Capacitor:', www);
