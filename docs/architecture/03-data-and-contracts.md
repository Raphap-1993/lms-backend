# Data And Contracts

## Modelo de datos actual

Las entidades persistentes actuales son las siguientes:

| Entidad | Proposito | Relacion principal |
| --- | --- | --- |
| `users` | Cuenta, rol y activacion | base para auth, enrollments, owner y assignments |
| `refresh_tokens` | Refresh token rotado y revocable | `users -> refresh_tokens` |
| `password_reset_tokens` | Reset/set password con expiracion y consumo | `users -> password_reset_tokens` |
| `courses` | Unidad academica principal | `users -> courses` por `owner_id` |
| `course_instructors` | Relacion curso-instructor | `courses <-> users` |
| `sections` | Agrupacion ordenada dentro del curso | `courses -> sections` |
| `lessons` | Unidad de contenido ordenada | `sections -> lessons` |
| `enrollments` | Matricula de usuario a curso | `users <-> courses` |
| `progress` | Estado de avance por lesson | `enrollments -> progress <- lessons` |
| `learning_events` | Señales idempotentes de aprendizaje | `users`, `enrollments`, `courses`, `lessons` |
| `integration_settings` | Configuracion de integraciones y secretos cifrados | control plane administrativo |

## Diagrama ER

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : owns
    USER ||--o{ PASSWORD_RESET_TOKEN : owns
    USER ||--o{ COURSE : owns
    USER ||--o{ ENROLLMENT : enrolls
    USER ||--o{ LEARNING_EVENT : emits
    USER ||--o{ COURSE_INSTRUCTOR : assigned

    COURSE ||--o{ SECTION : contains
    COURSE ||--o{ ENROLLMENT : has
    COURSE ||--o{ LEARNING_EVENT : scopes
    COURSE ||--o{ COURSE_INSTRUCTOR : assigns

    SECTION ||--o{ LESSON : orders

    ENROLLMENT ||--o{ PROGRESS : tracks
    ENROLLMENT ||--o{ LEARNING_EVENT : records

    LESSON ||--o{ PROGRESS : completes
    LESSON ||--o{ LEARNING_EVENT : references
```

## Decisiones relevantes del modelo de datos

1. `lessons.content` es JSON
   permite soportar `text`, `video` y `quiz` sin explosion temprana de tablas.
2. `progress` modela el estado final por lesson
   es suficiente para completion y score, pero no para historial de intentos.
3. `learning_events` es idempotente por `event_hash`
   habilita trazabilidad y futuros read models.
4. `integration_settings` separa `config` de `secret_encrypted`
   evita exponer secretos en respuestas de admin.
5. `course_instructors` desacopla ownership del curso y teaching assignment
   permite que un curso tenga owner y varios instructores asignados.

## Guardrails de persistencia

- Solo se permiten cambios de schema via Alembic.
- La base asume RLS en tablas del schema `public`.
- Existe una politica default `deny_client_access` para roles cliente cuando aplica.
- Las migraciones de seguridad ya contemplan auto-enable best effort para RLS.

## Namespaces API

| Namespace | Version | Proposito | Ejemplos |
| --- | --- | --- | --- |
| Public auth | `v1` | Autenticacion y recuperacion de password | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/password-reset/request` |
| Public catalog | `v1` | Cursos, secciones, lessons y enrollments base | `GET /courses`, `GET /courses/{course_id}`, `GET /courses/{course_id}/sections`, `GET /sections/{section_id}/lessons` |
| Public student reads | `v1` | Dashboard, overview, curriculum, player, navegacion, entry | `GET /dashboard/{user_id}`, `GET /courses/{course_id}/overview`, `GET /courses/{course_id}/curriculum`, `GET /lessons/{lesson_id}/player`, `POST /navigation/decide`, `GET /student/entry` |
| Public learning writes | `v1` | Progreso y eventos | `POST /progress`, `POST /progress/complete`, `POST /learning-events` |
| Public profile | `v1` | Perfil y password del usuario autenticado | `PATCH /users/{user_id}` |
| Internal admin | `internal-v1` | CRUD operacional y control plane | `GET /internal/admin/dashboard`, `GET/POST/PATCH/DELETE /internal/admin/users`, `.../courses`, `.../sections`, `.../lessons`, `.../quizzes`, `.../enrollments`, `GET/PATCH /internal/admin/settings/integrations` |
| Internal instructor | `internal-v1` | Dashboard y flujo de readiness de instructor | `GET /internal/instructor/dashboard/{instructor_id}`, `GET /instructor/courses/{course_id}/lessons`, `POST /instructor/lessons/{lesson_id}/mark-ready` |
| Media ops | `internal-v1` operativo | Video upload/status y attach | `POST /instructor/videos/upload-url`, `GET /instructor/videos/{stream_id}/status`, `PUT /admin/lessons/{lesson_id}/video` |
| Frontend BFF | N/A | Bridge de auth, cookies y token forwarding | `frontend/app/api/auth/route.ts`, `frontend/app/api/profile/route.ts`, `frontend/app/api/admin/*`, `frontend/app/api/videos/*` |

## Regla de contratos

### Publico

- `v1` debe seguir estable.
- No mezclar necesidades operativas del admin dentro del contrato publico.
- Los read models del estudiante pueden evolucionar mientras no rompan la forma estable ya expuesta.

### Interno

- `internal-v1` existe para permitir velocidad de producto en admin e instructor.
- No debe considerarse API publica para terceros.
- Puede evolucionar mas rapido, pero debe mantenerse coherente para el frontend actual.

## Limites de seguridad

| Capa | Mecanismo |
| --- | --- |
| Request pipeline | `AuthMiddleware` y `CorrelationIdMiddleware` |
| Rol | `require_roles(Role.ADMIN|INSTRUCTOR|STUDENT)` |
| Sesion web | cookies `httpOnly` administradas por Next.js |
| Base de datos | RLS habilitado en tablas `public` |
| Integraciones | secretos cifrados y respuestas enmascaradas |
| Observabilidad | correlation id + audit/event logs estructurados |

## Integraciones externas

| Integracion | Uso actual | Punto de control |
| --- | --- | --- |
| Cloudflare Stream | upload URL, status y attach de video | `app/domains/instructor_videos/*`, `app/domains/internal_admin_settings/*` |
| SMTP | password reset, account access, enrollment emails | `app/core/email.py`, `app/domains/notifications/*` |

## Riesgos de contrato a vigilar

1. `learning_events` ya existe y deberia considerarse fundacional.
   Cambios de payload deben versionarse con disciplina.
2. `lessons.content` concentra varios formatos.
   Conviene documentar schemas canonicos por `lesson_type`.
3. `internal-v1` crecio bastante.
   El siguiente paso es agruparlo por capability y no solo por CRUD.
