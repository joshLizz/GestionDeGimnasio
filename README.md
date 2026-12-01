# Iron Ground Gym - Gestión de Gimnasio

Proyecto final del curso IF0009 Desarrollo de Software IV, Universidad de Costa Rica.

Plataforma web administrativa y aplicación móvil para un gimnasio: socios, membresías, pagos, clases,
reservas, asistencias, rutinas, usuarios y reportes.

## Arquitectura

| Carpeta        | Capa                         | Tecnología                             | Puerto local |
| -------------- | ---------------------------- | -------------------------------------- | ------------ |
| `DB_Dump`      | Base de datos                | MySQL 9.7 (tablas, procedimientos y datos iniciales) | 3308 |
| `Data`         | Acceso a datos (API interna) | PHP 8.4, Slim 4, Eloquent              | 8081         |
| `Business`     | Negocio (API REST pública)   | PHP 8.5, Slim 4, JWT, Respect          | 9091         |
| `Presentation` | Web y app Android            | Angular 22, Angular Material, Capacitor, nginx | 8080   |

El navegador solo habla con `Presentation`; nginx reenvía `/api/` a `Business`, y `Business` consulta a `Data`.

## Levantar el proyecto con Docker

Requisito: Docker Desktop encendido. La primera vez hace falta Internet para descargar las imágenes y
compilar Angular.

Los secretos no se suben al repositorio, así que antes del primer arranque hay que crear tres archivos
locales. La contraseña de `db_password.txt` debe ser la misma que `DB_PASSW` en `Data/.env`.

### 1. Crear los archivos de configuración

En PowerShell, desde la carpeta del proyecto:

```powershell
Copy-Item Data/.env.example Data/.env
Copy-Item Business/.env.example Business/.env
Set-Content -NoNewline -Encoding ascii db_password.txt "Gimnasio2026"
```

En Linux o macOS:

```bash
cp Data/.env.example Data/.env
cp Business/.env.example Business/.env
printf 'Gimnasio2026' > db_password.txt
```

### 2. Poner la misma contraseña en `Data/.env`

Abrir `Data/.env` y cambiar la línea `DB_PASSW` por:

```
DB_PASSW="Gimnasio2026"
```

En `Business/.env` se puede cambiar `KEY` por cualquier texto largo; es la clave que firma los JWT.

### 3. Levantar los contenedores

```powershell
docker-compose up -d
```

La primera vez MySQL ejecuta `DB_Dump/scripts.sql`, lo que tarda alrededor de un minuto. `webdatos`
espera a que la base responda antes de arrancar.

### 4. Abrir el sistema

| Servicio                     | Dirección                       |
| ---------------------------- | ------------------------------- |
| Aplicación web               | http://localhost:8080           |
| Documentación de la API (Swagger) | http://localhost:9091/docs/ |
| API de negocio               | http://localhost:9091/api       |

Si se cambia la contraseña después del primer arranque, hay que borrar la carpeta `mysql97` para que
MySQL vuelva a crear la base con la contraseña nueva.

## Usuarios de prueba

Los crea `DB_Dump/scripts.sql`. Todos usan la contraseña `Gimnasio2026`.

| Rol           | Usuario                                    |
| ------------- | ------------------------------------------ |
| Administrador | `admin`                                    |
| Entrenador    | `lvargas`, `drojas`, `mquesada`, `acampos` |
| Socio         | `cmora`, `mfernandez`, `jramirez`          |

## Documentación de la API

La especificación OpenAPI está en `Business/public/docs/openapi.yaml` y se ve con Swagger UI en
`/docs/` del servicio de negocio. Para probar un endpoint protegido: ejecutar `POST /auth/login`,
copiar el `token` y pegarlo en **Authorize**.

Las carpetas `Data/RESTRequest` y `Business/RESTRequest` tienen las mismas peticiones en formato
`.http` para la extensión REST Client de VS Code.

## Pruebas

Pruebas unitarias de los validadores de negocio (PHPUnit), con los contenedores encendidos:

```powershell
docker exec gym_negocio composer test
```

Pruebas del frontend (Vitest), desde `Presentation`:

```powershell
pnpm install
pnpm test:ci
```

## Despliegue en la nube

El archivo `render.yaml` crea los tres servicios en Render; la base de datos está en Aiven (MySQL).

| Servicio       | Dirección                                 |
| -------------- | ----------------------------------------- |
| Web            | https://gym-web-vgwp.onrender.com         |
| API de negocio | https://gym-negocio.onrender.com/api      |
| Swagger        | https://gym-negocio.onrender.com/docs/    |

El plan gratuito apaga los servicios sin uso; la primera petición puede tardar cerca de un minuto.

## Aplicación Android

Los pasos para generar el APK están en `Presentation/README.md`. La app usa la API publicada en Render.
