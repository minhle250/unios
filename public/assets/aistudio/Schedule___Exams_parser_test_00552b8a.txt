import { describe, expect, it } from "vitest";
import rawText from "./fixtures/pfiev-2026-2027-s1-schedule-exams.RAW-ASPX.txt?raw";
import { parseScheduleExamTable, groupSchedulesByWeekday, groupScheduledExamsByDate } from "./scheduleExamTextParser";

const programme = { programCode:"1233021", programName:"PFIEV_K2026" };

describe("Schedule and exams parser v1.3 raw contract", () => {
  const result = parseScheduleExamTable(rawText, programme);
  it("parses official rows", () => { expect(result.schedules).toHaveLength(10); expect(result.summary.totalCredits).toBe(21); expect(result.exams).toHaveLength(10); });
  it("builds week options from minimum plus one", () => { expect(result.defaultTeachingWeek).toBe(4); expect(result.teachingWeekOptions).toEqual(Array.from({length:17},(_,i)=>i+4)); });
  it("filters events by week and sorts Monday to Sunday", () => {
    const week4 = groupSchedulesByWeekday(result.schedules,4);
    const week17 = groupSchedulesByWeekday(result.schedules,17);
    expect(week4.map(x=>x.weekday)).toEqual([2,3,4,5,6,7,8]);
    expect(week4.flatMap(x=>x.events).some(x=>x.courseCode==="1223620")).toBe(false);
    expect(week17.flatMap(x=>x.events).some(x=>x.courseCode==="1223620")).toBe(true);
  });
  it("groups seven dated exams", () => { expect(groupScheduledExamsByDate(result.exams)).toHaveLength(7); expect(result.summary.unscheduledExamCount).toBe(3); });
});
