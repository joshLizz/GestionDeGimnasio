#!/bin/sh
set -e

# En Render el puerto lo asigna la plataforma; en docker compose queda en 80
PORT="${PORT:-80}"
sed -ri "s/^Listen [0-9]+/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-enabled/000-default.conf

# En local el .env llega montado desde la carpeta Data; en la nube se arma con las variables del servicio
ARCHIVO=/var/www/html/.env
if [ ! -f "$ARCHIVO" ]; then
    for nombre in DB_HOST DB_USER DB_PASSW DB_NAME; do
        eval "valor=\${$nombre:-}"
        if [ -z "$valor" ]; then
            echo "[datos] Falta la variable $nombre y no existe el archivo .env" >&2
            exit 1
        fi
    done

    for nombre in DB_HOST DB_PORT DB_USER DB_PASSW DB_NAME DB_SSL DB_SSL_CA DB_SSL_VERIFY INTERNAL_KEY; do
        eval "valor=\${$nombre:-}"
        valor="$(printf '%s' "$valor" | tr -d '\r\n')"
        case "$valor" in
            *\'*)
                echo "[datos] La variable $nombre no puede contener comillas simples" >&2
                exit 1 ;;
        esac
        if [ -n "$valor" ]; then
            printf "%s='%s'\n" "$nombre" "$valor"
        fi
    done > "$ARCHIVO"

    chown www-data:www-data "$ARCHIVO"
    chmod 640 "$ARCHIVO"
fi

exec docker-php-entrypoint "$@"
