#!/usr/bin/env bash
# Chay Node-RED cho do an tu mat nhom 2 (Linux / macOS)
# Dung:  cd node-red && bash start-nodered.sh
# Token khong duoc ghi trong file nay.

set -euo pipefail
cd "$(dirname "$0")"

if [ -z "${TELEGRAM_BOT_TOKEN:-}" ]; then
  printf "Nhap TELEGRAM_BOT_TOKEN (Enter de bo qua, Telegram se tat): "
  stty -echo || true
  read -r TELEGRAM_BOT_TOKEN || true
  stty echo || true
  printf "\n"
  export TELEGRAM_BOT_TOKEN
fi
if [ -z "${TELEGRAM_CHAT_ID:-}" ]; then
  printf "Nhap TELEGRAM_CHAT_ID (Enter de bo qua): "
  read -r TELEGRAM_CHAT_ID || true
  export TELEGRAM_CHAT_ID
fi

USERDIR="$(pwd)/.node-red"
mkdir -p "$USERDIR"
if [ ! -d "$USERDIR/node_modules" ]; then
  echo "Cai node sqlite va dashboard vao $USERDIR ..."
  cp -f package.json "$USERDIR/package.json"
  (cd "$USERDIR" && npm install --no-fund --no-audit)
fi

echo "Thu muc: $(pwd)"
echo "Editor:  http://127.0.0.1:1880/"
echo "Dashboard: http://127.0.0.1:1880/dashboard/tumat"
exec node-red -u "$USERDIR"
