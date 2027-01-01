#!/usr/bin/env bash
# Session startup: start the database first, then the services (with always-allocated CPU and a single instance).
set -euo pipefail
cd "$(dirname "$0")"
source ./_common.sh

echo "==> Starting Cloud SQL..."
gcloud sql instances patch "$SQL_INSTANCE" --activation-policy=ALWAYS --quiet

echo "==> Waiting for the database to become RUNNABLE..."
for i in $(seq 1 30); do
  state="$(gcloud sql instances describe "$SQL_INSTANCE" --format='value(state)')"
  [[ "$state" == "RUNNABLE" ]] && break
  echo "   state: $state (attempt $i/30)"
  sleep 10
done
if [[ "$state" != "RUNNABLE" ]]; then
  echo "Database failed to start within 5 minutes, skipping service startup."
  exit 1
fi

for s in "${SERVICES_START[@]}"; do
  echo "==> Starting $s (min-instances=1)..."
  gcloud run services update "$s" --region "$REGION" --min-instances 1 --quiet
done

echo
echo "Done. Check /health and logs. After prolonged downtime, trigger the admin"
echo "ingestion routes (/admin/snapshot/daily, /admin/sync/player-history) to catch up."
echo "When finished, run ./stop.sh"