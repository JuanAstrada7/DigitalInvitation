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

Las pruebas de interfaz usan Playwright y Chromium, y levantan la API contra
una instancia de MongoDB efímera y aislada. La primera ejecución descarga el
binario de prueba de MongoDB; no usa `MONGO_URI` ni los datos locales:

```powershell
Set-Location client
npx playwright install chromium
npm run test:e2e
```

El workflow de GitHub Actions en `.github/workflows/ci.yml` ejecuta lint,
build, pruebas E2E y pruebas del servidor en cada push y pull request.

La API emite logs JSON por stdout con identificador de solicitud, ruta sin
query string, método, estado HTTP y duración. Los errores centrales incluyen
ese identificador en la respuesta para facilitar su correlación. La retención
permanente y las alertas se configuran más adelante en el servicio de hosting.

## Ensayar backup y restauración de MongoDB

Los scripts de `server/scripts` usan MongoDB Database Tools (`mongodump` y
`mongorestore`). Instalá esas herramientas y verificá que estén en `PATH`.
No guardan la URI ni imprimen credenciales en el resumen.

Para generar un archivo comprimido, definí `MONGO_URI` en la sesión de
PowerShell y ejecutá:

```powershell
Set-Location server
.\scripts\backupMongo.ps1
```

Para ensayar restauración, usá primero una URI que apunte a una base de datos
aislada. Sin `-DropExisting`, la restauración no reemplaza las colecciones
existentes. Para reemplazarlas, se exige explícitamente `-DropExisting` y
`ALLOW_MONGO_RESTORE=YES`; no ejecutes esa opción contra una base con datos que
quieras conservar.

El script no se ejecutó en este entorno porque `mongodump`/`mongorestore` no
están instalados. Las copias locales se excluyen de Git mediante `.gitignore`.

## Flujo funcional

1. El cliente crea una solicitud, que queda como borrador sin iniciar un pago.
2. El administrador revisa el pedido, acuerda el importe con el cliente y lo
   guarda desde la ficha de la invitación.
3. El administrador genera desde esa ficha el enlace de Mercado Pago y lo envía
   al cliente. Al generarlo, el importe queda bloqueado para evitar diferencias
   entre la cotización y el pago.
4. El webhook de Mercado Pago verifica el importe y la moneda antes de activar
   la invitación automáticamente.
5. La invitación activa permite confirmaciones públicas y el anfitrión administra
   invitados, pagos internos y datos del evento desde su panel.

## Despliegue

- La API debe iniciarse con `npm start`.
- La API necesita acceso persistente a MongoDB.
- Si desplegás el frontend en Vercel con `client/` como directorio raíz,
  `client/vercel.json` configura los rewrites de las rutas de React Router
  (`/dashboard`, `/panel/:slug`, `/solicitar` y `/:slug`).
- En Vercel, definí `VITE_API_URL` como el origen HTTPS público de la API
  (por ejemplo, `https://api.example.com`, sin `/api` al final) para el entorno
  de producción y volvé a desplegar el frontend después de guardarlo.
- Configurá `CLIENT_URL` o `CLIENT_URLS` con los dominios HTTPS reales.
- Configurá `MP_ACCESS_TOKEN` con las credenciales de Mercado Pago y `API_PUBLIC_URL`
  con el origen HTTPS público de la API para que Mercado Pago pueda enviar los
  webhooks a `/api/payments/webhook`.
- Definí `ADMIN_TOKEN` con un secreto aleatorio fuerte y no lo compartas.

El valor de `CLIENT_URL`/`CLIENT_URLS` en el servidor debe coincidir exactamente
con el origen del frontend (esquema y dominio, sin una ruta final). La API debe
responder en `/api/health`; verificá también que los demos estén cargados en la
base de datos de producción.
