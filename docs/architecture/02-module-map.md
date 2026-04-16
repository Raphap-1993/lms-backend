# Module Map

## Lectura general

El backend ya esta organizado por dominios. La necesidad no es reinventar la estructura, sino nombrarla correctamente, fijar sus fronteras y decidir que modulos adicionales hacen falta para la siguiente etapa.

## Modulos implementados

### Plataforma y transversal

| Modulo | Estado | Responsabilidad | Artefactos principales |
| --- | --- | --- | --- |
| `platform_core` | Implementado | Configuracion, auth, seguridad, observabilidad y secretos | `app/core/config.py`, `app/core/auth.py`, `app/core/security.py`, `app/core/observability.py`, `app/core/secrets.py` |
| `data_access` | Implementado | Engine SQLAlchemy, sesiones y metadata compartida | `app/db/session.py`, `app/db/base.py`, `app/db/models.py` |
| `release_ops` | Implementado | CI, smoke checks, runner de evidencia, runbooks | `.github/workflows/ci.yml`, `app/scripts/smoke_check.py`, `app/scripts/p8_p10_automation.py`, `docs/deploy/*` |

### Identidad y acceso

| Modulo | Estado | Responsabilidad | Artefactos principales |
| --- | --- | --- | --- |
| `identity_access` | Implementado | Login, refresh, logout y resolucion de rol | `app/domains/auth/*`, `docs/auth.md` |
| `user_management` | Implementado | CRUD de usuarios, perfil propio y activacion | `app/domains/users/*`, `app/domains/internal_admin_users/*` |
| `password_recovery` | Implementado | Solicitud y confirmacion de password reset | `app/domains/password_reset_tokens/*` |

### Catalogo y authoring academico

| Modulo | Estado | Responsabilidad | Artefactos principales |
| --- | --- | --- | --- |
| `course_catalog` | Implementado | Curso publico basico y lecturas de overview/curriculum | `app/domains/courses/*`, `app/domains/course_overview/*`, `app/domains/course_curriculum/*` |
| `content_structure` | Implementado | Secciones, lessons y orden academico | `app/domains/sections/*`, `app/domains/lessons/*` |
| `admin_authoring` | Implementado | CRUD interno de cursos, secciones, lessons y quizzes | `app/domains/internal_admin_courses/*`, `internal_admin_sections/*`, `internal_admin_lessons/*`, `internal_admin_quizzes/*` |
| `course_assignment` | Implementado | Asignacion de instructores a cursos | `app/domains/course_instructors/*`, `app/domains/internal_admin_course_instructors/*` |
| `publish_guardrails` | Implementado | Reglas para publicar cursos solo cuando estan listos | `app/domains/internal_admin_courses/service.py` |
| `video_authoring` | Parcial | Operaciones de video y adjunto a lessons | `app/domains/instructor_videos/*`, `app/domains/admin_lessons/*`, `docs/cloudflare-stream-runbook.md` |

### Aprendizaje y experiencia del estudiante

| Modulo | Estado | Responsabilidad | Artefactos principales |
| --- | --- | --- | --- |
| `student_dashboard` | Implementado | Dashboard y resumen por usuario | `app/domains/dashboard/*`, `frontend/app/(student)/dashboard/*` |
| `student_entry` | Implementado | Punto de entrada al curso y decision inicial | `app/domains/student_entry/*` |
| `lesson_navigation` | Implementado | Decisiones de navegacion y journey del estudiante | `app/domains/navigation/*`, `app/domains/navigation_read/*` |
| `lesson_player` | Implementado | Payload del player, gating y estados UX | `app/domains/lesson_player/*` |
| `progress_tracking` | Implementado | Marcado de progreso y scoring de quiz | `app/domains/progress/*` |
| `learning_events` | Implementado | Captura de eventos de aprendizaje idempotentes | `app/domains/learning_events/*` |
| `learning_effects` | Parcial | Aplicacion de efectos derivados de eventos | `app/domains/learning_effects/*`, `app/core/feature_flags.py` |

### Operacion interna

| Modulo | Estado | Responsabilidad | Artefactos principales |
| --- | --- | --- | --- |
| `admin_dashboard` | Implementado | Vista de gestion interna | `app/domains/internal_admin_dashboard/*`, `frontend/app/(admin)/admin/dashboard/*` |
| `enrollment_admin` | Implementado | CORD interno de matriculas | `app/domains/internal_admin_enrollments/*`, `frontend/app/(admin)/admin/enrollments/*` |
| `integration_control_plane` | Implementado | Configuracion segura de integraciones | `app/domains/internal_admin_settings/*`, `app/domains/integration_settings/*`, `frontend/app/(admin)/admin/settings/*` |
| `instructor_workspace` | Implementado | Dashboard y operaciones de instructor | `app/domains/instructor_dashboard/*`, `app/domains/internal_instructor_dashboard/*`, `app/domains/instructor_lessons/*` |

### Frontend y BFF

| Modulo | Estado | Responsabilidad | Artefactos principales |
| --- | --- | --- | --- |
| `web_product_surface` | Implementado | Shells por rol, UI principal y pages | `frontend/app/*`, `frontend/components/*` |
| `web_bff` | Implementado | Token forwarding, session bridge y API proxy | `frontend/app/api/*`, `frontend/lib/api.ts`, `frontend/lib/auth-server.ts` |
| `internal_reference_surface` | Implementado | Cliente interno ligero para dashboards | `frontend-internal/*` |

## Dependencias funcionales

```mermaid
flowchart LR
    Identity["identity_access"] --> Admin["admin_authoring"]
    Identity --> Student["student_dashboard"]
    Identity --> Instructor["instructor_workspace"]
    Course["course_catalog"] --> Student
    Course --> Admin
    Content["content_structure"] --> Student
    Content --> Admin
    Enrollment["enrollment_admin"] --> Student
    Progress["progress_tracking"] --> Student
    Events["learning_events"] --> Progress
    Events --> Effects["learning_effects"]
    Settings["integration_control_plane"] --> Video["video_authoring"]
    Video --> Admin
    Video --> Instructor
```

## Modulos propuestos para la siguiente etapa

Estos modulos no estan formalizados aun, pero son la evolucion natural del estado actual del producto.

| Modulo propuesto | Estado | Objetivo | Motivo |
| --- | --- | --- | --- |
| `assessment_attempts` | Propuesto | Persistir intentos de quiz, no solo el resultado final en `progress` | Hoy hay score final, pero no historial de intentos ni trazabilidad pedagogica |
| `content_versioning` | Propuesto | Separar draft, revision y publish por contenido | Hoy existe publish guardrail de curso, pero no versionado fino por lesson/quiz |
| `notification_outbox_jobs` | Propuesto | Mover emails a outbox persistente con retries | Hoy los correos salen por `BackgroundTasks`, sin cola durable |
| `analytics_read_models` | Propuesto | Construir dashboards derivados de `learning_events` | Ya existe captura de eventos, pero no una capa formal de reporting |
| `audit_compliance` | Propuesto | Persistir auditoria operacional y de seguridad | Hoy hay logs estructurados e in-memory audit logs, pero no store historico formal |
| `media_asset_management` | Propuesto | Aislar proveedor de video y lifecycle multimedia | Cloudflare ya esta integrado, pero acoplado a un solo proveedor |
| `rbac_policies` | Propuesto | Evolucionar de roles gruesos a permisos explicitamente modelados | Hoy el sistema usa `student/instructor/admin`, suficiente ahora pero limitado para crecer |

## Lectura arquitectonica

El repo ya tiene una modularidad real. La oportunidad principal no es reordenar carpetas, sino:

- congelar las fronteras actuales como arquitectura oficial,
- sacar del flujo sincrono las capacidades que ya quedaron grandes,
- convertir eventos y auditoria en activos de plataforma,
- preparar versionado y trazabilidad de contenido academico.
