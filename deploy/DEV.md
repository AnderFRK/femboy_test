# Preparación de femboy-dev (sin despliegue)

`deploy/compose.dev.yml` es **autónomo**: no combinarlo con `compose.yaml` ni `deploy/compose.turn.yaml`, ni ejecutar los scripts de backup/restore de producción. Proyecto `femboy-dev`, DB y volumen `femboy-dev_database_dev`, red privada exclusiva para la DB y alias `femboy-dev-web:3000` únicamente para la web en la red externa `app_estres_default`; solo publica la web en `127.0.0.1:13013`. No monta ficheros ni datos de producción. `APP_ORIGIN` exige `https://femboy-dev.purprum.com` y cookie Secure. TURN está desactivado expresamente (`TURN_HOST` y `TURN_SECRET` vacíos): el vídeo P2P puede fallar en redes restrictivas; **no usar el TURN compartido**. No hay integración de pagos, webhooks ni correo en esta app.

## Requisitos para una ejecución futura (no ejecutada aquí)

- Docker Compose, red externa preexistente `app_estres_default`, espacio para un PostgreSQL nuevo y puerto loopback 13013 libre. Crear solo cuentas/datos de prueba.
- Crear `deploy/dev.env` nuevo, ignorado por Git y con permiso 0600; **nunca** copiar `.env` ni dumps de producción. Generar un valor hexadecimal aleatorio de al menos 32 caracteres para `FEMBOY_DEV_DB_PASSWORD` (solo hexadecimal, sin caracteres reservados de URL). Ejemplo: `umask 077; printf 'FEMBOY_DEV_DB_PASSWORD=%s\n' "$(openssl rand -hex 32)" > deploy/dev.env`. No compartir el valor ni dejarlo en el historial del shell.
- Para validar sin secretos reales (no inicia contenedores):

```sh
FEMBOY_DEV_DB_PASSWORD=0123456789abcdef0123456789abcdef docker compose --env-file /dev/null -f deploy/compose.dev.yml config --quiet
```

- En caso de aprobarse el despliegue posteriormente, usar **únicamente** `docker compose --env-file deploy/dev.env -f deploy/compose.dev.yml ...` desde este worktree, tras comprobar puertos y recursos. No usar `-p femboy-test`; tampoco `down -v` salvo decisión explícita de borrar los datos dev.
- El hostname solicitado **no está publicado** por esta configuración. Quedan pendientes DNS, TLS válido y vhost del proxy compartido, con autenticación/restricción de acceso **antes de abrirlo al público**, `X-Robots-Tag: noindex` y `robots.txt` denegatorio. El contrato de upstream es `femboy-dev-web:3000` (alias exclusivo, no producción); no enrutar hacia `femboy-test-web`. No modificar proxy ni DNS sin revisión. Verificar WebSocket `/socket.io/` además de API y web cuando se habilite el proxy.
