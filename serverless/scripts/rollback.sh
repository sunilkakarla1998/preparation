#!/usr/bin/env bash
# ==============================================================================
# scripts/rollback.sh — Automated Rollback for Lambda (Serverless Framework)
# ==============================================================================
# Usage:  bash scripts/rollback.sh <stage>
#         bash scripts/rollback.sh dev
#         bash scripts/rollback.sh prod
#
# ROLLBACK STRATEGY:
#   Serverless Framework uploads every deployment as a versioned zip to S3 and
#   records a CloudFormation change set. Rolling back means:
#
#   Method A — Serverless rollback (primary, recommended):
#     serverless rollback --timestamp <previous-deployment-timestamp>
#     Re-deploys the previous CloudFormation stack + previous Lambda zip.
#     Preserves the exact prior state including all resource config.
#
#   Method B — Lambda version rollback (fallback):
#     If Method A fails (e.g. S3 artifact was deleted), we use Lambda's
#     built-in versioning to point the $LATEST alias to the previous version.
#
#   Method C — CloudFormation rollback (last resort):
#     aws cloudformation cancel-update-stack + continue-rollback-stack
#     Triggers CloudFormation's own rollback to the last stable state.
#
# HOW IT FINDS THE ROLLBACK TIMESTAMP:
#   Reads .deploy-state/<stage>-last-success.json written by deploy.sh.
#   That file stores { "rollbackTimestamp": "..." } — the deployment before
#   the one that succeeded, i.e. where to roll back TO.
# ==============================================================================

set -euo pipefail

# ── Arguments ─────────────────────────────────────────────────────────────────
STAGE="${1:-dev}"
SLS_BINARY="${SLS_BINARY:-./node_modules/.bin/serverless}"
STATE_DIR=".deploy-state"
STATE_FILE="${STATE_DIR}/${STAGE}-last-success.json"

# ── Colours ───────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log()     { echo -e "${BLUE}[rollback]${NC} $*"; }
success() { echo -e "${GREEN}[rollback] ✓ $*${NC}"; }
warn()    { echo -e "${YELLOW}[rollback] ⚠ $*${NC}"; }
error()   { echo -e "${RED}[rollback] ✗ $*${NC}"; }

# ── Helper: get service name from serverless.yml ──────────────────────────────
get_service() {
  grep -m1 '^service:' serverless.yml | awk '{print $2}' | tr -d "'\"" 2>/dev/null || echo "service"
}

# ==============================================================================
# STEP 1 — READ ROLLBACK TARGET FROM STATE FILE
# ==============================================================================
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log " ROLLBACK initiated for stage: ${STAGE}"
log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
log ""
log "Step 1: Reading rollback target from state file"

ROLLBACK_TIMESTAMP=""

if [ -f "${STATE_FILE}" ]; then
  log "Found state file: ${STATE_FILE}"

  # Parse the rollbackTimestamp using grep (no jq dependency)
  ROLLBACK_TIMESTAMP=$(grep -o '"rollbackTimestamp": *"[^"]*"' "${STATE_FILE}" \
    | cut -d'"' -f4 | head -1 || echo "")

  DEPLOYED_AT=$(grep -o '"deployedAt": *"[^"]*"' "${STATE_FILE}" \
    | cut -d'"' -f4 | head -1 || echo "unknown")

  COMMIT_SHA=$(grep -o '"commitSha": *"[^"]*"' "${STATE_FILE}" \
    | cut -d'"' -f4 | head -1 || echo "unknown")

  log "  Last successful deploy : ${DEPLOYED_AT}"
  log "  Commit SHA             : ${COMMIT_SHA}"
  log "  Rollback target TS     : ${ROLLBACK_TIMESTAMP:-<none — first deploy>}"
else
  warn "State file not found: ${STATE_FILE}"
  warn "Falling back to listing all deployments and picking second-latest"
fi

# ==============================================================================
# STEP 2 — DETERMINE ROLLBACK TIMESTAMP
# ==============================================================================
log ""
log "Step 2: Determining rollback timestamp"

if [ -z "${ROLLBACK_TIMESTAMP}" ]; then
  # State file missing or timestamp not recorded — fetch all deployment timestamps
  # and pick the second most recent (the one before the current deployment)
  log "Fetching deployment history from Serverless..."

  ALL_TIMESTAMPS=$(${SLS_BINARY} deploy list --stage "${STAGE}" 2>/dev/null \
    | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z' \
    | sort -r \
    || echo "")

  if [ -z "$ALL_TIMESTAMPS" ]; then
    error "No deployment history found for stage '${STAGE}'"
    error "Cannot roll back — no previous deployment exists"
    exit 1
  fi

  TS_COUNT=$(echo "$ALL_TIMESTAMPS" | wc -l | tr -d ' ')
  log "Found ${TS_COUNT} deployment(s) in history"

  if [ "$TS_COUNT" -lt 2 ]; then
    error "Only 1 deployment found for stage '${STAGE}' — no previous version to roll back to"
    exit 1
  fi

  # Second line = second most recent = the deployment BEFORE the current one
  ROLLBACK_TIMESTAMP=$(echo "$ALL_TIMESTAMPS" | sed -n '2p')
  log "Rollback target (second most recent): ${ROLLBACK_TIMESTAMP}"
fi

success "Will roll back to timestamp: ${ROLLBACK_TIMESTAMP}"

# ==============================================================================
# STEP 3 — EXECUTE ROLLBACK (Method A: serverless rollback)
# ==============================================================================
log ""
log "Step 3: Executing Serverless rollback"
log "Command: serverless rollback --stage ${STAGE} --timestamp ${ROLLBACK_TIMESTAMP}"
log ""

ROLLBACK_START=$(date -u +%s)

if ${SLS_BINARY} rollback \
    --stage "${STAGE}" \
    --timestamp "${ROLLBACK_TIMESTAMP}" \
    --verbose; then

  ROLLBACK_END=$(date -u +%s)
  ROLLBACK_DURATION=$(( ROLLBACK_END - ROLLBACK_START ))
  success "Serverless rollback completed in ${ROLLBACK_DURATION}s"

else
  warn "Serverless rollback (Method A) failed — trying Lambda version rollback (Method B)"

  # ==============================================================================
  # STEP 3B — FALLBACK: Lambda version rollback
  # ==============================================================================
  log ""
  log "Step 3B: Lambda version rollback (direct Lambda API)"

  SERVICE=$(get_service)
  FUNCTIONS=$(aws lambda list-functions \
    --query "Functions[?starts_with(FunctionName, '${SERVICE}-${STAGE}')].FunctionName" \
    --output text 2>/dev/null || echo "")

  if [ -z "$FUNCTIONS" ]; then
    error "No Lambda functions found matching '${SERVICE}-${STAGE}-*'"
    # Last resort: CloudFormation rollback
    log "Step 3C: CloudFormation rollback (last resort)"
    STACK_NAME="${SERVICE}-${STAGE}"
    STACK_STATUS=$(aws cloudformation describe-stacks \
      --stack-name "${STACK_NAME}" \
      --query "Stacks[0].StackStatus" \
      --output text 2>/dev/null || echo "UNKNOWN")

    log "Current stack status: ${STACK_STATUS}"

    if [[ "${STACK_STATUS}" == *"FAILED"* ]] || [[ "${STACK_STATUS}" == *"ROLLBACK"* ]]; then
      log "Triggering CloudFormation continue-rollback..."
      aws cloudformation continue-update-rollback \
        --stack-name "${STACK_NAME}" || true
    else
      log "Stack status '${STACK_STATUS}' — CloudFormation rollback not applicable"
    fi
    exit 1
  fi

  ALL_FN_ROLLBACK_SUCCESS=true

  for FN in $FUNCTIONS; do
    log "  Rolling back function: ${FN}"

    # Get all published versions sorted descending
    VERSIONS=$(aws lambda list-versions-by-function \
      --function-name "${FN}" \
      --query "sort_by(Versions, &LastModified)[-2:].Version" \
      --output text 2>/dev/null || echo "")

    # Get the second-to-last published version (previous stable version)
    PREV_VERSION=$(echo "$VERSIONS" | awk '{print $1}')

    if [ -z "${PREV_VERSION}" ] || [ "${PREV_VERSION}" = "\$LATEST" ]; then
      warn "  No previous published version found for ${FN} — skipping"
      ALL_FN_ROLLBACK_SUCCESS=false
      continue
    fi

    log "  Previous version: ${PREV_VERSION}"

    # Get the code location of the previous version and re-publish it
    PREV_CODE_LOCATION=$(aws lambda get-function \
      --function-name "${FN}" \
      --qualifier "${PREV_VERSION}" \
      --query "Code.Location" \
      --output text 2>/dev/null || echo "")

    if [ -n "${PREV_CODE_LOCATION}" ]; then
      # Download the previous version's zip and re-deploy it
      TEMP_ZIP="/tmp/${FN}-rollback.zip"
      log "  Downloading previous version code..."
      curl -s -o "${TEMP_ZIP}" "${PREV_CODE_LOCATION}"

      log "  Updating function code to previous version..."
      aws lambda update-function-code \
        --function-name "${FN}" \
        --zip-file "fileb://${TEMP_ZIP}" \
        --publish > /dev/null

      rm -f "${TEMP_ZIP}"
      success "  ${FN} rolled back to version ${PREV_VERSION}"
    else
      error "  Could not retrieve code for ${FN} version ${PREV_VERSION}"
      ALL_FN_ROLLBACK_SUCCESS=false
    fi
  done

  if [ "$ALL_FN_ROLLBACK_SUCCESS" = false ]; then
    error "Method B partial failure — some functions may not have rolled back"
    exit 1
  fi
fi

# ==============================================================================
# STEP 4 — VERIFY ROLLED-BACK FUNCTIONS
# ==============================================================================
log ""
log "Step 4: Verifying Lambda states after rollback"

SERVICE=$(get_service)
FUNCTIONS=$(aws lambda list-functions \
  --query "Functions[?starts_with(FunctionName, '${SERVICE}-${STAGE}')].FunctionName" \
  --output text 2>/dev/null || echo "")

if [ -n "$FUNCTIONS" ]; then
  # Wait for all functions to stabilise (Lambda updates are async)
  MAX_WAIT=60
  WAITED=0
  while [ $WAITED -lt $MAX_WAIT ]; do
    ALL_STABLE=true
    for FN in $FUNCTIONS; do
      UPDATE_STATUS=$(aws lambda get-function \
        --function-name "${FN}" \
        --query "Configuration.LastUpdateStatus" \
        --output text 2>/dev/null || echo "Unknown")
      if [ "$UPDATE_STATUS" = "InProgress" ]; then
        ALL_STABLE=false
        break
      fi
    done
    if [ "$ALL_STABLE" = true ]; then
      break
    fi
    log "  Waiting for Lambda updates to complete... (${WAITED}/${MAX_WAIT}s)"
    sleep 5
    WAITED=$(( WAITED + 5 ))
  done

  for FN in $FUNCTIONS; do
    STATE=$(aws lambda get-function \
      --function-name "${FN}" \
      --query "Configuration.State" \
      --output text 2>/dev/null || echo "Unknown")
    UPDATE_STATUS=$(aws lambda get-function \
      --function-name "${FN}" \
      --query "Configuration.LastUpdateStatus" \
      --output text 2>/dev/null || echo "Unknown")

    if [ "$STATE" = "Active" ]; then
      success "  ${FN} → ${STATE} (${UPDATE_STATUS})"
    else
      error "  ${FN} → ${STATE} (${UPDATE_STATUS}) — unhealthy after rollback!"
    fi
  done
fi

# ==============================================================================
# STEP 5 — UPDATE STATE FILE
# ==============================================================================
log ""
log "Step 5: Updating deployment state file"

cat > "${STATE_FILE}" <<EOF
{
  "stage":            "${STAGE}",
  "status":           "rolled-back",
  "rolledBackAt":     "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "rolledBackTo":     "${ROLLBACK_TIMESTAMP}",
  "triggeredBy":      "${GITLAB_USER_LOGIN:-ci-auto}",
  "pipelineId":       "${CI_PIPELINE_ID:-local}"
}
EOF

success "State file updated"

log ""
success "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
success " Rollback for '${STAGE}' COMPLETED ✓"
success " Rolled back to: ${ROLLBACK_TIMESTAMP}"
success "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
