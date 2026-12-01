/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  db,
  type OfficialAcademicTermRecord,
} from '../db';
import type {
  ScheduleExamParseResult,
  OfficialClassSchedule,
  OfficialFinalExam,
} from '../../features/import/schedule-exams/scheduleExamTextParser';
import type { DiffStatus, ConflictResolution } from './curriculumRepository';

export interface TermDiffItem {
  key: string; // `${academicYear}:S${semester}`
  status: DiffStatus;
  incoming: OfficialAcademicTermRecord;
  existing?: OfficialAcademicTermRecord;
  changes: string[];
}

export interface ScheduleDiffItem {
  key: string; // `${termId}:${classSectionCode}`
  classSectionCode: string;
  className: string;
  credits: number;
  status: DiffStatus;
  selectedByDefault: boolean;
  incoming: OfficialClassSchedule;
  existing?: OfficialClassSchedule;
  changes: string[];
}

export interface ExamDiffItem {
  key: string; // `${termId}:${classSectionCode}:FINAL`
  classSectionCode: string;
  className: string;
  examDate: string | null;
  status: DiffStatus;
  selectedByDefault: boolean;
  incoming: OfficialFinalExam;
  existing?: OfficialFinalExam;
  changes: string[];
}

export interface ScheduleExamDiffResult {
  termId: string;
  termLabel: string;
  termDiff: TermDiffItem | null;
  scheduleDiffs: ScheduleDiffItem[];
  examDiffs: ExamDiffItem[];
  counts: {
    add: number;
    update: number;
    unchanged: number;
    conflict: number;
  };
}

export interface ScheduleExamImportReceipt {
  batchId: string;
  termId: string;
  termLabel: string;
  parserVersion: string;
  importedAt: string;
  schedulesAdded: number;
  schedulesUpdated: number;
  schedulesUnchanged: number;
  examsAdded: number;
  examsUpdated: number;
  examsUnchanged: number;
  conflictsResolved: number;
  skipped: number;
  totalCredits: number;
}

export interface SafeTermDeleteReport {
  termId: string;
  deletedTerm: number;
  deletedSchedules: number;
  deletedExams: number;
  preservedNotes: number;
  preservedTasks: number;
  preservedResources: number;
}

function normalizeScheduleForCompare(s: OfficialClassSchedule) {
  return {
    id: s.id,
    termId: s.termId,
    sequence: s.sequence,
    classSectionCode: s.classSectionCode,
    courseCode: s.courseCode,
    className: s.className,
    credits: s.credits,
    lecturer: s.lecturer,
    meetings: s.meetings,
    teachingWeeks: s.teachingWeeks,
    rawTimetable: s.rawTimetable,
    rawWeeks: s.rawWeeks,
  };
}

function normalizeExamForCompare(e: OfficialFinalExam) {
  return {
    id: e.id,
    termId: e.termId,
    sequence: e.sequence,
    classSectionCode: e.classSectionCode,
    courseCode: e.courseCode,
    className: e.className,
    examGroup: e.examGroup,
    commonExam: e.commonExam,
    examDate: e.examDate,
    examTime: e.examTime,
    room: e.room,
    paperCode: e.paperCode,
    rawExamSchedule: e.rawExamSchedule,
  };
}

function computeScheduleChanges(
  existing: OfficialClassSchedule,
  incoming: OfficialClassSchedule
): string[] {
  const changes: string[] = [];
  if (existing.className !== incoming.className) changes.push('className changed');
  if (existing.credits !== incoming.credits) changes.push(`credits: ${existing.credits} → ${incoming.credits}`);
  if (existing.lecturer !== incoming.lecturer) changes.push(`lecturer changed`);
  if (existing.rawTimetable !== incoming.rawTimetable) changes.push(`timetable: ${existing.rawTimetable} → ${incoming.rawTimetable}`);
  if (existing.rawWeeks !== incoming.rawWeeks) changes.push(`weeks: ${existing.rawWeeks} → ${incoming.rawWeeks}`);
  return changes;
}

function computeExamChanges(
  existing: OfficialFinalExam,
  incoming: OfficialFinalExam
): string[] {
  const changes: string[] = [];
  if (existing.examDate !== incoming.examDate) changes.push(`date: ${existing.examDate ?? 'Chưa công bố'} → ${incoming.examDate ?? 'Chưa công bố'}`);
  if (existing.examTime !== incoming.examTime) changes.push(`time: ${existing.examTime ?? '—'} → ${incoming.examTime ?? '—'}`);
  if (existing.room !== incoming.room) changes.push(`room: ${existing.room ?? '—'} → ${incoming.room ?? '—'}`);
  if (existing.examGroup !== incoming.examGroup) changes.push(`group changed`);
  if (existing.paperCode !== incoming.paperCode) changes.push(`paperCode changed`);
  return changes;
}

export async function getExistingScheduleExam(termId?: string): Promise<{
  terms: OfficialAcademicTermRecord[];
  term?: OfficialAcademicTermRecord;
  schedules: OfficialClassSchedule[];
  exams: OfficialFinalExam[];
}> {
  const terms = await db.academicTerms.toArray();
  const targetTermId = termId ?? terms[0]?.id;
  if (!targetTermId) {
    return { terms, term: undefined, schedules: [], exams: [] };
  }
  const term = terms.find((t) => t.id === targetTermId);
  const [schedules, exams] = await Promise.all([
    db.officialSchedules.where('termId').equals(targetTermId).toArray(),
    db.officialExams.where('termId').equals(targetTermId).toArray(),
  ]);
  return { terms, term, schedules, exams };
}

export function buildScheduleExamDiff(
  parseResult: ScheduleExamParseResult,
  existingTerm: OfficialAcademicTermRecord | undefined,
  existingSchedules: OfficialClassSchedule[],
  existingExams: OfficialFinalExam[]
): ScheduleExamDiffResult {
  const term = parseResult.term;
  const termId = term?.id ?? 'UNRESOLVED';
  const termLabel = term?.label ?? 'Unresolved Term';
  const now = new Date().toISOString();

  let termDiff: TermDiffItem | null = null;
  if (term) {
    const incomingTerm: OfficialAcademicTermRecord = {
      ...term,
      importedAt: now,
      teachingWeekOptions: parseResult.teachingWeekOptions,
      defaultTeachingWeek: parseResult.defaultTeachingWeek,
    };
    if (!existingTerm) {
      termDiff = {
        key: term.id,
        status: 'ADD',
        incoming: incomingTerm,
        changes: ['New academic term'],
      };
    } else if (existingTerm.programmeCode !== incomingTerm.programmeCode) {
      termDiff = {
        key: term.id,
        status: 'CONFLICT',
        incoming: incomingTerm,
        existing: existingTerm,
        changes: [`Programme mismatch: ${existingTerm.programmeCode} vs ${incomingTerm.programmeCode}`],
      };
    } else if (
      existingTerm.label === incomingTerm.label &&
      existingTerm.programmeName === incomingTerm.programmeName &&
      existingTerm.resolution === incomingTerm.resolution &&
      JSON.stringify(existingTerm.teachingWeekOptions ?? []) ===
        JSON.stringify(incomingTerm.teachingWeekOptions ?? []) &&
      existingTerm.defaultTeachingWeek === incomingTerm.defaultTeachingWeek
    ) {
      termDiff = {
        key: term.id,
        status: 'UNCHANGED',
        incoming: incomingTerm,
        existing: existingTerm,
        changes: [],
      };
    } else {
      termDiff = {
        key: term.id,
        status: 'UPDATE',
        incoming: incomingTerm,
        existing: existingTerm,
        changes: ['Term metadata updated'],
      };
    }
  }

  const existingScheduleById = new Map(existingSchedules.map((s) => [s.id, s]));
  const existingExamById = new Map(existingExams.map((e) => [e.id, e]));
  const counts = { add: 0, update: 0, unchanged: 0, conflict: 0 };

  const scheduleDiffs: ScheduleDiffItem[] = parseResult.schedules.map((s) => {
    const expectedId = `${s.termId}:${s.classSectionCode}`;
    const incoming: OfficialClassSchedule = { ...s, id: expectedId };
    const existing = existingScheduleById.get(expectedId);

    let status: DiffStatus;
    let changes: string[] = [];

    if (!existing) {
      status = 'ADD';
      changes = ['New class schedule'];
      counts.add += 1;
    } else if (
      existing.courseCode !== incoming.courseCode ||
      existing.termId !== incoming.termId
    ) {
      status = 'CONFLICT';
      changes = computeScheduleChanges(existing, incoming);
      counts.conflict += 1;
    } else if (
      JSON.stringify(normalizeScheduleForCompare(existing)) ===
      JSON.stringify(normalizeScheduleForCompare(incoming))
    ) {
      status = 'UNCHANGED';
      counts.unchanged += 1;
    } else {
      status = 'UPDATE';
      changes = computeScheduleChanges(existing, incoming);
      counts.update += 1;
    }

    return {
      key: incoming.id,
      classSectionCode: incoming.classSectionCode,
      className: incoming.className,
      credits: incoming.credits,
      status,
      selectedByDefault: status === 'ADD' || status === 'UPDATE',
      incoming,
      existing,
      changes,
    };
  });

  const examDiffs: ExamDiffItem[] = parseResult.exams.map((e) => {
    const expectedId = `${e.termId}:${e.classSectionCode}:FINAL`;
    const incoming: OfficialFinalExam = { ...e, id: expectedId };
    const existing = existingExamById.get(expectedId);

    let status: DiffStatus;
    let changes: string[] = [];

    if (!existing) {
      status = 'ADD';
      changes = [incoming.examDate ? `Exam ${incoming.examDate}` : 'Chưa công bố'];
      counts.add += 1;
    } else if (
      existing.courseCode !== incoming.courseCode ||
      existing.termId !== incoming.termId
    ) {
      status = 'CONFLICT';
      changes = computeExamChanges(existing, incoming);
      counts.conflict += 1;
    } else if (
      JSON.stringify(normalizeExamForCompare(existing)) ===
      JSON.stringify(normalizeExamForCompare(incoming))
    ) {
      status = 'UNCHANGED';
      counts.unchanged += 1;
    } else {
      status = 'UPDATE';
      changes = computeExamChanges(existing, incoming);
      counts.update += 1;
    }

    return {
      key: incoming.id,
      classSectionCode: incoming.classSectionCode,
      className: incoming.className,
      examDate: incoming.examDate,
      status,
      selectedByDefault: status === 'ADD' || status === 'UPDATE',
      incoming,
      existing,
      changes,
    };
  });

  return {
    termId,
    termLabel,
    termDiff,
    scheduleDiffs,
    examDiffs,
    counts,
  };
}

export async function upsertScheduleExamImport(
  parseResult: ScheduleExamParseResult,
  selectedScheduleIds: Set<string>,
  selectedExamIds: Set<string>,
  conflictResolutions: Record<string, ConflictResolution> = {}
): Promise<ScheduleExamImportReceipt> {
  if (parseResult.errors.length > 0 || !parseResult.term) {
    throw new Error(`Cannot upsert invalid schedule/exam import: ${parseResult.errors.join(', ') || 'Missing academic term'}`);
  }

  const term = parseResult.term;
  const importedAt = new Date().toISOString();
  const batchId = `ib_sched_${Date.now()}`;

  return db.transaction(
    'rw',
    [db.academicTerms, db.officialSchedules, db.officialExams, db.importBatches, db.settings],
    async () => {
      const existingTerm = await db.academicTerms.get(term.id);
      const [existingSchedules, existingExams] = await Promise.all([
        db.officialSchedules.where('termId').equals(term.id).toArray(),
        db.officialExams.where('termId').equals(term.id).toArray(),
      ]);

      const diff = buildScheduleExamDiff(
        parseResult,
        existingTerm,
        existingSchedules,
        existingExams
      );

      if (diff.termDiff && diff.termDiff.status !== 'UNCHANGED') {
        if (
          diff.termDiff.status !== 'CONFLICT' ||
          conflictResolutions[diff.termDiff.key] === 'ACCEPT_INCOMING'
        ) {
          await db.academicTerms.put({
            ...diff.termDiff.incoming,
            importedAt,
          });
        }
      }

      const schedulesToWrite: OfficialClassSchedule[] = [];
      let schedulesAdded = 0;
      let schedulesUpdated = 0;
      let schedulesUnchanged = 0;
      let conflictsResolved = 0;
      let skipped = 0;

      for (const item of diff.scheduleDiffs) {
        if (item.status === 'UNCHANGED') {
          schedulesUnchanged += 1;
          continue; // Never rewrite UNCHANGED records
        }

        if (item.status === 'CONFLICT') {
          if (conflictResolutions[item.key] === 'ACCEPT_INCOMING' && selectedScheduleIds.has(item.key)) {
            schedulesToWrite.push(item.incoming);
            conflictsResolved += 1;
          } else {
            skipped += 1;
          }
          continue;
        }

        if (!selectedScheduleIds.has(item.key)) {
          skipped += 1;
          continue;
        }

        schedulesToWrite.push(item.incoming);
        if (item.status === 'ADD') schedulesAdded += 1;
        else if (item.status === 'UPDATE') schedulesUpdated += 1;
      }

      const examsToWrite: OfficialFinalExam[] = [];
      let examsAdded = 0;
      let examsUpdated = 0;
      let examsUnchanged = 0;

      for (const item of diff.examDiffs) {
        if (item.status === 'UNCHANGED') {
          examsUnchanged += 1;
          continue; // Never rewrite UNCHANGED records
        }

        if (item.status === 'CONFLICT') {
          if (conflictResolutions[item.key] === 'ACCEPT_INCOMING' && selectedExamIds.has(item.key)) {
            examsToWrite.push(item.incoming);
            conflictsResolved += 1;
          } else {
            skipped += 1;
          }
          continue;
        }

        if (!selectedExamIds.has(item.key)) {
          skipped += 1;
          continue;
        }

        examsToWrite.push(item.incoming);
        if (item.status === 'ADD') examsAdded += 1;
        else if (item.status === 'UPDATE') examsUpdated += 1;
      }

      if (schedulesToWrite.length > 0) {
        await db.officialSchedules.bulkPut(schedulesToWrite);
      }
      if (examsToWrite.length > 0) {
        await db.officialExams.bulkPut(examsToWrite);
      }

      await db.importBatches.add({
        id: batchId,
        type: 'timetable',
        source: 'OFFICIAL_ASPX',
        importedAt,
        verifiedAt: importedAt,
        status: 'OFFICIAL',
        rawSnapshotHash: term.id,
        diffSummary: `${term.label}: Schedules(+${schedulesAdded} ~${schedulesUpdated} =${schedulesUnchanged}), Exams(+${examsAdded} ~${examsUpdated} =${examsUnchanged})`,
      });

      const currentSettings = await db.settings.get('user-settings');
      await db.settings.put({
        id: 'user-settings',
        theme: currentSettings?.theme ?? 'dark',
        reducedMotion: currentSettings?.reducedMotion ?? false,
        reducedTransparency: currentSettings?.reducedTransparency ?? false,
        autoSave: currentSettings?.autoSave ?? true,
        selectedProgramCode: currentSettings?.selectedProgramCode ?? term.programmeCode,
        selectedTermId: term.id,
      });

      return {
        batchId,
        termId: term.id,
        termLabel: term.label,
        parserVersion: parseResult.parserVersion,
        importedAt,
        schedulesAdded,
        schedulesUpdated,
        schedulesUnchanged,
        examsAdded,
        examsUpdated,
        examsUnchanged,
        conflictsResolved,
        skipped,
        totalCredits: parseResult.summary.totalCredits,
      };
    }
  );
}

export async function inspectScheduleExamDeleteDependencies(termId: string): Promise<{
  scheduleCount: number;
  examCount: number;
  noteCount: number;
  taskCount: number;
  resourceCount: number;
}> {
  const [schedules, exams, notes, tasks, resources] = await Promise.all([
    db.officialSchedules.where('termId').equals(termId).toArray(),
    db.officialExams.where('termId').equals(termId).toArray(),
    db.notes.toArray(),
    db.tasks.toArray(),
    db.resources.toArray(),
  ]);

  const courseCodes = new Set([
    ...schedules.map((s) => s.courseCode),
    ...exams.map((e) => e.courseCode),
  ]);

  return {
    scheduleCount: schedules.length,
    examCount: exams.length,
    noteCount: notes.filter((n) => courseCodes.has(n.courseId)).length,
    taskCount: tasks.filter((t) => courseCodes.has(t.courseId)).length,
    resourceCount: resources.filter((r) => courseCodes.has(r.courseId)).length,
  };
}

export async function deleteScheduleExamTermSafely(
  termId: string
): Promise<SafeTermDeleteReport> {
  const deps = await inspectScheduleExamDeleteDependencies(termId);

  return db.transaction(
    'rw',
    [db.academicTerms, db.officialSchedules, db.officialExams, db.settings],
    async () => {
      const existingTerm = await db.academicTerms.get(termId);
      const deletedSchedules = await db.officialSchedules
        .where('termId')
        .equals(termId)
        .delete();
      const deletedExams = await db.officialExams
        .where('termId')
        .equals(termId)
        .delete();
      if (existingTerm) {
        await db.academicTerms.delete(termId);
      }

      const settings = await db.settings.get('user-settings');
      if (settings?.selectedTermId === termId) {
        const remaining = await db.academicTerms.toArray();
        await db.settings.update('user-settings', {
          selectedTermId: remaining[0]?.id,
        });
      }

      return {
        termId,
        deletedTerm: existingTerm ? 1 : 0,
        deletedSchedules,
        deletedExams,
        preservedNotes: deps.noteCount,
        preservedTasks: deps.taskCount,
        preservedResources: deps.resourceCount,
      };
    }
  );
}
