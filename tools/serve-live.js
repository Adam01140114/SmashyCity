#!/usr/bin/env node
// SmashyCity's Tailscale copy: serves a folder (the live worktree, ~/Documents/SmashyCity-live, pinned to
// origin/main) on 127.0.0.1 with no caching, so a refresh always gets the newest push.
//   node tools/serve-live.js [dir] [port]          (defaults: ~/Documents/SmashyCity-live, 7071)
// launchd runs it as com.smashycity.server (node: macOS lets it read ~/Documents, unlike the system python);
// Tailscale Funnel maps https://<mac>.ts.net:8443/smashycity to it. After a push: sh tools/refresh-live.sh
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(process.argv[2] || path.join(os.homedir(), 'Documents/SmashyCity-live')), PORT = +process.argv[3] || 7071;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end(); }
  let file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || /(^|[\\/])\.(git|env)/.test(path.relative(ROOT, file))) { res.writeHead(404); return res.end('Not found'); }
  fs.stat(file, (e, st) => {
    if (!e && st.isDirectory()) {
      // (a folder without its slash: send it on with one, so the page's relative links work under /smashycity/)
      // (relative, so it stays under the Tailscale path)
      if (!p.endsWith('/')) { const q = req.url.indexOf('?'); res.writeHead(301, { Location: path.posix.basename(p) + '/' + (q >= 0 ? req.url.slice(q) : '') }); return res.end(); }
      file = path.join(file, 'index.html');
    }
    fs.readFile(file, (e2, data) => {
      if (e2) { res.writeHead(404, { 'Cache-Control': 'no-cache' }); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache, must-revalidate' });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });
}).listen(PORT, '127.0.0.1');
