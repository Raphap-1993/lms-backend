# Adoption Gaps

- Remaining workspace state is still `migrating` until template/governance verification is rerun.
- Repo truth artifacts were missing and have now been backfilled at repo root.
- Framework adoption still needs external confirmation that the template accepts the new artifacts and current docs.
- Operationally, the next hardening gap after this change is durable async work:
  - email outbox/jobs
  - persistent audit log
  - load rehearsal in preprod using explicit worker + pool sizing
