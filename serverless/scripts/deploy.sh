#!/usr/bin/env bash
# ==============================================================================
# scripts/deploy.sh — Deploy Lambda via Serverless Framework
# ==============================================================================
# Usage:  bash scripts/deploy.sh <stage>
#         bash scripts/deploy.sh dev
#         bash scripts/deploy.sh staging
#         bash scripts/deploy.sh prod
#
# What this script does:
#   1. Pre-flight AWS connectivity check
#   2. Capture the current (pre-deploy) deployment timestamp → rollback anchor
#   3. Run `serverless deploy`
#   4. Post-deploy: verify Lambda functions are in Active state
#   5. Run health check against deployed endpoints
#   6. Save successful deployment state for rollback
# ==============================================================================

set -euo pipefail   # exit on error (-e), unset var error (-u), pipe failure (-o pipefail)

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
NC='\033[0m'   # no colour

log()     { echo -e "${BLUE}[deploy]${NC} $*"; }
success() { echo -e "${GREEN}[deploy] ✓ $*${NC}"; }
warn()    { echo -e "${YELLOW}[deploy] ⚠ $*${NC}"; }
error()   { echo -e "${RED}[deploy] ✗ $*${NC}"; }

# ── Helper: get current epoch timestamp ───────────────────────────────────────
timestamp() { date -u +%s; }

# ==============================================================================
# STEP 1 — PRE-FLIGHT CHECKS
# ==============================================================================
log "━━━━ Step 1: Pre-flight checks (stage=${STAGE}) ━━━━"

# Verify required env vars are set
REQUIRED_VARS=(AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_DEFAULT_REGION)
for var in "${REQUIRED_VARS[@]}"; do
  if [ -z "${!var:-}" ]; then
    error "Required environment variable \$${var} is not set"
    exit 1
  fi
done
success "All required environment variables are set"

# Check AWS connectivity + print caller identity (confirms credentials work)
log "Checking AWS credentials..."
CALLER=$(aws sts get-caller-identity --output json 2>&1)
if [ $? -ne 0 ]; then
  error "AWS credential check failed:"
  echo "$CALLER"
  exit 1
fi
AWS_ACCOUNT=$(echo "$CALLER" | grep -o '"Account": "[^"]*"' | cut -d'"' -f4)
AWS_ARN=$(echo    "$CALLER" | grep -o '"Arn": "[^"]*"'     | cut -d'"' -f4)
success "AWS account: ${AWS_ACCOUNT} | ARN: ${AWS_ARN}"

# Check Serverless is installed
if [ ! -f "$SLS_BINARY" ]; then
  error "Serverless binary not found at ${SLS_BINARY}. Run: npm ci"
  exit 1
fi
SLS_VERSION=$($SLS_BINARY --version 2>/dev/null | head -1 || echo "unknown")
success "Serverless version: ${SLS_VERSION}"

# ==============================================================================
# STEP 2 — CAPTURE PRE-DEPLOY STATE (rollback anchor)
# ==============================================================================
log "━━━━ Step 2: Capturing pre-deploy state for rollback ━━━━"

mkdir -p "${STATE_DIR}"

# Get the list of existing deployments (timestamps) from S3 deployment bucket
# Serverless stores its state at: s3://<deployment-bucket>/<service>/<stage>/state.json
# We use `serverless deploy list` to get timestamps
PREV_DEPLOYMENTS=$(${SLS_BINARY} deploy list --stage "${STAGE}" 2>/dev/null || echo "")
PREV_TIMESTAMP=""

if [ -n "$PREV_DEPLOYMENTS" ]; then
  # Extract the most recent timestamp — format: "2024-01-15T10:30:00.000Z"
  PREV_TIMESTAMP=$(echo "$PREV_DEPLOYMENTS" \
    | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z' \
    | sort -r \
    | head -1)
  log "Previous deployment timestamp (rollback anchor): ${PREV_TIMESTAMP:-none}"
else
  warn "No previous deployments found — first deploy for stage '${STAGE}'"
fi

# ==============================================================================
# STEP 3 — DEPLOY
# ==============================================================================
log "━━━━ Step 3: Deploying to ${STAGE} ━━━━"
log "Commit: ${CI_COMMIT_SHORT_SHA:-local} | Branch: ${CI_COMMIT_REF_NAME:-local}"

DEPLOY_START=$(timestamp)

# Run serverless deploy
# --force   : deploy even if the package hash hasn't changed (safe in CI)
# --verbose : show CloudFormation change set details
if ! ${SLS_BINARY} deploy \
    --stage "${STAGE}" \
    --verbose; then
  error "Serverless deploy FAILED on stage '${STAGE}'"
  # Write failure marker so the caller can read it
  echo "{\"status\": \"failed\", \"stage\": \"${STAGE}\", \"at\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}" \
    > "${STATE_DIR}/${STAGE}-last-failure.json"
  exit 1
fi

DEPLOY_END=$(timestamp)
DEPLOY_DURATION=$(( DEPLOY_END - DEPLOY_START ))
success "Deployment completed in ${DEPLOY_DURATION}s"

# ==============================================================================
# STEP 4 — POST-DEPLOY: VERIFY LAMBDA FUNCTION STATES
# ==============================================================================
log "━━━━ Step 4: Verifying Lambda function states ━━━━"

# Get the service name from serverless.yml
SERVICE=$(grep -m1 '^service:' serverless.yml | awk '{print $2}' | tr -d "'\"")

# List all Lambda functions for this service+stage and check they are Active
# Lambda functions follow the naming pattern: <service>-<stage>-<functionName>
FUNCTIONS=$(aws lambda list-functions \
  --query "Functions[?starts_with(FunctionName, '${SERVICE}-${STAGE}')].FunctionName" \
  --output text 2>/dev/null || echo "")

if [ -z "$FUNCTIONS" ]; then
  warn "No Lambda functions found matching '${SERVICE}-${STAGE}-*' — may be a first deploy"
else
  ALL_ACTIVE=true
  for FN in $FUNCTIONS; do
    STATE=$(aws lambda get-function \
      --function-name "$FN" \
      --query "Configuration.State" \
      --output text 2>/dev/null || echo "Unknown")

    UPDATE_STATUS=$(aws lambda get-function \
      --function-name "$FN" \
      --query "Configuration.LastUpdateStatus" \
      --output text 2>/dev/null || echo "Unknown")

    if [ "$STATE" = "Active" ] && [ "$UPDATE_STATUS" = "Successful" ]; then
      success "  ${FN} → State: ${STATE}, Update: ${UPDATE_STATUS}"
    else
      error "  ${FN} → State: ${STATE}, Update: ${UPDATE_STATUS}"
      ALL_ACTIVE=false
    fi
  done

  if [ "$ALL_ACTIVE" = false ]; then
    error "One or more Lambda functions are not in a healthy state"
    exit 1
  fi
fi

# ==============================================================================
# STEP 5 — HEALTH CHECK
# ==============================================================================
log "━━━━ Step 5: Running post-deploy health check ━━━━"

if [ -f "scripts/healthcheck.sh" ]; then
  chmod +x scripts/healthcheck.sh
  bash scripts/healthcheck.sh "${STAGE}"
else
  warn "scripts/healthcheck.sh not found — skipping health check"
fi

# ==============================================================================
# STEP 6 — SAVE SUCCESSFUL DEPLOYMENT STATE
# ==============================================================================
log "━━━━ Step 6: Saving successful deployment state ━━━━"

# Get the timestamp of the deployment we just pushed
NEW_DEPLOYMENTS=$(${SLS_BINARY} deploy list --stage "${STAGE}" 2>/dev/null || echo "")
NEW_TIMESTAMP=$(echo "$NEW_DEPLOYMENTS" \
  | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z' \
  | sort -r \
  | head -1)

# Write state JSON — rollback.sh reads rollbackTimestamp to know where to go back
cat > "${STATE_FILE}" <<EOF
{
  "stage":             "${STAGE}",
  "status":            "success",
  "deployedAt":        "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "commitSha":         "${CI_COMMIT_SHA:-local}",
  "commitRef":         "${CI_COMMIT_REF_NAME:-local}",
  "pipelineId":        "${CI_PIPELINE_ID:-local}",
  "currentTimestamp":  "${NEW_TIMESTAMP}",
  "rollbackTimestamp": "${PREV_TIMESTAMP}",
  "deployDurationSec": ${DEPLOY_DURATION}
}
EOF

success "State saved to ${STATE_FILE}"
log "  Current timestamp  : ${NEW_TIMESTAMP}"
log "  Rollback timestamp : ${PREV_TIMESTAMP:-none (first deploy)}"

success "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
success " Deployment to '${STAGE}' SUCCEEDED ✓"
success "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
