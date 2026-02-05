import { describe, expect, it } from "vitest";

import {
  DEFAULT_TEXT_LESSON_BODY,
  DEFAULT_VIDEO_LESSON_DESCRIPTION,
  readTextLessonBody,
  readVideoLessonDescription
} from "@/lib/lesson-rich-text";

describe("readTextLessonBody", () => {
  it("returns stored HTML body when present", () => {
    const content = { body: "<p>Hello</p>" };
    expect(readTextLessonBody(content)).toBe("<p>Hello</p>");
  });

  it("falls back to default when body is missing", () => {
    const content = { title: "No body" };
    expect(readTextLessonBody(content)).toBe(DEFAULT_TEXT_LESSON_BODY);
  });

  it("falls back to default when body is blank", () => {
    const content = { body: "   " };
    expect(readTextLessonBody(content)).toBe(DEFAULT_TEXT_LESSON_BODY);
  });
});

describe("readVideoLessonDescription", () => {
  it("returns stored HTML description when present", () => {
    const content = { description_html: "<p>Video guidance</p>" };
    expect(readVideoLessonDescription(content)).toBe("<p>Video guidance</p>");
  });

  it("falls back to default when description is missing", () => {
    const content = { stream_id: "abc123" };
    expect(readVideoLessonDescription(content)).toBe(DEFAULT_VIDEO_LESSON_DESCRIPTION);
  });

  it("falls back to default when description is blank", () => {
    const content = { description_html: "   " };
    expect(readVideoLessonDescription(content)).toBe(DEFAULT_VIDEO_LESSON_DESCRIPTION);
  });
});
