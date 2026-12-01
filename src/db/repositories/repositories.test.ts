import { describe, expect, it } from 'vitest';
import rawCurriculum from '../../features/import/curriculum/fixtures/pfiev-k2026-curriculum.RAW-ASPX-WITH-TITLE.txt?raw';
import rawScheduleExam from '../../features/import/schedule-exams/fixtures/pfiev-2026-2027-s1-schedule-exams.RAW-ASPX.txt?raw';
import { parseCurriculumTable } from '../../features/import/curriculum/curriculumTextParser';
import {
  parseScheduleExamTable,
  groupSchedulesByWeekday,
  groupScheduledExamsByDate,
} from '../../features/import/schedule-exams/scheduleExamTextParser';
import { buildCurriculumDiff } from './curriculumRepository';
import { buildScheduleExamDiff } from './scheduleExamRepository';

describe('Curriculum & Schedule/Exam Repositories Diff & Key Stability', () => {
  it('preserves stable keys and detects ADD then UNCHANGED on curriculum re-import', () => {
    const parsed = parseCurriculumTable(rawCurriculum);
    expect(parsed.errors).toEqual([]);
    expect(parsed.program?.programCode).toBe('1233021');
    expect(parsed.program?.cohortYear).toBe(2026);

    // First import: all ADD
    const firstDiff = buildCurriculumDiff(parsed, undefined, []);
    expect(firstDiff.programmeDiff?.key).toBe('1233021');
    expect(firstDiff.programmeDiff?.status).toBe('ADD');
    expect(firstDiff.counts).toEqual({ add: 16, update: 0, unchanged: 0, conflict: 0 });
    expect(firstDiff.courseDiffs[0].key).toBe('1233021:1222250');

    // Re-import: all UNCHANGED (no duplicate records)
    const existingCourses = firstDiff.courseDiffs.map((d) => d.incoming);
    const secondDiff = buildCurriculumDiff(
      parsed,
      firstDiff.programmeDiff?.incoming,
      existingCourses
    );
    expect(secondDiff.programmeDiff?.status).toBe('UNCHANGED');
    expect(secondDiff.counts).toEqual({ add: 0, update: 0, unchanged: 16, conflict: 0 });
  });

  it('flags MANUAL existing curriculum courses as CONFLICT', () => {
    const parsed = parseCurriculumTable(rawCurriculum);
    const firstDiff = buildCurriculumDiff(parsed, undefined, []);
    const existingCourses = firstDiff.courseDiffs.map((d, idx) =>
      idx === 0 ? { ...d.incoming, status: 'MANUAL' as const } : d.incoming
    );

    const conflictDiff = buildCurriculumDiff(
      parsed,
      firstDiff.programmeDiff?.incoming,
      existingCourses
    );
    expect(conflictDiff.courseDiffs[0].status).toBe('CONFLICT');
    expect(conflictDiff.courseDiffs[0].selectedByDefault).toBe(false);
    expect(conflictDiff.counts).toEqual({ add: 0, update: 0, unchanged: 15, conflict: 1 });
  });

  it('produces stable keys, 10 schedules (21 credits), 10 exams, and UNCHANGED on re-import', () => {
    const progCtx = { programCode: '1233021', programName: 'PFIEV_K2026' };
    const parsed = parseScheduleExamTable(rawScheduleExam, progCtx);
    expect(parsed.errors).toEqual([]);
    expect(parsed.term?.id).toBe('2026-2027:S1');
    expect(parsed.schedules).toHaveLength(10);
    expect(parsed.summary.totalCredits).toBe(21);
    expect(parsed.exams).toHaveLength(10);
    expect(parsed.defaultTeachingWeek).toBe(4);
    expect(parsed.teachingWeekOptions).toEqual(Array.from({ length: 17 }, (_, i) => i + 4));

    // First import
    const firstDiff = buildScheduleExamDiff(parsed, undefined, [], []);
    expect(firstDiff.termDiff?.key).toBe('2026-2027:S1');
    expect(firstDiff.termDiff?.status).toBe('ADD');
    expect(firstDiff.scheduleDiffs[0].key).toBe('2026-2027:S1:0130011.2610.26.01');
    expect(firstDiff.examDiffs[0].key).toBe('2026-2027:S1:0130011.2610.26.01:FINAL');
    expect(firstDiff.counts).toEqual({ add: 20, update: 0, unchanged: 0, conflict: 0 });

    // Re-import of exact same raw text -> all UNCHANGED
    const existingSchedules = firstDiff.scheduleDiffs.map((d) => d.incoming);
    const existingExams = firstDiff.examDiffs.map((d) => d.incoming);
    const secondDiff = buildScheduleExamDiff(
      parsed,
      firstDiff.termDiff?.incoming,
      existingSchedules,
      existingExams
    );
    expect(secondDiff.termDiff?.status).toBe('UNCHANGED');
    expect(secondDiff.counts).toEqual({ add: 0, update: 0, unchanged: 20, conflict: 0 });
  });

  it('detects UPDATE when an exam date is newly published on re-import', () => {
    const progCtx = { programCode: '1233021', programName: 'PFIEV_K2026' };
    const parsed = parseScheduleExamTable(rawScheduleExam, progCtx);
    const firstDiff = buildScheduleExamDiff(parsed, undefined, [], []);

    const existingSchedules = firstDiff.scheduleDiffs.map((d) => d.incoming);
    const existingExams = firstDiff.examDiffs.map((d) =>
      d.incoming.classSectionCode === '1223620.2610.26.87'
        ? { ...d.incoming, examDate: '2027-01-18', examTime: '07:00', room: 'F101' }
        : d.incoming
    );

    const diff = buildScheduleExamDiff(
      parsed,
      firstDiff.termDiff?.incoming,
      existingSchedules,
      existingExams
    );
    expect(diff.counts).toEqual({ add: 0, update: 1, unchanged: 19, conflict: 0 });
  });

  it('groups Week 4 (excluding week 17 practicals), Week 17 (including them), Week 9 (empty), and 7/3 Exams', () => {
    const progCtx = { programCode: '1233021', programName: 'PFIEV_K2026' };
    const parsed = parseScheduleExamTable(rawScheduleExam, progCtx);

    const week4 = groupSchedulesByWeekday(parsed.schedules, 4);
    expect(week4.map((g) => g.weekday)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(week4.flatMap((g) => g.events).some((e) => e.classSectionCode === '1223620.2610.26.87')).toBe(false);
    expect(week4.flatMap((g) => g.events).some((e) => e.classSectionCode === '1223600.2610.26.87B')).toBe(false);

    const week9 = groupSchedulesByWeekday(parsed.schedules, 9);
    expect(week9.flatMap((g) => g.events)).toHaveLength(0);

    const week17 = groupSchedulesByWeekday(parsed.schedules, 17);
    expect(week17.flatMap((g) => g.events).some((e) => e.classSectionCode === '1223620.2610.26.87')).toBe(true);
    expect(week17.flatMap((g) => g.events).some((e) => e.classSectionCode === '1223600.2610.26.87B')).toBe(true);

    // Exam projection: 7 dated options, 3 unpublished
    const groups = groupScheduledExamsByDate(parsed.exams);
    expect(groups).toHaveLength(7);
    expect(parsed.exams.filter((e) => !e.examDate)).toHaveLength(3);
  });
});
