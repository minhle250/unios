/**
 * UniOS Schedule & Exams Parser + Calendar Projection
 * Version 1.2.0
 *
 * Source: raw clipboard text from official ASPX Schedule/Exam page.
 * Parser is year-agnostic. It persists only the term that contains imported rows.
 */
export const SCHEDULE_EXAM_PARSER_VERSION = "1.2.0";

export type Semester = 1 | 2 | "SUMMER";
export type CalendarView = "WEEK" | "DAY";

export interface ProgrammeContext { programCode: string; programName: string; }
export interface AcademicTermOption { id:string; label:string; academicYear:string; semester:Semester; }
export interface ResolvedAcademicTerm extends AcademicTermOption {
  startYear:number; endYear:number; programmeCode:string; programmeName:string;
  resolution:"CLASS_CODE"|"PROGRAMME_FALLBACK";
}
export interface MeetingPattern { weekday:number; startPeriod:number; endPeriod:number; periods:number[]; room:string; raw:string; }
export interface WeekRange { start:number; end:number; }
export interface OfficialClassSchedule {
  id:string; termId:string; sequence:number; classSectionCode:string; courseCode:string;
  className:string; credits:number; lecturer:string; meetings:MeetingPattern[];
  teachingWeeks:WeekRange[]; rawTimetable:string; rawWeeks:string; importedAt:string;
}
export interface OfficialFinalExam {
  id:string; termId:string; sequence:number; classSectionCode:string; courseCode:string;
  className:string; examGroup:string|null; commonExam:boolean|null;
  examDate:string|null; examTime:string|null; room:string|null; paperCode:string|null;
  rawExamSchedule:string|null; importedAt:string;
}
export interface ScheduleExamParseResult {
  parserVersion:string;
  detectedDropdownOptions:AcademicTermOption[]; // reference only, never persisted automatically
  eligibleDropdownOptions:AcademicTermOption[]; // same cohort academic year only
  term:ResolvedAcademicTerm|null;
  schedules:OfficialClassSchedule[];
  exams:OfficialFinalExam[];
  summary:{scheduleCount:number;totalCredits:number;examRowCount:number;scheduledExamCount:number;unscheduledExamCount:number;};
  warnings:string[]; errors:string[];
}
export interface PeriodClock { period:number; start:string; end:string; }
export interface CalendarClassEvent extends MeetingPattern {
  id:string; date:string; className:string; lecturer:string; classSectionCode:string;
  startTime:string|null; endTime:string|null;
}
export interface ExamDayGroup { date:string; label:string; exams:OfficialFinalExam[]; }

const CLASS_CODE_RE=/^\d{7}\.\d{4}\.\d{2}\.\d{2}[A-Z]?$/;
const TERM_GLOBAL_RE=/Học kỳ\s+(1|2|Hè)\s+năm học\s+(\d{4})-(\d{4})/gi;
const EXAM_RE=/Ngày:\s*(\d{2}\/\d{2}\/\d{4}),\s*Phòng:\s*([^,]+),\s*Giờ:\s*([^,]+),\s*Xuất:\s*(.+)$/i;
const clean=(v:string)=>v.replace(/\u00a0/g," ").replace(/[\t ]+/g," ").trim();
const lines=(raw:string)=>raw.replace(/\r\n?/g,"\n").split("\n").map(clean).filter(Boolean);
const int=(v?:string)=>Boolean(v&&/^\d+$/.test(v));
const classCode=(v?:string)=>Boolean(v&&CLASS_CODE_RE.test(v));
const pad=(n:number)=>String(n).padStart(2,"0");
const courseCode=(v:string)=>v.split(".")[0];
const rowStart=(a:string[],i:number)=>int(a[i])&&classCode(a[i+1]);
const marker=(a:string[],value:string)=>a.findIndex(x=>x.toLocaleLowerCase("vi-VN")===value.toLocaleLowerCase("vi-VN"));

export function extractProgrammeCohortYear(programName:string):number|null {
  const m=programName.match(/K(20\d{2})/i)??programName.match(/(?:^|[_-])(20\d{2})(?:$|[_-])/);
  return m?Number(m[1]):null;
}

/** Handles the ASPX dropdown even when every option is concatenated into one clipboard line. */
export function parseAllTermOptions(raw:string):AcademicTermOption[] {
  const found:AcademicTermOption[]=[]; const seen=new Set<string>();
  for(const m of raw.matchAll(TERM_GLOBAL_RE)){
    const semester:Semester=m[1].toLowerCase()==="hè"?"SUMMER":Number(m[1]) as 1|2;
    const academicYear=`${m[2]}-${m[3]}`; const id=`${academicYear}:S${semester}`;
    if(seen.has(id))continue; seen.add(id);
    found.push({id,label:m[0],academicYear,semester});
  }
  return found;
}

/** A: retain only options matching cohortYear-(cohortYear+1). */
export function filterOptionsForProgramme(options:AcademicTermOption[],programme:ProgrammeContext):AcademicTermOption[]{
  const y=extractProgrammeCohortYear(programme.programName);
  if(!y)return [];
  const target=`${y}-${y+1}`;
  return options.filter(x=>x.academicYear===target);
}

function termFromCode(code:string):{startYear:number;semester:Semester}|null{
  const m=code.split(".")[1]?.match(/^(\d{2})(10|20|30)$/); if(!m)return null;
  return {startYear:2000+Number(m[1]),semester:m[2]==="10"?1:m[2]==="20"?2:"SUMMER"};
}
function resolveTerm(codes:string[],programme:ProgrammeContext,warnings:string[]):ResolvedAcademicTerm|null{
  const sig=[...new Set(codes.map(termFromCode).filter(Boolean).map(x=>`${x!.startYear}:${x!.semester}`))];
  let startYear:number,semester:Semester,resolution:ResolvedAcademicTerm["resolution"];
  if(sig.length===1){const [y,s]=sig[0].split(":");startYear=Number(y);semester=s==="SUMMER"?"SUMMER":Number(s) as 1|2;resolution="CLASS_CODE";}
  else {if(sig.length>1)warnings.push("MIXED_TERM_CLASS_CODES");const y=extractProgrammeCohortYear(programme.programName);if(!y)return null;startYear=y;semester=1;resolution="PROGRAMME_FALLBACK";warnings.push("TERM_RESOLVED_FROM_PROGRAMME_FALLBACK");}
  const academicYear=`${startYear}-${startYear+1}`; const id=`${academicYear}:S${semester}`;
  return {id,label:`${semester==="SUMMER"?"Hè":`HK${semester}`} · ${academicYear}`,academicYear,semester,startYear,endYear:startYear+1,programmeCode:programme.programCode,programmeName:programme.programName,resolution};
}

function meetings(raw:string):MeetingPattern[]{return raw.split(";").map(clean).filter(Boolean).map(part=>{
  const b=part.split(",").map(clean);const d=b[0]?.match(/^Thứ\s*(\d+)$/i);const p=b[1]??"";
  let periods:number[]=[];if(/^\d+-\d+$/.test(p)){const [a,z]=p.split("-").map(Number);periods=Array.from({length:z-a+1},(_,i)=>a+i);}else if(int(p))periods=[Number(p)];
  return {weekday:d?Number(d[1]):0,startPeriod:periods[0]??0,endPeriod:periods.at(-1)??0,periods,room:b.slice(2).join(", "),raw:part};
});}
function weeks(raw:string):WeekRange[]{return raw.split(";").map(clean).filter(Boolean).map(x=>{const [a,b=a]=x.split("-").map(Number);return{start:a,end:b};}).filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end));}
function dateISO(raw:string){const m=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:null;}
function time24(raw:string){const m=raw.match(/^(\d{1,2})(?:h|:)(\d{2})?/i);return m?`${pad(Number(m[1]))}:${pad(Number(m[2]??0))}`:null;}

function parseSchedules(a:string[],term:ResolvedAcademicTerm,at:string):OfficialClassSchedule[]{
  const s=marker(a,"Lịch học"),e=marker(a,"Lịch thi");if(s<0)return[];const x=a.slice(s+1,e<0?a.length:e),out:OfficialClassSchedule[]=[];
  for(let i=0;i<x.length;){if(!rowStart(x,i)){i++;continue;}const sequence=Number(x[i]),classSectionCode=x[i+1],className=x[i+2],credits=Number(x[i+3]);let c=i+4;const tail:string[]=[];while(c<x.length&&!rowStart(x,c))tail.push(x[c++]);const rawWeeks=tail.at(-1)??"",rawTimetable=tail.at(-2)??"",lecturer=tail.slice(0,-2).join(" ");out.push({id:`${term.id}:${classSectionCode}`,termId:term.id,sequence,classSectionCode,courseCode:courseCode(classSectionCode),className,credits,lecturer,meetings:meetings(rawTimetable),teachingWeeks:weeks(rawWeeks),rawTimetable,rawWeeks,importedAt:at});i=c;}
  return out;
}
function parseExams(a:string[],term:ResolvedAcademicTerm,at:string):OfficialFinalExam[]{
  const s=marker(a,"Lịch thi");if(s<0)return[];const x=a.slice(s+1),out:OfficialFinalExam[]=[];
  for(let i=0;i<x.length;){if(!rowStart(x,i)){i++;continue;}const sequence=Number(x[i]),classSectionCode=x[i+1],className=x[i+2];let c=i+3;const tail:string[]=[];while(c<x.length&&!rowStart(x,c))tail.push(x[c++]);const detail=tail.find(v=>EXAM_RE.test(v))??null,prefix=detail?tail.slice(0,tail.indexOf(detail)):tail;const examGroup=prefix.find(v=>v!=="✓"&&v!=="-")??null;let examDate=null,examTime=null,room=null,paperCode=null;if(detail){const m=detail.match(EXAM_RE)!;examDate=dateISO(m[1]);room=clean(m[2]);examTime=time24(m[3]);paperCode=clean(m[4]);}out.push({id:`${term.id}:${classSectionCode}:FINAL`,termId:term.id,sequence,classSectionCode,courseCode:courseCode(classSectionCode),className,examGroup,commonExam:prefix.includes("✓")?true:null,examDate,examTime,room,paperCode,rawExamSchedule:detail,importedAt:at});i=c;}
  return out;
}

export function parseScheduleExamTable(raw:string,programme:ProgrammeContext):ScheduleExamParseResult{
  const warnings:string[]=[],errors:string[]=[],at=new Date().toISOString();
  if(!raw.trim())return{parserVersion:SCHEDULE_EXAM_PARSER_VERSION,detectedDropdownOptions:[],eligibleDropdownOptions:[],term:null,schedules:[],exams:[],summary:{scheduleCount:0,totalCredits:0,examRowCount:0,scheduledExamCount:0,unscheduledExamCount:0},warnings,errors:["EMPTY_INPUT"]};
  const detectedDropdownOptions=parseAllTermOptions(raw),eligibleDropdownOptions=filterOptionsForProgramme(detectedDropdownOptions,programme);
  const codes=[...new Set(lines(raw).filter(classCode))];const term=resolveTerm(codes,programme,warnings);if(!term)errors.push("ACADEMIC_TERM_NOT_RESOLVED");
  if(!term)return{parserVersion:SCHEDULE_EXAM_PARSER_VERSION,detectedDropdownOptions,eligibleDropdownOptions,term:null,schedules:[],exams:[],summary:{scheduleCount:0,totalCredits:0,examRowCount:0,scheduledExamCount:0,unscheduledExamCount:0},warnings,errors};
  /** B: only the term with actual parsed schedule rows becomes displayable/persistable. */
  const a=lines(raw),schedules=parseSchedules(a,term,at),exams=parseExams(a,term,at);
  if(!schedules.length)errors.push("NO_SCHEDULE_ROWS_PARSED");
  const scheduledExamCount=exams.filter(x=>x.examDate).length;
  return{parserVersion:SCHEDULE_EXAM_PARSER_VERSION,detectedDropdownOptions,eligibleDropdownOptions:eligibleDropdownOptions.filter(x=>x.id===term.id),term,schedules,exams,summary:{scheduleCount:schedules.length,totalCredits:schedules.reduce((n,x)=>n+x.credits,0),examRowCount:exams.length,scheduledExamCount,unscheduledExamCount:exams.length-scheduledExamCount},warnings,errors};
}

/** Build one concrete calendar date for a weekday within an ISO Monday-based week. */
export function dateForWeekday(weekStartMondayISO:string,weekday:number):string{
  const d=new Date(`${weekStartMondayISO}T00:00:00`);d.setDate(d.getDate()+Math.max(0,weekday-2));return d.toISOString().slice(0,10);
}
export function isTeachingWeek(activeWeek:number,ranges:WeekRange[]):boolean{return ranges.some(x=>activeWeek>=x.start&&activeWeek<=x.end);}

/** User-facing Week/Day projection. ASPX periods are retained; optional clock map adds real times. */
export function buildClassCalendar(
  schedules:OfficialClassSchedule[],activeWeek:number,weekStartMondayISO:string,clock:PeriodClock[]=[]
):CalendarClassEvent[]{
  const map=new Map(clock.map(x=>[x.period,x]));const events:CalendarClassEvent[]=[];
  for(const course of schedules){if(!isTeachingWeek(activeWeek,course.teachingWeeks))continue;for(const m of course.meetings){events.push({...m,id:`${course.id}:${activeWeek}:${m.weekday}:${m.startPeriod}`,date:dateForWeekday(weekStartMondayISO,m.weekday),className:course.className,lecturer:course.lecturer,classSectionCode:course.classSectionCode,startTime:map.get(m.startPeriod)?.start??null,endTime:map.get(m.endPeriod)?.end??null});}}
  return events.sort((a,b)=>a.date.localeCompare(b.date)||a.startPeriod-b.startPeriod||a.className.localeCompare(b.className));
}
export function selectDayEvents(events:CalendarClassEvent[],dateISO:string):CalendarClassEvent[]{return events.filter(x=>x.date===dateISO).sort((a,b)=>a.startPeriod-b.startPeriod);}

/** Exam UI options contain only dates actually imported. Exams are morning-to-evening within each date. */
export function groupScheduledExamsByDate(exams:OfficialFinalExam[]):ExamDayGroup[]{
  const map=new Map<string,OfficialFinalExam[]>();
  for(const exam of exams){if(!exam.examDate)continue;const list=map.get(exam.examDate)??[];list.push(exam);map.set(exam.examDate,list);}
  return [...map.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([date,items])=>({date,label:new Intl.DateTimeFormat("vi-VN",{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date(`${date}T00:00:00`)),exams:items.sort((a,b)=>(a.examTime??"99:99").localeCompare(b.examTime??"99:99")||a.className.localeCompare(b.className))}));
}
