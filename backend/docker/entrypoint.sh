#!/usr/bin/env sh
set -e

if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
  DB_PATH="${DB_DATABASE:-/var/www/html/database/database.sqlite}"
  mkdir -p "$(dirname "$DB_PATH")"
  touch "$DB_PATH"
fi

if [ -z "$APP_KEY" ]; then
  echo "Warning: APP_KEY is not set; generating an ephemeral key (set APP_KEY in production env!)."
  php artisan key:generate --force --no-interaction
fi

php artisan migrate --force --no-interaction
php artisan config:cache
php artisan route:cache

exec php artisan serve --host=0.0.0.0 --port="${PORT:-8000}"
