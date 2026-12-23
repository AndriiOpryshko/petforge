#!/usr/bin/env bash
# Чергова сесія: читає події каналу, але не має shell, мережі та запису файлів.
# Результат - лише ack_event (data/acks.jsonl), рішення приймає людина.
#   duty/run.sh /шлях/до/репо [додаткові прапорці claude]
set -euo pipefail

channel="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$1"
shift

mcp_config="$(printf '{"mcpServers":{"webhook":{"command":"node","args":["--env-file=%s/.env","%s/dist/server.js"]}}}' "$channel" "$channel")"

# DUTY_NO_CHANNEL=1 вимикає доставку подій: для проб прав через `claude -p`.
channel_flags=(--dangerously-load-development-channels server:webhook)
[ -z "${DUTY_NO_CHANNEL:-}" ] || channel_flags=(--no-session-persistence)

exec claude \
  --setting-sources "" \
  --settings "$channel/duty/settings.json" \
  --strict-mcp-config --mcp-config "$mcp_config" \
  --tools "Read,Grep,Glob" \
  --permission-mode dontAsk \
  "${channel_flags[@]}" \
  "$@"
