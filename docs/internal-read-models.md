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
- `GET /internal/admin/courses/{course_id}`
- `POST /internal/admin/courses`
- `PATCH /internal/admin/courses/{course_id}`
- `DELETE /internal/admin/courses/{course_id}`

List query params:
- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `q` (optional title/description filter)

Role:
- `admin`

Behavior:
- `is_published=true` is blocked until the course has at least:
  - one section
  - one non-quiz lesson
  - one quiz
- `GET /internal/admin/courses/{course_id}` includes readiness counters used by builder operations:
  - `sections_count`
  - `lessons_count`
  - `quizzes_count`
  - `is_publishable`

Contract:
- `AdminCoursesRead` / `AdminCourseRead` (`contract_version = "internal-v1"` for list response)

## Internal Admin Course Instructors (Assignments)

Endpoints:
- `GET /internal/admin/courses/{course_id}/instructors`
- `POST /internal/admin/courses/{course_id}/instructors`
- `DELETE /internal/admin/courses/{course_id}/instructors/{instructor_id}`

Role:
- `admin`

Behavior:
- Supports assigning multiple instructors per course.
- Instructor must be `role=instructor` and `is_active=true`.
- Duplicate assignments return `409`.

Contract:
- `AdminCourseInstructorsRead` / `AdminCourseInstructorRead` (`contract_version = "internal-v1"` for list response)

## Internal Admin Enrollments (CORD)

Endpoints:
- `GET /internal/admin/enrollments`
- `POST /internal/admin/enrollments`
- `PATCH /internal/admin/enrollments/{enrollment_id}`
- `DELETE /internal/admin/enrollments/{enrollment_id}`

List query params:
- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `q` (optional user email/course title filter)
- `user_id` (optional)
- `course_id` (optional)
- `is_active` (optional)

Role:
- `admin`

Behavior:
- Create validates user and course existence.
- Update is restricted to activation status (`is_active`) to preserve enrollment identity.
- Delete removes enrollment record.
- Transactional emails (best effort) are queued for:
  - create: enrollment confirmation + set-password link
  - activation changes: enrollment status updated (active/inactive)
  - delete: enrollment removed notice

Contract:
- `AdminEnrollmentsRead` / `AdminEnrollmentRead` (`contract_version = "internal-v1"` for list response)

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

Create behavior:
- `order_index` is optional in create payloads.
- When omitted, backend assigns the next order index within the target course.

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

Create behavior:
- `order_index` is optional in create payloads.
- When omitted, backend assigns the next order index within the target section.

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

Create behavior:
- `order_index` is optional in create payloads.
- When omitted, backend assigns the next order index within the target section.

Contract:
- `AdminQuizzesRead` / `AdminQuizRead` (`contract_version = "internal-v1"` for list response)

## Internal Admin Integration Settings

Endpoints:
- `GET /internal/admin/settings/integrations`
- `PATCH /internal/admin/settings/integrations`

Role:
- `admin`

Behavior:
- Returns masked secrets only (`token_masked`, `*_configured` flags).
- Supports dynamic Cloudflare settings used by video upload/status services.

Contract:
- `AdminIntegrationsSettingsRead` (`contract_version = "internal-v1"`)

## Internal Instructor Dashboard

Endpoint:
- `GET /internal/instructor/dashboard/{instructor_id}`

Role:
- `instructor` or `admin`

Behavior:
- Includes courses where the instructor is the course owner or is assigned via course instructors.

Contract:
- `InstructorDashboardRead` (`contract_version = "internal-v1"`)

## Notes

- No public contracts are modified.
- Internal contracts remain `internal-v1`.
- Instructor scope includes assigned courses (in addition to `Course.owner_id`).
