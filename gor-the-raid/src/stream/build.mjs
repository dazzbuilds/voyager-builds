// builds the walk for the public into <folder> without the data (they are served beside it). node src/stream/build.mjs [out/dist]
import { build } from 'vite'; import path from 'node:path'; import { pathToFileURL } from 'node:url'
export const HOME = path.resolve(import.meta.dirname, '../..')
export const make = (out = 'out/dist') => build({ root: HOME, configFile: path.join(HOME, 'vite.config.js'), logLevel: 'error', publicDir: false, build: { outDir: path.resolve(HOME, out), emptyOutDir: true, sourcemap: false, ...(process.env.PLAIN ? { minify: false } : {}) } })
if (import.meta.url === pathToFileURL(process.argv[1]).href) { await make(process.argv[2]); console.log('built') }
