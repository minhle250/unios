import { describe, expect, it } from "vitest";
import rawText from "./fixtures/pfiev-2026-2027-s1-schedule-exams.txt?raw";
import { parseScheduleExamTable } from "./scheduleExamTextParser";

describe("parseScheduleExamTable",()=>{
 const result=parseScheduleExamTable(rawText);
 it("parses term",()=>expect(result.term).toMatchObject({academicYear:"2026-2027",semester:1,currentYear:2026}));
 it("parses ten schedule rows and 21 credits",()=>{expect(result.schedules).toHaveLength(10);expect(result.summary.totalCredits).toBe(21);});
 it("parses two calculus meetings",()=>{const x=result.schedules.find(x=>x.classSectionCode==="1222250.2610.26.87");expect(x?.meetings).toHaveLength(2);expect(x?.meetings[0]).toMatchObject({weekday:3,periods:[1,2,3],room:"F408"});});
 it("parses ten exam rows, seven scheduled",()=>{expect(result.exams).toHaveLength(10);expect(result.summary.scheduledExamCount).toBe(7);expect(result.summary.unscheduledExamCount).toBe(3);});
 it("normalizes calculus exam",()=>{const x=result.exams.find(x=>x.classSectionCode==="1222250.2610.26.87");expect(x).toMatchObject({examDate:"2027-01-16",examTime:"13:00",room:"F302",paperCode:"2C3"});});
});
