# Architecture Roadmap

## Objetivo del roadmap

El roadmap no propone reescribir el sistema. Propone convertir la base actual en una plataforma LMS mas robusta, trazable y escalable sin perder la velocidad que hoy da el monolito modular.

## Diagnostico de partida

### Fortalezas ya presentes

- separacion clara entre publico `v1` e interno `internal-v1`,
- auth web madura con cookies `httpOnly`,
- CRUD administrativo ya consolidado,
- builder academico operativo,
- captura de `learning_events`,
- control plane de integraciones,
- calidad automatizada en CI y scripts de smoke.

### Brechas reales

| Brecha | Impacto | Prioridad |
| --- | --- | --- |
| No existe historial de intentos de quiz | limita analitica, pedagogia y soporte | Alta |
| No existe outbox durable para emails | riesgo operativo y poca trazabilidad | Alta |
| No existe versionado fino de contenido | publicar y editar puede volverse fragil | Alta |
| Auditoria no persistente | debil para compliance y debugging historico | Alta |
| `learning_events` no alimenta read models ejecutivos | se captura data sin explotarla | Media |
| Video esta acoplado a proveedor unico | limita evolucion multimedia | Media |
| Roles son gruesos | limita crecimiento organizacional | Media |

## Modulos a construir

### Fase 1: endurecimiento de plataforma

| Modulo | Objetivo | Dependencias | Prioridad |
| --- | --- | --- | --- |
| `notification_outbox_jobs` | Persistir correos y ejecutar retries/asincronia durable | `notifications`, `core/email`, `internal_admin_users`, `internal_admin_enrollments`, `password_reset_tokens` | Alta |
| `audit_compliance` | Guardar auditoria persistente de acciones administrativas, auth y errores relevantes | `core/observability`, `internal_admin_*`, `auth`, `users` | Alta |
| `content_versioning` | Manejar draft/revision/publish por lesson y quiz | `internal_admin_lessons`, `internal_admin_quizzes`, `admin builder` | Alta |

### Fase 2: producto academico

| Modulo | Objetivo | Dependencias | Prioridad |
| --- | --- | --- | --- |
| `assessment_attempts` | Registrar cada intento de quiz con answers, score y timestamp | `progress`, `lesson_player`, `learning_events` | Alta |
| `analytics_read_models` | Exponer dashboards de consumo, completion y rendimiento | `learning_events`, `progress`, `dashboard`, `internal_admin_dashboard` | Media |
| `instructor_review_queue` | Formalizar revision manual de actividades/quiz cuando aplique | `progress`, `instructor_lessons`, `internal_instructor_dashboard` | Media |

### Fase 3: escalabilidad funcional

| Modulo | Objetivo | Dependencias | Prioridad |
| --- | --- | --- | --- |
| `media_asset_management` | Desacoplar Cloudflare del dominio academico y soportar lifecycle multimedia | `instructor_videos`, `internal_admin_settings`, `admin_lessons` | Media |
| `rbac_policies` | Reemplazar chequeos de rol grueso por permisos modelados | `core/auth`, `frontend/middleware.ts`, `internal_admin_*` | Media |
| `organization_tenants` | Separar organizaciones, marcas o academias si el negocio lo requiere | `users`, `courses`, `enrollments`, `dashboard` | Condicional |

## Secuencia recomendada

```mermaid
flowchart LR
    A["Fase 1<br/>durabilidad y control"] --> B["Fase 2<br/>producto academico"]
    B --> C["Fase 3<br/>escala funcional"]
```

## Entregables por fase

### Fase 1

- tabla `notification_outbox` y worker/job de entrega,
- tabla `audit_log` o equivalente de persistencia,
- estrategia de versionado para `lesson.content`,
- trazabilidad de actor, entidad y correlation id.

### Fase 2

- tabla `assessment_attempts`,
- read models para dashboard admin e instructor,
- indicadores de completion y bloqueos,
- cola o workflow de revision manual si la pedagogia lo requiere.

### Fase 3

- abstraccion de proveedor multimedia,
- matriz de permisos,
- segregacion multi-organizacion solo si aparece necesidad real.

## Criterios de decision

### Lo que no recomiendo ahora

- separar microservicios,
- event bus distribuido como primera medida,
- multi-tenant duro sin requerimiento comercial concreto,
- rehacer el frontend principal.

### Lo que si recomiendo ahora

- mantener el monolito modular,
- crear modulos nuevos solo cuando tengan storage, contratos y ownership claros,
- usar colas/jobs para salidas externas y procesos no criticos al request,
- convertir `learning_events` en activo analitico, no solo en log.

## Roadmap ejecutivo sugerido

1. `notification_outbox_jobs`
2. `audit_compliance`
3. `content_versioning`
4. `assessment_attempts`
5. `analytics_read_models`
6. `media_asset_management`
7. `rbac_policies`

## Meta arquitectonica

La meta no es tener mas piezas. La meta es tener fronteras mas fuertes:

- escritura operacional durable,
- trazabilidad historica,
- contenido versionable,
- analitica accionable,
- permisos mas finos,
- integraciones desacopladas.
