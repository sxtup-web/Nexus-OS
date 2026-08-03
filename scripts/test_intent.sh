#!/usr/bin/env bash
# =============================================================================
# scripts/test_intent.sh
# Official Development Validation Tool — Hito 1: Intent Parsing
#
# CAPABILITY:  Create Mission (docs/capabilities/create-mission.md)
# HITO:        1 — Intent Parsing (Brain ↔ Backend)
# MAINTAINER:  Nexus OS Architecture Team
#
# USAGE:
#   bash scripts/test_intent.sh
#
# REQUIREMENTS (no global installs needed):
#   - Docker Engine running
#   - `docker compose up -d` already executed (nexus-backend + brain)
#   - curl  (standard on all Unix/macOS systems)
#   - python3 (standard on all Unix/macOS systems)
#
# EXIT CODES:
#   0  — All tests passed
#   1  — One or more tests failed
#   2  — Pre-flight check failed (services not running)
# =============================================================================

set -uo pipefail

# ── Config ────────────────────────────────────────────────────────────────────
BACKEND_URL="http://localhost:4000"
PASS=0
FAIL=0
ERRORS=()

# ── Colors ────────────────────────────────────────────────────────────────────
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# ── Helpers ───────────────────────────────────────────────────────────────────
pass() { echo -e "  ${GREEN}PASS${NC}  $1"; PASS=$((PASS+1)); }
fail() { echo -e "  ${RED}FAIL${NC}  $1"; FAIL=$((FAIL+1)); ERRORS+=("$1"); }
info() { echo -e "  ${YELLOW}....${NC}  $1"; }
header() { echo -e "\n${BOLD}${CYAN}$1${NC}"; }

# ── Enforce: must run from project root ───────────────────────────────────────
if [ ! -f "docker-compose.yml" ]; then
  echo -e "${RED}[ERROR]${NC} This script must be run from the project root directory."
  echo "  cd /path/to/Clipping\\ Program && bash scripts/test_intent.sh"
  exit 2
fi

# ── Header ────────────────────────────────────────────────────────────────────
echo ""
echo -e "${BOLD}================================================================${NC}"
echo -e "${BOLD}  Nexus OS — Intent Parsing Validation${NC}"
echo -e "  Capability: Create Mission"
echo -e "  Reference:  docs/capabilities/create-mission.md"
echo -e "${BOLD}================================================================${NC}"

# ── Pre-flight: check services are running ────────────────────────────────────
header "Pre-flight Checks"

# Check nexus-backend container
if ! docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^nexus-backend$"; then
  echo -e "  ${RED}FAIL${NC}  nexus-backend container is not running"
  echo ""
  echo "  Run: docker compose up -d"
  exit 2
fi
echo -e "  ${GREEN}OK${NC}    nexus-backend container is running"

# Check brain container
if ! docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^brain$"; then
  echo -e "  ${RED}FAIL${NC}  brain container is not running"
  echo ""
  echo "  Run: docker compose up -d"
  exit 2
fi
echo -e "  ${GREEN}OK${NC}    brain container is running"

# Check backend HTTP health
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -m 5 "${BACKEND_URL}/api/health" 2>/dev/null || echo "000")
if [ "$HTTP_STATUS" = "000" ]; then
  echo -e "  ${RED}FAIL${NC}  nexus-backend is not responding on ${BACKEND_URL}"
  echo "  The container may still be starting. Wait a few seconds and retry."
  exit 2
fi
echo -e "  ${GREEN}OK${NC}    nexus-backend is reachable (HTTP ${HTTP_STATUS})"

# ── Generate JWT via backend container (no global deps needed) ────────────────
header "Authentication"
info "Generating dev JWT via docker exec nexus-backend..."

TOKEN=$(docker exec nexus-backend node -e "
  const jwt = require('jsonwebtoken');
  const secret = process.env.JWT_SECRET || 'nexus-secret-key-for-dev';
  const token = jwt.sign(
    { id: 'dev-test', email: 'admin@nexus.local' },
    secret,
    { expiresIn: '1h' }
  );
  console.log(token);
" 2>/dev/null)

if [ -z "$TOKEN" ]; then
  echo -e "  ${RED}FAIL${NC}  Could not generate JWT from nexus-backend container."
  exit 2
fi
echo -e "  ${GREEN}OK${NC}    JWT generated (${TOKEN:0:24}...)"

# ── API call helper ───────────────────────────────────────────────────────────
call_intent() {
  local intent_json
  intent_json=$(python3 -c "import json,sys; print(json.dumps(sys.argv[1]))" "$1")
  curl -s -m 130 \
    -X POST "${BACKEND_URL}/api/chat/intent" \
    -H "Content-Type: application/json" \
    --cookie "token=${TOKEN}" \
    -d "{\"intent\": ${intent_json}}"
}

json_field() {
  # $1 = JSON string, $2 = field path (dot notation)
  echo "$1" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
    keys = sys.argv[1].split('.')
    val = d
    for k in keys:
        val = val[k]
    print(val)
except:
    print('')
" "$2" 2>/dev/null || echo ""
}

# ── Tests ─────────────────────────────────────────────────────────────────────
header "Test Suite — Intent Parsing"
echo ""
echo -e "  ${BOLD}Test 1 — Valid URL${NC}"
info "Input: 'Quiero 3 clips sobre IA para TikTok + YouTube URL'"
info "Calling Brain (up to 120s if model is cold)..."

RESP1=$(call_intent "Quiero 3 clips sobre inteligencia artificial para TikTok de este vídeo: https://www.youtube.com/watch?v=kYfNvmF0Bqw")
STATUS1=$(json_field "$RESP1" "parse_result")
CONF1=$(json_field "$RESP1" "confidence")
URL1=$(json_field "$RESP1" "brief.url")
PLAN1=$(json_field "$RESP1" "execution_plan.agent_manifest.agents")

if [ "$STATUS1" = "understood" ] && [ "${CONF1:-0}" -ge 50 ] && [ -n "$URL1" ] && [ "$URL1" != "None" ] && [ -n "$PLAN1" ]; then
  pass "Test 1 - Valid URL  (parse_result=${STATUS1}, confidence=${CONF1})"
else
  fail "Test 1 - Valid URL  (got: parse_result=${STATUS1}, confidence=${CONF1:-?}, url=${URL1:-missing}, plan=${PLAN1:-missing})"
fi

echo ""
echo -e "  ${BOLD}Test 2 — Missing URL${NC}"
info "Input: 'Hazme clips de motivación' (no URL)"
info "Calling Brain..."

RESP2=$(call_intent "Hazme clips de motivación")
STATUS2=$(json_field "$RESP2" "parse_result")
CONF2=$(json_field "$RESP2" "confidence")
MSG2=$(json_field "$RESP2" "clarification_msg")

if [ "$STATUS2" = "needs_clarification" ] && [ "${CONF2:-999}" -lt 50 ] && [ -n "$MSG2" ]; then
  pass "Test 2 - Missing URL  (parse_result=${STATUS2}, confidence=${CONF2}, clarification present)"
else
  fail "Test 2 - Missing URL  (got: parse_result=${STATUS2}, confidence=${CONF2:-?}, msg=${MSG2:-missing})"
fi

echo ""
echo -e "  ${BOLD}Test 3 — Empty Input${NC}"
info "Input: '' (empty string)"
info "Expected: rejected at Node level, Brain never called"

RESP3=$(curl -s -m 5 \
  -X POST "${BACKEND_URL}/api/chat/intent" \
  -H "Content-Type: application/json" \
  --cookie "token=${TOKEN}" \
  -d '{"intent": ""}')
STATUS3=$(json_field "$RESP3" "parse_result")
HAS_META=$(echo "$RESP3" | python3 -c "import json,sys; d=json.load(sys.stdin); print('yes' if '_meta' in d else 'no')" 2>/dev/null || echo "no")

if [ "$STATUS3" = "needs_clarification" ] && [ "$HAS_META" = "no" ]; then
  pass "Test 3 - Empty Input  (parse_result=${STATUS3}, Brain not called [no _meta])"
else
  fail "Test 3 - Empty Input  (got: parse_result=${STATUS3}, brain_called=${HAS_META})"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
TOTAL=$((PASS+FAIL))
echo ""
echo -e "${BOLD}================================================================${NC}"
echo -e "${BOLD}  Intent Parsing Validation${NC}"
echo ""
for e in "${ERRORS[@]+"${ERRORS[@]}"}"; do
  echo -e "  ${RED}FAIL${NC}  ${e}"
done

# Re-print pass/fail status cleanly
if [ "$FAIL" -eq 0 ]; then
  echo -e "  ${GREEN}PASS${NC}  Test 1 - Valid URL"
  echo -e "  ${GREEN}PASS${NC}  Test 2 - Missing URL"
  echo -e "  ${GREEN}PASS${NC}  Test 3 - Empty Input"
fi

echo ""
echo -e "  ${BOLD}Summary${NC}"
echo -e "  ${GREEN}${PASS} Passed${NC}"
if [ "$FAIL" -gt 0 ]; then
  echo -e "  ${RED}${FAIL} Failed${NC}"
else
  echo "  0 Failed"
fi
echo -e "${BOLD}================================================================${NC}"
echo ""

# ── Exit code for CI/CD ───────────────────────────────────────────────────────
if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
exit 0
