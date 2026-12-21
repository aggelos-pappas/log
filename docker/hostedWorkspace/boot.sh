#!/bin/sh
set -eu
mkdir -p "$LOG_HOME/runtime"
chmod 700 "$LOG_HOME" "$LOG_HOME/runtime"
cd /app
if [ ! -f "$LOG_HOME/runtime/binding.json" ]; then
  umask 077
  printf '{"origin":"%s","installationId":"%s","challengeProof":"%s","createdAt":"%s"}\n' \
    "$LOG_RUNTIME_ORIGIN" "$LOG_INSTALLATION_ID" "$LOG_PAIRING_PROOF" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$LOG_HOME/runtime/pairing.json"
  bun bin/log.ts runtime pair --token "$LOG_PAIRING_TOKEN"
fi
find "$LOG_HOME/inbox" -name watch.pid -type f -delete 2>/dev/null || true
rm -f /tmp/.X99-lock
Xvfb "$DISPLAY" -screen 0 1440x900x24 -nolisten tcp &
for _ in 1 2 3 4 5 6 7 8 9 10; do [ -e /tmp/.X11-unix/X99 ] && break; sleep 0.5; done
mkdir -p "$BUN_INSTALL"
exec /app/docker/hostedWorkspace/heartbeat.sh
