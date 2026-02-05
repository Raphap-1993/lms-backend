export const DEFAULT_TEXT_LESSON_BODY = "<p>Lesson content</p>";

export function readTextLessonBody(content: Record<string, unknown>): string {
  const body = content.body;
  if (typeof body !== "string") {
    return DEFAULT_TEXT_LESSON_BODY;
  }

  const trimmed = body.trim();
  return trimmed ? trimmed : DEFAULT_TEXT_LESSON_BODY;
}
