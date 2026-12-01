/**
 * UniOS Official ASPX Curriculum Text Parser
 * Source type: raw text copied by mouse selection from the official ASPX table.
 *
 * AUTHORITATIVE PARSER RULES
 * - Do not infer values that are absent from clipboard text.
 * - Clipboard text removes empty cells, so dependency relations remain UNCLASSIFIED.
 * - Changes require a new official sample, updated tests, and an explicit version bump.
 */

export const CURRICULUM_PARSER_VERSION = "1.0.0";

export type ImportStatus =
  | "OFFICIAL"
  | "VERIFIED"
  | "MANUAL"
  | "STALE"
  | "CONFLICT";

export type RelationType =
  | "PRIOR_COURSE"
  | "COREQUISITE"
  | "PREREQUISITE"
  | "UNCLASSIFIED";

export interface TrainingProgram {
  id: string;
  programCode: string;
  programName: string;
  totalSemesters: number;
  requiredCredits: number;
  compulsoryCredits: number;
  electiveCredits: number;
  majorCode: string;
  majorName: string | null;
  source: "OFFICIAL_ASPX";
  status: ImportStatus;
  importedAt: string;
  verifiedAt: string | null;
  rawSnapshotHash: string;
}

export interface CourseRelation {
  courseCode: string;
  courseName: string;
  type: RelationType;
}

export interface CurriculumCourse {
  id: string;
  sequence: number;
  semester: number;
  symbol: string | null;
  courseCode: string;
  courseName: string;
  credits: number;
  isElective: boolean | null;
  canRegister: boolean | null;
  learnedGrade: number | null;
  transferredGrade: number | null;
  priorCourses: CourseRelation[];
  corequisites: CourseRelation[];
  prerequisites: CourseRelation[];
  unclassifiedRelations: CourseRelation[];
  note: string | null;
  source: "OFFICIAL_ASPX";
  status: ImportStatus;
  importedAt: string;
}

export interface CurriculumParseSummary {
  visibleCourseCount: number;
  visibleCredits: number;
  creditsBySemester: Record<number, number>;
  importedProgrammeFraction: number | null;
  isComplete: boolean;
}

export interface CurriculumParseResult {
  parserVersion: string;
  program: TrainingProgram | null;
  courses: CurriculumCourse[];
  summary: CurriculumParseSummary;
  warnings: string[];
  errors: string[];
}

const COURSE_CODE_RE = /^\d{7}$/;
const INTEGER_RE = /^\d+$/;
const RELATION_RE = /^(\d{7})\s*[-–—]\s*(.+)$/;

function normalizeLine(value: string): string {
  return value
    .replace(/\u00a0/g, " ")
    .replace(/[\t ]+/g, " ")
    .trim();
}

function normalizeRawText(rawText: string): string[] {
  return rawText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(normalizeLine)
    .filter(Boolean);
}

function isInteger(value?: string): boolean {
  return Boolean(value && INTEGER_RE.test(value));
}

function isCourseCode(value?: string): boolean {
  return Boolean(value && COURSE_CODE_RE.test(value));
}

function isRegisterable(value?: string): boolean {
  return normalizeLine(value ?? "").toLocaleLowerCase("vi-VN") === "được";
}

function isCourseStart(lines: string[], index: number): boolean {
  const sequence = lines[index];
  const semester = lines[index + 1];
  const courseCode = lines[index + 2];
  return (
    isInteger(sequence) &&
    Number(sequence) >= 1 &&
    isInteger(semester) &&
    Number(semester) >= 1 &&
    Number(semester) <= 20 &&
    isCourseCode(courseCode)
  );
}

function stableHash(input: string): string {
  // Deterministic FNV-1a style hash for an import snapshot; not cryptographic.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function parseRelation(value: string): CourseRelation | null {
  const match = normalizeLine(value).match(RELATION_RE);
  if (!match) return null;
  return {
    courseCode: match[1],
    courseName: match[2].trim(),
    type: "UNCLASSIFIED",
  };
}

function parseProgram(
  lines: string[],
  importedAt: string,
  rawSnapshotHash: string,
  warnings: string[],
): TrainingProgram | null {
  // Official sample sequence:
  // program code, program name, semesters, required, compulsory, elective, major code.
  for (let i = 0; i <= lines.length - 7; i += 1) {
    const [
      programCode,
      programName,
      totalSemesters,
      requiredCredits,
      compulsoryCredits,
      electiveCredits,
      majorCode,
    ] = lines.slice(i, i + 7);

    const valid =
      isCourseCode(programCode) &&
      /[A-Za-z_]/.test(programName ?? "") &&
      isInteger(totalSemesters) &&
      Number(totalSemesters) >= 1 &&
      Number(totalSemesters) <= 20 &&
      isInteger(requiredCredits) &&
      isInteger(compulsoryCredits) &&
      isInteger(electiveCredits) &&
      /^[A-Za-z0-9_-]+$/.test(majorCode ?? "");

    if (!valid) continue;

    return {
      id: `program:${programCode}`,
      programCode,
      programName,
      totalSemesters: Number(totalSemesters),
      requiredCredits: Number(requiredCredits),
      compulsoryCredits: Number(compulsoryCredits),
      electiveCredits: Number(electiveCredits),
      majorCode,
      majorName: null,
      source: "OFFICIAL_ASPX",
      status: "OFFICIAL",
      importedAt,
      verifiedAt: null,
      rawSnapshotHash,
    };
  }

  warnings.push("PROGRAM_METADATA_NOT_DETECTED");
  return null;
}

function parseCourses(
  lines: string[],
  programCode: string,
  importedAt: string,
  warnings: string[],
): CurriculumCourse[] {
  const courses: CurriculumCourse[] = [];
  let index = lines.findIndex((_, i) => isCourseStart(lines, i));

  if (index < 0) {
    warnings.push("FIRST_COURSE_ROW_NOT_DETECTED");
    return courses;
  }

  while (index < lines.length) {
    if (!isCourseStart(lines, index)) {
      index += 1;
      continue;
    }

    const sequence = Number(lines[index]);
    const semester = Number(lines[index + 1]);
    const courseCode = lines[index + 2];
    let cursor = index + 3;

    // Course names may wrap across lines. Credits are the first integer after the name.
    const nameParts: string[] = [];
    while (cursor < lines.length && !isInteger(lines[cursor])) {
      nameParts.push(lines[cursor]);
      cursor += 1;
    }

    if (nameParts.length === 0 || !isInteger(lines[cursor])) {
      warnings.push(`COURSE_ROW_INCOMPLETE:${sequence}`);
      index += 1;
      continue;
    }

    const courseName = nameParts.join(" ").trim();
    const credits = Number(lines[cursor]);
    cursor += 1;

    const tail: string[] = [];
    while (cursor < lines.length && !isCourseStart(lines, cursor)) {
      tail.push(lines[cursor]);
      cursor += 1;
    }

    const hasRegisterableMarker = tail.some(isRegisterable);
    const relations = tail
      .map(parseRelation)
      .filter((item): item is CourseRelation => item !== null);

    const remaining = tail.filter((value) => {
      if (isRegisterable(value)) return false;
      if (parseRelation(value)) return false;
      return true;
    });

    courses.push({
      id: `${programCode}:${courseCode}`,
      sequence,
      semester,
      symbol: null,
      courseCode,
      courseName,
      credits,
      // Clipboard omission means a blank elective cell cannot prove false.
      isElective: null,
      // Absence of "Được" cannot prove registration is forbidden.
      canRegister: hasRegisterableMarker ? true : null,
      learnedGrade: null,
      transferredGrade: null,
      priorCourses: [],
      corequisites: [],
      prerequisites: [],
      unclassifiedRelations: relations,
      note: remaining.length ? remaining.join(" ") : null,
      source: "OFFICIAL_ASPX",
      status: "OFFICIAL",
      importedAt,
    });

    index = cursor;
  }

  return courses;
}

function buildSummary(
  program: TrainingProgram | null,
  courses: CurriculumCourse[],
): CurriculumParseSummary {
  const creditsBySemester: Record<number, number> = {};
  let visibleCredits = 0;

  for (const course of courses) {
    visibleCredits += course.credits;
    creditsBySemester[course.semester] =
      (creditsBySemester[course.semester] ?? 0) + course.credits;
  }

  const required = program?.requiredCredits ?? null;
  const fraction = required && required > 0 ? visibleCredits / required : null;

  return {
    visibleCourseCount: courses.length,
    visibleCredits,
    creditsBySemester,
    importedProgrammeFraction: fraction,
    isComplete: required !== null && visibleCredits === required,
  };
}

export function parseCurriculumTable(rawText: string): CurriculumParseResult {
  const importedAt = new Date().toISOString();
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!rawText.trim()) {
    return {
      parserVersion: CURRICULUM_PARSER_VERSION,
      program: null,
      courses: [],
      summary: {
        visibleCourseCount: 0,
        visibleCredits: 0,
        creditsBySemester: {},
        importedProgrammeFraction: null,
        isComplete: false,
      },
      warnings,
      errors: ["EMPTY_INPUT"],
    };
  }

  const normalizedSnapshot = rawText.replace(/\r\n?/g, "\n").trim();
  const rawSnapshotHash = stableHash(normalizedSnapshot);
  const lines = normalizeRawText(rawText);
  const program = parseProgram(lines, importedAt, rawSnapshotHash, warnings);
  const courses = parseCourses(
    lines,
    program?.programCode ?? "UNKNOWN",
    importedAt,
    warnings,
  );

  if (courses.length === 0) errors.push("NO_COURSES_PARSED");

  const seenCodes = new Set<string>();
  for (const course of courses) {
    if (seenCodes.has(course.courseCode)) {
      warnings.push(`DUPLICATE_COURSE_CODE:${course.courseCode}`);
    }
    seenCodes.add(course.courseCode);

    if (course.credits <= 0 || course.credits > 20) {
      warnings.push(`ABNORMAL_CREDITS:${course.courseCode}:${course.credits}`);
    }
  }

  if (
    program &&
    program.compulsoryCredits + program.electiveCredits !== program.requiredCredits
  ) {
    warnings.push("PROGRAM_CREDIT_TOTAL_MISMATCH");
  }

  const summary = buildSummary(program, courses);
  if (program && !summary.isComplete) {
    warnings.push(
      `INCOMPLETE_CURRICULUM:${summary.visibleCredits}/${program.requiredCredits}`,
    );
  }

  if (courses.some((course) => course.unclassifiedRelations.length > 0)) {
    warnings.push("UNCLASSIFIED_RELATIONS_REQUIRE_HTML_TABLE");
  }

  return {
    parserVersion: CURRICULUM_PARSER_VERSION,
    program,
    courses,
    summary,
    warnings,
    errors,
  };
}
