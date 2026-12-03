# features/

Cada carpeta agrupa la lógica de una parte de la app:

- `theme/`   — claro, oscuro y automático por horario; pantalla Apariencia
- `session/` — `useLapHost`: crea la sesión, abre el canal, decide quién controla, verifica tokens y transmite el estado. QR.
- `player/`  — modelo de la cola (reductor puro), motor del IFrame Player de YouTube, controles
- `lap/`     — pantallas de la lap: Vincular, Reproduciendo, reproductor flotante
- `remote/`  — control remoto del cel: `useRemote` y las pestañas Control, Buscar y Cola
