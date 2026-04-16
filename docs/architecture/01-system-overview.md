# System Overview

## Objetivo del sistema

El repo implementa una plataforma LMS con tres superficies de trabajo principales:

- experiencia de estudiante,
- experiencia de instructor,
- experiencia administrativa.

El backend unifica autenticacion, catalogo academico, matriculas, progreso, navegacion, eventos de aprendizaje y operaciones internas. El frontend principal consume estos contratos y centraliza el manejo de sesion con cookies `httpOnly`.

## Estilo arquitectonico

La arquitectura actual es un `modular monolith` con estas caracteristicas:

- un solo backend desplegable en `FastAPI`,
- una sola base de datos relacional compartida,
- modulos por dominio en `app/domains/*`,
- integraciones externas encapsuladas en servicios de dominio,
- BFF ligero en `Next.js` para puentear auth y operaciones internas.

Esta eleccion es correcta para el estado actual del producto porque:

- mantiene bajo el costo de coordinacion,
- evita la sobrecarga de microservicios prematuros,
- conserva una frontera clara entre contratos publicos e internos,
- permite endurecer seguridad, integraciones y release management sin fragmentar el runtime.

## Diagrama de contexto

```mermaid
flowchart LR
    Student["Student"] --> FE["Frontend web<br/>Next.js 14"]
    Instructor["Instructor"] --> FE
    Admin["Admin"] --> FE

    Ops["Internal operator"] --> IFE["frontend-internal<br/>reference UI"]

    FE --> BFF["Next.js API routes<br/>BFF"]
    IFE --> API
    BFF --> API["FastAPI backend"]
    API --> DB["PostgreSQL / Supabase"]
    API --> CF["Cloudflare Stream"]
    API --> SMTP["SMTP provider"]
    CI["GitHub Actions"] --> FE
    CI --> API
```

## Diagrama de contenedores

```mermaid
flowchart TB
    subgraph Monorepo
        subgraph ProductSurface["Product surface"]
            FE["frontend/<br/>Next.js App Router"]
            BFF["frontend/app/api/*<br/>token forwarding + session bridge"]
            IFE["frontend-internal/<br/>internal dashboard client"]
        end

        subgraph BackendSurface["Backend surface"]
            MAIN["app/main.py<br/>router composition"]
            CORE["app/core/*<br/>auth, security, observability, config"]
            DOMAINS["app/domains/*<br/>business modules"]
            DBLAYER["app/db/*<br/>engine + session + metadata"]
        end

        subgraph Delivery["Delivery and ops"]
            MIGRATIONS["alembic/*"]
            SCRIPTS["app/scripts/*"]
            DOCS["docs/*"]
            CI[".github/workflows/ci.yml"]
        end
    end

    FE --> BFF
    BFF --> MAIN
    IFE --> MAIN
    MAIN --> CORE
    MAIN --> DOMAINS
    DOMAINS --> DBLAYER
    MIGRATIONS --> DB[(PostgreSQL / Supabase)]
    DBLAYER --> DB
    DOMAINS --> CF["Cloudflare Stream"]
    DOMAINS --> SMTP["SMTP"]
    CI --> FE
    CI --> MAIN
```

## Principios de arquitectura visibles en el codigo

1. Contratos publicos estables
   `v1` se mantiene separado de las superficies internas.
2. Superficie operativa interna aislada
   `/internal/admin/*` y `/internal/instructor/*` no forman parte del esquema publico.
3. Auth centralizada
   middleware JWT, control de roles y cookies `httpOnly` en frontend.
4. Persistencia controlada
   no hay creacion de tablas en runtime; solo migraciones Alembic.
5. Seguridad por capas
   guards por rol, RLS en tablas de `public`, secretos cifrados y respuestas enmascaradas.
6. Calidad operacional integrada
   `pytest`, `vitest`, `next build`, smoke checks y reportes automatizados.

## Estructura del monorepo

```text
app/
  core/
  db/
  domains/
  scripts/
alembic/
frontend/
frontend-internal/
docs/
tests/
.github/workflows/
```

## Limites runtime

### Backend

- Entrada unica en `app/main.py`.
- Middleware transversal:
  - `CorrelationIdMiddleware`
  - `AuthMiddleware`
- Los routers se agregan por dominio.

### Frontend principal

- `frontend/app/(public)`:
  login, forgot password, set password.
- `frontend/app/(student)`:
  dashboard, cursos, player, perfil.
- `frontend/app/(instructor)`:
  dashboard, cursos, perfil.
- `frontend/app/(admin)`:
  dashboard, CRUD, builder, settings.

### Internal frontend

- `frontend-internal` consume dashboards internos con `INTERNAL_API_TOKEN`.
- Hoy funciona como cliente de referencia/operacion y no como superficie principal del producto.

## Calidad y release

El pipeline actual ya trata la arquitectura como producto operable:

- `pytest -q`
- `npm --prefix frontend run test:unit`
- `npm --prefix frontend run build`
- smoke check por roles
- runner `p8_p10_automation`
- evidencia en Markdown

## Diagnostico arquitectonico

La base actual esta bien elegida para esta fase del LMS. El siguiente salto no es romper el monolito, sino:

- formalizar modulos faltantes,
- endurecer capacidades asincronas,
- separar mejor algunos read models,
- persistir auditoria y eventos operativos,
- preparar crecimiento sin perder simplicidad.
