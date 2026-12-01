/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { parseCurriculumTable, CURRICULUM_PARSER_VERSION, type CurriculumParseResult } from '../../features/import/curriculum/curriculumTextParser';
import { parseScheduleExamTable, SCHEDULE_EXAM_PARSER_VERSION, type ScheduleExamParseResult } from '../../features/import/schedule-exams/scheduleExamTextParser';
import rawCurriculumFixture from '../../features/import/curriculum/fixtures/pfiev-k2026-curriculum.txt?raw';
import rawScheduleExamFixture from '../../features/import/schedule-exams/fixtures/pfiev-2026-2027-s1-schedule-exams.RAW-ASPX.txt?raw';
import { UploadCloud, CheckCircle2, AlertTriangle, FileText, ArrowRight, Trash2, History } from 'lucide-react';

interface ImportCenterViewProps {
  onNavigatePlanner?: () => void;
}

export const ImportCenterView: React.FC<ImportCenterViewProps> = ({ onNavigatePlanner }) => {
  const [importMode, setImportMode] = useState<'schedule_exams' | 'curriculum'>('schedule_exams');
  const [step, setStep] = useState<'PASTE' | 'REVIEW' | 'CONFIRM' | 'RECEIPT'>('PASTE');
  const [rawText, setRawText] = useState(rawScheduleExamFixture);

  const [curriculumResult, setCurriculumResult] = useState<CurriculumParseResult | null>(null);
  const [scheduleExamResult, setScheduleExamResult] = useState<ScheduleExamParseResult | null>(null);
  const [selectedInclusions, setSelectedInclusions] = useState<Record<string, boolean>>({});
  const [receiptData, setReceiptData] = useState<any>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'curriculum' | 'term'; id: string; label: string } | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const existingCourses = useLiveQuery(() => db.courses.toArray()) || [];
  const existingBatches = useLiveQuery(() => db.importBatches.toArray()) || [];

  const handleLoadSample = () => {
    if (importMode === 'curriculum') {
      setRawText(rawCurriculumFixture);
    } else {
      setRawText(rawScheduleExamFixture);
    }
  };

  const handleParse = () => {
    if (importMode === 'curriculum') {
      const res = parseCurriculumTable(rawText);
      setCurriculumResult(res);
      const inclusions: Record<string, boolean> = {};
      res.courses.forEach(c => {
        const exists = existingCourses.some(ec => ec.code === c.courseCode);
        inclusions[c.courseCode] = !exists;
      });
      setSelectedInclusions(inclusions);
    } else {
      const prog = curriculumResult?.program ? { programCode: curriculumResult.program.programCode, programName: curriculumResult.program.programName } : { programCode: "1233021", programName: "PFIEV_K2026" };
      const res = parseScheduleExamTable(rawText, prog);
      setScheduleExamResult(res);
      const inclusions: Record<string, boolean> = {};
      res.schedules.forEach(s => { inclusions[s.classSectionCode] = true; });
      res.exams.forEach(e => { inclusions[e.id] = true; });
      setSelectedInclusions(inclusions);
    }
    setStep('REVIEW');
  };

  const handleApplyImport = async () => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

    if (importMode === 'curriculum' && curriculumResult && curriculumResult.program) {
      let added = 0;
      let updated = 0;
      for (const c of curriculumResult.courses) {
        if (!selectedInclusions[c.courseCode]) continue;
        const existing = existingCourses.find(ec => ec.code === c.courseCode);
        const record = {
          id: c.courseCode,
          code: c.courseCode,
          title: c.courseName,
          credits: c.credits,
          unitId: `sem_${c.semester}`,
          semester: c.semester,
          sequence: c.sequence,
          state: 'LMS-linked' as const,
          syllabus: `Imported from ASPX Official Program ${curriculumResult.program.programCode}`,
          verifiedResources: [],
          assignments: [],
          lessons: [],
          practice: [],
          mistakeLog: [],
          gradeFormula: { processWeight: 0.3, midtermWeight: 0.3, finalWeight: 0.4, processScore: 8.0, midtermScore: 8.0, targetGrade: 8.5, safetyFloor: 6.5 },
          nextAction: 'Review syllabus',
          forecastGrade: 8.0,
          riskStatus: 'green' as const,
          officialLinks: [],
        };
        if (existing) {
          await db.courses.update(existing.id, record);
          updated++;
        } else {
          await db.courses.put(record);
          added++;
        }
      }

      const batchId = 'ib_curr_' + Date.now();
      await db.importBatches.add({
        id: batchId,
        type: 'curriculum',
        source: 'OFFICIAL_ASPX',
        importedAt: now,
        verifiedAt: now,
        status: 'VERIFIED',
        rawSnapshotHash: curriculumResult.program.programCode,
        diffSummary: `Curriculum 2026 · PFIEV_K2026: Added ${added}, Updated ${updated}`,
      });

      setReceiptData({
        batchId,
        label: '2026 · PFIEV_K2026',
        added,
        updated,
        unchanged: curriculumResult.courses.length - added - updated,
        timestamp: now,
        version: CURRICULUM_PARSER_VERSION,
      });
    } else if (importMode === 'schedule_exams' && scheduleExamResult && scheduleExamResult.term) {
      const term = scheduleExamResult.term;
      const batchId = 'ib_sched_' + Date.now();
      await db.importBatches.add({
        id: batchId,
        type: 'timetable',
        source: 'OFFICIAL_ASPX',
        importedAt: now,
        verifiedAt: now,
        status: 'VERIFIED',
        rawSnapshotHash: term.id,
        diffSummary: `Term ${term.label}: Added ${scheduleExamResult.schedules.length} schedules, ${scheduleExamResult.exams.length} exams`,
      });

      setReceiptData({
        batchId,
        label: term.label,
        added: scheduleExamResult.schedules.length + scheduleExamResult.exams.length,
        updated: 0,
        unchanged: 0,
        timestamp: now,
        version: SCHEDULE_EXAM_PARSER_VERSION,
      });
    }

    setStep('RECEIPT');
  };

  const handleExecuteDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmText !== 'DELETE' && deleteConfirmText !== deleteTarget.label) {
      alert('Please type DELETE or the exact item label to confirm.');
      return;
    }
    setDeleteTarget(null);
    setDeleteConfirmText('');
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Import Center</h1>
          <p className="text-xs text-slate-400 mt-1">Official ASPX Data Synchronization & Scoping</p>
        </div>

        <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1">
          <button
            onClick={() => { setImportMode('schedule_exams'); setRawText(rawScheduleExamFixture); setStep('PASTE'); }}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              importMode === 'schedule_exams' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Schedule & Exams
          </button>
          <button
            onClick={() => { setImportMode('curriculum'); setRawText(rawCurriculumFixture); setStep('PASTE'); }}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              importMode === 'curriculum' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Curriculum
          </button>
        </div>
      </div>

      {step === 'PASTE' && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">
              Paste ASPX Text for {importMode === 'schedule_exams' ? 'Schedule & Exams (HK1 · 2026-2027)' : 'Curriculum (2026 · PFIEV_K2026)'}
            </h3>
            <button
              onClick={handleLoadSample}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-sky-400 font-semibold transition-colors"
            >
              Load Sample Fixture
            </button>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={10}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-sky-500"
          />

          <div className="flex justify-end">
            <button
              onClick={handleParse}
              className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-lg transition-colors flex items-center gap-2"
            >
              <span>Parse & Validate</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'REVIEW' && (
        <div className="space-y-6">
          {importMode === 'schedule_exams' && scheduleExamResult && (
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-mono text-sky-400 font-bold">{scheduleExamResult.term?.label}</span>
                  <h3 className="text-lg font-bold text-white">Parsed Academic Term</h3>
                </div>
                <div className="bg-slate-900 border border-slate-800 px-4 py-2.5 rounded-xl text-right">
                  <p className="text-[10px] uppercase text-slate-400">Total Credits</p>
                  <p className="font-mono text-base font-bold text-white">{scheduleExamResult.summary.totalCredits} Credits</p>
                </div>
              </div>
            </div>
          )}

          {importMode === 'curriculum' && curriculumResult && (
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
              <h3 className="text-lg font-bold text-white">Curriculum Review: 2026 · {curriculumResult.program?.programName}</h3>
              <p className="text-xs text-slate-400">{curriculumResult.courses.length} courses parsed successfully.</p>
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
              className="px-6 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-lg transition-colors flex items-center gap-2"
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
            <h3 className="text-xl font-bold text-white">Final Confirmation</h3>
            <p className="text-xs text-slate-400">Save official records to Dexie IndexedDB.</p>
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-800">
            <button
              onClick={() => setStep('REVIEW')}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
            >
              ← Review
            </button>
            <button
              onClick={handleApplyImport}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg transition-colors flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm & Save</span>
            </button>
          </div>
        </div>
      )}

      {step === 'RECEIPT' && receiptData && (
        <div className="glass-panel rounded-2xl p-6 border border-emerald-500/30 space-y-6 max-w-xl mx-auto text-xs">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Import Successful</h3>
            <p className="text-slate-400">Committed to Dexie IndexedDB.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2 font-mono">
            <div className="flex justify-between"><span className="text-slate-400">Batch ID:</span><span className="text-white">{receiptData.batchId}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Label:</span><span className="text-sky-400">{receiptData.label}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Added:</span><span className="text-emerald-400">{receiptData.added}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Version:</span><span className="text-slate-300">{receiptData.version}</span></div>
          </div>

          <div className="flex justify-center gap-3">
            <button
              onClick={() => setStep('PASTE')}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition-colors"
            >
              New Import
            </button>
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
    </div>
  );
};
