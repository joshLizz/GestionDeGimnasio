# Gestión de Gimnasio · Frontend (Capa 4)

Aplicación web en Angular 22 que consume la API de Business (`/api`, puerto 9091). Tiene tres roles: administrador, entrenador y socio. También se empaqueta como app de Android con Capacitor.

## Requisitos

- Node.js 24 (LTS)
- pnpm (con Corepack: `corepack enable`)
- La API de Business corriendo en `http://localhost:9091` (`docker compose up` en la raíz del repositorio)

## Puesta en marcha

```bash
pnpm install
pnpm start          # http://localhost:4200
```

En desarrollo la app llama directamente a `http://localhost:9091/api`.

## Scripts

| Comando                                               | Uso                                                              |
| ----------------------------------------------------- | ---------------------------------------------------------------- |
| `pnpm start`                                          | Servidor de desarrollo en el puerto 4200                         |
| `pnpm build`                                          | Compilación de producción en `dist/Presentation/browser`         |
| `pnpm test:ci`                                        | Pruebas unitarias (Vitest) una sola vez                          |
| `pnpm test`                                           | Pruebas en modo observación                                      |
| `pnpm android`                                        | Compila para Android, sincroniza Capacitor y abre Android Studio |
| `pnpm exec prettier --check "src/**/*.{ts,html,css}"` | Revisa el formato                                                |

## Entornos

| Archivo                      | `apiUrl`                    | Cuándo se usa                                         |
| ---------------------------- | --------------------------- | ----------------------------------------------------- |
| `environment.development.ts` | `http://localhost:9091/api` | `pnpm start`                                          |
| `environment.ts`             | `/api`                      | Producción: nginx pasa `/api` a Business              |
| `environment.android.ts`     | `http://10.0.2.2:9091/api`  | Emulador de Android (10.0.2.2 es el equipo anfitrión) |

## Usuarios de prueba

Los crea `DB_Dump/scripts.sql`. Todos usan la contraseña `Gimnasio2026`.

| Rol           | Usuario                                    | Entra a    |
| ------------- | ------------------------------------------ | ---------- |
| Administrador | `admin`                                    | Dashboard  |
| Entrenador    | `lvargas`, `drojas`, `mquesada`, `acampos` | Mis clases |
| Socio         | `cmora`, `mfernandez`, `jramirez`…         | Inicio     |

## Estructura

```
src/app/
  components/
    admin/        Dashboard, recepción, socios, membresías, pagos, planes, clases, reservas,
                  entrenadores, usuarios y reportes
    entrenador/   Mis clases, rutinas (también la usa el admin), búsqueda de socios y perfil
    socio/        Inicio, registrar entrada, horario, reservas, rutina, historial y perfil
    forms/        Formularios en diálogo (frm-*) y el diálogo de confirmación
    shared/       Piezas reutilizables: tabla paginada, gráficos, vista de rutina, etc.
  shared/
    services/     Un servicio por recurso de la API
    models/       Interfaces de los datos de la API
    helpers/      Interceptores, guards, validadores, fechas, formatos y paginación
  app.routes.ts   Rutas por rol; data.menu arma el menú lateral
```

Cada pantalla se carga solo cuando se abre (`loadComponent`). Los formularios usan Signal Forms y las lecturas usan `httpResource`.

### Sesión

- El login guarda el token, el tkRef y el usuario en `localStorage`. El token se renueva 60 segundos antes de vencer.
- Si una petición recibe 401, se renueva la sesión una sola vez, aunque haya varias peticiones a la vez, y la petición se repite.
- Cerrar sesión en una pestaña la cierra en las demás.

## Docker

La imagen compila la app con Node 24 y la sirve con nginx. nginx también pasa `/api/` a Business, así que el navegador ve un solo origen y no hace falta CORS.

```bash
docker build -t gym-presentacion ./Presentation
docker run -p 8080:80 -e API_UPSTREAM=http://host.docker.internal:9091 gym-presentacion
```

Para agregarla al `docker-compose.yml` del repositorio:

```yaml
webpresentacion:
  container_name: gym_presentacion
  build:
    context: ./Presentation
  depends_on:
    - webnegocio
  ports:
    - 8080:80
```

`API_UPSTREAM` vale `http://webnegocio:80` por defecto (el servicio de Business dentro de la red de compose). Para compilar la imagen hace falta Internet: la compilación incrusta las fuentes de Google.

| Archivo                       | Contenido                                              |
| ----------------------------- | ------------------------------------------------------ |
| `Dockerfile`                  | Compilación en dos etapas: Node 24 + pnpm, luego nginx |
| `nginx/default.conf.template` | Rutas de Angular, proxy de `/api/`, caché y compresión |
| `nginx/seguridad.conf`        | Encabezados de seguridad                               |
| `.dockerignore`               | Deja fuera `node_modules`, `dist` y archivos locales   |

## Android

La carpeta `android/` no se versiona: se genera la primera vez con Capacitor.

```bash
pnpm exec cap add android   # solo la primera vez
pnpm android                # compila, sincroniza y abre Android Studio
```

En Android Studio, el APK se genera con **Build > Build App Bundle(s) / APK(s) > Build APK(s)** y queda en `android/app/build/outputs/apk/debug/`.

**Paso obligatorio para la cámara.** Después de `cap add android`, agregue esto en `android/app/src/main/AndroidManifest.xml`, dentro de `<manifest>` y antes de `<uses-permission>`:

```xml
<queries>
    <intent>
        <action android:name="android.media.action.IMAGE_CAPTURE" />
    </intent>
</queries>
```

Sin esa declaración, en Android 11 o superior el botón "Tomar foto" del perfil abre el selector de archivos en vez de la cámara. No hace falta el permiso `CAMERA`: la foto la toma la app de cámara del sistema.

- La app usa HTTP para la API local: `server.cleartext` en `capacitor.config.ts` lo habilita al sincronizar.
- El emulador llega al equipo anfitrión por `10.0.2.2`, así que la API debe estar en el puerto 9091.
