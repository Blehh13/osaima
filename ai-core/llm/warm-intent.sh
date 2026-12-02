#!/bin/sh
# Warm the intent model once it is listening: the first request pages the model
# in from the live medium (100 s from an ISO in a VM), so do it before the user
# asks rather than on their first request. Never fails the service.
port="${OSAIMA_INTENT_PORT:-8081}"
for _ in $(seq 1 120); do
	curl -sf -m 2 "http://127.0.0.1:$port/health" >/dev/null 2>&1 && break
	sleep 1
done
curl -s -m 300 "http://127.0.0.1:$port/v1/chat/completions" -H 'Content-Type: application/json' \
	-d '{"messages":[{"role":"user","content":"open the terminal"}],"max_tokens":8}' >/dev/null 2>&1
exit 0
