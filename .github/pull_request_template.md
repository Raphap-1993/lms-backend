## Summary

Describe the change and who it impacts.

## Risk / Rollback

- Risk level: `low | medium | high`
- Rollback plan (backend/frontend/db):

## Migrations

- [ ] No DB migrations
- [ ] DB migrations included (link migration plan): `<docs/deploy/logs-or-plan>`
- Migration window required: `<yes/no>`

## Validation (RC Gates)

- [ ] `pytest`
- [ ] `npm --prefix frontend run test:unit`
- [ ] `npm --prefix frontend run build`
- [ ] Smoke checks (`python -m app.scripts.smoke_check ...`)
- [ ] Pre-prod automation (optional): `python -m app.scripts.p8_p10_automation ...`

## Traceability

- [ ] Release notes drafted (optional): `docs/deploy/templates/release-notes.md`
- [ ] Deployment log ready (for prod deploy): `docs/deploy/templates/deployment-log.md`

