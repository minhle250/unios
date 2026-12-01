import { describe, expect, it } from "vitest";
import { parseCurriculumTable } from "./curriculumTextParser";
import rawText from "./fixtures/pfiev-k2026-curriculum.txt?raw";

describe("parseCurriculumTable", () => {
  const result = parseCurriculumTable(rawText);

  it("parses programme metadata", () => {
    expect(result.program).toMatchObject({
      programCode: "1233021",
      programName: "PFIEV_K2026",
      totalSemesters: 10,
      requiredCredits: 155,
      compulsoryCredits: 155,
      electiveCredits: 0,
      majorCode: "PFIEV",
    });
  });

  it("parses the 16 visible courses", () => {
    expect(result.courses).toHaveLength(16);
    expect(result.summary.visibleCourseCount).toBe(16);
  });

  it("calculates visible credits by semester", () => {
    expect(result.summary.creditsBySemester[1]).toBe(21);
    expect(result.summary.creditsBySemester[2]).toBe(22);
    expect(result.summary.visibleCredits).toBe(43);
  });

  it("does not claim the curriculum is complete", () => {
    expect(result.summary.isComplete).toBe(false);
    expect(result.warnings).toContain("INCOMPLETE_CURRICULUM:43/155");
  });

  it("parses a long Vietnamese course name", () => {
    const course = result.courses.find((item) => item.courseCode === "1223630");
    expect(course?.courseName).toBe(
      "Nhập môn công nghệ số và ứng dụng trí tuệ nhân tạo",
    );
  });

  it("keeps clipboard-only relations unclassified", () => {
    const calculus2 = result.courses.find((item) => item.courseCode === "1222260");
    expect(calculus2?.unclassifiedRelations).toEqual([
      {
        courseCode: "1222250",
        courseName: "Giải tích 1",
        type: "UNCLASSIFIED",
      },
    ]);
    expect(result.warnings).toContain(
      "UNCLASSIFIED_RELATIONS_REQUIRE_HTML_TABLE",
    );
  });

  it("returns EMPTY_INPUT for blank input", () => {
    const empty = parseCurriculumTable("   ");
    expect(empty.errors).toContain("EMPTY_INPUT");
    expect(empty.courses).toHaveLength(0);
  });
});
