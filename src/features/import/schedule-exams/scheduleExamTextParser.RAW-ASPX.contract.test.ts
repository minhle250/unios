import { describe, expect, it } from "vitest";
import raw from "./fixtures/pfiev-2026-2027-s1-schedule-exams.RAW-ASPX.txt?raw";
import {
  parseAllTermOptions,
  parseScheduleExamTable,
  groupScheduledExamsByDate,
} from "./scheduleExamTextParser";

const programme = { programCode: "1233021", programName: "PFIEV_K2026" };

describe("raw ASPX clipboard contract", () => {
  it("keeps the fixture faithful to the real clipboard shape", () => {
    expect(raw).toContain("Chọn học kỳHọc kỳ 2 năm học 2021-2022Học kỳ 1 năm học 2022-2023");
    expect(raw).toContain("TTThông tin lớp học phầnKhảo sát ý kiến cuối học kỳ");
    expect(raw).toContain("TTMã lớp học phầnTên lớp học phầnNhóm thiThi chung");
  });

  it("extracts every concatenated semester option", () => {
    const options = parseAllTermOptions(raw);
    expect(options).toHaveLength(13);
    expect(options.map(x => x.id)).toContain("2026-2027:S1");
    expect(options.map(x => x.id)).toContain("2026-2027:S2");
  });

  it("parses the untouched raw copy, including credits", () => {
    const result = parseScheduleExamTable(raw, programme);
    expect(result.errors).toEqual([]);
    expect(result.term?.id).toBe("2026-2027:S1");
    expect(result.schedules).toHaveLength(10);
    expect(result.summary.totalCredits).toBe(21);
    expect(result.schedules.map(x => x.credits)).toEqual([0,5,2,2,2,2,1,3,1,3]);
  });

  it("persists only the term with actual imported rows", () => {
    const result = parseScheduleExamTable(raw, programme);
    expect(result.eligibleDropdownOptions.map(x => x.id)).toEqual(["2026-2027:S1"]);
  });

  it("parses all exam rows and only published dates", () => {
    const result = parseScheduleExamTable(raw, programme);
    expect(result.exams).toHaveLength(10);
    expect(result.summary.scheduledExamCount).toBe(7);
    expect(result.summary.unscheduledExamCount).toBe(3);
    expect(groupScheduledExamsByDate(result.exams)).toHaveLength(7);
  });

  it("normalizes both h-time and colon-time", () => {
    const result = parseScheduleExamTable(raw, programme);
    const calculus = result.exams.find(x => x.courseCode === "1222250");
    const french = result.exams.find(x => x.courseCode === "1222280");
    expect(calculus?.examTime).toBe("13:00");
    expect(french?.examTime).toBe("13:00");
  });
});
