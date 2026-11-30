FROM php:8.5-apache
WORKDIR /var/www/html

RUN a2enmod rewrite
RUN a2enmod actions

RUN apt update && apt install -y zip git ca-certificates

# Composer se toma de su imagen oficial para no depender del hash del instalador, que cambia con cada versión
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer

COPY ./Business/composer.json .
RUN composer install --no-interaction

# El código va dentro de la imagen para la nube; en docker compose los volúmenes lo reemplazan
COPY ./Business/public ./public
COPY ./Business/src ./src
COPY ./Business/tests ./tests
COPY ./Business/phpunit.xml .
RUN composer dump-autoload

RUN sed -i 's/DocumentRoot.*$/DocumentRoot \/var\/www\/html\/public/' /etc/apache2/sites-enabled/000-default.conf

COPY ./Business/docker-entrypoint.sh /usr/local/bin/gym-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/gym-entrypoint && chmod +x /usr/local/bin/gym-entrypoint

ENV PORT=80
EXPOSE 80
ENTRYPOINT ["gym-entrypoint"]
CMD ["apache2-foreground"]
