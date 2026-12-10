#!/usr/bin/env bash
set -euo pipefail
base=http://127.0.0.1:8081/api
scratch=$(mktemp)
trap 'rm -f "$scratch"' EXIT

check() {
  local want=$1 method=$2 route=$3 actual
  shift 3
  actual=$(curl --silent --show-error --max-time 8 --output "$scratch" \
    --write-out '%{http_code}' --request "$method" "$base$route" "$@")
  printf '%s %s → %s (expected %s)\n' "$method" "$route" "$actual" "$want"
  if [[ -s "$scratch" ]]; then cat "$scratch"; printf '\n'; fi
  [[ "$actual" == "$want" ]]
}

date -u
docker compose ps
check 200 GET /health
json=(-H 'Content-Type: application/json')
check 400 POST /items "${json[@]}" -d '{"name":"Invalid demo record","quantity":-1}'
check 201 POST /items "${json[@]}" -d '{"name":"Week 14 demo item","quantity":3}'
id=$(python3 -c 'import json,sys; print(json.load(sys.stdin)["itemId"])' < "$scratch")
check 200 GET "/items/$id"
check 200 PUT "/items/$id" "${json[@]}" -d '{"name":"Week 14 demo item","quantity":8}'
echo 'Persistence: recreate API container, keep SQLite volume'
docker compose up -d --force-recreate --wait api
check 200 GET "/items/$id"
python3 -c 'import json,sys; item=json.load(sys.stdin); assert item["itemId"] == sys.argv[1] and item["quantity"] == 8' "$id" < "$scratch"
echo 'Failure and recovery: stop/start API'
docker compose stop api
trap 'docker compose start api >&2 || true; rm -f "$scratch"' EXIT
check 502 GET /health
docker compose up -d --wait api
trap 'rm -f "$scratch"' EXIT
check 200 GET /health
check 200 GET "/items/$id"
check 204 DELETE "/items/$id"
check 404 GET "/items/$id"
docker compose ps
echo 'PASS: CRUD, validation, container recreation persistence and recovery'
