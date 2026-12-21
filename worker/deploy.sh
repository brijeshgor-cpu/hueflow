#!/usr/bin/env bash
# Deploy the leaderboard Worker with the Cloudflare API. Needs CF_ACCOUNT and KV_ID, and an authorised API
# (a token in CF_TOKEN, or a proxy that adds it).
set -euo pipefail
cd "$(dirname "$0")"
python3 build.py
: "${CF_ACCOUNT:?set CF_ACCOUNT}"; : "${KV_ID:?set KV_ID (the bg27-hueflow KV namespace)}"
AUTH=(); [ -n "${CF_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $CF_TOKEN")
META=$(printf '{"main_module":"worker.js","compatibility_date":"2025-06-01","bindings":[{"type":"kv_namespace","name":"KV","namespace_id":"%s"}]}' "$KV_ID")
curl -sf "${AUTH[@]}" -X PUT "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT/workers/scripts/bg27-hueflow" \
  -F "metadata=$META;type=application/json" -F "worker.js=@dist/worker.js;type=application/javascript+module" | python3 -c "import sys,json;d=json.load(sys.stdin);print('deployed' if d['success'] else d['errors'])"
curl -sf "${AUTH[@]}" -X POST "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT/workers/scripts/bg27-hueflow/subdomain" -H 'content-type: application/json' -d '{"enabled":true}' >/dev/null && echo "https://bg27-hueflow.fc27-fpl.workers.dev"
