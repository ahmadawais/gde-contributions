#!/usr/bin/env bash
# Re-records the README screenshots against a local mock of the Advocu API.
# Fake data only: no real token, no network calls to Advocu. Needs VHS (brew install vhs).
set -euo pipefail
cd "$(dirname "$0")/../.."
command -v vhs >/dev/null || { echo "Install VHS first: brew install vhs"; exit 1; }

pnpm build
rm -rf .screenshots && mkdir -p .screenshots/config

# 4851 answers at once. 4852 answers slowly, so the intro stays on screen for its shot.
MOCK_QUIET=1 node scripts/screenshots/mock-server.mjs 4851 & FAST=$!
MOCK_QUIET=1 MOCK_GET_DELAY=5000 node scripts/screenshots/mock-server.mjs 4852 & SLOW=$!
trap 'kill $FAST $SLOW 2>/dev/null' EXIT
sleep 0.5

for tape in intro add list stats batch; do vhs "scripts/screenshots/tapes/$tape.tape"; done

for shot in intro add-type add add-tags add-done list list-details stats batch; do
	cp ".screenshots/$shot.png" assets/screenshots/
done
echo "Updated assets/screenshots/. Review them, then commit."
