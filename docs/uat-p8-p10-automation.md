# P8-P10 Automation Report

Date: 2026-02-05 04:56:38 UTC

## Environment

- Backend: `http://127.0.0.1:8001`
- Frontend: `http://127.0.0.1:3001`

## Step Results

1. **Seed dev users** - PASS (9.24s)
   - [updated] student@example.com -> role=student, id=6f30b479-19b2-4501-9b56-62bdc24f5716
[updated] instructor@example.com -> role=instructor, id=a7ac0303-4fa5-4997-82f9-4a943cd00b3e
[updated] admin@example.com -> role=admin, id=ed4de721-0a60-42a3-96fd-63638e2f829e
2. **Smoke role matrix** - PASS (13.52s)
   - student/instructor/admin role matrix validated
3. **Admin operational lifecycle** - PASS (29.28s)
   - course=ab929c04-497a-4a1f-af2d-fcc58b76d291, enrollment=f6f37f61-f1a1-497d-8bf5-aa04d9017d96
4. **Frontend unit tests** - PASS (2.84s)
   - > lms-reference-frontend@0.1.0 test:unit
> vitest run


 RUN  v2.1.8 /Users/rapha/Projects/lms-backend/frontend

 ✓ tests/admin-display.test.ts (5 tests) 6ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  23:56:10
   Duration  1.59s (transform 54ms, setup 0ms, collect 43ms, tests 6ms, environment 0ms, prepare 246ms)
5. **Frontend build** - PASS (17.16s)
   - > lms-reference-frontend@0.1.0 build
> next build

  ▲ Next.js 14.2.5
  - Environments: .env.local

   Creating an optimized production build ...
 ✓ Compiled successfully
   Linting and checking validity of types ...
   Collecting page data ...
   Generating static pages (0/28) ...
   Generating static pages (7/28) 
   Generating static pages (14/28) 
   Generating static pages (21/28) 
 ✓ Generating static pages (28/28)
   Finalizing page optimization ...
   Collecting build traces ...

Route (app)                                Size     First Load JS
┌ ƒ /                                      194 B          87.3 kB
├ ○ /_not-found                            876 B          87.9 kB
├ ƒ /admin/courses                         4.43 kB        98.3 kB
├ ƒ /admin/courses/[courseId]/builder      8.86 kB         103 kB
├ ƒ /admin/dashboard                       187 B            94 kB
├ ƒ /admin/enrollments                     4.29 kB         101 kB
├ ƒ /admin/lessons                         5.26 kB         102 kB
├ ƒ /admin/profile                         1.07 kB        94.9 kB
├ ƒ /admin/quizzes                         5.13 kB         102 kB
├ ƒ /admin/sections                        3.85 kB         101 kB
├ ƒ /admin/users                           4.97 kB        98.8 kB
├ ƒ /api/admin/courses                     0 B                0 B
├ ƒ /api/admin/courses/[courseId]          0 B                0 B
├ ƒ /api/admin/enrollments                 0 B                0 B
├ ƒ /api/admin/enrollments/[enrollmentId]  0 B                0 B
├ ƒ /api/admin/lessons                     0 B                0 B
├ ƒ /api/admin/lessons/[lessonId]          0 B                0 B
├ ƒ /api/admin/quizzes                     0 B                0 B
├ ƒ /api/admin/quizzes/[quizId]            0 B                0 B
├ ƒ /api/admin/sections                    0 B                0 B
├ ƒ /api/admin/sections/[sectionId]        0 B                0 B
├ ƒ /api/admin/users                       0 B                0 B
├ ƒ /api/admin/users/[userId]              0 B                0 B
├ ƒ /api/auth                              0 B                0 B
├ ƒ /api/profile                           0 B                0 B
├ ƒ /courses                               523 B          94.4 kB
├ ƒ /courses/[courseId]                    525 B          94.4 kB
├ ƒ /dashboard                             523 B          94.4 kB
├ ƒ /dashboard/profile                     1.07 kB        94.9 kB
├ ○ /forgot-password                       187 B            94 kB
├ ƒ /instructor/courses                    187 B            94 kB
├ ƒ /instructor/dashboard                  187 B            94 kB
├ ƒ /instructor/profile                    1.07 kB        94.9 kB
├ ƒ /lessons/[lessonId]                    523 B          94.4 kB
└ ƒ /login                                 1.29 kB        95.1 kB
+ First Load JS shared by all              87.1 kB
  ├ chunks/7023-39eb382e62db5149.js        31.5 kB
  ├ chunks/fd9d1056-f40fb85d919ea84e.js    53.6 kB
  └ other shared chunks (total)            1.9 kB


ƒ Middleware                               27.7 kB

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
6. **Backend pytest** - PASS (8.45s)
   - ........................................................................ [ 29%]
........................................................................ [ 59%]
........................................................................ [ 89%]
.........................                                                [100%]
=============================== warnings summary ===============================
.venv/lib/python3.11/site-packages/starlette/formparsers.py:12
  /Users/rapha/Projects/lms-backend/.venv/lib/python3.11/site-packages/starlette/formparsers.py:12: PendingDeprecationWarning: Please use `import python_multipart` instead.
    import multipart

.venv/lib/python3.11/site-packages/pydantic/_internal/_config.py:291
  /Users/rapha/Projects/lms-backend/.venv/lib/python3.11/site-packages/pydantic/_internal/_config.py:291: PydanticDeprecatedSince20: Support for class-based `config` is deprecated, use ConfigDict instead. Deprecated in Pydantic V2.0 to be removed in V3.0. See Pydantic V2 Migration Guide at https://errors.pydantic.dev/2.8/migration/
    warnings.warn(DEPRECATION_MESSAGE, DeprecationWarning)

-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html
241 passed, 2 warnings in 7.75s

## Raw JSON

```json
[
  {
    "name": "Seed dev users",
    "status": "PASS",
    "details": "[updated] student@example.com -> role=student, id=6f30b479-19b2-4501-9b56-62bdc24f5716\n[updated] instructor@example.com -> role=instructor, id=a7ac0303-4fa5-4997-82f9-4a943cd00b3e\n[updated] admin@example.com -> role=admin, id=ed4de721-0a60-42a3-96fd-63638e2f829e",
    "seconds": 9.244
  },
  {
    "name": "Smoke role matrix",
    "status": "PASS",
    "details": "student/instructor/admin role matrix validated",
    "seconds": 13.517
  },
  {
    "name": "Admin operational lifecycle",
    "status": "PASS",
    "details": "course=ab929c04-497a-4a1f-af2d-fcc58b76d291, enrollment=f6f37f61-f1a1-497d-8bf5-aa04d9017d96",
    "seconds": 29.282
  },
  {
    "name": "Frontend unit tests",
    "status": "PASS",
    "details": "> lms-reference-frontend@0.1.0 test:unit\n> vitest run\n\n\n RUN  v2.1.8 /Users/rapha/Projects/lms-backend/frontend\n\n \u2713 tests/admin-display.test.ts (5 tests) 6ms\n\n Test Files  1 passed (1)\n      Tests  5 passed (5)\n   Start at  23:56:10\n   Duration  1.59s (transform 54ms, setup 0ms, collect 43ms, tests 6ms, environment 0ms, prepare 246ms)",
    "seconds": 2.841
  },
  {
    "name": "Frontend build",
    "status": "PASS",
    "details": "> lms-reference-frontend@0.1.0 build\n> next build\n\n  \u25b2 Next.js 14.2.5\n  - Environments: .env.local\n\n   Creating an optimized production build ...\n \u2713 Compiled successfully\n   Linting and checking validity of types ...\n   Collecting page data ...\n   Generating static pages (0/28) ...\n   Generating static pages (7/28) \n   Generating static pages (14/28) \n   Generating static pages (21/28) \n \u2713 Generating static pages (28/28)\n   Finalizing page optimization ...\n   Collecting build traces ...\n\nRoute (app)                                Size     First Load JS\n\u250c \u0192 /                                      194 B          87.3 kB\n\u251c \u25cb /_not-found                            876 B          87.9 kB\n\u251c \u0192 /admin/courses                         4.43 kB        98.3 kB\n\u251c \u0192 /admin/courses/[courseId]/builder      8.86 kB         103 kB\n\u251c \u0192 /admin/dashboard                       187 B            94 kB\n\u251c \u0192 /admin/enrollments                     4.29 kB         101 kB\n\u251c \u0192 /admin/lessons                         5.26 kB         102 kB\n\u251c \u0192 /admin/profile                         1.07 kB        94.9 kB\n\u251c \u0192 /admin/quizzes                         5.13 kB         102 kB\n\u251c \u0192 /admin/sections                        3.85 kB         101 kB\n\u251c \u0192 /admin/users                           4.97 kB        98.8 kB\n\u251c \u0192 /api/admin/courses                     0 B                0 B\n\u251c \u0192 /api/admin/courses/[courseId]          0 B                0 B\n\u251c \u0192 /api/admin/enrollments                 0 B                0 B\n\u251c \u0192 /api/admin/enrollments/[enrollmentId]  0 B                0 B\n\u251c \u0192 /api/admin/lessons                     0 B                0 B\n\u251c \u0192 /api/admin/lessons/[lessonId]          0 B                0 B\n\u251c \u0192 /api/admin/quizzes                     0 B                0 B\n\u251c \u0192 /api/admin/quizzes/[quizId]            0 B                0 B\n\u251c \u0192 /api/admin/sections                    0 B                0 B\n\u251c \u0192 /api/admin/sections/[sectionId]        0 B                0 B\n\u251c \u0192 /api/admin/users                       0 B                0 B\n\u251c \u0192 /api/admin/users/[userId]              0 B                0 B\n\u251c \u0192 /api/auth                              0 B                0 B\n\u251c \u0192 /api/profile                           0 B                0 B\n\u251c \u0192 /courses                               523 B          94.4 kB\n\u251c \u0192 /courses/[courseId]                    525 B          94.4 kB\n\u251c \u0192 /dashboard                             523 B          94.4 kB\n\u251c \u0192 /dashboard/profile                     1.07 kB        94.9 kB\n\u251c \u25cb /forgot-password                       187 B            94 kB\n\u251c \u0192 /instructor/courses                    187 B            94 kB\n\u251c \u0192 /instructor/dashboard                  187 B            94 kB\n\u251c \u0192 /instructor/profile                    1.07 kB        94.9 kB\n\u251c \u0192 /lessons/[lessonId]                    523 B          94.4 kB\n\u2514 \u0192 /login                                 1.29 kB        95.1 kB\n+ First Load JS shared by all              87.1 kB\n  \u251c chunks/7023-39eb382e62db5149.js        31.5 kB\n  \u251c chunks/fd9d1056-f40fb85d919ea84e.js    53.6 kB\n  \u2514 other shared chunks (total)            1.9 kB\n\n\n\u0192 Middleware                               27.7 kB\n\n\u25cb  (Static)   prerendered as static content\n\u0192  (Dynamic)  server-rendered on demand",
    "seconds": 17.164
  },
  {
    "name": "Backend pytest",
    "status": "PASS",
    "details": "........................................................................ [ 29%]\n........................................................................ [ 59%]\n........................................................................ [ 89%]\n.........................                                                [100%]\n=============================== warnings summary ===============================\n.venv/lib/python3.11/site-packages/starlette/formparsers.py:12\n  /Users/rapha/Projects/lms-backend/.venv/lib/python3.11/site-packages/starlette/formparsers.py:12: PendingDeprecationWarning: Please use `import python_multipart` instead.\n    import multipart\n\n.venv/lib/python3.11/site-packages/pydantic/_internal/_config.py:291\n  /Users/rapha/Projects/lms-backend/.venv/lib/python3.11/site-packages/pydantic/_internal/_config.py:291: PydanticDeprecatedSince20: Support for class-based `config` is deprecated, use ConfigDict instead. Deprecated in Pydantic V2.0 to be removed in V3.0. See Pydantic V2 Migration Guide at https://errors.pydantic.dev/2.8/migration/\n    warnings.warn(DEPRECATION_MESSAGE, DeprecationWarning)\n\n-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html\n241 passed, 2 warnings in 7.75s",
    "seconds": 8.448
  }
]
```
