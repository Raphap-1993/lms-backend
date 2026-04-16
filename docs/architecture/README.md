# Arquitectura LMS

Este paquete consolida la arquitectura real del repo a partir del codigo actual del monorepo, las migraciones, los tests y la documentacion operativa existente.

Fecha de corte del analisis: `2026-04-16`

## Estado actual

- El sistema corre hoy como un `modular monolith` en backend (`FastAPI`) con una base de datos compartida (`PostgreSQL/Supabase`).
- La experiencia principal de producto vive en `frontend/` (`Next.js 14`), con un `BFF` liviano en `app/api/*`.
- Existe una superficie adicional `frontend-internal/` para dashboards internos de referencia.
- Los contratos publicos `v1` se mantienen estables.
- Las capacidades operativas internas se exponen via contratos `internal-v1`.

## Artefactos

1. [01-system-overview.md](./01-system-overview.md)
   Vista del sistema, contenedores, principios y estructura del monorepo.
2. [02-module-map.md](./02-module-map.md)
   Mapa de modulos actuales y modulos propuestos para la siguiente etapa.
3. [03-data-and-contracts.md](./03-data-and-contracts.md)
   Modelo de datos, namespaces API, limites de contrato y seguridad.
4. [04-flows.md](./04-flows.md)
   Flujos criticos con diagramas Mermaid.
5. [05-roadmap.md](./05-roadmap.md)
   Roadmap arquitectonico propuesto, prioridades y modulos a construir.
6. [06-decisions.md](./06-decisions.md)
   Decisiones arquitectonicas actuales y decisiones abiertas.

## Como leer este paquete

1. Empezar por `01-system-overview.md` para entender el contexto general.
2. Pasar a `02-module-map.md` para ver la particion funcional real del sistema.
3. Revisar `03-data-and-contracts.md` si el foco es API, base de datos o integraciones.
4. Usar `04-flows.md` para onboarding tecnico, refinamiento funcional o diagramas de presentacion.
5. Tomar `05-roadmap.md` como base para priorizacion y planificacion.

## Convenciones

- `Implementado`: existe en codigo y tiene responsabilidad operativa clara.
- `Parcial`: existe, pero necesita endurecimiento o una frontera mas explicita.
- `Propuesto`: aun no existe como modulo formal y se recomienda construirlo.

## Fuentes primarias revisadas

- `app/main.py`
- `app/core/*`
- `app/db/*`
- `app/domains/*`
- `alembic/versions/*`
- `frontend/*`
- `frontend-internal/*`
- `docs/PROJECT_CONTEXT.md`
- `docs/auth.md`
- `docs/frontend-architecture.md`
- `docs/internal-read-models.md`
- `docs/milestone-2.md`
- `.github/workflows/ci.yml`
