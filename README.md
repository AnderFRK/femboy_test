# Femboy Test

Aplicación React con análisis facial en el navegador, cuentas locales, historial privado y batallas 1vs1. La API, PostgreSQL y el servicio STUN/TURN funcionan en la misma VPS. No requiere Supabase ni acceso con Google.

Producción: **https://femboy.purprum.com**.

Las fotos del test se procesan en el dispositivo. En las batallas se transmite vídeo al rival mediante WebRTC; el servidor TURN de la VPS puede retransmitir ese vídeo. La base guarda los porcentajes y metadatos de los resultados, sin fotografías ni grabaciones.

## Ejecutar en la VPS

Requisitos: Docker Compose, red externa `app_estres_default` y Nginx compartido. Node 22 o superior para trabajar fuera de Docker.

1. Copiar `.env.example` a `.env` y generar `POSTGRES_PASSWORD` y `TURN_SECRET` propios. Mantener el archivo con permisos `0600` y fuera de Git.
2. Configurar `APP_ORIGIN` con el origen HTTPS exacto y `COOKIE_SECURE=true` en producción.
3. Configurar `deploy/turnserver.conf` según `deploy/turnserver.conf.example`; el secreto debe coincidir con `TURN_SECRET`. En esta VPS el archivo tiene propietario `sistemas`, grupo numérico `65534` y permisos `0640`. El contenedor usa ese mismo grupo para leerlo.
4. Iniciar:

```bash
docker compose -p femboy-test -f compose.yaml -f deploy/compose.turn.yaml up -d --build
```

La aplicación escucha en `127.0.0.1:3013`; PostgreSQL no publica puertos. Los datos persisten en `femboy-test_database`. No ejecutar `down -v` si se quieren conservar.

El archivo `deploy/nginx.conf` se instala en `/home/sistemas/Auriel/infra/nginx/femboy-test.conf` y se incluye desde `sites.conf`; `deploy/nginx-security.conf` se instala junto a él como `femboy-test-security.conf` para permitir la cámara únicamente en este sitio. El certificado se renueva con el timer existente de Auriel. Nginx admite WebSocket para las batallas.

TURN escucha en la IP pública por TCP/UDP 3478 y usa UDP 49160–49200 para retransmitir vídeo. Si existe un firewall externo, debe permitir esos puertos. No funciona detrás del proxy HTTP de Cloudflare: `TURN_HOST` debe ser la IP directa de la VPS. Las credenciales de los navegadores caducan en una hora; el secreto permanece en el servidor. El servicio rechaza destinos privados y de loopback y limita cuotas de tráfico.

## Operación

```bash
# Estado y logs
docker compose -p femboy-test -f compose.yaml -f deploy/compose.turn.yaml ps
docker compose -p femboy-test -f compose.yaml -f deploy/compose.turn.yaml logs --tail 100 femboy-web turn

# Salud
curl --fail https://femboy.purprum.com/api/health

# Respaldo PostgreSQL en backups/ (permisos privados)
./scripts/backup.sh
```

La instalación actual tiene un timer diario `femboy-test-backup.timer` que ejecuta ese script. Para restaurar un respaldo, primero respaldar el estado actual y detener `femboy-web`; después usar `pg_restore` contra la base local. Los dumps incluyen cuentas, hashes de contraseñas, sesiones e historial: tratarlos como información privada.

## Desarrollo

La pila dev aislada propuesta para `femboy-dev.purprum.com` (aún no desplegada) y sus requisitos están en [deploy/DEV.md](deploy/DEV.md).

`npm ci`; configurar `DATABASE_URL` hacia una base PostgreSQL de desarrollo, `APP_ORIGIN=http://localhost:5173` y `COOKIE_SECURE=false`. Ejecutar `npm run dev:server` y `npm run dev` en terminales separadas. Vite envía `/api` y `/socket.io` al puerto 3000.

`npm run build` compila el cliente; `npm start` sirve la compilación y la API. El esquema `server/schema.sql` se aplica de forma idempotente al arrancar, sin borrar tablas.

## Identidad y seguridad

Los visitantes reciben una cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción. La base guarda únicamente el hash de su token. El ID visible en el navegador no concede acceso a otros perfiles. Las consultas de historial y estadísticas se limitan siempre al perfil de la sesión.

Las cuentas locales usan un nombre de usuario y contraseña de al menos 12 caracteres, protegida con scrypt y sal aleatoria. Registro e inicio de sesión rotan la sesión; cerrar sesión crea un visitante independiente. Al entrar en una cuenta existente se incorpora el historial del visitante actual, sin mezclar cuentas autenticadas. El acceso desde otros dispositivos requiere usuario y contraseña. No hay recuperación por correo; guardar la contraseña.

El emparejamiento ocurre en el servidor mediante Socket.IO, con una sola participación por perfil. La señalización solo llega al rival asignado. El servidor controla los 45 segundos y calcula los promedios a partir de las puntuaciones enviadas por cada navegador; el análisis sigue siendo una función recreativa del cliente.

## Verificación

Las pruebas de integración requieren la aplicación desplegada. Crean sus propios registros y, si se configura `TEST_DB_HOST`, los eliminan al terminar. No usar una base ajena al despliegue bajo prueba.

```bash
TEST_DB_HOST=$(docker inspect femboy-test-database-1 --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}') \
node --env-file=.env --test server/integration.test.js
```

Cubren sesiones, aislamiento y borrado del historial, validación, registro, login/logout, apodos persistentes, exclusión de terceros en batallas, partida completa, revancha y desconexión. Una partida tarda 45 segundos.

Las pruebas de navegador y capturas del despliegue están en `/home/sistemas/deployments/femboy-test-20261130/`. Usan cámara simulada y verifican también el procesamiento facial y vídeo forzado por TURN.

## Cambio de infraestructura

Se sustituyeron el cliente, Auth, Database y Realtime externos por Express, PostgreSQL y Socket.IO locales, y se eliminaron la configuración de Vercel y el antiguo SQL destructivo. Se parte de una base nueva por tratarse de un entorno de pruebas. No se borró ni se modificó el proyecto remoto anterior.

## Enrutamiento en la red compartida

El servicio web de Compose se llama `femboy-web` y Nginx lo localiza con el alias exclusivo `femboy-test-web`. Evitar nombres genéricos como `app` en la red del proxy: pueden resolver hacia otro proyecto. El upstream de Auriel utiliza su alias exclusivo `auriel-web`.
