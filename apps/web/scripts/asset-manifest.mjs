#!/usr/bin/env node
// Scans public/assets for hero artwork and writes public/assets/manifest.json,
// which the overlay reads to know which heroes have a 3D model or portrait.
//
//   public/assets/models/<hero-id>.glb
//   public/assets/portraits/<hero-id>.(webp|png|jpg|jpeg|avif)
//
// Hero ids are the ones in packages/heroes/src/index.ts (e.g. "yi-sun-shin").

import { readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const assetsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
const HERO_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function collect(folder, extensions) {
  let names;
  try {
    names = await readdir(join(assetsDir, folder));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
  const found = {};
  for (const name of names.sort()) {
    const ext = extname(name).toLowerCase();
    if (!extensions.includes(ext)) continue;
    const id = basename(name, extname(name)).toLowerCase();
    if (!HERO_ID.test(id)) {
      console.warn(`Skipping ${folder}/${name}: file names must be hero ids like "yi-sun-shin${ext}".`);
      continue;
    }
    if (found[id]) {
      console.warn(`Skipping ${folder}/${name}: ${id} already has ${found[id]}.`);
      continue;
    }
    found[id] = `/assets/${folder}/${encodeURIComponent(name)}`;
  }
  return found;
}

const manifest = {
  models: await collect('models', ['.glb']),
  portraits: await collect('portraits', ['.webp', '.png', '.jpg', '.jpeg', '.avif']),
};

await writeFile(join(assetsDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(
  `Wrote assets/manifest.json: ${Object.keys(manifest.models).length} models, ` +
    `${Object.keys(manifest.portraits).length} portraits.`,
);
