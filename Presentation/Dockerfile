# Etapa 1: compila la app de Angular con Node 24 y pnpm.
FROM node:24-alpine AS compilacion
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm ng build --configuration production

# Etapa 2: solo los archivos compilados, servidos por nginx.
FROM nginx:1.29-alpine
COPY nginx/seguridad.conf /etc/nginx/snippets/seguridad.conf
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=compilacion /app/dist/Presentation/browser /usr/share/nginx/html
# Servicio de Business dentro de la red de docker compose; se puede cambiar al ejecutar.
# En Render: API_UPSTREAM=https://gym-negocio.onrender.com y PORT lo pone Render.
ENV API_UPSTREAM=http://webnegocio:80 \
    PORT=80 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
EXPOSE 80
