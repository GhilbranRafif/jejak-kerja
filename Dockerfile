FROM composer:2 AS vendor
WORKDIR /app
COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --ignore-platform-reqs
COPY backend/ .
RUN composer dump-autoload --no-dev --no-scripts --classmap-authoritative --ignore-platform-reqs

FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM dunglas/frankenphp:1-php8.4-bookworm
RUN install-php-extensions pdo_mysql gd opcache \
    && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && setcap CAP_NET_BIND_SERVICE=+eip /usr/local/bin/frankenphp
COPY docker/php.ini $PHP_INI_DIR/conf.d/zz-app.ini
COPY docker/Caddyfile docker/entrypoint.sh /app/docker/
COPY --from=vendor --chown=www-data:www-data /app /app/backend
COPY --from=web /app/dist /app/web
RUN chmod +x /app/docker/entrypoint.sh && chown -R www-data:www-data /config/caddy /data/caddy
WORKDIR /app/backend
USER www-data
ENTRYPOINT ["/app/docker/entrypoint.sh"]
CMD ["frankenphp", "run", "--config", "/app/docker/Caddyfile"]
