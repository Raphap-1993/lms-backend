import { describe, expect, it } from "vitest";

import { DEFAULT_TEXT_LESSON_BODY, readTextLessonBody } from "@/lib/lesson-rich-text";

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
