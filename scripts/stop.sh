#!/usr/bin/env bash
# End of session: stop services first (otherwise database connection errors will occur), then the database.
set -euo pipefail
cd "$(dirname "$0")"
source ./_common.sh

for s in "${SERVICES_STOP[@]}"; do
  echo "==> Stopping $s (min-instances=0)..."
  gcloud run services update "$s" --region "$REGION" --min-instances 0 --quiet
done

echo "==> Stopping Cloud SQL..."
gcloud sql instances patch "$SQL_INSTANCE" --activation-policy=NEVER --quiet

echo
echo "Verification:"
gcloud sql instances describe "$SQL_INSTANCE" --format='value(state,settings.activationPolicy)'
gcloud run services list --region "$REGION" \
  --format="table(metadata.name,spec.template.metadata.annotations.'autoscaling.knative.dev/minScale')"
echo
echo "Expected: STOPPED NEVER, and minScale for services should be empty or 0."
echo "Cloud SQL disk storage and backups continue to incur charges."