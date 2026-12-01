/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  db,
  type OfficialProgrammeRecord,
  type OfficialCurriculumCourseRecord,
} from '../db';
import type {
  CurriculumParseResult,
  CurriculumCourse,
} from '../../features/import/curriculum/curriculumTextParser';

export type DiffStatus = 'ADD' | 'UPDATE' | 'UNCHANGED' | 'CONFLICT';
export type ConflictResolution = 'ACCEPT_INCOMING' | 'KEEP_EXISTING';

export interface ProgrammeDiffItem {
  key: string; // programCode
  status: DiffStatus;
  incoming: OfficialProgrammeRecord;
  existing?: OfficialProgrammeRecord;
  changes: string[];
}

export interface CurriculumCourseDiffItem {
  key: string; // `${programCode}:${courseCode}`
  courseCode: string;
  courseName: string;
  semester: number;
  credits: number;
  status: DiffStatus;
  selectedByDefault: boolean;
  incoming: OfficialCurriculumCourseRecord;
  existing?: OfficialCurriculumCourseRecord;
  changes: string[];
}

export interface CurriculumDiffResult {
  programCode: string;
  programName: string;
  programmeDiff: ProgrammeDiffItem | null;
  courseDiffs: CurriculumCourseDiffItem[];
  counts: {
    add: number;
    update: number;
    unchanged: number;
    conflict: number;
  };
}

export interface CurriculumImportReceipt {
  batchId: string;
  programCode: string;
  programName: string;
  label: string;
  parserVersion: string;
  importedAt: string;
  added: number;
  updated: number;
  unchanged: number;
  conflictsResolved: number;
  skipped: number;
  visibleCredits: number;
}

export interface SafeCurriculumDeleteReport {
  programCode: string;
  deletedProgramme: number;
  deletedCourses: number;
  linkedTermCount: number;
  preservedNotes: number;
  preservedTasks: number;
  preservedResources: number;
}

function normalizeCourseForCompare(c: CurriculumCourse & { programCode: string }) {
  return {
    id: c.id,
    programCode: c.programCode,
    sequence: c.sequence,
    semester: c.semester,
    courseCode: c.courseCode,
    courseName: c.courseName,
    credits: c.credits,
    canRegister: c.canRegister,
    unclassifiedRelations: c.unclassifiedRelations,
    note: c.note,
    source: c.source,
  };
}

function normalizeProgrammeForCompare(p: OfficialProgrammeRecord) {
  return {
    programCode: p.programCode,
    programName: p.programName,
    cohortYear: p.cohortYear,
    totalSemesters: p.totalSemesters,
    requiredCredits: p.requiredCredits,
    compulsoryCredits: p.compulsoryCredits,
    electiveCredits: p.electiveCredits,
    majorCode: p.majorCode,
    majorName: p.majorName,
  };
}

function computeCourseChanges(
  existing: OfficialCurriculumCourseRecord,
  incoming: OfficialCurriculumCourseRecord
): string[] {
  const changes: string[] = [];
  if (existing.sequence !== incoming.sequence) changes.push(`sequence: ${existing.sequence} → ${incoming.sequence}`);
  if (existing.semester !== incoming.semester) changes.push(`semester: ${existing.semester} → ${incoming.semester}`);
  if (existing.courseName !== incoming.courseName) changes.push(`courseName changed`);
  if (existing.credits !== incoming.credits) changes.push(`credits: ${existing.credits} → ${incoming.credits}`);
  if (existing.canRegister !== incoming.canRegister) changes.push(`canRegister changed`);
  if (JSON.stringify(existing.unclassifiedRelations) !== JSON.stringify(incoming.unclassifiedRelations)) {
    changes.push(`relations updated`);
  }
  if (existing.note !== incoming.note) changes.push(`note changed`);
  return changes;
}

export async function getExistingCurriculum(programCode?: string): Promise<{
  programmes: OfficialProgrammeRecord[];
  programme?: OfficialProgrammeRecord;
  courses: OfficialCurriculumCourseRecord[];
}> {
  const programmes = await db.programmes.toArray();
  const targetCode = programCode ?? programmes[0]?.programCode;
  if (!targetCode) {
    return { programmes, programme: undefined, courses: [] };
  }
  const programme = programmes.find((p) => p.programCode === targetCode);
  const courses = await db.curriculumCourses.where('programCode').equals(targetCode).toArray();
  return { programmes, programme, courses };
}

export function buildCurriculumDiff(
  parseResult: CurriculumParseResult,
  existingProgramme: OfficialProgrammeRecord | undefined,
  existingCourses: OfficialCurriculumCourseRecord[]
): CurriculumDiffResult {
  const program = parseResult.program;
  const programCode = program?.programCode ?? 'UNKNOWN';
  const programName = program?.programName ?? 'Unknown Programme';

  let programmeDiff: ProgrammeDiffItem | null = null;
  if (program) {
    const incomingProg: OfficialProgrammeRecord = { ...program };
    if (!existingProgramme) {
      programmeDiff = {
        key: program.programCode,
        status: 'ADD',
        incoming: incomingProg,
        changes: ['New programme'],
      };
    } else if (existingProgramme.status === 'MANUAL' || existingProgramme.status === 'CONFLICT') {
      programmeDiff = {
        key: program.programCode,
        status: 'CONFLICT',
        incoming: incomingProg,
        existing: existingProgramme,
        changes: [`Existing programme marked ${existingProgramme.status}`],
      };
    } else if (
      JSON.stringify(normalizeProgrammeForCompare(existingProgramme)) ===
      JSON.stringify(normalizeProgrammeForCompare(incomingProg))
    ) {
      programmeDiff = {
        key: program.programCode,
        status: 'UNCHANGED',
        incoming: incomingProg,
        existing: existingProgramme,
        changes: [],
      };
    } else {
      const changes: string[] = [];
      if (existingProgramme.programName !== incomingProg.programName) changes.push('programName changed');
      if (existingProgramme.cohortYear !== incomingProg.cohortYear) changes.push('cohortYear changed');
      if (existingProgramme.requiredCredits !== incomingProg.requiredCredits) changes.push('requiredCredits changed');
      programmeDiff = {
        key: program.programCode,
        status: 'UPDATE',
        incoming: incomingProg,
        existing: existingProgramme,
        changes,
      };
    }
  }

  const existingById = new Map(existingCourses.map((c) => [c.id, c]));
  const counts = { add: 0, update: 0, unchanged: 0, conflict: 0 };

  const courseDiffs: CurriculumCourseDiffItem[] = parseResult.courses.map((course) => {
    const incoming: OfficialCurriculumCourseRecord = {
      ...course,
      id: course.id, // Preserve parser-generated `${programCode}:${courseCode}`
      programCode,
    };
    const existing = existingById.get(incoming.id);

    let status: DiffStatus;
    let changes: string[] = [];

    if (!existing) {
      status = 'ADD';
      changes = ['New course'];
      counts.add += 1;
    } else if (
      existing.status === 'MANUAL' ||
      existing.status === 'CONFLICT' ||
      existing.courseCode !== incoming.courseCode ||
      existing.programCode !== incoming.programCode
    ) {
      status = 'CONFLICT';
      changes = computeCourseChanges(existing, incoming);
      if (existing.status === 'MANUAL' || existing.status === 'CONFLICT') {
        changes.unshift(`Existing status is ${existing.status}`);
      }
      counts.conflict += 1;
    } else if (
      JSON.stringify(normalizeCourseForCompare(existing)) ===
      JSON.stringify(normalizeCourseForCompare(incoming))
    ) {
      status = 'UNCHANGED';
      counts.unchanged += 1;
    } else {
      status = 'UPDATE';
      changes = computeCourseChanges(existing, incoming);
      counts.update += 1;
    }

    return {
      key: incoming.id,
      courseCode: incoming.courseCode,
      courseName: incoming.courseName,
      semester: incoming.semester,
      credits: incoming.credits,
      status,
      selectedByDefault: status === 'ADD' || status === 'UPDATE',
      incoming,
      existing,
      changes,
    };
  });

  return {
    programCode,
    programName,
    programmeDiff,
    courseDiffs,
    counts,
  };
}

export async function upsertCurriculumImport(
  parseResult: CurriculumParseResult,
  selectedCourseIds: Set<string>,
  conflictResolutions: Record<string, ConflictResolution> = {}
): Promise<CurriculumImportReceipt> {
  if (parseResult.errors.length > 0 || !parseResult.program) {
    throw new Error(`Cannot upsert invalid curriculum import: ${parseResult.errors.join(', ') || 'Missing programme metadata'}`);
  }

  const program = parseResult.program;
  const importedAt = new Date().toISOString();
  const batchId = `ib_curr_${Date.now()}`;

  return db.transaction(
    'rw',
    [db.programmes, db.curriculumCourses, db.importBatches, db.settings],
    async () => {
      const existingProg = await db.programmes.get(program.programCode);
      const existingCourses = await db.curriculumCourses
        .where('programCode')
        .equals(program.programCode)
        .toArray();

      const diff = buildCurriculumDiff(parseResult, existingProg, existingCourses);

      if (diff.programmeDiff && diff.programmeDiff.status !== 'UNCHANGED') {
        if (
          diff.programmeDiff.status !== 'CONFLICT' ||
          conflictResolutions[diff.programmeDiff.key] === 'ACCEPT_INCOMING'
        ) {
          await db.programmes.put(diff.programmeDiff.incoming);
        }
      }

      const toWrite: OfficialCurriculumCourseRecord[] = [];
      let added = 0;
      let updated = 0;
      let unchanged = 0;
      let conflictsResolved = 0;
      let skipped = 0;

      for (const item of diff.courseDiffs) {
        if (item.status === 'UNCHANGED') {
          unchanged += 1;
          continue; // Never rewrite UNCHANGED records
        }

        if (item.status === 'CONFLICT') {
          const decision = conflictResolutions[item.key];
          if (decision === 'ACCEPT_INCOMING' && selectedCourseIds.has(item.key)) {
            toWrite.push(item.incoming);
            conflictsResolved += 1;
          } else {
            skipped += 1;
          }
          continue;
        }

        if (!selectedCourseIds.has(item.key)) {
          skipped += 1;
          continue;
        }

        toWrite.push(item.incoming);
        if (item.status === 'ADD') added += 1;
        else if (item.status === 'UPDATE') updated += 1;
      }

      if (toWrite.length > 0) {
        await db.curriculumCourses.bulkPut(toWrite);
      }

      const label = `${program.programCode} · ${program.programName}`;
      await db.importBatches.add({
        id: batchId,
        type: 'curriculum',
        source: 'OFFICIAL_ASPX',
        importedAt,
        verifiedAt: importedAt,
        status: 'OFFICIAL',
        rawSnapshotHash: `${program.programCode}:${parseResult.summary.visibleCourseCount}:${parseResult.summary.visibleCredits}`,
        diffSummary: `${label}: +${added} added, ~${updated} updated, =${unchanged} unchanged, !${conflictsResolved} conflicts resolved`,
      });

      const currentSettings = await db.settings.get('user-settings');
      await db.settings.put({
        id: 'user-settings',
        theme: currentSettings?.theme ?? 'dark',
        reducedMotion: currentSettings?.reducedMotion ?? false,
        reducedTransparency: currentSettings?.reducedTransparency ?? false,
        autoSave: currentSettings?.autoSave ?? true,
        selectedProgramCode: program.programCode,
        selectedTermId: currentSettings?.selectedTermId,
      });

      return {
        batchId,
        programCode: program.programCode,
        programName: program.programName,
        label,
        parserVersion: parseResult.parserVersion,
        importedAt,
        added,
        updated,
        unchanged,
        conflictsResolved,
        skipped,
        visibleCredits: parseResult.summary.visibleCredits,
      };
    }
  );
}

export async function inspectCurriculumDeleteDependencies(programCode: string): Promise<{
  courseCount: number;
  linkedTermCount: number;
  noteCount: number;
  taskCount: number;
  resourceCount: number;
}> {
  const courses = await db.curriculumCourses.where('programCode').equals(programCode).toArray();
  const courseCodes = new Set(courses.map((c) => c.courseCode));
  const terms = await db.academicTerms.where('programmeCode').equals(programCode).toArray();
  const [notes, tasks, resources] = await Promise.all([
    db.notes.toArray(),
    db.tasks.toArray(),
    db.resources.toArray(),
  ]);

  return {
    courseCount: courses.length,
    linkedTermCount: terms.length,
    noteCount: notes.filter((n) => courseCodes.has(n.courseId)).length,
    taskCount: tasks.filter((t) => courseCodes.has(t.courseId)).length,
    resourceCount: resources.filter((r) => courseCodes.has(r.courseId)).length,
  };
}

export async function deleteCurriculumSourceSafely(
  programCode: string
): Promise<SafeCurriculumDeleteReport> {
  const deps = await inspectCurriculumDeleteDependencies(programCode);

  return db.transaction(
    'rw',
    [db.programmes, db.curriculumCourses, db.settings],
    async () => {
      const existingProg = await db.programmes.get(programCode);
      const deletedCourses = await db.curriculumCourses
        .where('programCode')
        .equals(programCode)
        .delete();
      if (existingProg) {
        await db.programmes.delete(programCode);
      }

      const settings = await db.settings.get('user-settings');
      if (settings?.selectedProgramCode === programCode) {
        const remaining = await db.programmes.toArray();
        await db.settings.update('user-settings', {
          selectedProgramCode: remaining[0]?.programCode,
        });
      }

      return {
        programCode,
        deletedProgramme: existingProg ? 1 : 0,
        deletedCourses,
        linkedTermCount: deps.linkedTermCount,
        preservedNotes: deps.noteCount,
        preservedTasks: deps.taskCount,
        preservedResources: deps.resourceCount,
      };
    }
  );
}
