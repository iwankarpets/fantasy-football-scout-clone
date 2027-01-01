#!/usr/bin/env bash
# Shared settings for start.sh and stop.sh. Values can be overridden via environment variables.
PROJECT_ID="${PROJECT_ID:-fantasy-football-scout-519008}"
REGION="${REGION:-europe-central2}"
SQL_INSTANCE="${SQL_INSTANCE:-ffs-pg}"

# Startup order: from dependencies to dependent services.
SERVICES_START=(ingestion-service user-service analytics-service notification-service)
# Shutdown order is reversed.
SERVICES_STOP=(notification-service analytics-service user-service ingestion-service)

# Guard against running in the wrong project (useful when managing multiple gcloud accounts).
ACTIVE_PROJECT="$(gcloud config get-value project 2>/dev/null)"
if [[ "$ACTIVE_PROJECT" != "$PROJECT_ID" ]]; then
  echo "Active gcloud project: '$ACTIVE_PROJECT', expected '$PROJECT_ID'."
  echo "Switch configuration (gcloud config configurations activate ffs) or set PROJECT_ID."
  exit 1
fi
echo "Project: $PROJECT_ID   Region: $REGION   Database: $SQL_INSTANCE" 