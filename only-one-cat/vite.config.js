// where the game is online: the preview picture of a shared link needs the full address
process.env.VITE_URL ??= 'https://dazzbuilds.github.io/voyager-builds/only-one-cat/'
import { defineConfig } from 'vite'
import fs from 'fs'; import zlib from 'zlib'
// models travel gzipped inside .bin files (no host compresses .glb by itself); src/core.js unpacks them in the browser
const pack = { name: 'pack', apply: 'build', closeBundle() { const d = 'dist/m/'; let a = 0, b = 0; for (const f of fs.readdirSync(d)) if (f.endsWith('.glb')) { const x = fs.readFileSync(d + f), z = zlib.gzipSync(x, { level: 9 }); a += x.length; b += z.length; fs.writeFileSync(d + f.replace('.glb', '.bin'), z); fs.rmSync(d + f) } console.log(`models ${(a / 1e6).toFixed(1)} MB, packed ${(b / 1e6).toFixed(1)} MB`) } }
export default defineConfig({ base: './', plugins: [pack], build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 5000, assetsInlineLimit: 0, modulePreload: { polyfill: false } } })
