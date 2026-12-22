#!/usr/bin/env bash
# Установка PiskiWorld на VPS рядом с другими играми. Можно запускать повторно: обновит и сохранит настройки.
# curl -fsSL https://raw.githubusercontent.com/lolte1/piskiworld/main/deploy/install.sh | bash
set -euo pipefail
NAME=piskiworld
PORT=${PORT:-3001}
REPO=https://github.com/lolte1/piskiworld.git
HOST=${HOST:-$NAME.176-223-139-198.sslip.io}

[ "$(id -u)" = 0 ] || { echo "Запускать от root"; exit 1; }

# Ubuntu иногда ставит обновления в фоне — ждём до 10 минут
for i in $(seq 1 60); do fuser /var/lib/dpkg/lock-frontend >/dev/null 2>&1 || break; echo "Жду, пока Ubuntu закончит обновления..."; sleep 10; done

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
command -v git >/dev/null || apt-get install -y git
command -v caddy >/dev/null || { echo "Caddy не найден: сначала должна стоять Шахматная арена"; exit 1; }

# порт не должен быть занят чужой службой
if ss -ltn "sport = :$PORT" | grep -q LISTEN && ! systemctl is-active --quiet $NAME; then
  echo "Порт $PORT уже занят. Запустите так: PORT=3002 bash install.sh"; exit 1
fi

# Caddy: у каждой игры свой файл сайта
mkdir -p /etc/caddy/sites
if ! grep -q 'import sites' /etc/caddy/Caddyfile; then
  mv /etc/caddy/Caddyfile /etc/caddy/sites/chessarena.caddy
  echo 'import sites/*.caddy' > /etc/caddy/Caddyfile
fi

git config --global --get-all safe.directory 2>/dev/null | grep -qx /opt/$NAME || git config --global --add safe.directory /opt/$NAME
id $NAME >/dev/null 2>&1 || useradd --system --home /opt/$NAME --shell /usr/sbin/nologin $NAME
if [ -d /opt/$NAME/.git ]; then
  git -C /opt/$NAME fetch -q origin && git -C /opt/$NAME reset -q --hard origin/main
else
  git clone -q $REPO /opt/$NAME
fi
cd /opt/$NAME && npm ci --omit=dev --silent
chown -R $NAME:$NAME /opt/$NAME

# настройки: порт берём новый, остальное, что дописано руками, сохраняем
touch /etc/$NAME.env && chmod 600 /etc/$NAME.env
grep -v '^PORT=\|^NODE_ENV=' /etc/$NAME.env > /tmp/$NAME.env || true
{ echo "PORT=$PORT"; echo "NODE_ENV=production"; cat /tmp/$NAME.env; } > /etc/$NAME.env && rm -f /tmp/$NAME.env

cat > /etc/systemd/system/$NAME.service <<UNIT
[Unit]
Description=PiskiWorld
After=network-online.target
[Service]
User=$NAME
WorkingDirectory=/opt/$NAME
EnvironmentFile=/etc/$NAME.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3
MemoryMax=400M
[Install]
WantedBy=multi-user.target
UNIT

printf '%s {\n encode gzip\n reverse_proxy 127.0.0.1:%s\n}\n' "$HOST" "$PORT" > /etc/caddy/sites/$NAME.caddy

# автообновление раз в минуту, но только когда нет идущих партий
cat > /usr/local/bin/$NAME-update <<'UPD'
#!/usr/bin/env bash
exec bash /opt/piskiworld/deploy/update.sh
UPD
chmod +x /usr/local/bin/$NAME-update /opt/$NAME/deploy/update.sh
printf '[Service]\nType=oneshot\nExecStart=/usr/local/bin/%s-update\n' $NAME > /etc/systemd/system/$NAME-update.service
printf '[Timer]\nOnBootSec=1min\nOnUnitActiveSec=1min\n[Install]\nWantedBy=timers.target\n' > /etc/systemd/system/$NAME-update.timer

systemctl daemon-reload
systemctl enable -q --now $NAME $NAME-update.timer
systemctl restart $NAME
caddy validate --config /etc/caddy/Caddyfile >/dev/null && systemctl reload caddy
sleep 2
systemctl is-active --quiet $NAME && echo "Готово: https://$HOST" || { echo "Игра не запустилась, лог:"; journalctl -u $NAME -n 20 --no-pager; }
