#!/usr/bin/env bash
# ==============================================================================
# scripts/healthcheck.sh — Post-deploy Lambda health check
# ==============================================================================
# Usage:  bash scripts/healthcheck.sh <stage>
#
# Checks:
#   1. Invoke each Lambda function directly and verify response
#   2. Check CloudFormation stack is in a stable state
#   3. Check CloudWatch for recent Lambda errors (last 5 minutes)
# ==============================================================================

set -euo pipefail

STAGE="${1:-dev}"

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; BLUE='\033[0;34m'; NC='\033[0m'
log()     { echo -e "${BLUE}[healthcheck]${NC} $*"; }
success() { echo -e "${GREEN}[healthcheck] ✓ $*${NC}"; }
warn()    { echo -e "${YELLOW}[healthcheck] ⚠ $*${NC}"; }
error()   { echo -e "${RED}[healthcheck] ✗ $*${NC}"; }

# ── Get service name ──────────────────────────────────────────────────────────
SERVICE=$(grep -m1 '^service:' serverless.yml | awk '{print $2}' | tr -d "'\"")
STACK_NAME="${SERVICE}-${STAGE}"

log "Health check for service '${SERVICE}' on stage '${STAGE}'"
log ""

# ==============================================================================
# CHECK 1 — CloudFormation stack status
# ==============================================================================
log "Check 1: CloudFormation stack status"

STACK_STATUS=$(aws cloudformation describe-stacks \
  --stack-name "${STACK_NAME}" \
  --query "Stacks[0].StackStatus" \
  --output text 2>/dev/null || echo "STACK_NOT_FOUND")

log "  Stack: ${STACK_NAME} → ${STACK_STATUS}"

# Stable states after a deploy
STABLE_STATES=(
  "CREATE_COMPLETE"
  "UPDATE_COMPLETE"
  "UPDATE_ROLLBACK_COMPLETE"
)

IS_STABLE=false
for s in "${STABLE_STATES[@]}"; do
  if [ "${STACK_STATUS}" = "$s" ]; then
    IS_STABLE=true
    break
  fi
done

if [ "$IS_STABLE" = true ]; then
  success "  CloudFormation stack is in a stable state: ${STACK_STATUS}"
else
  error "  CloudFormation stack is NOT in a stable state: ${STACK_STATUS}"
  # Print last 5 stack events to show what went wrong
  log "  Last 5 stack events:"
  aws cloudformation describe-stack-events \
    --stack-name "${STACK_NAME}" \
    --query "StackEvents[:5].[LogicalResourceId,ResourceStatus,ResourceStatusReason]" \
    --output table 2>/dev/null || true
  exit 1
fi

# ==============================================================================
# CHECK 2 — Direct Lambda function invocation
# ==============================================================================
log ""
log "Check 2: Invoking Lambda functions"

# List all functions for this service+stage
FUNCTIONS=$(aws lambda list-functions \
  --query "Functions[?starts_with(FunctionName, '${SERVICE}-${STAGE}')].FunctionName" \
  --output text 2>/dev/null || echo "")

if [ -z "$FUNCTIONS" ]; then
  warn "No Lambda functions found for '${SERVICE}-${STAGE}' — skipping invocation check"
else
  INVOKE_FAILURES=0
  for FN in $FUNCTIONS; do
    log "  Invoking: ${FN}"

    # Invoke the function with a test event and capture the response
    RESPONSE=$(aws lambda invoke \
      --function-name "${FN}" \
      --invocation-type RequestResponse \
      --payload '{"httpMethod":"GET","path":"/health","source":"gitlab-ci-healthcheck"}' \
      --cli-binary-format raw-in-base64-out \
      --log-type Tail \
      /tmp/lambda-response.json 2>&1 || echo "INVOKE_FAILED")

    # Check for function errors
    FUNC_ERROR=$(cat /tmp/lambda-response.json 2>/dev/null \
      | grep -o '"FunctionError"' || echo "")
    STATUS_CODE=$(echo "$RESPONSE" \
      | grep -o '"StatusCode": [0-9]*' | cut -d' ' -f2 || echo "0")

    if [ "${STATUS_CODE}" = "200" ] && [ -z "${FUNC_ERROR}" ]; then
      RESPONSE_BODY=$(cat /tmp/lambda-response.json 2>/dev/null || echo "empty")
      success "  ${FN} → HTTP 200 (Response: ${RESPONSE_BODY:0:80}...)"
    else
      # Show tail logs (Base64 encoded in the response)
      LOG_TAIL=$(echo "$RESPONSE" \
        | grep -o '"LogResult": "[^"]*"' | cut -d'"' -f4 \
        | base64 -d 2>/dev/null || echo "")
      error "  ${FN} → invocation error (StatusCode=${STATUS_CODE})"
      if [ -n "$LOG_TAIL" ]; then
        log "  Tail logs:"
        echo "$LOG_TAIL" | tail -20
      fi
      INVOKE_FAILURES=$(( INVOKE_FAILURES + 1 ))
    fi
  done

  if [ $INVOKE_FAILURES -gt 0 ]; then
    error "${INVOKE_FAILURES} function(s) failed health check invocation"
    exit 1
  fi
fi

# ==============================================================================
# CHECK 3 — CloudWatch error rate check (last 5 minutes)
# ==============================================================================
log ""
log "Check 3: CloudWatch error metrics (last 5 min)"

NOW=$(date -u +%s)
FIVE_MIN_AGO=$(( NOW - 300 ))
CW_START=$(date -u -d "@${FIVE_MIN_AGO}" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null \
  || date -u -r "${FIVE_MIN_AGO}" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null \
  || echo "")

if [ -n "$CW_START" ] && [ -n "$FUNCTIONS" ]; then
  for FN in $FUNCTIONS; do
    ERROR_COUNT=$(aws cloudwatch get-metric-statistics \
      --namespace AWS/Lambda \
      --metric-name Errors \
      --dimensions Name=FunctionName,Value="${FN}" \
      --start-time "${CW_START}" \
      --end-time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
      --period 300 \
      --statistics Sum \
      --query "Datapoints[0].Sum" \
      --output text 2>/dev/null || echo "0")

    ERROR_COUNT="${ERROR_COUNT:-0}"
    ERROR_COUNT="${ERROR_COUNT//None/0}"   # replace "None" with "0"

    if [ "${ERROR_COUNT%.*}" -gt 0 ] 2>/dev/null; then
      warn "  ${FN} had ${ERROR_COUNT} error(s) in the last 5 minutes"
    else
      success "  ${FN} → 0 errors in last 5 min"
    fi
  done
else
  warn "  Could not calculate CW time range — skipping CloudWatch check"
fi

log ""
success "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
success " Health check PASSED for stage '${STAGE}' ✓"
success "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
