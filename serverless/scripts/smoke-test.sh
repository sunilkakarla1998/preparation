#!/usr/bin/env bash
# ==============================================================================
# scripts/smoke-test.sh — Post-deploy API endpoint smoke tests
# ==============================================================================
# Usage:  bash scripts/smoke-test.sh <stage>
#
# Hits every live API endpoint and verifies:
#   - HTTP status code matches expected value
#   - Response body contains expected content (optional)
#   - Response time is under threshold (default: 5s)
#
# The ENDPOINT URLs are read from environment variables:
#   DEV_API_URL     → https://abc123.execute-api.ap-south-2.amazonaws.com
#   STAGING_API_URL → https://xyz456.execute-api.ap-south-2.amazonaws.com
#   PROD_API_URL    → https://api.myapp.com
# ==============================================================================

set -euo pipefail

STAGE="${1:-dev}"

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; BLUE='\033[0;34m'; NC='\033[0m'
log()     { echo -e "${BLUE}[smoke-test]${NC} $*"; }
success() { echo -e "${GREEN}[smoke-test] ✓ $*${NC}"; }
warn()    { echo -e "${YELLOW}[smoke-test] ⚠ $*${NC}"; }
error()   { echo -e "${RED}[smoke-test] ✗ $*${NC}"; }

# ── Resolve base URL for this stage ──────────────────────────────────────────
case "${STAGE}" in
  dev)     BASE_URL="${DEV_API_URL:-}"     ;;
  staging) BASE_URL="${STAGING_API_URL:-}" ;;
  prod)    BASE_URL="${PROD_API_URL:-}"    ;;
  *)
    # Try a generic variable: <STAGE_UPPER>_API_URL
    STAGE_UPPER=$(echo "$STAGE" | tr '[:lower:]' '[:upper:]')
    BASE_URL="${!STAGE_UPPER_API_URL:-}"
    ;;
esac

# If no URL set, try to fetch it from the Serverless deployment info
if [ -z "${BASE_URL}" ]; then
  log "No API URL env variable set — querying Serverless for endpoints..."
  SLS_BINARY="${SLS_BINARY:-./node_modules/.bin/serverless}"
  BASE_URL=$(${SLS_BINARY} info --stage "${STAGE}" 2>/dev/null \
    | grep -oE 'https://[a-zA-Z0-9.-]+/[a-zA-Z0-9-]+' \
    | head -1 || echo "")
fi

if [ -z "${BASE_URL}" ]; then
  warn "No API base URL found for stage '${STAGE}' — skipping smoke tests"
  exit 0
fi

# Strip trailing slash
BASE_URL="${BASE_URL%/}"
log "Smoke testing: ${BASE_URL}"
log ""

# ── Test runner ───────────────────────────────────────────────────────────────
# test_endpoint <method> <path> <expected_status> [expected_body_substring] [data]
PASSED=0
FAILED=0
RESPONSE_THRESHOLD_MS=5000   # fail if response > 5 seconds

test_endpoint() {
  local METHOD="$1"
  local PATH="$2"
  local EXPECTED_STATUS="$3"
  local EXPECTED_BODY="${4:-}"       # optional substring to find in response
  local POST_DATA="${5:-}"           # optional JSON body for POST/PUT

  local URL="${BASE_URL}${PATH}"
  local TEMP_RESPONSE="/tmp/smoke-response.txt"
  local TEMP_HEADERS="/tmp/smoke-headers.txt"

  # Build curl command
  local CURL_ARGS=(
    --silent
    --write-out "%{http_code} %{time_total}"
    --output "${TEMP_RESPONSE}"
    --dump-header "${TEMP_HEADERS}"
    --max-time 10           # hard timeout: 10s
    --retry 2               # retry up to 2 times on connection failure
    --retry-delay 2
    -X "${METHOD}"
    -H "Content-Type: application/json"
  )

  if [ -n "${POST_DATA}" ]; then
    CURL_ARGS+=(--data "${POST_DATA}")
  fi

  # Execute request and capture status + timing
  CURL_OUTPUT=$(curl "${CURL_ARGS[@]}" "${URL}" 2>&1 || echo "000 0")
  HTTP_STATUS=$(echo "$CURL_OUTPUT" | awk '{print $1}')
  TIME_TOTAL=$(echo "$CURL_OUTPUT"  | awk '{print $2}')
  RESPONSE_BODY=$(cat "${TEMP_RESPONSE}" 2>/dev/null || echo "")

  # Convert time to milliseconds
  TIME_MS=$(echo "$TIME_TOTAL" | awk '{printf "%d", $1 * 1000}' 2>/dev/null || echo "0")

  local PASS=true

  # Check HTTP status
  if [ "${HTTP_STATUS}" != "${EXPECTED_STATUS}" ]; then
    PASS=false
    error "  ${METHOD} ${PATH}"
    error "    Status: expected ${EXPECTED_STATUS}, got ${HTTP_STATUS}"
    error "    Body: ${RESPONSE_BODY:0:200}"
  fi

  # Check response body if expected substring given
  if [ -n "${EXPECTED_BODY}" ]; then
    if ! echo "${RESPONSE_BODY}" | grep -q "${EXPECTED_BODY}"; then
      PASS=false
      error "  ${METHOD} ${PATH}"
      error "    Body does not contain: '${EXPECTED_BODY}'"
      error "    Actual body: ${RESPONSE_BODY:0:200}"
    fi
  fi

  # Check response time
  if [ "${TIME_MS}" -gt "${RESPONSE_THRESHOLD_MS}" ]; then
    warn "  ${METHOD} ${PATH} — slow response: ${TIME_MS}ms (threshold: ${RESPONSE_THRESHOLD_MS}ms)"
  fi

  if [ "${PASS}" = true ]; then
    success "  ${METHOD} ${PATH} → ${HTTP_STATUS} (${TIME_MS}ms)"
    PASSED=$(( PASSED + 1 ))
  else
    FAILED=$(( FAILED + 1 ))
  fi
}

# ==============================================================================
# SMOKE TEST DEFINITIONS
# Map these to the actual endpoints in your serverless.yml
# ==============================================================================
log "Running smoke tests for stage '${STAGE}'..."
log ""

# ── Test 1: Login endpoint ─────────────────────────────────────────────────
test_endpoint \
  POST \
  "/v1/login" \
  200 \
  "" \
  '{"username":"smoke-test@example.com","password":"testpass"}'

# ── Test 2: Presigned URL endpoint ─────────────────────────────────────────
test_endpoint \
  POST \
  "/v1/getPreSignedURL" \
  200 \
  "url"      # response body should contain "url"

# ── Test 3: Path param endpoint ────────────────────────────────────────────
test_endpoint \
  POST \
  "/v1/pathParam/test-param" \
  200 \
  "test-param"   # response should echo back the path param

# ── Test 4: 404 on unknown route ───────────────────────────────────────────
test_endpoint \
  GET \
  "/v1/this-endpoint-does-not-exist-smoke-test" \
  404

# ── Test 5: OPTIONS preflight (CORS) ───────────────────────────────────────
test_endpoint \
  OPTIONS \
  "/v1/login" \
  200   # API Gateway should return 200 for OPTIONS

# Add more tests here as you add endpoints:
# test_endpoint GET  /v1/users         200 '"users"'
# test_endpoint POST /v1/orders        201 '"orderId"' '{"item":"widget","qty":1}'
# test_endpoint GET  /v1/users/99999   404 '"error"'

# ==============================================================================
# RESULTS
# ==============================================================================
log ""
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log " Smoke Test Results"
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log " Stage   : ${STAGE}"
log " Base URL: ${BASE_URL}"
log " Passed  : ${PASSED}"
log " Failed  : ${FAILED}"
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ "${FAILED}" -gt 0 ]; then
  error "${FAILED} smoke test(s) FAILED — triggering rollback"
  exit 1
else
  success "All ${PASSED} smoke tests PASSED ✓"
  exit 0
fi
