#!/bin/sh
set -e

if [ "$RUN_MIGRATIONS" = "true" ]; then
    php artisan migrate --force
fi
php artisan optimize

exec "$@"
