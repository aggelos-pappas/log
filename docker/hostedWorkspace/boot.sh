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
exec bun bin/log.ts runtime connect
