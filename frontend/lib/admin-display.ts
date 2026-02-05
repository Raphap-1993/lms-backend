export function buildUserPickerSubtitle(role: string, isActive: boolean): string {
  return `${role} · ${isActive ? "active" : "inactive"}`;
}

export function buildCoursePickerSubtitle(description: string | null, isPublished: boolean): string {
  const cleanDescription = description?.trim() ?? "";
  if (cleanDescription) {
    return cleanDescription;
  }
  return isPublished ? "Published course" : "Draft course";
}

export function buildSectionPickerSubtitle(orderIndex: number, hasCourseFilter: boolean): string {
  return hasCourseFilter ? "Within selected course" : `Module ${orderIndex}`;
}

export function resolveSelectedEntityLabel(label: string | null, hasSelectionId: boolean, fallbackLabel: string): string {
  if (label) {
    return label;
  }
  return hasSelectionId ? fallbackLabel : "";
}

export function formatIsoDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "unknown date";
  }
  return date.toISOString().slice(0, 10);
}

export function buildUserRowSubtitle(role: string, isActive: boolean, createdAt: string): string {
  return `${role} · ${isActive ? "active" : "inactive"} · created ${formatIsoDate(createdAt)}`;
}

export function buildSectionRowSubtitle(): string {
  return "course module";
}

export function buildLessonRowSubtitle(lessonType: string, isRequired: boolean): string {
  return `${lessonType} · ${isRequired ? "required" : "optional"}`;
}

export function buildQuizRowSubtitle(isRequired: boolean): string {
  return `quiz · ${isRequired ? "required" : "optional"}`;
}

export function buildEnrollmentRowSubtitle(isActive: boolean, enrolledAt: string): string {
  return `${isActive ? "active" : "inactive"} · enrolled ${formatIsoDate(enrolledAt)}`;
}
