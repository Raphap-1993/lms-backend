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
