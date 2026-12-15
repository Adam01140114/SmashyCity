#!/bin/sh
# Moves SmashyCity's Tailscale copy (~/Documents/SmashyCity-live, a detached worktree) to the newest origin/main.
# Run after every push. (The server, com.smashycity.server = tools/serve-live.js, sends no-cache headers: nothing to restart.)
set -e
LIVE="$HOME/Documents/SmashyCity-live"
git -C "$HOME/Documents/SmashyCity" fetch -q origin
git -C "$LIVE" checkout -q --detach origin/main
git -C "$LIVE" log --oneline -1
