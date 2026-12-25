#!/bin/sh
set -u
EVERY="${LOG_UPDATE_EVERY_SECONDS:-600}"
PACKAGE="@listeningkit/log"
INSTALLED="$BUN_INSTALL/install/global/node_modules/$PACKAGE/package.json"
if [ "${LOG_TRACK:-nightly}" = "stable" ]; then TAG="latest"; else TAG="next"; fi
child=""

say() { echo "heartbeat: $*"; }

version() {
  [ -f "$INSTALLED" ] && bun -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).version)' "$INSTALLED" 2>/dev/null
}

log_cmd() {
  if [ -x "$BUN_INSTALL/bin/log" ]; then "$BUN_INSTALL/bin/log" "$@"; else bun /app/bin/log.ts "$@"; fi
}

install_from_npm() {
  [ -f "$INSTALLED" ] && return 0
  say "installing $PACKAGE@$TAG onto the volume"
  bun add -g "$PACKAGE@$TAG" && return 0
  say "install failed; running the image's own copy for now"
  return 1
}

start() {
  if [ -x "$BUN_INSTALL/bin/log" ]; then "$BUN_INSTALL/bin/log" runtime connect & else bun /app/bin/log.ts runtime connect & fi
  child=$!
  say "runtime connect running log $(version || echo image) (pid $child)"
}

stop() {
  [ -n "$child" ] && kill "$child" 2>/dev/null && wait "$child" 2>/dev/null
  child=""
}

trap 'stop; exit 0' TERM INT

install_from_npm || true
start
while :; do
  sleep "$EVERY" &
  wait $!
  if ! kill -0 "$child" 2>/dev/null; then
    say "runtime connect exited; starting it again"
    start
    continue
  fi
  before="$(version)"
  if [ -z "$before" ]; then
    install_from_npm && { stop; start; }
    continue
  fi
  log_cmd update --apply --approvedBy hostedHeartbeat || say "update refused or failed; log stays on $before"
  after="$(version)"
  if [ "$after" != "$before" ]; then
    say "updated $before -> $after; restarting runtime connect"
    stop
    start
  fi
done
