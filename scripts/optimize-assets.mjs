#!/usr/bin/env node
// Convert bundled homepage images to resized WebP at build time.
//
// Source images stay in the repo (banner/post/partners PNGs, Noel
// poster JPGs); the generated .webp files sit next to them and
// are what the code imports/globs, so only WebP ships to visitors.
// Generated files are gitignored and recreated on every build (local
// and GitHub Actions), so replacing a source image is all it takes to
// update an image — sizes/quality below are ~2x display size to stay
// sharp on retina/4G alike (audit 2026-12-17: ~6.83 MB -> ~0.47 MB).
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const JOBS = [
  { dir: 'src/assets/banner', width: 1600, quality: 80, ext: 'png' },
  { dir: 'src/assets/post', width: 1200, quality: 80, ext: 'png' },
  { dir: 'src/assets/partners', width: 400, quality: 85, ext: 'png' },
  // Noel Facebook posters (square, text-heavy): 800w q80 keeps poster
  // text sharp at card size; do not compress harder.
  { dir: 'src/assets/noel', width: 800, quality: 80, ext: 'jpg' },
]

let totalIn = 0
let totalOut = 0

for (const job of JOBS) {
  const dir = path.join(root, job.dir)
  const files = (await readdir(dir))
    .filter((f) => f.toLowerCase().endsWith(`.${job.ext}`))
    .sort()
  for (const file of files) {
    const src = path.join(dir, file)
    const out = src.replace(new RegExp(`\\.${job.ext}$`, 'i'), '.webp')
    await sharp(src)
      .resize({ width: job.width, withoutEnlargement: true })
      .webp({ quality: job.quality })
      .toFile(out)
    const inKb = (await stat(src)).size / 1024
    const outKb = (await stat(out)).size / 1024
    totalIn += inKb
    totalOut += outKb
    console.log(`${job.dir}/${file}: ${inKb.toFixed(0)} KB -> ${outKb.toFixed(0)} KB webp`)
  }
}

console.log(
  `optimize-assets: ${(totalIn / 1024).toFixed(2)} MB source -> ${(totalOut / 1024).toFixed(2)} MB WebP`,
)
