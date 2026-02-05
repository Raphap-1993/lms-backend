import { describe, expect, it } from "vitest";

import {
  buildCoursePickerSubtitle,
  buildEnrollmentRowSubtitle,
  buildLessonRowSubtitle,
  buildQuizRowSubtitle,
  buildSectionRowSubtitle,
  buildSectionPickerSubtitle,
  buildUserPickerSubtitle,
  buildUserRowSubtitle,
  formatIsoDate,
  resolveSelectedEntityLabel
} from "@/lib/admin-display";

describe("admin display helpers", () => {
  it("builds user picker subtitle with role and status", () => {
    expect(buildUserPickerSubtitle("student", true)).toBe("student · active");
    expect(buildUserPickerSubtitle("admin", false)).toBe("admin · inactive");
  });

  it("prefers course description and falls back to publish state", () => {
    expect(buildCoursePickerSubtitle("  Icaros foundations  ", true)).toBe("Icaros foundations");
    expect(buildCoursePickerSubtitle(null, true)).toBe("Published course");
    expect(buildCoursePickerSubtitle("", false)).toBe("Draft course");
  });

  it("creates section subtitle according to filter context", () => {
    expect(buildSectionPickerSubtitle(2, true)).toBe("Within selected course");
    expect(buildSectionPickerSubtitle(3, false)).toBe("Module 3");
  });

  it("resolves selected label without exposing ids", () => {
    expect(resolveSelectedEntityLabel("student@example.com", true, "Selected learner")).toBe("student@example.com");
    expect(resolveSelectedEntityLabel(null, true, "Selected learner")).toBe("Selected learner");
    expect(resolveSelectedEntityLabel(null, false, "Selected learner")).toBe("");
  });

  it("formats compact row subtitles", () => {
    expect(formatIsoDate("2026-02-05T10:00:00Z")).toBe("2026-02-05");
    expect(formatIsoDate("not-a-date")).toBe("unknown date");
    expect(buildUserRowSubtitle("student", true, "2026-02-05T10:00:00Z")).toBe(
      "student · active · created 2026-02-05"
    );
    expect(buildSectionRowSubtitle()).toBe("course module");
    expect(buildLessonRowSubtitle("video", false)).toBe("video · optional");
    expect(buildQuizRowSubtitle(true)).toBe("quiz · required");
    expect(buildEnrollmentRowSubtitle(false, "2026-02-05T10:00:00Z")).toBe("inactive · enrolled 2026-02-05");
  });
});
