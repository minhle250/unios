/**
 * UniOS Official ASPX Schedule & Exams Text Parser
 * Version 1.3.0
 *
 * Independent of React, UI, Dexie and repositories.
 * Input must be untouched clipboard text from the official ASPX page.
 */
export const SCHEDULE_EXAM_PARSER_VERSION = "1.3.0";

export type Semester = 1 | 2 | "SUMMER";

export interface ProgrammeContext { programCode: string; programName: string; }
export interface AcademicTermOption { id: string; label: string; academicYear: string; semester: Semester; }
export interface ResolvedAcademicTerm extends AcademicTermOption {
  startYear: number;
  endYear: number;
  programmeCode: string;
  programmeName: string;
  resolution: "CLASS_CODE" | "PROGRAMME_FALLBACK";
}
export interface MeetingPattern {
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  periods: number[];
  room: string;
  raw: string;
}
export interface WeekRange { start: number; end: number; }
export interface OfficialClassSchedule {
  id: string;
  termId: string;
  sequence: number;
  classSectionCode: string;
  courseCode: string;
  className: string;
  credits: number;
  lecturer: string;
  meetings: MeetingPattern[];
  teachingWeeks: WeekRange[];
  rawTimetable: string;
  rawWeeks: string;
  importedAt: string;
}
export interface OfficialFinalExam {
  id: string;
  termId: string;
  sequence: number;
  classSectionCode: string;
  courseCode: string;
  className: string;
  examGroup: string | null;
  commonExam: boolean | null;
  examDate: string | null;
  examTime: string | null;
  room: string | null;
  paperCode: string | null;
  rawExamSchedule: string | null;
  importedAt: string;
}
export interface ScheduleExamParseResult {
  parserVersion: string;
  detectedDropdownOptions: AcademicTermOption[];
  eligibleDropdownOptions: AcademicTermOption[];
  term: ResolvedAcademicTerm | null;
  schedules: OfficialClassSchedule[];
  exams: OfficialFinalExam[];
  teachingWeekOptions: number[];
  defaultTeachingWeek: number | null;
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
export interface WeekdayScheduleGroup { weekday: number; label: string; events: OfficialClassSchedule[]; }
export interface ExamDayGroup { date: string; label: string; exams: OfficialFinalExam[]; }

const CLASS_CODE_RE = /^\d{7}\.\d{4}\.\d{2}\.\d{2}[A-Z]?$/;
const TERM_GLOBAL_RE = /Học kỳ\s+(1|2|Hè)\s+năm học\s+(\d{4})-(\d{4})/gi;
const EXAM_RE = /Ngày:\s*(\d{2}\/\d{2}\/\d{4}),\s*Phòng:\s*([^,]+),\s*Giờ:\s*([^,]+),\s*Xuất:\s*(.+)$/i;
const WEEKDAY_LABELS: Record<number, string> = {
  2: "Thứ Hai", 3: "Thứ Ba", 4: "Thứ Tư", 5: "Thứ Năm", 6: "Thứ Sáu", 7: "Thứ Bảy", 8: "Chủ Nhật",
};

const clean = (value: string): string => value.replace(/\u00a0/g, " ").replace(/[\t ]+/g, " ").trim();
const toLines = (raw: string): string[] => raw.replace(/\r\n?/g, "\n").split("\n").map(clean).filter(Boolean);
const isInteger = (value?: string): boolean => Boolean(value && /^\d+$/.test(value));
const isClassCode = (value?: string): boolean => Boolean(value && CLASS_CODE_RE.test(value));
const rowStart = (lines: string[], index: number): boolean => isInteger(lines[index]) && isClassCode(lines[index + 1]);
const marker = (lines: string[], value: string): number =>
  lines.findIndex((line) => line.toLocaleLowerCase("vi-VN") === value.toLocaleLowerCase("vi-VN"));
const courseCodeFromClass = (classSectionCode: string): string => classSectionCode.split(".")[0];
const pad2 = (value: number): string => String(value).padStart(2, "0");

export function extractProgrammeCohortYear(programName: string): number | null {
  const match = programName.match(/K(20\d{2})/i) ?? programName.match(/(?:^|[_-])(20\d{2})(?:$|[_-])/);
  return match ? Number(match[1]) : null;
}

export function parseAllTermOptions(raw: string): AcademicTermOption[] {
  const options: AcademicTermOption[] = [];
  const seen = new Set<string>();
  for (const match of raw.matchAll(TERM_GLOBAL_RE)) {
    const semester: Semester = match[1].toLowerCase() === "hè" ? "SUMMER" : (Number(match[1]) as 1 | 2);
    const academicYear = `${match[2]}-${match[3]}`;
    const id = `${academicYear}:S${semester}`;
    if (seen.has(id)) continue;
    seen.add(id);
    options.push({ id, label: match[0], academicYear, semester });
  }
  return options;
}

export function filterOptionsForProgramme(
  options: AcademicTermOption[],
  programme: ProgrammeContext,
): AcademicTermOption[] {
  const cohortYear = extractProgrammeCohortYear(programme.programName);
  if (!cohortYear) return [];
  const targetYear = `${cohortYear}-${cohortYear + 1}`;
  return options.filter((option) => option.academicYear === targetYear);
}

function termFromClassCode(classSectionCode: string): { startYear: number; semester: Semester } | null {
  const match = classSectionCode.split(".")[1]?.match(/^(\d{2})(10|20|30)$/);
  if (!match) return null;
  return {
    startYear: 2000 + Number(match[1]),
    semester: match[2] === "10" ? 1 : match[2] === "20" ? 2 : "SUMMER",
  };
}

function resolveTerm(
  classSectionCodes: string[],
  programme: ProgrammeContext,
  warnings: string[],
): ResolvedAcademicTerm | null {
  const signatures = [
    ...new Set(
      classSectionCodes
        .map(termFromClassCode)
        .filter((value): value is { startYear: number; semester: Semester } => value !== null)
        .map((value) => `${value.startYear}:${value.semester}`),
    ),
  ];

  let startYear: number;
  let semester: Semester;
  let resolution: ResolvedAcademicTerm["resolution"];

  if (signatures.length === 1) {
    const [yearText, semesterText] = signatures[0].split(":");
    startYear = Number(yearText);
    semester = semesterText === "SUMMER" ? "SUMMER" : (Number(semesterText) as 1 | 2);
    resolution = "CLASS_CODE";
  } else {
    if (signatures.length > 1) warnings.push("MIXED_TERM_CLASS_CODES");
    const cohortYear = extractProgrammeCohortYear(programme.programName);
    if (!cohortYear) return null;
    startYear = cohortYear;
    semester = 1;
    resolution = "PROGRAMME_FALLBACK";
    warnings.push("TERM_RESOLVED_FROM_PROGRAMME_FALLBACK");
  }

  const academicYear = `${startYear}-${startYear + 1}`;
  const id = `${academicYear}:S${semester}`;
  return {
    id,
    label: `${semester === "SUMMER" ? "Hè" : `HK${semester}`} · ${academicYear}`,
    academicYear,
    semester,
    startYear,
    endYear: startYear + 1,
    programmeCode: programme.programCode,
    programmeName: programme.programName,
    resolution,
  };
}

function parseMeetings(raw: string): MeetingPattern[] {
  return raw.split(";").map(clean).filter(Boolean).map((part) => {
    const pieces = part.split(",").map(clean);
    const dayMatch = pieces[0]?.match(/^Thứ\s*(\d+)$/i);
    const periodText = pieces[1] ?? "";
    let periods: number[] = [];
    if (/^\d+-\d+$/.test(periodText)) {
      const [start, end] = periodText.split("-").map(Number);
      periods = Array.from({ length: end - start + 1 }, (_, index) => start + index);
    } else if (isInteger(periodText)) {
      periods = [Number(periodText)];
    }
    return {
      weekday: dayMatch ? Number(dayMatch[1]) : 0,
      startPeriod: periods[0] ?? 0,
      endPeriod: periods.at(-1) ?? 0,
      periods,
      room: pieces.slice(2).join(", "),
      raw: part,
    };
  });
}

function parseWeekRanges(raw: string): WeekRange[] {
  return raw.split(";").map(clean).filter(Boolean).map((part) => {
    const [start, end = start] = part.split("-").map(Number);
    return { start, end };
  }).filter((range) => Number.isFinite(range.start) && Number.isFinite(range.end));
}

function normalizeDate(raw: string): string | null {
  const match = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

function normalizeTime(raw: string): string | null {
  const match = raw.trim().match(/^(\d{1,2})(?:h|:)(\d{2})?/i);
  return match ? `${pad2(Number(match[1]))}:${pad2(Number(match[2] ?? 0))}` : null;
}

function parseSchedules(lines: string[], term: ResolvedAcademicTerm, importedAt: string): OfficialClassSchedule[] {
  const start = marker(lines, "Lịch học");
  const end = marker(lines, "Lịch thi");
  if (start < 0) return [];
  const section = lines.slice(start + 1, end < 0 ? lines.length : end);
  const schedules: OfficialClassSchedule[] = [];

  for (let index = 0; index < section.length;) {
    if (!rowStart(section, index)) {
      index += 1;
      continue;
    }

    const sequence = Number(section[index]);
    const classSectionCode = section[index + 1];
    const className = section[index + 2];
    const credits = Number(section[index + 3]);
    let cursor = index + 4;
    const tail: string[] = [];
    while (cursor < section.length && !rowStart(section, cursor)) tail.push(section[cursor++]);

    const rawWeeks = tail.at(-1) ?? "";
    const rawTimetable = tail.at(-2) ?? "";
    const lecturer = tail.slice(0, -2).join(" ");

    schedules.push({
      id: `${term.id}:${classSectionCode}`,
      termId: term.id,
      sequence,
      classSectionCode,
      courseCode: courseCodeFromClass(classSectionCode),
      className,
      credits,
      lecturer,
      meetings: parseMeetings(rawTimetable),
      teachingWeeks: parseWeekRanges(rawWeeks),
      rawTimetable,
      rawWeeks,
      importedAt,
    });
    index = cursor;
  }
  return schedules;
}

function parseExams(lines: string[], term: ResolvedAcademicTerm, importedAt: string): OfficialFinalExam[] {
  const start = marker(lines, "Lịch thi");
  if (start < 0) return [];
  const section = lines.slice(start + 1);
  const exams: OfficialFinalExam[] = [];

  for (let index = 0; index < section.length;) {
    if (!rowStart(section, index)) {
      index += 1;
      continue;
    }

    const sequence = Number(section[index]);
    const classSectionCode = section[index + 1];
    const className = section[index + 2];
    let cursor = index + 3;
    const tail: string[] = [];
    while (cursor < section.length && !rowStart(section, cursor)) tail.push(section[cursor++]);

    const detail = tail.find((value) => EXAM_RE.test(value)) ?? null;
    const prefix = detail ? tail.slice(0, tail.indexOf(detail)) : tail;
    const examGroup = prefix.find((value) => value !== "✓" && value !== "-") ?? null;
    let examDate: string | null = null;
    let examTime: string | null = null;
    let room: string | null = null;
    let paperCode: string | null = null;

    if (detail) {
      const match = detail.match(EXAM_RE)!;
      examDate = normalizeDate(match[1]);
      room = clean(match[2]);
      examTime = normalizeTime(match[3]);
      paperCode = clean(match[4]);
    }

    exams.push({
      id: `${term.id}:${classSectionCode}:FINAL`,
      termId: term.id,
      sequence,
      classSectionCode,
      courseCode: courseCodeFromClass(classSectionCode),
      className,
      examGroup,
      commonExam: prefix.includes("✓") ? true : null,
      examDate,
      examTime,
      room,
      paperCode,
      rawExamSchedule: detail,
      importedAt,
    });
    index = cursor;
  }
  return exams;
}

export function isTeachingWeek(activeWeek: number, ranges: WeekRange[]): boolean {
  return ranges.some((range) => activeWeek >= range.start && activeWeek <= range.end);
}

/**
 * Required user rule:
 * - Find the smallest teaching week in the imported text.
 * - Generate options by adding 1 until the largest teaching week.
 * Example: min=4, max=20 → [4,5,...,20].
 */
export function buildTeachingWeekOptions(schedules: OfficialClassSchedule[]): number[] {
  const starts = schedules.flatMap((schedule) => schedule.teachingWeeks.map((range) => range.start));
  const ends = schedules.flatMap((schedule) => schedule.teachingWeeks.map((range) => range.end));
  if (!starts.length || !ends.length) return [];
  const minimum = Math.min(...starts);
  const maximum = Math.max(...ends);
  return Array.from({ length: maximum - minimum + 1 }, (_, index) => minimum + index);
}

export function groupSchedulesByWeekday(
  schedules: OfficialClassSchedule[],
  activeWeek: number,
): WeekdayScheduleGroup[] {
  const groups = new Map<number, OfficialClassSchedule[]>();
  for (let weekday = 2; weekday <= 8; weekday += 1) groups.set(weekday, []);

  for (const schedule of schedules) {
    if (!isTeachingWeek(activeWeek, schedule.teachingWeeks)) continue;
    for (const meeting of schedule.meetings) {
      const group = groups.get(meeting.weekday);
      if (group && !group.some((item) => item.id === schedule.id)) group.push(schedule);
    }
  }

  return [...groups.entries()].map(([weekday, events]) => ({
    weekday,
    label: WEEKDAY_LABELS[weekday],
    events: events.sort((left, right) => {
      const leftMeeting = left.meetings.find((meeting) => meeting.weekday === weekday);
      const rightMeeting = right.meetings.find((meeting) => meeting.weekday === weekday);
      return (leftMeeting?.startPeriod ?? 99) - (rightMeeting?.startPeriod ?? 99) ||
        left.className.localeCompare(right.className, "vi");
    }),
  }));
}

export function groupScheduledExamsByDate(exams: OfficialFinalExam[]): ExamDayGroup[] {
  const groups = new Map<string, OfficialFinalExam[]>();
  for (const exam of exams) {
    if (!exam.examDate) continue;
    const items = groups.get(exam.examDate) ?? [];
    items.push(exam);
    groups.set(exam.examDate, items);
  }

  return [...groups.entries()]
    .sort(([leftDate], [rightDate]) => leftDate.localeCompare(rightDate))
    .map(([date, items]) => ({
      date,
      label: new Intl.DateTimeFormat("vi-VN", {
        weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
      }).format(new Date(`${date}T00:00:00`)),
      exams: items.sort((left, right) =>
        (left.examTime ?? "99:99").localeCompare(right.examTime ?? "99:99") ||
        left.className.localeCompare(right.className, "vi"),
      ),
    }));
}

export function parseScheduleExamTable(
  rawText: string,
  programme: ProgrammeContext,
): ScheduleExamParseResult {
  const importedAt = new Date().toISOString();
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!rawText.trim()) {
    return {
      parserVersion: SCHEDULE_EXAM_PARSER_VERSION,
      detectedDropdownOptions: [], eligibleDropdownOptions: [], term: null,
      schedules: [], exams: [], teachingWeekOptions: [], defaultTeachingWeek: null,
      summary: { scheduleCount: 0, totalCredits: 0, examRowCount: 0, scheduledExamCount: 0, unscheduledExamCount: 0 },
      warnings, errors: ["EMPTY_INPUT"],
    };
  }

  const detectedDropdownOptions = parseAllTermOptions(rawText);
  const programmeOptions = filterOptionsForProgramme(detectedDropdownOptions, programme);
  const lines = toLines(rawText);
  const classSectionCodes = [...new Set(lines.filter(isClassCode))];
  const term = resolveTerm(classSectionCodes, programme, warnings);

  if (!term) {
    errors.push("ACADEMIC_TERM_NOT_RESOLVED");
    return {
      parserVersion: SCHEDULE_EXAM_PARSER_VERSION,
      detectedDropdownOptions, eligibleDropdownOptions: [], term: null,
      schedules: [], exams: [], teachingWeekOptions: [], defaultTeachingWeek: null,
      summary: { scheduleCount: 0, totalCredits: 0, examRowCount: 0, scheduledExamCount: 0, unscheduledExamCount: 0 },
      warnings, errors,
    };
  }

  const schedules = parseSchedules(lines, term, importedAt);
  const exams = parseExams(lines, term, importedAt);
  const teachingWeekOptions = buildTeachingWeekOptions(schedules);
  const eligibleDropdownOptions = programmeOptions.filter((option) => option.id === term.id && schedules.length > 0);
  const scheduledExamCount = exams.filter((exam) => exam.examDate !== null).length;

  if (!schedules.length) errors.push("NO_SCHEDULE_ROWS_PARSED");
  if (!eligibleDropdownOptions.length && schedules.length) warnings.push("RESOLVED_TERM_NOT_PRESENT_IN_ELIGIBLE_DROPDOWN");

  return {
    parserVersion: SCHEDULE_EXAM_PARSER_VERSION,
    detectedDropdownOptions,
    eligibleDropdownOptions,
    term,
    schedules,
    exams,
    teachingWeekOptions,
    defaultTeachingWeek: teachingWeekOptions[0] ?? null,
    summary: {
      scheduleCount: schedules.length,
      totalCredits: schedules.reduce((sum, schedule) => sum + schedule.credits, 0),
      examRowCount: exams.length,
      scheduledExamCount,
      unscheduledExamCount: exams.length - scheduledExamCount,
    },
    warnings,
    errors,
  };
}
