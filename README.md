# Golf Field App

Aplicación web para registrar rondas de golf y sesiones de práctica. Guarda los datos localmente, permite sincronizar rondas con Google Sheets y ofrece backup opcional de la base de datos en Google Drive.

## Funcionalidades

- Registro de rondas en varios campos, con hoyo inicial configurable y hasta dos jugadores invitados.
- Seguimiento de golpes, palos, putts, ubicaciones GPS y distancias estimadas.
- Scorecard con totales, resultados relativos al par y detalle por hoyo.
- Perfil con hándicap estimado, estadísticas y gestión de la bolsa de palos.
- Modo de práctica de driving range con objetivos, estadísticas e historial.
- Temas Moderno y Alto Contraste.
- Persistencia local con SQLite en el navegador; los datos existentes de `localStorage` y Google Sheets se migran al inicializar la base local.
- Sincronización de rondas con Google Sheets y backup/restauración opcional en Google Drive.

## Inicio rápido

Necesitas Node.js y npm instalados.

```bash
npm install
npm run dev
```

Vite mostrará en la terminal la dirección local para abrir la aplicación.

## Configuración

La app funciona localmente sin configurar variables. Para personalizar integraciones, crea un archivo `.env` en la raíz:

```dotenv
VITE_GOOGLE_SHEETS_API_URL=https://script.google.com/macros/s/TU_SCRIPT_ID/exec
VITE_GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
```

- `VITE_GOOGLE_SHEETS_API_URL` es opcional; si no se define, se usa la URL de producción configurada en la aplicación.
- `VITE_GOOGLE_CLIENT_ID` es opcional y habilita el backup y la restauración de la base de datos en Google Drive.
- Puedes partir de [.env.example](.env.example). No agregues credenciales ni archivos `.env` al repositorio.
- Después de cambiar variables `VITE_*`, reinicia el servidor de desarrollo o genera un nuevo build.

## Comandos

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia Vite en modo desarrollo con recarga en caliente. |
| `npm run test` | Ejecuta las pruebas con Vitest. |
| `npm run test:watch` | Ejecuta Vitest en modo interactivo. |
| `npm run lint` | Analiza el código con ESLint. |
| `npm run build` | Verifica TypeScript y genera la versión de producción en `dist/`. |
| `npm run preview` | Sirve localmente el build de producción. |

Antes de enviar cambios, ejecuta `npm run lint`, `npm run test` y `npm run build`.

## Datos y servicios

- La base local usa SQLite WASM y almacenamiento del navegador. La disponibilidad del almacenamiento persistente depende del navegador.
- Google Sheets se integra mediante un Web App de Google Apps Script. La app usa solicitudes `POST` como `text/plain` y agrega un parámetro de caché a las consultas `GET`.
- Google Drive se usa únicamente para backup/restauración cuando se configura el cliente OAuth.
- Los campos y sus hoyos están definidos en [src/data/course.ts](src/data/course.ts); las imágenes de hoyos disponibles están en [public/fields/](public/fields/).

## Despliegue

El proyecto está preparado para Vercel. La configuración de [vercel.json](vercel.json) define `npm run build`, publica `dist/` y reescribe las rutas de la SPA a `index.html`. Configura allí las variables `VITE_*` que necesite el despliegue.

También se incluye una configuración de Capacitor en [capacitor.config.ts](capacitor.config.ts). Las plataformas nativas no están incluidas en el repositorio. Para generar Android localmente:

```bash
npx cap add android
npm run build
npx cap sync android
```

## Estructura principal

| Ruta | Contenido |
| --- | --- |
| `src/components/` | Pantallas y componentes de rondas, juego, scorecard, driving range y perfil. |
| `src/data/` | Datos de los campos de golf. |
| `src/db/` | Persistencia SQLite local y worker. |
| `src/services/` | Integraciones con Google Sheets y Google Drive. |
| `src/utils/` | Cálculos de puntuación, distancias, estadísticas y bolsa. |
| `docs/` | Documentación de funcionalidades, arquitectura y planificación. |

Consulta el inventario de [funcionalidades](docs/features.md) y el [overview técnico](docs/overview.md) para más detalle.
