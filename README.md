# Música

Controla desde el cel la música que suena en tu lap, escaneando un QR. Se parece a Spotify Connect, pero con YouTube y sin instalar nada.

En línea: https://musica-eight-theta.vercel.app

- `/` es la lap: QR, reproductor oficial de YouTube, cola.
- `/r/:code` es el cel: el control remoto (Control, Buscar, Cola).

## Probar en 1 minuto (modo demo, sin cuentas)

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. Si no hay claves de Supabase en `.env.local`, la app entra en **modo demo**: la sesión y el canal viven en el navegador y la búsqueda devuelve canciones de ejemplo. En el modo demo, el control solo funciona en **otra pestaña del mismo navegador** (usa el botón "Abrir el control en otra pestaña"). Para usarlo desde el cel necesitas Supabase.

## Configurar Supabase y YouTube

### 1. Cuentas y claves

| Qué | Dónde se consigue | Dónde va |
|---|---|---|
| URL del proyecto | supabase.com → New project → Project Settings → Data API | `.env.local` → `VITE_SUPABASE_URL` |
| Anon key (o publishable key) | Project Settings → API Keys | `.env.local` → `VITE_SUPABASE_ANON_KEY` |
| API key de YouTube Data API v3 | console.cloud.google.com → crea un proyecto → APIs y servicios → Biblioteca → "YouTube Data API v3" → Habilitar → Credenciales → Crear credenciales → Clave de API | Secrets de Supabase (paso 3) |

En la clave de YouTube, en "Restricciones de API", elige solo **YouTube Data API v3**. En "Restricciones de aplicación" deja **Ninguna**: la usa el servidor de Supabase, no tu navegador.

La API key de YouTube **nunca** va en `.env.local`, porque todo lo que empieza con `VITE_` llega al navegador.

### 2. Base de datos y funciones (con la CLI de Supabase)

```bash
npx supabase login
```

```bash
npx supabase link --project-ref TU_PROJECT_REF
```

```bash
npx supabase db push
```

```bash
npx supabase functions deploy create_session claim search
```

`TU_PROJECT_REF` es la parte `xxxx` de `https://xxxx.supabase.co`.

### 3. Secret de YouTube

```bash
npx supabase secrets set YOUTUBE_API_KEY=AIza...
```

### 4. Variables locales

```bash
cp .env.example .env.local
```

Llena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Para probar con el cel en tu red, abre la app en la lap con la IP local (por ejemplo `http://192.168.1.50:5173`; `npm run dev` la muestra como "Network"), o ponla en `VITE_PUBLIC_URL`. El cel no puede abrir `localhost`.

## Publicar (Vercel)

1. Sube el proyecto a un repositorio de GitHub.
2. En vercel.com → Add New → Project → importa el repositorio. Vercel detecta Vite solo (`vercel.json` ya trae la regla para que `/r/CODIGO` funcione).
3. En Settings → Environment Variables agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (Production y Preview). `VITE_PUBLIC_URL` no hace falta: el QR usa el dominio de la página.
4. Deploy. El link queda como `https://tu-proyecto.vercel.app`.

En Netlify funciona igual: build `npm run build`, carpeta `dist`, mismas variables. `public/_redirects` ya trae la regla de rutas.

### Actualizar

- **Interfaz:** `git push` a la rama principal y Vercel vuelve a publicar solo.
- **Edge Functions:** `npx supabase functions deploy create_session claim search`
- **Base de datos:** agrega un archivo nuevo en `supabase/migrations/` y corre `npx supabase db push`.

## Cómo funciona

- **La lap es la fuente de verdad.** Guarda la cola, la canción actual, la posición, el volumen y el play/pausa. Manda el estado completo en cada cambio y un latido con el avance cada segundo. El cel solo manda comandos (`play`, `pause`, `next`, `prev`, `seek`, `volume`, `enqueue`, `playNow`, `removeFromQueue`, `reorder`, `shuffle`, `repeat` y `theme`).
- **Vinculación:** `create_session` genera un código de 5 caracteres (vence en 5 minutos si nadie lo usa), un canal de Realtime con nombre aleatorio y un secreto que solo conoce la lap. `claim` (con límite de intentos por IP) le da al cel el canal y un **token** = HMAC(secreto, canal + nonce). La lap verifica el token de cada comando sin ir al servidor. Los comandos sin token válido se ignoran.
- **Un solo controlador:** el primer cel entra directo. Si llega otro, la lap pregunta "¿Lo dejas pasar?". La lap puede desconectar al cel, y un cel desconectado necesita permiso para volver.
- **RLS:** las tablas tienen RLS activado y sin políticas: el navegador no puede leerlas. Solo las Edge Functions (service role) las usan.
- **Búsqueda:** `search` llama a YouTube Data API v3 con la clave del servidor y guarda en caché cada búsqueda 24 h (cada búsqueda nueva gasta 100 de las 10,000 unidades diarias, unas 100 búsquedas al día). YouTube no tiene "álbumes" en su API: el chip Álbumes busca playlists de álbumes.
- **Reproductor:** IFrame Player API oficial, siempre visible y sin nada encima (380×380 en la pantalla principal, 356×200 en Apariencia). El navegador no deja sonar audio sin un toque, así que la primera vez la lap muestra "Toca para activar el sonido".
- **Reconexión:** si se cae la red o el cel apaga la pantalla, el canal se vuelve a abrir solo y los dos muestran "Reconectando…". La cola de la lap sobrevive a una recarga.

## Pruebas

```bash
npm test
```

Pruebas unitarias del modelo de la cola y del horario del tema.

```bash
npm run build && npx vite preview --port 4173
```

Con eso corriendo, en otra terminal:

```bash
npm run e2e
```

Prueba de punta a punta en modo demo con un reproductor de YouTube simulado: vinculación, autoplay, comandos, cola, aleatorio, repetir, tema, segundo cel, desconectar, token falso, reconexión y expiración. Requiere `npm i -D playwright && npx playwright install chromium`.

## Estructura

```
src/
  routes/          LapPage (/), RemotePage (/r/:code)
  features/
    theme/         tema claro/oscuro/automático y pantalla Apariencia
    session/       useLapHost (sesión, canal, tokens, controlador) y QR
    player/        modelo de la cola, motor del IFrame Player, controles
    lap/           pantallas de la lap y reproductor flotante
    remote/        control remoto: useRemote, Control, Buscar, Cola
  lib/             protocolo lap ↔ cel, backend (Supabase y demo), tokens
supabase/
  migrations/      tablas, RLS, rate limit
  functions/       create_session, claim, search
docs/mockup/       mockup de referencia
tests/e2e/         prueba de punta a punta
```

## Problemas comunes

- **El cel se queda en "Conectando…":** revisa que la página de la lap siga abierta. Si la cerraste, escanea el QR nuevo.
- **"Este código no existe o ya expiró":** el código vence a los 5 minutos si nadie lo usa. Toca "Nuevo código" en la lap.
- **La búsqueda falla:** revisa que el secret `YOUTUBE_API_KEY` exista (`npx supabase secrets list`) y que la API esté habilitada en Google Cloud.
- **No conecta en tiempo real:** en Supabase → Realtime → Settings, revisa que no esté activado "Private channels only". La app usa canales públicos con nombre aleatorio y tokens.
- **Un video se salta solo:** su dueño no permite reproducirlo fuera de YouTube. La lap pasa a la siguiente y avisa en el cel.
