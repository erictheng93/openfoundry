#!/bin/bash
# =============================================================================
# docker-entrypoint.sh — Start all OpenFoundry services inside Docker
# Adapted from start.sh for container use (no lsof, bind to 0.0.0.0)
# =============================================================================

set -uo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

echo "========================================"
echo "    OpenFoundry — Starting Up (Docker)"
echo "========================================"

# Parse flags
RESEED=false
for arg in "$@"; do
  case "$arg" in
    --reseed) RESEED=true ;;
  esac
done

# An object-store.json from before objects were stored per ontology records no
# ontology, so svc-objects would move it aside and serve none of it. Such a
# store is cleared before the services start, so they load nothing stale and
# the no-persisted-data branch below seeds a fresh ontology.
if [ -s /tmp/openfoundry-data/object-store.json ] && ! node -e \
    'process.exit(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).formatVersion === 2 ? 0 : 1)' \
    /tmp/openfoundry-data/object-store.json 2>/dev/null; then
  echo "-> Objects were stored before per-ontology storage; clearing persisted data to re-seed..."
  rm -f /tmp/openfoundry-data/ontology-store.json
  rm -f /tmp/openfoundry-data/object-store.json
  rm -f /tmp/openfoundry-data/link-store.json
fi

# Start backend services using pnpm
echo ""
echo "-> Starting backend services..."
declare -A PORT_OF=(
  [gateway]=8080 [ontology]=8081 [objects]=8082 [actions]=8083 [multipass]=8084
  [datasets]=8085 [compass]=8086 [admin]=8087 [functions]=8088 [webhooks]=8089
  [sentinel]=8091 [aip]=8092
)
# OPENFOUNDRY_SERVICES picks which services start, e.g. "gateway ontology objects multipass".
# Each one costs ~100 MB; unset starts all 12. Gateway routes to an absent service fail.
read -ra NAMES <<< "${OPENFOUNDRY_SERVICES:-gateway ontology objects actions multipass datasets compass admin functions webhooks sentinel aip}"
for name in "${NAMES[@]}"; do
  if [ -z "${PORT_OF[$name]:-}" ]; then
    echo "** Unknown service in OPENFOUNDRY_SERVICES: $name" >&2
    exit 1
  fi
done
SERVICES=("${NAMES[@]/#/svc-}")
for svc in "${SERVICES[@]}"; do
  (
    # Keep the demo's monitors, execution history, and notifications in memory.
    if [ "$svc" = svc-sentinel ]; then
      unset DATABASE_URL
    fi
    # ponytail: one node per service instead of pnpm -> tsx watch -> node; the image has
    # no source mount, so watch never fired. Next step down: build dist and run node dist/index.js.
    cd "$ROOT/services/$svc" && exec node --import tsx src/index.ts
  ) > "/tmp/${svc}.log" 2>&1 &
  echo "   $svc starting..."
done

echo "-> Waiting for services to boot..."

PORTS=()
for name in "${NAMES[@]}"; do PORTS+=("${PORT_OF[$name]}"); done
deadline=$((SECONDS + 90))
wait_for_health() {
  local port="$1"
  until curl --max-time 2 -fsS "http://localhost:${port}/status/health" >/dev/null 2>&1; do
    if (( SECONDS >= deadline )); then
      return 1
    fi
    sleep 1
  done
}

echo ""
echo "-> Service status:"
ALL_OK=true
for i in "${!PORTS[@]}"; do
  port="${PORTS[$i]}"
  name="${NAMES[$i]}"
  if wait_for_health "$port"; then
    printf "  + svc-%-12s :%s\n" "$name" "$port"
  else
    printf "  - svc-%-12s :%s  FAILED — check /tmp/svc-%s.log\n" "$name" "$port" "$name"
    ALL_OK=false
  fi
done

if [ "$ALL_OK" = false ]; then
  echo ""
  echo "** Some services failed. Checking logs..."
  for svc in "${SERVICES[@]}"; do
    err=$(grep -i "error\|ERR_\|Cannot find" "/tmp/${svc}.log" 2>/dev/null | head -2)
    if [ -n "$err" ]; then
      echo "   $svc: $err"
    fi
  done
  exit 1
fi

# Seed data
echo ""
if [ "$RESEED" = true ]; then
  echo "-> --reseed flag set, clearing persisted data..."
  rm -f /tmp/openfoundry-data/ontology-store.json
  rm -f /tmp/openfoundry-data/object-store.json
  rm -f /tmp/openfoundry-data/link-store.json
  echo "-> Seeding pest control data..."
  bash "$ROOT/scripts/demo/seed-pest-control.sh" 2>&1 | grep -E "ontology|types|Inserting|links|Done|Error" | head -20
else
  if ! ontology_count=$(curl --max-time 10 -fsS http://localhost:8081/api/v2/ontologies | \
    python3 -c 'import json, sys; print(len(json.load(sys.stdin)["data"]))'); then
    echo "** Could not check for persisted ontologies. Startup aborted before seeding." >&2
    exit 1
  fi
  if (( ontology_count > 0 )); then
    echo "-> Data persisted from previous run, skipping seed"
  else
    echo "-> Seeding pest control data..."
    bash "$ROOT/scripts/demo/seed-pest-control.sh" 2>&1 | grep -E "ontology|types|Inserting|links|Done|Error" | head -20
  fi
fi

# Start frontend — bind to 0.0.0.0 so it's accessible from outside the container
echo ""
echo "-> Starting frontend..."
> /tmp/vite.log
(cd "$ROOT/apps/app-console" && exec node_modules/.bin/vite --host 0.0.0.0 --port 3000 >> "/tmp/vite.log" 2>&1) &
sleep 5

echo ""
echo "========================================"
echo "  OpenFoundry ready!"
echo ""
echo "  Console:  http://localhost:3000"
echo "  Gateway host port: docker compose port openfoundry 8080"
echo ""
if [ "${NODE_ENV:-}" != production ]; then
  echo "  Login: admin / admin123"
fi
echo "========================================"

# Keep the container running — wait for all background processes
# If any child exits, keep the rest alive
wait
