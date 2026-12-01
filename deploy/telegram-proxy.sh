#!/usr/bin/env bash
# SOCKS5-прокси для бота Пушка — запускать на МАЛЕНЬКОМ VPS ЗА РУБЕЖОМ (не на основном сервере).
# Нужен, если с основного сервера в РФ недоступен api.telegram.org. Через прокси идут только
# запросы бота к Telegram; база и данные клиентов остаются на сервере в России.
#
#   sudo bash telegram-proxy.sh <IP основного сервера>
#
# Прокси пускает только этот IP, с логином и паролем. В конце печатает строку TELEGRAM_PROXY=…
# для .env основного сервера.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Запусти через sudo"; exit 1; }
MAIN_IP="${1:-}"
[ -n "$MAIN_IP" ] || { echo "Укажи IP основного сервера: sudo bash telegram-proxy.sh 1.2.3.4"; exit 1; }

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq && apt-get install -y -qq docker.io curl openssl >/dev/null
systemctl enable --now docker >/dev/null

curl -s -m 10 -o /dev/null https://api.telegram.org || { echo "Отсюда Telegram тоже недоступен — нужен VPS в другой стране"; exit 1; }

USER_NAME=pushok
PASS=$(openssl rand -hex 16)
docker rm -f tg-proxy >/dev/null 2>&1 || true
docker run -d --name tg-proxy --restart unless-stopped -p 1080:1080 \
  -e PROXY_USER="$USER_NAME" -e PROXY_PASSWORD="$PASS" \
  -e ALLOWED_IPS="$MAIN_IP" -e ALLOWED_DEST_FQDN="api.telegram.org" \
  serjs/go-socks5-proxy >/dev/null
# Защита — в самом прокси: пароль, только IP основного сервера и только api.telegram.org.
# (ufw тут не помогает: Docker публикует порты в обход него.)

MY_IP=$(curl -s -m 10 https://ifconfig.me)
echo
echo "Готово. Добавь на ОСНОВНОМ сервере в my-psydog/.env строку:"
echo
echo "TELEGRAM_PROXY=socks5://$USER_NAME:$PASS@$MY_IP:1080"
echo
echo "и выполни там: docker compose up -d"
