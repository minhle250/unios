import { describe,expect,it } from "vitest";
import raw from "./fixtures/pfiev-k2026-curriculum.RAW-ASPX-WITH-TITLE.txt?raw";
import { parseCurriculumTable } from "./curriculumTextParser";
describe("curriculum raw ASPX with page title",()=>{
 const r=parseCurriculumTable(raw);
 it("accepts duplicated page and section titles",()=>expect(r.errors).toEqual([]));
 it("parses programme",()=>expect(r.program).toMatchObject({programCode:"1233021",programName:"PFIEV_K2026",cohortYear:2026,totalSemesters:10,requiredCredits:155}));
 it("parses exact rows and credits",()=>{expect(r.courses).toHaveLength(16);expect(r.summary.visibleCredits).toBe(43);expect(r.summary.creditsBySemester).toMatchObject({1:21,2:22});});
 it("keeps exact PBL code",()=>expect(r.courses.find(x=>x.sequence===3)?.courseCode).toBe("1223640"));
 it("keeps relations unclassified",()=>expect(r.warnings).toContain("UNCLASSIFIED_RELATIONS_REQUIRE_HTML_TABLE"));
});
