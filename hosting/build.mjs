// Assemble a single Worker module from the web bundle and the API.
// The standard Windows and Docker builds only need "npm run build:web".
import { build } from 'esbuild'
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, rmSync } from 'node:fs'
import { extname } from 'node:path'

const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' }
const files = {}
for (const path of ['index.html','fold.svg',...readdirSync('build/assets').map(x => 'assets/'+x)]) {
  if (!types[extname(path)]) throw new Error('Unsupported web asset: '+path)
  files['/'+path] = {type:types[extname(path)]+'; charset=utf-8', text:readFileSync('build/'+path,'utf8')}
}
files['/'] = files['/index.html']
// The source download has no private project identifier.
if (existsSync('.openai/hosting.json')) {
  mkdirSync('dist/.openai',{recursive:true})
  copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
}
writeFileSync('hosting/web-assets.generated.js','export default '+JSON.stringify(files))
try {
  await build({
    entryPoints:['hosting/worker.js'], bundle:true, platform:'node',
    format:'esm', target:'es2022', external:['cloudflare:*'], minify:true,
    outfile:'dist/server/index.js',
    banner:{ js: "import { createRequire as makeRequire } from 'node:module'; const require = makeRequire('/index.js');" }
  })
} finally {
  rmSync('hosting/web-assets.generated.js',{force:true})
}
