#!/usr/bin/env node
// TOOL - the dev server. Not a check.
//
// `python3 -m http.server` sends no cache headers at all, so a browser is free to keep whatever it
// has, and it does. That is not a nuisance, it is a liar: index.html comes back fresh while
// city/rhythm.js is still the copy from an hour ago, and the page dies on
//
//   SyntaxError: The requested module './rhythm.js' does not provide an export named 'ambulanceSolid'
//
// for code that is correct on disk. Worse is when it does not die: the game runs, the change you
// just made is simply not in it, and you conclude the change does not work. That has cost this
// project two sessions - once reverting a correct walking fix on the strength of a cached
// city/main.js, once chasing a dead module export - which is two more than a header is worth.
//
//   node tools/serve.mjs [port]      (default 5502)
import {createServer} from 'node:http'
import {readFile, stat} from 'node:fs/promises'
import {extname, join, normalize} from 'node:path'
import {fileURLToPath} from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PORT = Number(process.argv[2]) || 5502
const TYPES = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
 '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml',
 '.ico':'image/x-icon','.woff2':'font/woff2','.mp3':'audio/mpeg','.wav':'audio/wav'}

createServer(async (req, res) => {
 try {
  const url = new URL(req.url, 'http://x')
  let p = decodeURIComponent(url.pathname)
  if (p.endsWith('/')) p += 'index.html'
  // never serve outside the repo, however the path is spelled
  const file = join(ROOT, normalize(p).replace(/^(\.\.[/\\])+/, ''))
  if (!file.startsWith(ROOT)) { res.writeHead(403).end('no'); return }
  const s = await stat(file)
  if (s.isDirectory()) { res.writeHead(403).end('no'); return }
  const body = await readFile(file)
  res.writeHead(200, {
   'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
   // THE WHOLE POINT. no-store, not no-cache: no-cache still lets a browser keep the copy and
   // revalidate, and a 304 on a module it should have re-parsed is the same bug with extra steps.
   'Cache-Control': 'no-store, max-age=0',
   'Pragma': 'no-cache',
   'Expires': '0',
  })
  res.end(body)
 } catch { res.writeHead(404).end('not found') }
}).listen(PORT, () => console.log('serve: http://127.0.0.1:'+PORT+'/  (no-store, so what you edited is what loads)'))
