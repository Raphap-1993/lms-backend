# Icaro Official Quiz Import

This runbook adds the official Icaro quizzes into an already configured course that already has Cloudflare video lessons.

## Scope

- Keeps existing video lessons untouched.
- Adds or updates one quiz lesson per module (7 modules).
- Maps module quizzes to course sections by `section_order_index` (1..7).
- Uses quiz schema already supported by the LMS:
  - single choice
  - multiple select
  - true/false

## Script

- Entry point: `app/scripts/seed_icaro_official_quizzes.py`
- Fixture: `app/scripts/data/icaro_official_quizzes.json`

## Commands

Dry run:

```bash
python -m app.scripts.seed_icaro_official_quizzes --course-id <COURSE_UUID> --dry-run
```

Persist:

```bash
python -m app.scripts.seed_icaro_official_quizzes --course-id <COURSE_UUID>
```

Fallback by title pattern (only if one match exists):

```bash
python -m app.scripts.seed_icaro_official_quizzes --course-title Icaro
```

## Role Flow (Backoffice)

1. `admin` creates/manages course structure and imports official quizzes.
2. `instructor` reviews readiness and can validate lesson flow in assigned courses.
3. `student` sees quizzes in curriculum/lesson player and submits answers through existing progress endpoints.

## Integration Checklist

1. Ensure the target course already has 7 sections (one per module).
2. Run script in `--dry-run` and confirm create/update actions.
3. Run script without `--dry-run`.
4. Validate in builder (`/admin/courses/{courseId}/builder`) that each section now includes its quiz.
5. Validate student flow (`/courses/{courseId}` then lesson player) and quiz submission scoring.
6. If course is still draft, publish after readiness check passes.
