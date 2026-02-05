# Milestone 2 RC UAT

Date: 2026-02-05

## Scope

Release-candidate validation for:
- auth bridge and role redirects
- protected route guard behavior
- admin publication workflow guardrails in builder
- regression gates for backend/frontend

## Environment

- Backend: `http://127.0.0.1:8000`
- Frontend RC run: `http://127.0.0.1:3001`
  - note: local `3000` was already occupied by another running dev process, so RC run used `3001` to avoid collision.

## Commands

```bash
.venv/bin/python -m app.scripts.seed_dev_users
P0_INSTRUCTOR_EMAIL=instructor@example.com \
P0_INSTRUCTOR_PASSWORD='Secret123!' \
P0_ADMIN_EMAIL=admin@example.com \
P0_ADMIN_PASSWORD='Secret123!' \
.venv/bin/python -m app.scripts.smoke_check \
  --backend-url http://127.0.0.1:8000 \
  --frontend-url http://127.0.0.1:3001

npm --prefix frontend run test:unit
npm --prefix frontend run build
.venv/bin/pytest -q
```

## Results

- Smoke checks: **PASS** (`student`, `instructor`, `admin`)
- Frontend unit: **PASS**
- Frontend build: **PASS**
- Backend tests: **PASS** (`241 passed`)

## Additional Checks

- Builder publish workflow:
  - publish blocked until readiness checklist is complete
  - backend returns `422` if publish requested without section + lesson + quiz
  - publish/draft toggle works after readiness is satisfied

## Conclusion

Milestone 2 release candidate validation passed.
