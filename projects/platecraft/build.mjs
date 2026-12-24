// npm run build -> app.js and app.css next to index.html; npm run single -> everything in one file, PlateCraft.html
import { build } from 'esbuild'
import fs from 'fs'
const one = process.argv.includes('--single')
const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: ['es2022', 'safari16'], outdir: one ? '.tmp' : '.', allowOverwrite: true, write: !one, loader: { '.webp': one ? 'dataurl' : 'file', '.woff2': one ? 'dataurl' : 'file' }, assetNames: 'art/[name]', logLevel: 'warning' })
if (one) { const get = x => r.outputFiles.find(f => f.path.endsWith(x)).text; fs.writeFileSync(process.argv[3] || 'PlateCraft.html', fs.readFileSync('index.html', 'utf8').replace('<link rel="stylesheet" href="app.css">', () => '<style>' + get('.css') + '</style>').replace('<script src="app.js"></script>', () => '<script>' + get('.js').replaceAll('</script', '<\\/script') + '</script>')) }
