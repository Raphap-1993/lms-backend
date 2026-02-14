from fastapi import FastAPI
from fastapi.responses import JSONResponse

from app.core.auth import AuthMiddleware
from app.core.observability import (
    CorrelationIdMiddleware,
    log_exception,
)
from app.domains.auth.router import router as auth_router
from app.domains.courses.router import router as courses_router
from app.domains.course_curriculum.router import router as course_curriculum_router
from app.domains.course_overview.router import router as course_overview_router
from app.domains.dashboard.router import router as dashboard_router
from app.domains.admin_lessons.router import router as admin_lessons_router
from app.domains.enrollments.router import router as enrollments_router
from app.domains.instructor_lessons.router import router as instructor_lessons_router
from app.domains.instructor_dashboard.router import router as instructor_dashboard_router
from app.domains.instructor_videos.router import router as instructor_videos_router
from app.domains.internal_admin_dashboard.router import router as internal_admin_dashboard_router
from app.domains.internal_admin_courses.router import router as internal_admin_courses_router
from app.domains.internal_admin_course_instructors.router import router as internal_admin_course_instructors_router
from app.domains.internal_admin_lessons.router import router as internal_admin_lessons_router
from app.domains.internal_admin_enrollments.router import router as internal_admin_enrollments_router
from app.domains.internal_admin_quizzes.router import router as internal_admin_quizzes_router
from app.domains.internal_admin_sections.router import router as internal_admin_sections_router
from app.domains.internal_admin_settings.router import router as internal_admin_settings_router
from app.domains.internal_admin_users.router import router as internal_admin_users_router
from app.domains.internal_instructor_dashboard.router import router as internal_instructor_dashboard_router
from app.domains.learning_events.router import router as learning_events_router
from app.domains.lesson_player.router import router as lesson_player_router
from app.domains.lessons.router import router as lessons_router
from app.domains.navigation_read.router import router as navigation_router
from app.domains.password_reset_tokens.router import router as password_reset_tokens_router
from app.domains.progress.router import router as progress_router
from app.domains.sections.router import router as sections_router
from app.domains.users.router import router as users_router
from app.domains.student_entry.router import router as student_entry_router

app = FastAPI(
    title="LMS Backend API",
    version="0.1.0",
)

app.add_middleware(CorrelationIdMiddleware)
app.add_middleware(AuthMiddleware)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request, exc: Exception):
    payload = log_exception(exc)
    return JSONResponse(status_code=500, content=payload)


app.include_router(courses_router)
app.include_router(auth_router)
app.include_router(admin_lessons_router)
app.include_router(course_overview_router)
app.include_router(course_curriculum_router)
app.include_router(dashboard_router)
app.include_router(enrollments_router)
app.include_router(instructor_lessons_router)
app.include_router(instructor_dashboard_router)
app.include_router(instructor_videos_router)
app.include_router(internal_admin_dashboard_router)
app.include_router(internal_admin_courses_router)
app.include_router(internal_admin_course_instructors_router)
app.include_router(internal_admin_sections_router)
app.include_router(internal_admin_lessons_router)
app.include_router(internal_admin_enrollments_router)
app.include_router(internal_admin_quizzes_router)
app.include_router(internal_admin_users_router)
app.include_router(internal_admin_settings_router)
app.include_router(internal_instructor_dashboard_router)
app.include_router(learning_events_router)
app.include_router(lesson_player_router)
app.include_router(lessons_router)
app.include_router(navigation_router)
app.include_router(password_reset_tokens_router)
app.include_router(progress_router)
app.include_router(sections_router)
app.include_router(users_router)
app.include_router(student_entry_router)


@app.get("/health", tags=["health"])
def health_check():
    return {"status": "ok"}
