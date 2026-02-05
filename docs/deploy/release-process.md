# Release Process (Versioned, Pre-Prod → Prod)

This repo is deployed as a **versioned product**. The goal is to ship changes without interrupting active users and to run **DB migrations only on scheduled windows**.

## Branching model

- `master` → **production source** (deployable at all times).
- `preprod` → **pre-production source** (staging validation).
- `feature/<name>` → short-lived branches (merge into `preprod`).
- `hotfix/<name>` → urgent fixes (merge into `master`, then back-merge into `preprod`).

## Promotion flow

1) **Develop**
   - Branch from `preprod`: `feature/<name>`.
   - Keep changes behind feature flags when possible (`app/core/feature_flags.py`).

2) **Validate in pre-prod**
   - Deploy `preprod` to the pre-prod platforms.
   - Run RC gates (see `docs/deploy/README.md`), plus any UAT for the change set.

3) **Cut a release**
   - Open PR: `preprod` → `master`.
   - If migrations exist, confirm the **migration window date/time**.

4) **Tag**
   - Tag the merge commit on `master` (example naming):
     - `lms-vX.Y.Z` (recommended, SemVer)
     - or `prod-YYYY-MM-DD` (date-based)

5) **Deploy to production**
   - Deploy the tagged commit to backend + frontend.
   - Run post-deploy smoke checks (see `docs/deploy/production-runbook.md`).

## Initial setup (after first production deploy)

Once production is live on `master`, create the `preprod` branch from the production tag/commit:

```bash
git checkout master
git checkout -b preprod
git push -u origin preprod
```

Then configure the pre-prod platforms to deploy from `preprod`.

