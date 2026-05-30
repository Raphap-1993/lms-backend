# Project Map

## Core runtime

- `app/main.py`: FastAPI app composition and middleware wiring
- `app/server.py`: production uvicorn bootstrap with explicit worker sizing
- `app/core/`: auth, config, observability, security, secrets, email
- `app/db/`: SQLAlchemy engine, session factory, shared metadata
- `app/domains/`: business modules grouped by capability

## Product surfaces

- `frontend/`: primary product UI and BFF routes
- `frontend-internal/`: internal ops/reference UI

## Delivery and operations

- `alembic/`: schema migrations
- `.github/workflows/`: CI gates
- `docs/deploy/`: release runbooks, topology, migrations, traceability
- `app/scripts/`: smoke checks and operational automation

## Architecture references

- `docs/architecture/01-system-overview.md`: system and container view
- `docs/architecture/02-module-map.md`: domain map and proposed next modules
- `docs/architecture/05-roadmap.md`: platform hardening and product roadmap
- `docs/architecture/06-decisions.md`: architecture decisions and pending calls

## Quality signals

- `tests/core/`: middleware and platform behaviors
- `tests/contracts/`: public contract protection
- `tests/integration/`: DB guardrails
- `tests/scripts/`: operational script coverage
