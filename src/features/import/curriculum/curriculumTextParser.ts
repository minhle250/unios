/**
 * UniOS Official ASPX Curriculum Parser
 * CANONICAL VERSION 1.2.0
 * Accepts untouched clipboard text, including the page title.
 */
export const CURRICULUM_PARSER_VERSION = "1.2.0";

export interface TrainingProgram {
  id: string; programCode: string; programName: string; cohortYear: number | null;
  totalSemesters: number; requiredCredits: number; compulsoryCredits: number;
  electiveCredits: number; majorCode: string; majorName: string | null;
  source: "OFFICIAL_ASPX"; importedAt: string;
}
export interface CourseRelation { courseCode: string; courseName: string; type: "UNCLASSIFIED"; }
export interface CurriculumCourse {
  id: string; programCode: string; sequence: number; semester: number;
  courseCode: string; courseName: string; credits: number;
  canRegister: boolean | null; unclassifiedRelations: CourseRelation[];
  note: string | null; source: "OFFICIAL_ASPX"; importedAt: string;
}
export interface CurriculumParseResult {
  parserVersion: string; program: TrainingProgram | null; courses: CurriculumCourse[];
  summary: { visibleCourseCount: number; visibleCredits: number; creditsBySemester: Record<number,number>; isComplete: boolean };
  warnings: string[]; errors: string[];
}

const CODE=/^\d{7}$/;
const INT=/^\d+$/;
const REL=/^(\d{7})\s*[-–—]\s*(.+)$/;
const clean=(v:string)=>v.replace(/ /g," ").replace(/[	 ]+/g," ").trim();
const tokenize=(raw:string)=>raw.replace(/\r?\n/g,"\n").split("\n").map(clean).filter(Boolean);
const isInt=(v?:string)=>Boolean(v&&INT.test(v));
const isCode=(v?:string)=>Boolean(v&&CODE.test(v));
const isRow=(a:string[],i:number)=>isInt(a[i])&&isInt(a[i+1])&&Number(a[i+1])>=1&&Number(a[i+1])<=20&&isCode(a[i+2]);
export const extractProgrammeCohortYear=(name:string)=>{const m=name.match(/K(20\d{2})/i);return m?Number(m[1]):null;};

function findProgramme(a:string[],at:string):TrainingProgram|null{
  for(let i=0;i<=a.length-7;i++){
    const [programCode,programName,totalSemesters,requiredCredits,compulsoryCredits,electiveCredits,majorCode]=a.slice(i,i+7);
    if(!isCode(programCode)||!/^\S+$/.test(programName)||!isInt(totalSemesters)||!isInt(requiredCredits)||!isInt(compulsoryCredits)||!isInt(electiveCredits)||!majorCode)continue;
    return {id:`program:${programCode}`,programCode,programName,cohortYear:extractProgrammeCohortYear(programName),totalSemesters:Number(totalSemesters),requiredCredits:Number(requiredCredits),compulsoryCredits:Number(compulsoryCredits),electiveCredits:Number(electiveCredits),majorCode,majorName:null,source:"OFFICIAL_ASPX",importedAt:at};
  }
  return null;
}
function relation(v:string):CourseRelation|null{const m=clean(v).match(REL);return m?{courseCode:m[1],courseName:m[2].trim(),type:"UNCLASSIFIED"}:null;}
function findCourses(a:string[],programCode:string,at:string,warnings:string[]):CurriculumCourse[]{
  const out:CurriculumCourse[]=[];let i=a.findIndex((_,x)=>isRow(a,x));
  while(i>=0&&i<a.length){
    if(!isRow(a,i)){i++;continue;}
    const sequence=Number(a[i]),semester=Number(a[i+1]),courseCode=a[i+2];let c=i+3;const names:string[]=[];
    while(c<a.length&&!isInt(a[c]))names.push(a[c++]);
    if(!names.length||!isInt(a[c])){warnings.push(`INVALID_COURSE_ROW:${sequence}`);i++;continue;}
    const courseName=names.join(" "),credits=Number(a[c++]),tail:string[]=[];
    while(c<a.length&&!isRow(a,c))tail.push(a[c++]);
    const relations=tail.map(relation).filter((x):x is CourseRelation=>x!==null);
    const canRegister=tail.some(x=>clean(x).toLocaleLowerCase("vi-VN")==="được")?true:null;
    const rest=tail.filter(x=>clean(x).toLocaleLowerCase("vi-VN")!=="được"&&!relation(x));
    out.push({id:`${programCode}:${courseCode}`,programCode,sequence,semester,courseCode,courseName,credits,canRegister,unclassifiedRelations:relations,note:rest.length?rest.join(" "):null,source:"OFFICIAL_ASPX",importedAt:at});
    i=c;
  }
  if(out.some(x=>x.unclassifiedRelations.length))warnings.push("UNCLASSIFIED_RELATIONS_REQUIRE_HTML_TABLE");
  return out;
}
export function parseCurriculumTable(rawText:string):CurriculumParseResult{
  const warnings:string[]=[],errors:string[]=[],at=new Date().toISOString();
  if(!rawText.trim())return{parserVersion:CURRICULUM_PARSER_VERSION,program:null,courses:[],summary:{visibleCourseCount:0,visibleCredits:0,creditsBySemester:{},isComplete:false},warnings,errors:["EMPTY_INPUT"]};
  const a=tokenize(rawText),program=findProgramme(a,at);
  if(!program)errors.push("PROGRAMME_METADATA_NOT_FOUND");
  const courses=findCourses(a,program?.programCode??"UNKNOWN",at,warnings);
  if(!courses.length)errors.push("NO_COURSE_ROWS_PARSED");
  const creditsBySemester=courses.reduce<Record<number,number>>((m,x)=>(m[x.semester]=(m[x.semester]??0)+x.credits,m),{});
  const visibleCredits=courses.reduce((n,x)=>n+x.credits,0),isComplete=Boolean(program&&visibleCredits===program.requiredCredits);
  if(program&&!isComplete)warnings.push(`INCOMPLETE_CURRICULUM:${visibleCredits}/${program.requiredCredits}`);
  const seen=new Set<string>();for(const x of courses){if(seen.has(x.courseCode))warnings.push(`DUPLICATE_COURSE_CODE:${x.courseCode}`);seen.add(x.courseCode);}
  return{parserVersion:CURRICULUM_PARSER_VERSION,program,courses,summary:{visibleCourseCount:courses.length,visibleCredits,creditsBySemester,isComplete},warnings,errors};
}
