#!/usr/bin/env python3
"""A dev server for looking at the game, which never lets the browser cache anything.

Why this exists rather than `python3 -m http.server`: that one sends no cache headers at all, so the
browser caches ES modules on its own terms. A `?cb=` query on the page URL busts the PAGE and not the
modules it imports, so a tab can keep running yesterday's city/alignment.js while the page is today's.
That cost a visual check: the game came up stuck on a syntax error about an export that had existed on
disk for an hour, and worse, an earlier screenshot had been taken of code that was not the code on
disk. A verification you cannot trust is worse than no verification.
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):      # one line per request is noise at 60 files a reload
        pass

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8099
    root = sys.argv[2] if len(sys.argv) > 2 else '.'
    import os
    os.chdir(root)
    print(f'serving {root} on {port}, no-store')
    ThreadingHTTPServer(('127.0.0.1', port), NoCache).serve_forever()
