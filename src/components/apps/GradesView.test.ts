import { describe, expect, it } from "vitest";
import { parseCurriculumTable } from "../../features/import/curriculum/curriculumTextParser";
import rawText from "../../features/import/curriculum/fixtures/pfiev-k2026-curriculum.RAW-ASPX-WITH-TITLE.txt?raw";

describe("Grades Semester Scoping Contract Tests", () => {
  const result = parseCurriculumTable(rawText);
  const courses = result.courses;

  const hk1Courses = courses.filter(c => c.semester === 1);
  const hk2Courses = courses.filter(c => c.semester === 2);

  const hk1Credits = hk1Courses.reduce((sum, c) => sum + c.credits, 0);
  const hk2Credits = hk2Courses.reduce((sum, c) => sum + c.credits, 0);

  it("HK1 has 9 courses", () => {
    expect(hk1Courses).toHaveLength(9);
  });

  it("HK1 has 21 credits", () => {
    expect(hk1Credits).toBe(21);
  });

  it("HK1 contains no semester-2 course", () => {
    const hasSem2 = hk1Courses.some(c => c.semester === 2);
    expect(hasSem2).toBe(false);
  });

  it("HK2 visible subset has 7 courses and 22 credits", () => {
    expect(hk2Courses).toHaveLength(7);
    expect(hk2Credits).toBe(22);
  });
});
