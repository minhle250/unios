/**
 * UniOS Official ASPX Schedule + Final Exam Parser
 * Parser version: 1.0.0
 * Input: raw text copied from the official ASPX page.
 * Do not infer missing exam dates or missing ASPX cells.
 */
export const SCHEDULE_EXAM_PARSER_VERSION = "1.0.0";

export type ImportStatus = "OFFICIAL" | "VERIFIED" | "MANUAL" | "STALE" | "CONFLICT";

export interface AcademicTerm {
  id: string;
  label: string;
  academicYear: string;
  semester: 1 | 2 | "SUMMER";
  currentYear: number;
  source: "OFFICIAL_ASPX";
}

export interface MeetingPattern {
  weekday: number; // Monday=2 ... Sunday=8, matching ASPX Vietnamese labels
  periods: number[];
  room: string;
  raw: string;
}

export interface WeekRange {
  start: number;
  end: number;
}

export interface OfficialClassSchedule {
  id: string;
  termId: string;
  sequence: number;
  classSectionCode: string;
  className: string;
  credits: number;
  lecturer: string;
  meetings: MeetingPattern[];
  teachingWeeks: WeekRange[];
  rawTimetable: string;
  rawWeeks: string;
  source: "OFFICIAL_ASPX";
  status: ImportStatus;
  importedAt: string;
}

export interface OfficialFinalExam {
  id: string;
  termId: string;
  sequence: number;
  classSectionCode: string;
  className: string;
  examGroup: string | null;
  commonExam: boolean | null;
  examDate: string | null; // YYYY-MM-DD
  examTime: string | null; // HH:mm
  room: string | null;
  paperCode: string | null;
  rawExamSchedule: string | null;
  source: "OFFICIAL_ASPX";
  status: ImportStatus;
  importedAt: string;
}

export interface ScheduleExamParseResult {
  parserVersion: string;
  term: AcademicTerm | null;
  schedules: OfficialClassSchedule[];
  exams: OfficialFinalExam[];
  summary: {
    scheduleCount: number;
    totalCredits: number;
    examRowCount: number;
    scheduledExamCount: number;
    unscheduledExamCount: number;
  };
  warnings: string[];
  errors: string[];
}

const CLASS_CODE_RE = /^\d{7}\.\d{4}\.\d{2}\.\d{2}[A-Z]?$/;
const INTEGER_RE = /^\d+$/;
const TERM_RE = /^Học kỳ\s+(1|2|Hè)\s+năm học\s+(\d{4})-(\d{4})$/i;
const EXAM_DETAIL_RE = /Ngày:\s*(\d{2}\/\d{2}\/\d{4}),\s*Phòng:\s*([^,]+),\s*Giờ:\s*([^,]+),\s*Xuất:\s*(.+)$/i;

function clean(v:string){return v.replace(/\u00a0/g,' ').replace(/[\t ]+/g,' ').trim();}
function linesOf(raw:string){return raw.replace(/\r\n?/g,'\n').split('\n').map(clean).filter(Boolean);}
function isInt(v?:string){return Boolean(v && INTEGER_RE.test(v));}
function isClassCode(v?:string){return Boolean(v && CLASS_CODE_RE.test(v));}
function stableHash(input:string){let h=0x811c9dc5;for(let i=0;i<input.length;i++){h^=input.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(16).padStart(8,'0');}
function pad2(n:number){return String(n).padStart(2,'0');}

export function parseAcademicTerm(rawText:string): AcademicTerm | null {
  const lines=linesOf(rawText);
  for(const line of lines){
    const m=line.match(TERM_RE);
    if(!m) continue;
    const semester=m[1].toLowerCase()==='hè' ? 'SUMMER' : Number(m[1]) as 1|2;
    const academicYear=`${m[2]}-${m[3]}`;
    return {id:`${academicYear}:S${semester}`,label:line,academicYear,semester,currentYear:Number(m[2]),source:'OFFICIAL_ASPX'};
  }
  return null;
}

function parseMeetings(raw:string):MeetingPattern[]{
  return raw.split(';').map(clean).filter(Boolean).map(part=>{
    const bits=part.split(',').map(clean);
    const dayMatch=bits[0]?.match(/^Thứ\s*(\d+)$/i);
    const periodText=bits[1]??'';
    const periods=periodText.includes('-')
      ? (()=>{const [a,b]=periodText.split('-').map(Number);return Number.isFinite(a)&&Number.isFinite(b)?Array.from({length:b-a+1},(_,i)=>a+i):[];})()
      : (isInt(periodText)?[Number(periodText)]:[]);
    return {weekday:dayMatch?Number(dayMatch[1]):0,periods,room:bits.slice(2).join(', '),raw:part};
  });
}

function parseWeeks(raw:string):WeekRange[]{
  return raw.split(';').map(clean).filter(Boolean).map(part=>{
    if(part.includes('-')){const [a,b]=part.split('-').map(Number);return {start:a,end:b};}
    const n=Number(part);return {start:n,end:n};
  }).filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end));
}

function isScheduleStart(lines:string[],i:number){return isInt(lines[i])&&isClassCode(lines[i+1]);}
function isExamStart(lines:string[],i:number){return isInt(lines[i])&&isClassCode(lines[i+1]);}

function locate(lines:string[], marker:string){return lines.findIndex(x=>x.toLocaleLowerCase('vi-VN')===marker.toLocaleLowerCase('vi-VN'));}

function parseScheduleRows(lines:string[],term:AcademicTerm,importedAt:string,warnings:string[]):OfficialClassSchedule[]{
  const start=locate(lines,'Lịch học');
  const end=locate(lines,'Lịch thi');
  if(start<0){warnings.push('SCHEDULE_SECTION_NOT_FOUND');return [];}
  const section=lines.slice(start+1,end<0?lines.length:end);
  let i=section.findIndex((_,idx)=>isScheduleStart(section,idx));
  const out:OfficialClassSchedule[]=[];
  while(i>=0&&i<section.length){
    if(!isScheduleStart(section,i)){i++;continue;}
    const sequence=Number(section[i]);
    const classSectionCode=section[i+1];
    const className=section[i+2];
    const credits=Number(section[i+3]);
    let cursor=i+4;
    const tail:string[]=[];
    while(cursor<section.length&&!isScheduleStart(section,cursor)){tail.push(section[cursor]);cursor++;}
    // In supplied ASPX clipboard text, the last two values are timetable and teaching weeks.
    const rawWeeks=tail.at(-1)??'';
    const rawTimetable=tail.at(-2)??'';
    const lecturer=tail.slice(0,-2).join(' ');
    out.push({id:`${term.id}:${classSectionCode}`,termId:term.id,sequence,classSectionCode,className,credits,lecturer,meetings:parseMeetings(rawTimetable),teachingWeeks:parseWeeks(rawWeeks),rawTimetable,rawWeeks,source:'OFFICIAL_ASPX',status:'OFFICIAL',importedAt});
    i=cursor;
  }
  return out;
}

function normalizeTime(raw:string):string|null{
  const m=raw.trim().match(/^(\d{1,2})(?:h|:)(\d{2})?/i); if(!m)return null;
  return `${pad2(Number(m[1]))}:${pad2(Number(m[2]??0))}`;
}
function normalizeDate(raw:string):string|null{
  const m=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:null;
}

function parseExamRows(lines:string[],term:AcademicTerm,importedAt:string,warnings:string[]):OfficialFinalExam[]{
  const start=locate(lines,'Lịch thi');
  if(start<0){warnings.push('EXAM_SECTION_NOT_FOUND');return [];}
  const section=lines.slice(start+1);
  let i=section.findIndex((_,idx)=>isExamStart(section,idx));
  const out:OfficialFinalExam[]=[];
  while(i>=0&&i<section.length){
    if(!isExamStart(section,i)){i++;continue;}
    const sequence=Number(section[i]);
    const classSectionCode=section[i+1];
    const className=section[i+2];
    let cursor=i+3; const tail:string[]=[];
    while(cursor<section.length&&!isExamStart(section,cursor)){tail.push(section[cursor]);cursor++;}
    const examDetail=tail.find(x=>EXAM_DETAIL_RE.test(x))??null;
    const beforeDetail=examDetail?tail.slice(0,tail.indexOf(examDetail)):tail;
    const examGroup=(beforeDetail[0]&&beforeDetail[0]!=='-')?beforeDetail[0]:null;
    const commonExam=beforeDetail.some(x=>x==='✓')?true:null;
    let examDate:null|string=null,examTime:null|string=null,room:null|string=null,paperCode:null|string=null;
    if(examDetail){const m=examDetail.match(EXAM_DETAIL_RE)!;examDate=normalizeDate(m[1]);room=clean(m[2]);examTime=normalizeTime(m[3]);paperCode=clean(m[4]);}
    out.push({id:`${term.id}:${classSectionCode}:FINAL`,termId:term.id,sequence,classSectionCode,className,examGroup,commonExam,examDate,examTime,room,paperCode,rawExamSchedule:examDetail,source:'OFFICIAL_ASPX',status:'OFFICIAL',importedAt});
    i=cursor;
  }
  return out;
}

export function parseScheduleExamTable(rawText:string):ScheduleExamParseResult{
  const importedAt=new Date().toISOString(); const warnings:string[]=[]; const errors:string[]=[];
  if(!rawText.trim()) return {parserVersion:SCHEDULE_EXAM_PARSER_VERSION,term:null,schedules:[],exams:[],summary:{scheduleCount:0,totalCredits:0,examRowCount:0,scheduledExamCount:0,unscheduledExamCount:0},warnings,errors:['EMPTY_INPUT']};
  const term=parseAcademicTerm(rawText);
  if(!term) errors.push('ACADEMIC_TERM_NOT_DETECTED');
  const lines=linesOf(rawText);
  const fallback:AcademicTerm=term??{id:`UNKNOWN:${stableHash(rawText)}`,label:'Unknown term',academicYear:'UNKNOWN',semester:1,currentYear:0,source:'OFFICIAL_ASPX'};
  const schedules=parseScheduleRows(lines,fallback,importedAt,warnings);
  const exams=parseExamRows(lines,fallback,importedAt,warnings);
  const duplicateScheduleIds=schedules.filter((x,i,a)=>a.findIndex(y=>y.id===x.id)!==i);
  const duplicateExamIds=exams.filter((x,i,a)=>a.findIndex(y=>y.id===x.id)!==i);
  if(duplicateScheduleIds.length) warnings.push('DUPLICATE_SCHEDULE_KEYS');
  if(duplicateExamIds.length) warnings.push('DUPLICATE_EXAM_KEYS');
  const totalCredits=schedules.reduce((s,x)=>s+x.credits,0);
  const scheduledExamCount=exams.filter(x=>x.examDate!==null).length;
  return {parserVersion:SCHEDULE_EXAM_PARSER_VERSION,term,schedules,exams,summary:{scheduleCount:schedules.length,totalCredits,examRowCount:exams.length,scheduledExamCount,unscheduledExamCount:exams.length-scheduledExamCount},warnings,errors};
}
