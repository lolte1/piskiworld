#!/usr/bin/env bash
# Тянет main из GitHub и перезапускает игру, только когда никто не играет
set -e
NAME=piskiworld
# папка принадлежит пользователю игры, а обновление идёт от root — разрешаем git работать с ней
git config --global --get-all safe.directory 2>/dev/null | grep -qx /opt/$NAME || git config --global --add safe.directory /opt/$NAME
cd /opt/$NAME
git fetch -q origin
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && exit 0
PORT=$(grep '^PORT=' /etc/$NAME.env | cut -d= -f2)
if curl -fs "127.0.0.1:${PORT:-3001}/api/busy" | grep -q '"busy":true'; then
  echo "Есть обновление, жду конца партий"; exit 0
fi
OLD=$(git rev-parse HEAD)
git reset -q --hard origin/main
git diff --quiet "$OLD" HEAD -- package-lock.json || npm ci --omit=dev --silent
chown -R $NAME:$NAME /opt/$NAME
systemctl restart $NAME
echo "обновлено до $(git rev-parse --short HEAD)"
