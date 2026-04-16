# Architecture Decisions

## Decision 1: mantener un modular monolith

Decision:

- Mantener backend unico en `FastAPI` con modulos de dominio.

Razon:

- El producto aun comparte demasiadas entidades y flujos como para ganar algo con microservicios.
- El costo principal hoy no es de escalado horizontal de dominios, sino de claridad de fronteras y durabilidad operativa.

Consecuencia:

- Se debe invertir en contratos, ownership y jobs asincronos antes que en separacion fisica de servicios.

## Decision 2: separar publico `v1` de interno `internal-v1`

Decision:

- Conservar dos velocidades de contrato.

Razon:

- El producto necesita evolucionar rapido en admin e instructor.
- La experiencia publica debe mantenerse estable.

Consecuencia:

- El frontend principal puede moverse rapido sin contaminar la API publica.

## Decision 3: centralizar auth web en BFF + cookies httpOnly

Decision:

- El frontend principal no maneja tokens en cliente.

Razon:

- Reduce exposicion de tokens.
- Facilita enforcement de rutas por rol en middleware y layouts.

Consecuencia:

- `frontend/app/api/*` es parte de la arquitectura, no un detalle accidental.

## Decision 4: usar RLS como guardrail de base

Decision:

- Toda tabla `public` debe asumir RLS habilitado.

Razon:

- El sistema opera sobre Supabase/PostgreSQL y necesita una linea adicional de defensa.

Consecuencia:

- Las migraciones deben seguir incluyendo habilitacion explicita de RLS y politicas cuando haga falta.

## Decision 5: tratar observabilidad como capability de plataforma

Decision:

- Correlation id, errores normalizados y audit logs no viven dentro de un solo dominio.

Razon:

- Los flujos mas importantes del sistema cruzan auth, admin, progreso y notificaciones.

Consecuencia:

- La siguiente evolucion natural es persistir auditoria y no dejarla solo en memoria o stdout.

## Decision 6: encapsular integraciones externas en servicios de dominio

Decision:

- Cloudflare y SMTP se invocan desde servicios dedicados, no desde routers o UI.

Razon:

- Preserva una frontera limpia para cambiar proveedor o agregar retries.

Consecuencia:

- El paso siguiente es agregar outbox y adaptadores mas explicitos, no mover llamados al frontend.

## Decision 7: conservar `learning_events` como eje de evolucion futura

Decision:

- Considerar `learning_events` como activo estrategico.

Razon:

- Ya existe captura idempotente y suficiente semantica para construir reporting, efectos y auditoria academica.

Consecuencia:

- Nuevas features de aprendizaje deberian emitir eventos de forma consistente.

## Decisiones pendientes

### P1. Versionado de contenido

Pregunta:

- `lessons.content` seguira siendo el contenedor canonico con revisiones, o se separaran revisiones en tablas dedicadas?

### P2. Outbox y jobs

Pregunta:

- El repo alojara workers propios en el mismo deploy stack o se delegara a cron/jobs del proveedor?

### P3. Permisos finos

Pregunta:

- El sistema solo necesitara `student/instructor/admin`, o aparecera soporte, reviewer, ops o tenant-admin?

### P4. Reporting

Pregunta:

- Los dashboards ejecutivos saldran directo de read models SQL o habra pipeline analitico separado?

## Regla de decision para adelante

Si una nueva capacidad:

- toca un proveedor externo,
- requiere reintentos,
- necesita trazabilidad historica,
- o puede crecer independientemente del request web,

entonces debe nacer como modulo con storage y contrato explicitos, no como extension informal dentro del CRUD existente.
