# Invitaciones Digitales

Aplicación full-stack para crear invitaciones digitales, gestionar solicitudes,
recibir confirmaciones de asistencia y administrar invitados.

## Estructura

- `client/`: aplicación React con Vite.
- `server/`: API Express y persistencia MongoDB.

## Requisitos

- Node.js 20 o superior.
- MongoDB, preferentemente MongoDB Atlas.
- Cuenta de despliegue para el frontend y la API.

## Desarrollo local

### API

```powershell
Copy-Item server/.env.example server/.env
Set-Location server
npm install
npm run dev
```

La API inicia en `http://localhost:4000`.

### Cliente

```powershell
Copy-Item client/.env.example client/.env
Set-Location client
npm install
npm run dev
```

El cliente inicia con Vite normalmente en `http://localhost:5173`.

## Variables de entorno

### Servidor

- `PORT`: puerto HTTP.
- `MONGO_URI`: cadena de conexión de MongoDB.
- `CLIENT_URL`: origen exacto permitido por CORS.
- `CLIENT_URLS`: lista opcional de orígenes separados por comas.
- `ADMIN_TOKEN`: secreto largo usado para acciones administrativas.
- `TRUST_PROXY_HOPS`: cantidad de proxies confiables si el servidor está detrás de uno.

### Cliente

- `VITE_API_URL`: origen público de la API.
- `VITE_WHATSAPP_NUMBER`: número de WhatsApp sin signos ni espacios.

No uses `.env` locales ni secretos reales en el repositorio.

## Verificación

```powershell
Set-Location client
npm run lint
npm run build

Set-Location ../server
npm test
```

## Pruebas E2E y CI

Las pruebas de interfaz usan Playwright y Chromium:

```powershell
Set-Location client
npx playwright install chromium
npm run test:e2e
```

El workflow de GitHub Actions en `.github/workflows/ci.yml` ejecuta lint,
build, pruebas E2E y pruebas del servidor en cada push y pull request.

## Flujo funcional

1. El cliente crea una solicitud y queda como borrador.
2. El administrador revisa el pedido y crea o edita el borrador.
3. Después de confirmar el pago manualmente, el administrador activa la invitación.
4. La invitación activa permite confirmaciones públicas.
5. El anfitrión administra invitados, pagos internos y datos del evento desde su panel.

La integración automática de Mercado Pago se agrega después de estabilizar este flujo.

## Despliegue

- La API debe iniciarse con `npm start`.
- La API necesita acceso persistente a MongoDB.
- El frontend necesita un rewrite a `index.html` para las rutas `/dashboard`,
  `/panel/:slug`, `/solicitar` y `/:slug`.
- Configurá `CLIENT_URL` o `CLIENT_URLS` con los dominios HTTPS reales.
- Configurá `VITE_API_URL` con el dominio público HTTPS de la API.
- Definí `ADMIN_TOKEN` con un secreto aleatorio fuerte y no lo compartas.
