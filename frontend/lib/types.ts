export type AuthTokenPairRead = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LogoutRead = {
  revoked: boolean;
};

export type PasswordResetConfirmRequest = {
  token: string;
  password: string;
};

export type PasswordResetConfirmRead = {
  updated: boolean;
};

export type PasswordResetRequestRequest = {
  email: string;
};

export type PasswordResetRequestRead = {
  sent: boolean;
};

export type DashboardSummaryRead = {
  total_courses: number;
  completed_courses: number;
  in_progress_courses: number;
};

export type DashboardPrimaryActionRead = {
  type: "continue" | "start" | "review";
  lesson_id: string | null;
  label: string;
};

export type DashboardNextLessonRead = {
  lesson_id: string;
  title: string;
  is_locked: boolean;
};

export type DashboardCourseCardRead = {
  enrollment_id: string;
  course_id: string;
  title: string;
  cover_image_url: string | null;
  progress_percent: number;
  state: "not_started" | "in_progress" | "completed";
  primary_action: DashboardPrimaryActionRead;
  next_lesson: DashboardNextLessonRead | null;
  last_activity_at: string | null;
};

export type DashboardRead = {
  contract_version: "v1";
  user_id: string;
  summary: DashboardSummaryRead;
  courses: DashboardCourseCardRead[];
};

export type CurriculumCourseRead = {
  id: string;
  title: string;
  progress_percent: number;
  state: "not_started" | "in_progress" | "completed";
};

export type CurriculumLessonRead = {
  id: string;
  title: string;
  lesson_type: "video" | "text" | "quiz";
  lesson_state: "locked" | "unlocked" | "completed";
  completion_state: "not_started" | "in_progress" | "completed";
  is_locked: boolean;
  primary_action: "none" | "start" | "resume";
  duration_seconds: number | null;
};

export type CurriculumSectionRead = {
  id: string;
  title: string;
  order_index: number;
  lessons: CurriculumLessonRead[];
};

export type CurriculumNextLessonRead = {
  lesson_id: string;
  title: string;
  is_locked: boolean;
};

export type CourseCurriculumRead = {
  contract_version: "v1";
  course: CurriculumCourseRead;
  sections: CurriculumSectionRead[];
  next_lesson: CurriculumNextLessonRead | null;
};

export type NavigationDecisionRead = {
  contract_version: "v1";
  destination: "lesson_player" | "course_curriculum" | "dashboard";
  course_id: string;
  lesson_id: string | null;
  reason: "lesson_completed" | "resume" | "manual_exit" | "course_completed" | "locked";
};

export type StudentEntryRead = {
  contract_version: "v1";
  course_id: string;
  dashboard_summary: DashboardSummaryRead;
  progress_percent: number;
  destination: NavigationDecisionRead["destination"];
  reason: NavigationDecisionRead["reason"];
  lesson: { lesson_id: string; title: string } | null;
};

export type LessonPlayerRead = {
  contract_version: "v1";
  lesson_id: string;
  course_id: string;
  section_id: string;
  title: string;
  lesson_type: "video" | "text" | "quiz";
  duration_seconds: number | null;
  lesson_state: "locked" | "unlocked" | "completed";
  player_state: "ready" | "blocked" | "completed" | "error" | "loading";
  completion_state: "not_started" | "in_progress" | "completed";
  progress_percent: number;
  gating: {
    is_locked: boolean;
    reason: "previous_incomplete" | "enrollment_inactive" | "not_enrolled" | "lesson_not_ready" | "unknown" | null;
    message: string | null;
  };
  allowed_actions: {
    can_play: boolean;
    can_resume: boolean;
    can_mark_complete: boolean;
    can_submit_quiz: boolean;
    can_seek: boolean;
    can_retry: boolean;
  };
  next_hint: { lesson_id: string; title: string; is_locked: boolean } | null;
  timestamps: { updated_at: string | null };
  video: {
    provider: "cloudflare_stream";
    stream_id: string;
    playback: { hls_url: string; dash_url: string | null };
    poster_url: string;
    download_url: string | null;
    download_label: string | null;
    autoplay_allowed: boolean;
    resume: { enabled: boolean; start_position_seconds: number };
    completion_trigger: { type: "percent" | "end"; threshold_percent: number | null };
    drm: Record<string, unknown> | null;
    analytics: Record<string, unknown> | null;
  } | null;
  text: { body: string } | null;
  quiz: {
    passing_score: number;
    time_limit_seconds?: number | null;
    questions: {
      id: string;
      type: "multiple_choice";
      question: string;
      options: string[];
      allow_multiple?: boolean;
    }[];
  } | null;
  error: { code: string; message: string; retryable: boolean } | null;
  ui_state: {
    screen: "video_player" | "text_reader" | "quiz_player" | "locked" | "completed" | "error";
    headline: string;
    description: string | null;
    primary_cta: { label: string; action: string } | null;
    secondary_cta: { label: string; action: string } | null;
    show_progress_bar: boolean;
    show_completion_badge: boolean;
    show_retry: boolean;
  };
};

export type LessonCompleteRequest = {
  enrollment_id: string;
  lesson_id: string;
  score?: number | null;
  quiz_answers?: Record<string, string[]> | null;
  manual_review?: boolean | null;
};

export type LessonProgressRead = {
  enrollment_id: string;
  lesson_id: string;
  lesson_type: "video" | "text" | "quiz";
  is_completed: boolean;
  score: number | null;
  completed_at: string | null;
};

export type LearningEventCreate = {
  event_type:
    | "lesson_viewed"
    | "video_started"
    | "video_progress"
    | "video_completed"
    | "lesson_completed"
    | "quiz_started"
    | "quiz_submitted"
    | "lesson_resumed";
  user_id: string;
  enrollment_id: string;
  lesson_id: string;
  payload?: Record<string, unknown> | null;
  occurred_at: string;
};

export type LearningEventAcceptedRead = {
  event_id: string;
  accepted: boolean;
};

export type AdminDashboardSummaryRead = {
  total_users: number;
  total_courses: number;
  published_courses: number;
  draft_courses: number;
  total_enrollments: number;
  active_enrollments: number;
};

export type AdminCourseRead = {
  course_id: string;
  title: string;
  is_published: boolean;
  enrollments_count: number;
  active_enrollments_count: number;
  updated_at: string | null;
};

export type AdminDashboardRead = {
  contract_version: "internal-v1";
  summary: AdminDashboardSummaryRead;
  courses: AdminCourseRead[];
};

export type InstructorDashboardSummaryRead = {
  total_courses: number;
  published_courses: number;
  draft_courses: number;
  total_lessons: number;
  ready_lessons: number;
  blocked_lessons: number;
  lessons_missing_video: number;
};

export type InstructorDashboardCourseStatsRead = {
  total_lessons: number;
  ready_lessons: number;
  blocked_lessons: number;
  missing_video_lessons: number;
};

export type InstructorDashboardPrimaryActionRead = {
  type: "upload_video" | "mark_ready" | "publish_course" | "none";
  lesson_id: string | null;
  message: string;
};

export type InstructorDashboardCourseRead = {
  course_id: string;
  title: string;
  is_published: boolean;
  progress_state: "ready" | "incomplete" | "blocked";
  stats: InstructorDashboardCourseStatsRead;
  primary_action: InstructorDashboardPrimaryActionRead;
  last_updated_at: string | null;
};

export type InstructorDashboardRead = {
  contract_version: "internal-v1";
  instructor_id: string;
  summary: InstructorDashboardSummaryRead;
  courses: InstructorDashboardCourseRead[];
};

export type UserRead = {
  id: string;
  email: string;
  is_active: boolean;
  created_at: string;
};

export type UserUpdateRequest = {
  email?: string;
  password?: string;
};

export type InternalAdminUserRead = {
  id: string;
  email: string;
  role: "student" | "instructor" | "admin";
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type InternalAdminUsersRead = {
  contract_version: "internal-v1";
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  query?: string | null;
  users: InternalAdminUserRead[];
};

export type InternalAdminUserCreateRequest = {
  email: string;
  password?: string;
  role: "student" | "instructor" | "admin";
  is_active: boolean;
};

export type InternalAdminUserUpdateRequest = {
  email?: string;
  password?: string;
  role?: "student" | "instructor" | "admin";
  is_active?: boolean;
};

export type InternalAdminCourseRead = {
  id: string;
  title: string;
  description: string | null;
  is_published: boolean;
  sections_count: number;
  lessons_count: number;
  quizzes_count: number;
  is_publishable: boolean;
  created_at: string;
  updated_at: string | null;
};

export type InternalAdminCoursesRead = {
  contract_version: "internal-v1";
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  query?: string | null;
  courses: InternalAdminCourseRead[];
};

export type InternalAdminCourseCreateRequest = {
  title: string;
  description?: string | null;
  is_published: boolean;
};

export type InternalAdminCourseUpdateRequest = {
  title?: string;
  description?: string | null;
  is_published?: boolean;
};

export type InternalAdminCourseInstructorRead = {
  id: string;
  course_id: string;
  instructor_id: string;
  instructor_email: string;
  assigned_at: string;
  assigned_by: string | null;
};

export type InternalAdminCourseInstructorsRead = {
  contract_version: "internal-v1";
  course_id: string;
  instructors: InternalAdminCourseInstructorRead[];
};

export type InternalAdminCourseInstructorAssignRequest = {
  instructor_id: string;
};

export type InternalAdminEnrollmentRead = {
  id: string;
  user_id: string;
  course_id: string;
  enrolled_at: string;
  is_active: boolean;
  user_email?: string | null;
  course_title?: string | null;
};

export type InternalAdminEnrollmentsRead = {
  contract_version: "internal-v1";
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  query?: string | null;
  user_id?: string | null;
  course_id?: string | null;
  is_active?: boolean | null;
  enrollments: InternalAdminEnrollmentRead[];
};

export type InternalAdminEnrollmentCreateRequest = {
  user_id: string;
  course_id: string;
  is_active: boolean;
};

export type InternalAdminEnrollmentUpdateRequest = {
  is_active?: boolean;
};

export type InternalAdminSectionRead = {
  id: string;
  course_id: string;
  title: string;
  order_index: number;
  created_at: string;
  updated_at: string | null;
};

export type InternalAdminSectionsRead = {
  contract_version: "internal-v1";
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  query?: string | null;
  course_id?: string | null;
  sections: InternalAdminSectionRead[];
};

export type InternalAdminSectionCreateRequest = {
  course_id: string;
  title: string;
  order_index?: number;
};

export type InternalAdminSectionUpdateRequest = {
  title?: string;
  order_index?: number;
};

export type InternalAdminLessonType = "video" | "text" | "quiz";

export type InstructorVideoUploadUrlRequest = {
  provider: "cloudflare_stream";
};

export type InstructorVideoUploadUrlRead = {
  provider: "cloudflare_stream";
  stream_id: string;
  upload_url: string;
  expires_at: string;
};

export type InstructorVideoStatusRead = {
  provider: "cloudflare_stream";
  stream_id: string;
  ready_to_stream: boolean | null;
  state: string | null;
  percent_complete: number | null;
};

export type AdminLessonVideoAttachRequest = {
  provider: "cloudflare_stream";
  stream_id: string;
  thumbnail_url: string;
  duration_seconds: number;
  allow_resume: boolean;
};

export type AdminLessonVideoRead = {
  lesson_id: string;
  content: Record<string, unknown>;
};

export type InternalAdminLessonRead = {
  id: string;
  section_id: string;
  title: string;
  lesson_type: InternalAdminLessonType;
  content: Record<string, unknown>;
  order_index: number;
  is_required: boolean;
  created_at: string;
  updated_at: string | null;
};

export type InternalAdminLessonsRead = {
  contract_version: "internal-v1";
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  query?: string | null;
  section_id?: string | null;
  course_id?: string | null;
  lesson_type?: InternalAdminLessonType | null;
  lessons: InternalAdminLessonRead[];
};

export type InternalAdminLessonCreateRequest = {
  section_id: string;
  title: string;
  lesson_type: InternalAdminLessonType;
  content: Record<string, unknown>;
  order_index?: number;
  is_required: boolean;
};

export type InternalAdminLessonUpdateRequest = {
  title?: string;
  content?: Record<string, unknown>;
  order_index?: number;
  is_required?: boolean;
};

export type InternalAdminQuizRead = {
  id: string;
  section_id: string;
  title: string;
  content: Record<string, unknown>;
  order_index: number;
  is_required: boolean;
  created_at: string;
  updated_at: string | null;
};

export type InternalAdminQuizzesRead = {
  contract_version: "internal-v1";
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  query?: string | null;
  section_id?: string | null;
  course_id?: string | null;
  quizzes: InternalAdminQuizRead[];
};

export type InternalAdminQuizCreateRequest = {
  section_id: string;
  title: string;
  content: Record<string, unknown>;
  order_index?: number;
  is_required: boolean;
};

export type InternalAdminQuizUpdateRequest = {
  title?: string;
  content?: Record<string, unknown>;
  order_index?: number;
  is_required?: boolean;
};

export type InternalAdminCloudflareSettingsRead = {
  account_id: string | null;
  max_duration_seconds: number;
  upload_ttl_seconds: number;
  token_configured: boolean;
  token_masked: string | null;
  updated_at: string | null;
  updated_by: string | null;
};

export type InternalAdminIntegrationsSettingsRead = {
  contract_version: "internal-v1";
  cloudflare: InternalAdminCloudflareSettingsRead;
};

export type InternalAdminCloudflareSettingsUpdateRequest = {
  account_id?: string | null;
  stream_api_token?: string | null;
  max_duration_seconds?: number | null;
  upload_ttl_seconds?: number | null;
};

export type InternalAdminIntegrationsSettingsUpdateRequest = {
  cloudflare?: InternalAdminCloudflareSettingsUpdateRequest;
};

export type CourseRead = {
  id: string;
  title: string;
  description: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};
