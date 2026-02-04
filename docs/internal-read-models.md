# Internal Read Models (v1.1)

These read models are **internal-only** and are **not part of the public v1 contracts**.
They are protected by JWT role claims and are intentionally hidden from the public OpenAPI schema.

## Auth

- Middleware: `AuthMiddleware` (JWT, HS256)
- Roles: `student`, `instructor`, `admin`
- Internal endpoints require role checks (`admin` / `instructor`)

Env:
- `AUTH_MODE=optional|required|disabled` (default: optional)
- `JWT_SECRET` required only when `AUTH_MODE=required`

## Internal Admin Dashboard

Endpoint:
- `GET /internal/admin/dashboard`

Role:
- `admin`

Contract:
- `AdminDashboardRead` (`contract_version = "internal-v1"`)

## Internal Admin Users (CRUD)

Endpoints:
- `GET /internal/admin/users`
- `POST /internal/admin/users`
- `PATCH /internal/admin/users/{user_id}`
- `DELETE /internal/admin/users/{user_id}`

List query params:
- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `q` (optional email/role filter)

Role:
- `admin`

Contract:
- `AdminUsersRead` / `AdminUserRead` (`contract_version = "internal-v1"` for list response)

## Internal Admin Courses (CRUD)

Endpoints:
- `GET /internal/admin/courses`
- `POST /internal/admin/courses`
- `PATCH /internal/admin/courses/{course_id}`
- `DELETE /internal/admin/courses/{course_id}`

List query params:
- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `q` (optional title/description filter)

Role:
- `admin`

Contract:
- `AdminCoursesRead` / `AdminCourseRead` (`contract_version = "internal-v1"` for list response)

## Internal Admin Sections (CRUD)

Endpoints:
- `GET /internal/admin/sections`
- `POST /internal/admin/sections`
- `PATCH /internal/admin/sections/{section_id}`
- `DELETE /internal/admin/sections/{section_id}`

List query params:
- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `q` (optional title filter)
- `course_id` (optional)

Role:
- `admin`

Contract:
- `AdminSectionsRead` / `AdminSectionRead` (`contract_version = "internal-v1"` for list response)

## Internal Admin Lessons (CRUD)

Endpoints:
- `GET /internal/admin/lessons`
- `POST /internal/admin/lessons`
- `PATCH /internal/admin/lessons/{lesson_id}`
- `DELETE /internal/admin/lessons/{lesson_id}`

List query params:
- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `q` (optional title filter)
- `section_id` (optional)
- `course_id` (optional)
- `lesson_type` (`video` | `text` | `quiz`, optional)

Role:
- `admin`

Contract:
- `AdminLessonsRead` / `AdminLessonRead` (`contract_version = "internal-v1"` for list response)

## Internal Admin Quizzes (CRUD)

Endpoints:
- `GET /internal/admin/quizzes`
- `POST /internal/admin/quizzes`
- `PATCH /internal/admin/quizzes/{quiz_id}`
- `DELETE /internal/admin/quizzes/{quiz_id}`

List query params:
- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `q` (optional title filter)
- `section_id` (optional)
- `course_id` (optional)

Role:
- `admin`

Contract:
- `AdminQuizzesRead` / `AdminQuizRead` (`contract_version = "internal-v1"` for list response)

## Internal Instructor Dashboard

Endpoint:
- `GET /internal/instructor/dashboard/{instructor_id}`

Role:
- `instructor` or `admin`

Contract:
- `InstructorDashboardRead` (`contract_version = "internal-v1"`)

## Notes

- No public contracts are modified.
- No new business rules are introduced.
- All data is derived from existing models.
