# Release Traceability

We keep deployments traceable so we can answer, quickly and reliably:

- What changed?
- When did it change?
- Who approved it?
- Which migrations ran?
- How do we roll it back?

## Required artifacts (per production release)

1) **Pull Request** (preprod → master)
   - must pass CI
   - includes risk + rollback notes

2) **Release tag** on `master`
   - example: `lms-vX.Y.Z`

3) **Deployment log entry**
   - create a new file under `docs/deploy/logs/` using the template in `docs/deploy/templates/deployment-log.md`

4) **Migration plan** (only if migrations exist)
   - create a file using `docs/deploy/templates/migration-plan.md`

## Where we store evidence

- Deployment logs: `docs/deploy/logs/`
- Templates: `docs/deploy/templates/`
- Automated validation outputs:
  - `python -m app.scripts.smoke_check ...`
  - `python -m app.scripts.p8_p10_automation ...` (preprod only)

## Rules

- Never paste secrets/tokens into logs or PRs.
- Prefer linking to CI runs over pasting long raw output.
- If a production deploy includes a DB migration, record the **migration window date/time** explicitly.

