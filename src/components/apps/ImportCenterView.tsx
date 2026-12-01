/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import {
  parseCurriculumTable,
  type CurriculumParseResult,
} from '../../features/import/curriculum/curriculumTextParser';
import {
  parseScheduleExamTable,
  type ScheduleExamParseResult,
} from '../../features/import/schedule-exams/scheduleExamTextParser';
import rawCurriculumFixture from '../../features/import/curriculum/fixtures/pfiev-k2026-curriculum.RAW-ASPX-WITH-TITLE.txt?raw';
import rawScheduleExamFixture from '../../features/import/schedule-exams/fixtures/pfiev-2026-2027-s1-schedule-exams.RAW-ASPX.txt?raw';
import {
  buildCurriculumDiff,
  upsertCurriculumImport,
  inspectCurriculumDeleteDependencies,
  deleteCurriculumSourceSafely,
  type CurriculumDiffResult,
  type CurriculumImportReceipt,
  type ConflictResolution,
  type DiffStatus,
} from '../../db/repositories/curriculumRepository';
import {
  buildScheduleExamDiff,
  upsertScheduleExamImport,
  inspectScheduleExamDeleteDependencies,
  deleteScheduleExamTermSafely,
  type ScheduleExamDiffResult,
  type ScheduleExamImportReceipt,
} from '../../db/repositories/scheduleExamRepository';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  Trash2,
  History,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';

interface ImportCenterViewProps {
  onNavigatePlanner?: () => void;
}

type ImportMode = 'curriculum' | 'schedule_exams';
type ImportStep = 'PASTE' | 'REVIEW' | 'CONFIRM' | 'RECEIPT';

const STATUS_BADGE: Record<DiffStatus, string> = {
  ADD: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  UPDATE: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  UNCHANGED: 'bg-slate-800 text-slate-400 border-slate-700',
  CONFLICT: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
};

export const ImportCenterView: React.FC<ImportCenterViewProps> = ({ onNavigatePlanner }) => {
  const programmes = useLiveQuery(() => db.programmes.toArray()) || [];
  const academicTerms = useLiveQuery(() => db.academicTerms.toArray()) || [];
  const importBatches = useLiveQuery(() => db.importBatches.toArray()) || [];
  const settings = useLiveQuery(() => db.settings.get('user-settings'));

  const [importMode, setImportMode] = useState<ImportMode>('curriculum');
  const [step, setStep] = useState<ImportStep>('PASTE');
  const [rawText, setRawText] = useState<string>('');
  const [selectedContextProgramCode, setSelectedContextProgramCode] = useState<string>('');

  const [curriculumResult, setCurriculumResult] = useState<CurriculumParseResult | null>(null);
  const [curriculumDiff, setCurriculumDiff] = useState<CurriculumDiffResult | null>(null);

  const [scheduleExamResult, setScheduleExamResult] = useState<ScheduleExamParseResult | null>(null);
  const [scheduleExamDiff, setScheduleExamDiff] = useState<ScheduleExamDiffResult | null>(null);

  const [selectedScheduleIds, setSelectedScheduleIds] = useState<Set<string>>(new Set());
  const [selectedExamIds, setSelectedExamIds] = useState<Set<string>>(new Set());
  const [selectedCourseIds, setSelectedCourseIds] = useState<Set<string>>(new Set());
  const [conflictResolutions, setConflictResolutions] = useState<Record<string, ConflictResolution>>({});

  const [receipt, setReceipt] = useState<
    | { kind: 'curriculum'; data: CurriculumImportReceipt }
    | { kind: 'schedule_exams'; data: ScheduleExamImportReceipt }
    | null
  >(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const [showHistory, setShowHistory] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'curriculum' | 'term';
    id: string;
    label: string;
    warning: string;
  } | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);

  useEffect(() => {
    if (programmes.length > 0) {
      const preferred =
        settings?.selectedProgramCode &&
        programmes.some((p) => p.programCode === settings.selectedProgramCode)
          ? settings.selectedProgramCode
          : programmes[0].programCode;
      setSelectedContextProgramCode((prev) =>
        prev && programmes.some((p) => p.programCode === prev) ? prev : preferred
      );
    } else {
      setSelectedContextProgramCode('');
    }
  }, [programmes, settings?.selectedProgramCode]);

  const activeProgrammeContext = programmes.find(
    (p) => p.programCode === selectedContextProgramCode
  );

  const handleModeSwitch = (mode: ImportMode) => {
    setImportMode(mode);
    setStep('PASTE');
    setRawText('');
    setCurriculumResult(null);
    setCurriculumDiff(null);
    setScheduleExamResult(null);
    setScheduleExamDiff(null);
    setConflictResolutions({});
    setApplyError(null);
  };

  const handleLoadSample = () => {
    if (importMode === 'curriculum') {
      setRawText(rawCurriculumFixture);
    } else {
      setRawText(rawScheduleExamFixture);
    }
  };

  const handleParse = async () => {
    setApplyError(null);
    setConflictResolutions({});

    if (importMode === 'curriculum') {
      const res = parseCurriculumTable(rawText);
      setCurriculumResult(res);

      const progCode = res.program?.programCode;
      const existingProg = progCode ? await db.programmes.get(progCode) : undefined;
      const existingCourses = progCode
        ? await db.curriculumCourses.where('programCode').equals(progCode).toArray()
        : [];
      const diff = buildCurriculumDiff(res, existingProg, existingCourses);
      setCurriculumDiff(diff);

      const initialSelected = new Set<string>();
      for (const item of diff.courseDiffs) {
        if (item.selectedByDefault) {
          initialSelected.add(item.key);
        }
      }
      setSelectedCourseIds(initialSelected);
      setStep('REVIEW');
      return;
    }

    if (!activeProgrammeContext) {
      setApplyError('Import and confirm an official Curriculum programme before importing Schedule & Exams.');
      return;
    }

    const res = parseScheduleExamTable(rawText, {
      programCode: activeProgrammeContext.programCode,
      programName: activeProgrammeContext.programName,
    });
    setScheduleExamResult(res);

    const termId = res.term?.id;
    const existingTerm = termId ? await db.academicTerms.get(termId) : undefined;
    const [existingSchedules, existingExams] = termId
      ? await Promise.all([
          db.officialSchedules.where('termId').equals(termId).toArray(),
          db.officialExams.where('termId').equals(termId).toArray(),
        ])
      : [[], []];

    const diff = buildScheduleExamDiff(res, existingTerm, existingSchedules, existingExams);
    setScheduleExamDiff(diff);

    const initSchedules = new Set<string>();
    for (const s of diff.scheduleDiffs) {
      if (s.selectedByDefault) initSchedules.add(s.key);
    }
    const initExams = new Set<string>();
    for (const e of diff.examDiffs) {
      if (e.selectedByDefault) initExams.add(e.key);
    }

    setSelectedScheduleIds(initSchedules);
    setSelectedExamIds(initExams);
    setStep('REVIEW');
  };

  const activeErrors =
    importMode === 'curriculum'
      ? curriculumResult?.errors ?? []
      : scheduleExamResult?.errors ?? [];
  const activeWarnings =
    importMode === 'curriculum'
      ? curriculumResult?.warnings ?? []
      : scheduleExamResult?.warnings ?? [];

  const unresolvedConflictsCount = (() => {
    if (importMode === 'curriculum' && curriculumDiff) {
      let count = 0;
      if (
        curriculumDiff.programmeDiff?.status === 'CONFLICT' &&
        !conflictResolutions[curriculumDiff.programmeDiff.key]
      ) {
        count += 1;
      }
      for (const c of curriculumDiff.courseDiffs) {
        if (c.status === 'CONFLICT' && !conflictResolutions[c.key]) count += 1;
      }
      return count;
    }
    if (importMode === 'schedule_exams' && scheduleExamDiff) {
      let count = 0;
      if (
        scheduleExamDiff.termDiff?.status === 'CONFLICT' &&
        !conflictResolutions[scheduleExamDiff.termDiff.key]
      ) {
        count += 1;
      }
      for (const s of scheduleExamDiff.scheduleDiffs) {
        if (s.status === 'CONFLICT' && !conflictResolutions[s.key]) count += 1;
      }
      for (const e of scheduleExamDiff.examDiffs) {
        if (e.status === 'CONFLICT' && !conflictResolutions[e.key]) count += 1;
      }
      return count;
    }
    return 0;
  })();

  const canProceedToConfirm =
    activeErrors.length === 0 &&
    unresolvedConflictsCount === 0 &&
    (importMode === 'curriculum'
      ? Boolean(curriculumResult?.program && curriculumResult.courses.length > 0)
      : Boolean(scheduleExamResult?.term && scheduleExamResult.schedules.length > 0 && activeProgrammeContext));

  const handleConfirmImport = async () => {
    if (!canProceedToConfirm || isApplying) return;
    setIsApplying(true);
    setApplyError(null);

    try {
      if (importMode === 'curriculum' && curriculumResult) {
        const res = await upsertCurriculumImport(
          curriculumResult,
          selectedCourseIds,
          conflictResolutions
        );
        setReceipt({ kind: 'curriculum', data: res });
        setStep('RECEIPT');
      } else if (importMode === 'schedule_exams' && scheduleExamResult) {
        const res = await upsertScheduleExamImport(
          scheduleExamResult,
          selectedScheduleIds,
          selectedExamIds,
          conflictResolutions
        );
        setReceipt({ kind: 'schedule_exams', data: res });
        setStep('RECEIPT');
      }
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Failed to commit import transaction.');
    } finally {
      setIsApplying(false);
    }
  };

  const handleToggleItem = (
    setFn: React.Dispatch<React.SetStateAction<Set<string>>>,
    key: string,
    status: DiffStatus
  ) => {
    if (status === 'UNCHANGED') return;
    setFn((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleConflictDecision = (
    key: string,
    decision: ConflictResolution,
    targetSet?: React.Dispatch<React.SetStateAction<Set<string>>>
  ) => {
    setConflictResolutions((prev) => ({ ...prev, [key]: decision }));
    if (targetSet) {
      targetSet((prev) => {
        const next = new Set(prev);
        if (decision === 'ACCEPT_INCOMING') next.add(key);
        else next.delete(key);
        return next;
      });
    }
  };

  const openDeleteModal = async (type: 'curriculum' | 'term', id: string, label: string) => {
    setDeleteMessage(null);
    setDeleteConfirmInput('');
    if (type === 'curriculum') {
      const deps = await inspectCurriculumDeleteDependencies(id);
      setDeleteTarget({
        type,
        id,
        label,
        warning: `Deletes ${deps.courseCount} official curriculum courses (${deps.linkedTermCount} linked terms remain). Preserves ${deps.noteCount} notes, ${deps.taskCount} tasks, and ${deps.resourceCount} resources.`,
      });
    } else {
      const deps = await inspectScheduleExamDeleteDependencies(id);
      setDeleteTarget({
        type,
        id,
        label,
        warning: `Deletes ${deps.scheduleCount} official schedules and ${deps.examCount} official exams for this term. Preserves ${deps.noteCount} notes, ${deps.taskCount} tasks, and ${deps.resourceCount} resources.`,
      });
    }
  };

  const handleExecuteDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmInput !== 'DELETE' && deleteConfirmInput !== deleteTarget.label) {
      setDeleteMessage('Type DELETE or the exact source label to confirm.');
      return;
    }

    if (deleteTarget.type === 'curriculum') {
      const report = await deleteCurriculumSourceSafely(deleteTarget.id);
      setDeleteMessage(
        `Removed programme ${report.programCode} (${report.deletedCourses} courses deleted; ${report.preservedNotes} notes & ${report.preservedTasks} tasks preserved).`
      );
    } else {
      const report = await deleteScheduleExamTermSafely(deleteTarget.id);
      setDeleteMessage(
        `Removed term ${report.termId} (${report.deletedSchedules} schedules, ${report.deletedExams} exams deleted; ${report.preservedNotes} notes & ${report.preservedTasks} tasks preserved).`
      );
    }

    setDeleteTarget(null);
    setDeleteConfirmInput('');
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Import Center</h1>
          <p className="text-xs text-slate-400 mt-1">
            Official ASPX Data Synchronization & Transactional Verification
          </p>
        </div>

        <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1">
          <button
            onClick={() => handleModeSwitch('curriculum')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              importMode === 'curriculum'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Curriculum
          </button>
          <button
            onClick={() => handleModeSwitch('schedule_exams')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              importMode === 'schedule_exams'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Schedule & Exams
          </button>
        </div>
      </div>

      {/* Stepper Indicator */}
      <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
        {(['PASTE', 'REVIEW', 'CONFIRM', 'RECEIPT'] as ImportStep[]).map((s, i) => (
          <React.Fragment key={s}>
            <span
              className={`px-2.5 py-1 rounded-lg border ${
                step === s
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  : 'bg-slate-900/60 border-slate-800 text-slate-500'
              }`}
            >
              {i + 1}. {s}
            </span>
            {i < 3 && <span className="text-slate-600">→</span>}
          </React.Fragment>
        ))}
      </div>

      {step === 'PASTE' && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                Paste Raw ASPX Clipboard Text ({importMode === 'curriculum' ? 'Curriculum' : 'Schedule & Exams'})
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {importMode === 'curriculum'
                  ? 'Import an official Training Programme table before syncing Schedule & Exams.'
                  : activeProgrammeContext
                  ? `Active Programme Context: ${activeProgrammeContext.programCode} · ${activeProgrammeContext.programName}`
                  : 'Requires a confirmed imported Curriculum programme.'}
              </p>
            </div>
            <button
              onClick={handleLoadSample}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-sky-400 font-semibold transition-colors"
            >
              Load Official Sample Fixture
            </button>
          </div>

          {importMode === 'schedule_exams' && programmes.length === 0 && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4 text-xs text-amber-200">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Confirmed Curriculum Required</p>
                  <p className="text-amber-300/80 mt-0.5">
                    Import and confirm an official Curriculum programme first. Hard-coded programme fallbacks are disabled.
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleModeSwitch('curriculum')}
                className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold shrink-0"
              >
                Import Curriculum First
              </button>
            </div>
          )}

          {importMode === 'schedule_exams' && programmes.length > 0 && (
            <div className="flex items-center gap-3 text-xs">
              <label className="text-slate-400 font-medium">Confirmed Programme:</label>
              <select
                value={selectedContextProgramCode}
                onChange={(e) => setSelectedContextProgramCode(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-slate-200 font-mono text-xs"
              >
                {programmes.map((p) => (
                  <option key={p.programCode} value={p.programCode}>
                    {p.programCode} · {p.programName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste untouched ASPX portal table text here..."
            rows={10}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-sky-500"
          />

          {applyError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{applyError}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              onClick={handleParse}
              disabled={
                !rawText.trim() ||
                (importMode === 'schedule_exams' && !activeProgrammeContext)
              }
              className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-lg transition-colors flex items-center gap-2"
            >
              <span>Parse & Diff</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'REVIEW' && (
        <div className="space-y-4">
          {/* Errors & Warnings Banner */}
          {activeErrors.length > 0 && (
            <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/40 space-y-1.5 text-xs text-red-200">
              <div className="flex items-center gap-2 font-bold text-red-300">
                <XCircle className="w-4 h-4" />
                <span>Parser Errors ({activeErrors.length}) — Confirm Disabled</span>
              </div>
              <ul className="list-disc list-inside font-mono text-[11px] text-red-300">
                {activeErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {activeWarnings.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1.5 text-xs text-amber-200">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <AlertTriangle className="w-4 h-4" />
                <span>Parser Warnings ({activeWarnings.length})</span>
              </div>
              <ul className="list-disc list-inside font-mono text-[11px] text-amber-300">
                {activeWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {importMode === 'curriculum' && curriculumResult && curriculumDiff && (
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-5">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <span className="text-xs font-mono text-sky-400 font-bold">
                    {curriculumResult.program
                      ? `${curriculumResult.program.programCode} · ${curriculumResult.program.programName}`
                      : 'Programme Not Detected'}
                  </span>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    Curriculum Diff Preview
                  </h3>
                  <p className="text-xs text-slate-400">
                    Parser v{curriculumResult.parserVersion} · {curriculumResult.summary.visibleCourseCount} courses · {curriculumResult.summary.visibleCredits} visible credits
                  </p>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300">ADD {curriculumDiff.counts.add}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300">UPD {curriculumDiff.counts.update}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-400">UNCH {curriculumDiff.counts.unchanged}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300">CONF {curriculumDiff.counts.conflict}</span>
                </div>
              </div>

              {curriculumDiff.programmeDiff && (
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400">Programme Record: </span>
                    <span className="font-mono font-bold text-white">{curriculumDiff.programmeDiff.key}</span>
                    <span className="text-slate-400 ml-2">({curriculumDiff.programmeDiff.incoming.programName})</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-mono ${STATUS_BADGE[curriculumDiff.programmeDiff.status]}`}>
                    {curriculumDiff.programmeDiff.status}
                  </span>
                </div>
              )}

              <div className="max-h-80 overflow-y-auto border border-slate-800 rounded-xl divide-y divide-slate-800/70">
                {curriculumDiff.courseDiffs.map((item) => {
                  const checked = selectedCourseIds.has(item.key);
                  return (
                    <div key={item.key} className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-900/40">
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={item.status === 'UNCHANGED' || item.status === 'CONFLICT'}
                          onChange={() => handleToggleItem(setSelectedCourseIds, item.key, item.status)}
                          className="rounded border-slate-600 bg-slate-900"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sky-400">{item.key}</span>
                            <span className="text-slate-200 font-medium truncate">{item.courseName}</span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            HK{item.semester} · {item.credits} credits
                            {item.changes.length > 0 ? ` · ${item.changes.join(', ')}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.status === 'CONFLICT' && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleConflictDecision(item.key, 'ACCEPT_INCOMING', setSelectedCourseIds)}
                              className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                                conflictResolutions[item.key] === 'ACCEPT_INCOMING'
                                  ? 'bg-sky-600 text-white border-sky-500'
                                  : 'bg-slate-800 text-slate-300 border-slate-700'
                              }`}
                            >
                              Accept Incoming
                            </button>
                            <button
                              onClick={() => handleConflictDecision(item.key, 'KEEP_EXISTING', setSelectedCourseIds)}
                              className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                                conflictResolutions[item.key] === 'KEEP_EXISTING'
                                  ? 'bg-slate-700 text-white border-slate-500'
                                  : 'bg-slate-800 text-slate-300 border-slate-700'
                              }`}
                            >
                              Keep Existing
                            </button>
                          </div>
                        )}
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-mono ${STATUS_BADGE[item.status]}`}>
                          {item.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {importMode === 'schedule_exams' && scheduleExamResult && scheduleExamDiff && (
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-5">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <span className="text-xs font-mono text-sky-400 font-bold">
                    {scheduleExamResult.term?.label ?? 'Term Unresolved'}
                  </span>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    Schedule & Exams Diff Preview
                  </h3>
                  <p className="text-xs text-slate-400">
                    Parser v{scheduleExamResult.parserVersion} · {scheduleExamResult.summary.scheduleCount} schedules · {scheduleExamResult.summary.examRowCount} exams ({scheduleExamResult.summary.scheduledExamCount} dated, {scheduleExamResult.summary.unscheduledExamCount} unpublished)
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl text-right">
                    <p className="text-[10px] uppercase text-slate-400">Parsed Credits</p>
                    <p className="font-mono text-base font-bold text-white">
                      {scheduleExamResult.summary.totalCredits} Credits
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                    <span className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300">ADD {scheduleExamDiff.counts.add}</span>
                    <span className="px-2 py-1 rounded-lg bg-sky-500/20 text-sky-300">UPD {scheduleExamDiff.counts.update}</span>
                    <span className="px-2 py-1 rounded-lg bg-slate-800 text-slate-400">UNCH {scheduleExamDiff.counts.unchanged}</span>
                    <span className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300">CONF {scheduleExamDiff.counts.conflict}</span>
                  </div>
                </div>
              </div>

              {scheduleExamResult.detectedDropdownOptions.length > 0 && (
                <p className="text-[11px] text-slate-400">
                  Detected {scheduleExamResult.detectedDropdownOptions.length} portal dropdown option(s); only{' '}
                  <span className="font-mono text-sky-300">
                    {scheduleExamResult.eligibleDropdownOptions.map((o) => o.id).join(', ') || 'none'}
                  </span>{' '}
                  has imported rows and will be persisted.
                </p>
              )}

              {/* Schedules Diff Table */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Class Schedules ({scheduleExamDiff.scheduleDiffs.length})
                </h4>
                <div className="max-h-60 overflow-y-auto border border-slate-800 rounded-xl divide-y divide-slate-800/70">
                  {scheduleExamDiff.scheduleDiffs.map((item) => {
                    const checked = selectedScheduleIds.has(item.key);
                    return (
                      <div key={item.key} className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-900/40">
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={item.status === 'UNCHANGED' || item.status === 'CONFLICT'}
                            onChange={() => handleToggleItem(setSelectedScheduleIds, item.key, item.status)}
                            className="rounded border-slate-600 bg-slate-900"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-sky-400">{item.classSectionCode}</span>
                              <span className="text-slate-200 font-medium truncate">{item.className}</span>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">
                              {item.credits} credits · {item.incoming.lecturer} · {item.incoming.rawTimetable} · Weeks {item.incoming.rawWeeks}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.status === 'CONFLICT' && (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleConflictDecision(item.key, 'ACCEPT_INCOMING', setSelectedScheduleIds)}
                                className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                                  conflictResolutions[item.key] === 'ACCEPT_INCOMING'
                                    ? 'bg-sky-600 text-white border-sky-500'
                                    : 'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                Accept Incoming
                              </button>
                              <button
                                onClick={() => handleConflictDecision(item.key, 'KEEP_EXISTING', setSelectedScheduleIds)}
                                className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                                  conflictResolutions[item.key] === 'KEEP_EXISTING'
                                    ? 'bg-slate-700 text-white border-slate-500'
                                    : 'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                Keep Existing
                              </button>
                            </div>
                          )}
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-mono ${STATUS_BADGE[item.status]}`}>
                            {item.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Exams Diff Table */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Final Exams ({scheduleExamDiff.examDiffs.length})
                </h4>
                <div className="max-h-60 overflow-y-auto border border-slate-800 rounded-xl divide-y divide-slate-800/70">
                  {scheduleExamDiff.examDiffs.map((item) => {
                    const checked = selectedExamIds.has(item.key);
                    return (
                      <div key={item.key} className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-900/40">
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={item.status === 'UNCHANGED' || item.status === 'CONFLICT'}
                            onChange={() => handleToggleItem(setSelectedExamIds, item.key, item.status)}
                            className="rounded border-slate-600 bg-slate-900"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-indigo-400">{item.classSectionCode}</span>
                              <span className="text-slate-200 font-medium truncate">{item.className}</span>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {item.examDate
                                ? `${item.examDate} · ${item.incoming.examTime ?? '—'} · Room ${item.incoming.room ?? '—'}`
                                : 'Chưa công bố'}
                            </p>
                          </div>
                        </div>

                        <span className={`px-2 py-0.5 rounded border text-[10px] font-mono shrink-0 ${STATUS_BADGE[item.status]}`}>
                          {item.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-between">
            <button
              onClick={() => setStep('PASTE')}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
            >
              ← Back
            </button>
            <button
              onClick={() => setStep('CONFIRM')}
              disabled={!canProceedToConfirm}
              className="px-6 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg transition-colors flex items-center gap-2"
            >
              <span>Proceed to Confirmation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'CONFIRM' && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6 max-w-xl mx-auto">
          <div className="text-center space-y-2">
            <h3 className="text-xl font-bold text-white">Final Transaction Confirmation</h3>
            <p className="text-xs text-slate-400">
              No records have been written yet. Confirm to execute the atomic Dexie write.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs font-mono">
            {importMode === 'curriculum' && curriculumResult?.program && curriculumDiff && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400">Programme:</span>
                  <span className="text-sky-400">{curriculumResult.program.programCode} · {curriculumResult.program.programName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Selected to write:</span>
                  <span className="text-white">{selectedCourseIds.size} courses</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Unchanged (skipped):</span>
                  <span className="text-slate-400">{curriculumDiff.counts.unchanged}</span>
                </div>
              </>
            )}

            {importMode === 'schedule_exams' && scheduleExamResult?.term && scheduleExamDiff && (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400">Term:</span>
                  <span className="text-sky-400">{scheduleExamResult.term.label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Selected Schedules:</span>
                  <span className="text-white">{selectedScheduleIds.size} ({scheduleExamResult.summary.totalCredits} credits)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Selected Exams:</span>
                  <span className="text-white">{selectedExamIds.size}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Unchanged (skipped):</span>
                  <span className="text-slate-400">{scheduleExamDiff.counts.unchanged}</span>
                </div>
              </>
            )}
          </div>

          {applyError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {applyError}
            </div>
          )}

          <div className="flex justify-between pt-4 border-t border-slate-800">
            <button
              onClick={() => setStep('REVIEW')}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
            >
              ← Review Diff
            </button>
            <button
              onClick={handleConfirmImport}
              disabled={!canProceedToConfirm || isApplying}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg transition-colors flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isApplying ? 'Committing...' : 'Confirm & Commit'}</span>
            </button>
          </div>
        </div>
      )}

      {step === 'RECEIPT' && receipt && (
        <div className="glass-panel rounded-2xl p-6 border border-emerald-500/30 space-y-6 max-w-xl mx-auto text-xs">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Import Committed</h3>
            <p className="text-slate-400">Official records persisted via Dexie transaction.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2 font-mono">
            <div className="flex justify-between"><span className="text-slate-400">Batch ID:</span><span className="text-white">{receipt.data.batchId}</span></div>
            <div className="flex justify-between">
              <span className="text-slate-400">Source:</span>
              <span className="text-sky-400">
                {receipt.kind === 'curriculum' ? receipt.data.label : receipt.data.termLabel}
              </span>
            </div>
            {receipt.kind === 'curriculum' ? (
              <>
                <div className="flex justify-between"><span className="text-slate-400">Added:</span><span className="text-emerald-400">{receipt.data.added}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Updated:</span><span className="text-sky-400">{receipt.data.updated}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Unchanged (not rewritten):</span><span className="text-slate-300">{receipt.data.unchanged}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Visible Credits:</span><span className="text-white">{receipt.data.visibleCredits}</span></div>
              </>
            ) : (
              <>
                <div className="flex justify-between"><span className="text-slate-400">Schedules (Added / Upd / Unch):</span><span className="text-emerald-400">{receipt.data.schedulesAdded} / {receipt.data.schedulesUpdated} / {receipt.data.schedulesUnchanged}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Exams (Added / Upd / Unch):</span><span className="text-emerald-400">{receipt.data.examsAdded} / {receipt.data.examsUpdated} / {receipt.data.examsUnchanged}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Total Credits:</span><span className="text-white">{receipt.data.totalCredits}</span></div>
              </>
            )}
            <div className="flex justify-between"><span className="text-slate-400">Parser Version:</span><span className="text-slate-300">{receipt.data.parserVersion}</span></div>
          </div>

          <div className="flex justify-center gap-3">
            <button
              onClick={() => {
                setRawText('');
                setStep('PASTE');
              }}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition-colors"
            >
              New Import
            </button>
            {receipt.kind === 'curriculum' && (
              <button
                onClick={() => handleModeSwitch('schedule_exams')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors"
              >
                Import Schedule & Exams
              </button>
            )}
            {onNavigatePlanner && (
              <button
                onClick={onNavigatePlanner}
                className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold shadow-md transition-colors flex items-center gap-2"
              >
                <span>Open Planner</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Collapsed Import History & Saved Sources Management */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden">
        <button
          onClick={() => setShowHistory((v) => !v)}
          className="w-full px-6 py-4 flex items-center justify-between text-xs font-bold text-slate-200 hover:bg-slate-900/40 transition-colors"
        >
          <span className="flex items-center gap-2">
            <History className="w-4 h-4 text-sky-400" />
            <span>Saved Official Sources & Import History ({programmes.length} Programmes · {academicTerms.length} Terms · {importBatches.length} Batches)</span>
          </span>
          {showHistory ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        </button>

        {showHistory && (
          <div className="p-6 pt-2 border-t border-slate-800 space-y-5 text-xs">
            {deleteMessage && (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300">
                {deleteMessage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h4 className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Saved Programmes</h4>
                {programmes.length === 0 ? (
                  <p className="text-slate-500 italic">No official programmes persisted.</p>
                ) : (
                  programmes.map((p) => (
                    <div key={p.programCode} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between">
                      <div>
                        <p className="font-mono font-bold text-sky-400">{p.programCode} · {p.programName}</p>
                        <p className="text-[11px] text-slate-400">{p.requiredCredits} required credits · {p.totalSemesters} semesters</p>
                      </div>
                      <button
                        onClick={() => openDeleteModal('curriculum', p.programCode, `${p.programCode} · ${p.programName}`)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="Safe Delete Programme"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Saved Academic Terms</h4>
                {academicTerms.length === 0 ? (
                  <p className="text-slate-500 italic">No official academic terms persisted.</p>
                ) : (
                  academicTerms.map((t) => (
                    <div key={t.id} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between">
                      <div>
                        <p className="font-mono font-bold text-emerald-400">{t.label}</p>
                        <p className="text-[11px] text-slate-400">Programme: {t.programmeCode} · {t.programmeName}</p>
                      </div>
                      <button
                        onClick={() => openDeleteModal('term', t.id, t.label)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="Safe Delete Term"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Import Batches</h4>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {importBatches
                  .slice()
                  .reverse()
                  .map((b) => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-slate-200 font-medium truncate">{b.diffSummary}</p>
                        <p className="text-[10px] font-mono text-slate-500">{b.id} · {b.source} · {b.importedAt}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px] shrink-0">
                        {b.status}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-panel rounded-2xl border border-red-500/40 p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-red-400" />
              <span>Safe Delete: {deleteTarget.label}</span>
            </h3>
            <p className="text-slate-300 leading-relaxed">{deleteTarget.warning}</p>
            <div className="space-y-1.5">
              <label className="text-slate-400">Type <span className="font-mono text-white">DELETE</span> to confirm:</label>
              <input
                type="text"
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 font-mono"
              />
            </div>
            {deleteMessage && <p className="text-red-400">{deleteMessage}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold"
              >
                Delete Official Records
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
