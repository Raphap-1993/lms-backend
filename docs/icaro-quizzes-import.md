# Icaro Official Quiz Import

This runbook adds the official Icaro quizzes into an already configured course that already has Cloudflare video lessons.

## Scope

- Keeps existing video lessons untouched.
- Adds or updates one quiz lesson per module (7 modules).
- If a quiz title already exists in another section, the importer re-homes it to the target module section.
- Maps module quizzes to course sections by `section_order_index` (1..7).
- If the course has `INTRODUCTION` as section #1, the importer auto-applies `+1` offset
  so module quizzes map to sections `2..8` (`MODULE 1..7`).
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

Optional explicit offset (useful for course variants):

```bash
python -m app.scripts.seed_icaro_official_quizzes --course-id <COURSE_UUID> --section-order-offset 1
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

1. Ensure the target course has:
   - either 7 sections (one per module), or
   - 8 sections where section #1 is INTRODUCTION and sections #2..#8 are modules.
2. Run script in `--dry-run` and confirm create/update actions.
3. Run script without `--dry-run`.
4. Validate in builder (`/admin/courses/{courseId}/builder`) that each section now includes its quiz.
5. Validate student flow (`/courses/{courseId}` then lesson player) and quiz submission scoring.
6. If course is still draft, publish after readiness check passes.
