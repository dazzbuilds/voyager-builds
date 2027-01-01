// node scripts/finish.mjs [out folder = dist] [--all]: the finished game: code by Vite, and public/ without what only the old dinosaur walk needs (its human body and hands, crocodile, turtles, hollow, stills). --all: everything, as links, quick, for tests.
import { build } from 'vite'; import fs from 'node:fs'; import path from 'node:path'
const HOME = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2), all = args.includes('--all'), out = path.resolve(args.find(a => !a.startsWith('--')) ?? path.join(HOME, 'dist')), PUB = path.join(HOME, 'public')
if (path.dirname(out) === out || out === HOME || out === PUB) throw new Error('not there')
if (fs.existsSync(out) && !fs.existsSync(path.join(out, 'index.html')) && fs.readdirSync(out).length) throw new Error(out + ' is not an older build')
fs.rmSync(out, { recursive: true, force: true }); await build({ root: HOME, base: './', configFile: false, logLevel: 'error', build: { outDir: out, emptyOutDir: false, copyPublicDir: false, target: 'es2022', /* NAMES=1: readable, for measuring */ minify: process.env.NAMES ? false : undefined, assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 } })
let n = 0, size = 0; if (all) for (const f of fs.readdirSync(PUB)) fs.symlinkSync(path.join(PUB, f), path.join(out, f))
else { const DEAD = /^(hands|body|croc|turtles|begin|still|rage|music|breath|steps)\/|^wake\.webp$|^data\/(scene\/|animals\/(trex|ankylo)|motion\/(trex|ankylo))/, all_ = fs.readdirSync(PUB, { recursive: true }).map(String).filter(f => fs.statSync(path.join(PUB, f)).isFile())
  for (const f of all_) { if (DEAD.test(f) || f === 'data/manifest.json') continue; const a = path.join(PUB, f), b = path.join(out, f); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); n++; size += fs.statSync(a).size }
  const man = JSON.parse(fs.readFileSync(path.join(PUB, 'data/manifest.json'), 'utf8')); for (const f of Object.keys(man.files)) if (DEAD.test('data/' + f)) delete man.files[f]; fs.writeFileSync(path.join(out, 'data/manifest.json'), JSON.stringify(man)) }
console.log(out, all ? 'with links to everything' : `${n} files of data, ${(size / 1e6).toFixed(0)} MB`)
