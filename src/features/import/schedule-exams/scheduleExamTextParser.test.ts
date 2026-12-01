import { describe, expect, it } from "vitest";
import rawText from "./fixtures/pfiev-2026-2027-s1-schedule-exams.txt?raw";
import {
  parseScheduleExamTable,
  parseAllTermOptions,
  filterOptionsForProgramme,
  isTeachingWeek,
  buildClassCalendar,
  selectDayEvents,
  groupScheduledExamsByDate,
} from "./scheduleExamTextParser";

describe("Schedule Exam Parser v1.2 & Calendar Projections", () => {
  const programme = { programCode: "1233021", programName: "PFIEV_K2026" };
  const result = parseScheduleExamTable(rawText, programme);

  it("parses term", () => {
    expect(result.term).toMatchObject({
      academicYear: "2026-2027",
      semester: 1,
      startYear: 2026,
    });
  });

  it("parses ten schedule rows and 21 credits", () => {
    expect(result.schedules).toHaveLength(10);
    expect(result.summary.totalCredits).toBe(21);
  });

  it("global extracts term options from concatenated text", () => {
    const concatenated = "Học kỳ 1 năm học 2026-2027 Học kỳ 2 năm học 2026-2027 Học kỳ 1 năm học 2025-2026";
    const options = parseAllTermOptions(concatenated);
    expect(options.length).toBe(3);
  });

  it("filters options to cohort academic year 2026-2027", () => {
    const options = parseAllTermOptions("Học kỳ 1 năm học 2026-2027 Học kỳ 1 năm học 2025-2026");
    const eligible = filterOptionsForProgramme(options, programme);
    expect(eligible).toHaveLength(1);
    expect(eligible[0].academicYear).toBe("2026-2027");
  });

  it("excludes HK2 when no rows are imported", () => {
    expect(result.eligibleDropdownOptions.some(o => o.semester === 2)).toBe(false);
  });

  it("tests teaching week filtering (week 4 vs week 17)", () => {
    const practicalCourse = result.schedules.find(s => s.classSectionCode === "1223620.2610.26.87")!;
    expect(isTeachingWeek(4, practicalCourse.teachingWeeks)).toBe(false);
    expect(isTeachingWeek(17, practicalCourse.teachingWeeks)).toBe(true);
  });

  it("builds class calendar for week 4 and week 17", () => {
    const week4Events = buildClassCalendar(result.schedules, 4, "2026-09-07");
    const week17Events = buildClassCalendar(result.schedules, 17, "2026-09-07");
    
    expect(week4Events.some(e => e.classSectionCode === "1223620.2610.26.87")).toBe(false);
    expect(week17Events.some(e => e.classSectionCode === "1223620.2610.26.87")).toBe(true);
  });

  it("filters day events by date", () => {
    const events = buildClassCalendar(result.schedules, 5, "2026-09-07");
    expect(events.length).toBeGreaterThan(0);
    const dayEvents = selectDayEvents(events, events[0].date);
    expect(dayEvents.length).toBeGreaterThan(0);
  });

  it("groups exams into 7 dates and 3 unpublished", () => {
    expect(result.summary.scheduledExamCount).toBe(7);
    expect(result.summary.unscheduledExamCount).toBe(3);
    const dayGroups = groupScheduledExamsByDate(result.exams);
    expect(dayGroups).toHaveLength(7);
  });

  it("sorts exams morning to evening", () => {
    const dayGroups = groupScheduledExamsByDate(result.exams);
    for (const group of dayGroups) {
      for (let i = 0; i < group.exams.length - 1; i++) {
        const t1 = group.exams[i].examTime ?? "99:99";
        const t2 = group.exams[i + 1].examTime ?? "99:99";
        expect(t1.localeCompare(t2)).toBeLessThanOrEqual(0);
      }
    }
  });
});
