export const DEFAULT_TEXT_LESSON_BODY = "<p>Lesson content</p>";
export const DEFAULT_VIDEO_LESSON_DESCRIPTION = "<p>Describe what learners should focus on in this video.</p>";
export const DEFAULT_VIDEO_DOWNLOAD_LABEL = "Download resource";

export function readTextLessonBody(content: Record<string, unknown>): string {
  const body = content.body;
  if (typeof body !== "string") {
    return DEFAULT_TEXT_LESSON_BODY;
  }

  const trimmed = body.trim();
  return trimmed ? trimmed : DEFAULT_TEXT_LESSON_BODY;
}

export function readVideoLessonDescription(content: Record<string, unknown>): string {
  const description = content.description_html;
  if (typeof description !== "string") {
    return DEFAULT_VIDEO_LESSON_DESCRIPTION;
  }

  const trimmed = description.trim();
  return trimmed ? trimmed : DEFAULT_VIDEO_LESSON_DESCRIPTION;
}

export function readVideoDownloadUrl(content: Record<string, unknown>): string {
  const downloadUrl = content.download_url;
  if (typeof downloadUrl !== "string") {
    return "";
  }
  return downloadUrl.trim();
}

export function readVideoDownloadLabel(content: Record<string, unknown>): string {
  const downloadLabel = content.download_label;
  if (typeof downloadLabel !== "string") {
    return DEFAULT_VIDEO_DOWNLOAD_LABEL;
  }
  const trimmed = downloadLabel.trim();
  return trimmed ? trimmed : DEFAULT_VIDEO_DOWNLOAD_LABEL;
}
