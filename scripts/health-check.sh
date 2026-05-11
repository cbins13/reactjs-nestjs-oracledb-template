#!/usr/bin/env bash
# ============================================================
# scripts/health-check.sh
# Verify all services are reachable and healthy
#
# Usage:
#   bash scripts/health-check.sh          (dev stack on port 80)
#   bash scripts/health-check.sh prod     (prod stack on port 443)
#
# Exit codes:
#   0 — all checks passed
#   1 — one or more checks failed
# ============================================================

set -uo pipefail

MODE="${1:-dev}"
PASS=0
FAIL=0

# ── Color output ──────────────────────────────────────────────
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

check() {
    local name="$1"
    local url="$2"
    local expected="${3:-}"

    local http_code
    local body
    body=$(curl -sk --max-time 10 -o /tmp/hc_body -w "%{http_code}" "${url}" 2>/dev/null) || true
    http_code="${body}"
    local response
    response=$(cat /tmp/hc_body 2>/dev/null || echo "")

    if [[ "${http_code}" == "200" ]]; then
        if [[ -n "${expected}" && "${response}" != *"${expected}"* ]]; then
            echo -e "  ${RED}FAIL${NC}  ${name}"
            echo -e "        Expected '${expected}' in response but got: ${response:0:100}"
            FAIL=$((FAIL + 1))
        else
            echo -e "  ${GREEN}PASS${NC}  ${name} → HTTP ${http_code}"
            PASS=$((PASS + 1))
        fi
    else
        echo -e "  ${RED}FAIL${NC}  ${name} → HTTP ${http_code:-unreachable}"
        FAIL=$((FAIL + 1))
    fi
}

docker_healthy() {
    local name="$1"
    local container="$2"

    local status
    status=$(docker inspect --format='{{.State.Health.Status}}' "${container}" 2>/dev/null || echo "not found")

    if [[ "${status}" == "healthy" ]]; then
        echo -e "  ${GREEN}PASS${NC}  ${name} container → ${status}"
        PASS=$((PASS + 1))
    elif [[ "${status}" == "starting" ]]; then
        echo -e "  ${YELLOW}WAIT${NC}  ${name} container → ${status} (still initializing)"
        FAIL=$((FAIL + 1))
    else
        echo -e "  ${RED}FAIL${NC}  ${name} container → ${status}"
        FAIL=$((FAIL + 1))
    fi
}

echo ""
echo "============================================================"
echo " Health Check — ${MODE} stack"
echo "============================================================"
echo ""

if [[ "${MODE}" == "prod" ]]; then
    BASE_URL="https://localhost"
    CURL_OPTS="-k"  # ignore self-signed cert warning
else
    BASE_URL="http://localhost"
    CURL_OPTS=""
fi

echo "── Docker container health ──────────────────────────────────"
docker_healthy "oracle-db"  "app-oracle-db"
docker_healthy "backend"    "app-backend"
docker_healthy "frontend"   "app-frontend"
docker_healthy "nginx"      "app-nginx"

echo ""
echo "── HTTP endpoint checks ─────────────────────────────────────"
check "NGINX root"          "${BASE_URL}/"                      ""
check "NGINX health"        "${BASE_URL}/nginx-health"          "ok"
check "Backend API health"  "${BASE_URL}/api/health"            '"status":"ok"'

if [[ "${MODE}" == "dev" ]]; then
    check "Vite dev server (direct)" "http://localhost:5173"    ""
    check "Backend (direct)"         "http://localhost:3000/api/health" '"status":"ok"'
fi

echo ""
echo "── Summary ──────────────────────────────────────────────────"
echo -e "  ${GREEN}Passed: ${PASS}${NC}  |  ${RED}Failed: ${FAIL}${NC}"
echo ""

if [[ ${FAIL} -gt 0 ]]; then
    echo "[TIP] View logs:"
    echo "      docker compose -f docker-compose.yml -f docker-compose.dev.yml logs --tail=50"
    exit 1
fi

echo "[OK] All health checks passed."
exit 0
