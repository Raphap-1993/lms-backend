# Cloudflare Stream Runbook (LMS Admin)

Objetivo: dejar operativo el flujo real de videos para que un curso publicado se vea correctamente en modo estudiante.

## 1) Configuracion minima

En el backend (`.env`) configura:

```env
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_STREAM_API_TOKEN=...
CLOUDFLARE_STREAM_MAX_DURATION_SECONDS=3600
CLOUDFLARE_STREAM_UPLOAD_TTL_SECONDS=3600
```

Permisos recomendados del token: Stream write/read en la cuenta objetivo.

Reinicia backend despues de guardar variables.

## 2) Verificacion rapida de backend

Con backend arriba (`http://127.0.0.1:8000`) y credenciales instructor/admin:

```bash
curl -X POST http://127.0.0.1:8000/instructor/videos/upload-url \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"provider":"cloudflare_stream"}'
```

Debe responder `201` con:
- `stream_id`
- `upload_url`
- `expires_at`

## 3) Subida de videos (30 GB desde Mega)

Para lotes grandes, usa flujo operativo en dos fases:

1. Descargar desde Mega a una carpeta local (por lotes).
2. Subir a Cloudflare Stream (Dashboard o API de tu flujo interno).

Recomendacion PM para este proyecto:
- **Fase inmediata (segura y rapida):** subida en Cloudflare Dashboard para el lote inicial.
- **Fase siguiente:** automatizar import masivo desde storage intermedio.

## 4) Vincular video subido a una leccion LMS

Cuando ya tienes `stream_id` en Cloudflare, adjuntalo a la leccion tipo `video`:

```bash
curl -X PUT http://127.0.0.1:8000/admin/lessons/<LESSON_ID>/video \
  -H "Authorization: Bearer <ADMIN_ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "provider":"cloudflare_stream",
    "stream_id":"<STREAM_ID>",
    "thumbnail_url":"https://...",
    "duration_seconds":1200,
    "allow_resume":true
  }'
```

Si esto no se hace, el alumno vera `VIDEO_UNAVAILABLE` aunque el curso este publicado.

## 5) Validacion final en modo estudiante

Checklist:
1. Curso publicado.
2. Alumno matriculado y activo.
3. Leccion tipo `video` con metadata Cloudflare (`stream_id`, `thumbnail_url`, `duration_seconds`).
4. Abrir `/lessons/<lessonId>` como estudiante y verificar reproductor en estado `ready`.

## 6) Errores comunes

- `Cloudflare configuration missing`:
  - faltan `CLOUDFLARE_ACCOUNT_ID` o `CLOUDFLARE_STREAM_API_TOKEN`.
- `Invalid video payload` al adjuntar:
  - `stream_id` vacio, `thumbnail_url` vacia o `duration_seconds <= 0`.
- Alumno no reproduce video:
  - la leccion sigue con `embed_url` viejo y no tiene metadata Cloudflare adjunta.

