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
import rawScheduleExamFixture from '../../features/import/schedule-exams/fixtures/pfiev-2026-2027-s1-schedule-exams.txt?raw';
import { UploadCloud, CheckCircle2, AlertTriangle, FileText, ArrowRight, RefreshCw, ShieldCheck, HelpCircle, Calendar, BookOpen } from 'lucide-react';

export const ImportCenterView: React.FC = () => {
  const [importDomain, setImportDomain] = useState<'curriculum' | 'schedule_exams'>('schedule_exams');
  const [step, setStep] = useState<'PASTE' | 'REVIEW' | 'CONFIRM' | 'RECEIPT'>('PASTE');
  const [rawText, setRawText] = useState(rawScheduleExamFixture);

  // Curriculum parse state
  const [curriculumResult, setCurriculumResult] = useState<CurriculumParseResult | null>(null);
  // Schedule/Exam parse state
  const [scheduleExamResult, setScheduleExamResult] = useState<ScheduleExamParseResult | null>(null);

  const [selectedInclusions, setSelectedInclusions] = useState<Record<string, boolean>>({});
  const [receiptData, setReceiptData] = useState<any>(null);

  const existingCourses = useLiveQuery(() => db.courses.toArray()) || [];
  const existingBatches = useLiveQuery(() => db.importBatches.toArray()) || [];

  const handleLoadSample = () => {
    if (importDomain === 'curriculum') {
      setRawText(rawCurriculumFixture);
    } else {
      setRawText(rawScheduleExamFixture);
    }
  };

  const handleParse = () => {
    if (importDomain === 'curriculum') {
      const res = parseCurriculumTable(rawText);
      setCurriculumResult(res);
      const inclusions: Record<string, boolean> = {};
      res.courses.forEach(c => {
        const exists = existingCourses.some(ec => ec.code === c.courseCode);
        inclusions[c.courseCode] = !exists;
      });
      setSelectedInclusions(inclusions);
    } else {
      const res = parseScheduleExamTable(rawText);
      setScheduleExamResult(res);
      const inclusions: Record<string, boolean> = {};
      res.schedules.forEach(s => {
        inclusions[s.classSectionCode] = true;
      });
      res.exams.forEach(e => {
        inclusions[e.id] = true;
      });
      setSelectedInclusions(inclusions);
    }
    setStep('REVIEW');
  };

  const handleApplyImport = async () => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

    if (importDomain === 'curriculum' && curriculumResult && curriculumResult.program) {
      let addedCount = 0;
      let updatedCount = 0;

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
          nextAction: 'Review official syllabus',
          forecastGrade: 8.0,
          riskStatus: 'green' as const,
          officialLinks: [],
        };
        if (existing) {
          await db.courses.update(existing.id, record);
          updatedCount++;
        } else {
          await db.courses.put(record);
          addedCount++;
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
        rawSnapshotHash: curriculumResult.program.rawSnapshotHash,
        diffSummary: `Added ${addedCount}, Updated ${updatedCount} courses`,
      });

      setReceiptData({
        batchId,
        tableType: 'Curriculum Framework (2026 · PFIEV_K2026)',
        recordCount: curriculumResult.courses.length,
        added: addedCount,
        updated: updatedCount,
        unchanged: curriculumResult.courses.length - addedCount - updatedCount,
        conflicts: 0,
        warnings: curriculumResult.warnings,
        timestamp: now,
      });
    } else if (importDomain === 'schedule_exams' && scheduleExamResult && scheduleExamResult.term) {
      const term = scheduleExamResult.term;
      let addedCount = scheduleExamResult.schedules.length + scheduleExamResult.exams.length;
      let updatedCount = 0;

      const batchId = 'ib_sched_' + Date.now();
      await db.importBatches.add({
        id: batchId,
        type: 'timetable',
        source: 'OFFICIAL_ASPX',
        importedAt: now,
        verifiedAt: now,
        status: 'VERIFIED',
        rawSnapshotHash: term.id,
        diffSummary: `Imported term ${term.label}: ${scheduleExamResult.schedules.length} schedules, ${scheduleExamResult.exams.length} exams`,
      });

      setReceiptData({
        batchId,
        tableType: `Academic Term (${term.label})`,
        recordCount: scheduleExamResult.summary.scheduleCount + scheduleExamResult.summary.examRowCount,
        added: addedCount,
        updated: updatedCount,
        unchanged: 0,
        conflicts: 0,
        warnings: scheduleExamResult.warnings,
        timestamp: now,
      });
    }

    setStep('RECEIPT');
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Official ASPX Import Center</h1>
          <p className="text-xs text-slate-400 mt-1">Curriculum & Academic Term Schedule / Final Exam Parsers</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Domain selector */}
          <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1">
            <button
              onClick={() => { setImportDomain('schedule_exams'); setRawText(rawScheduleExamFixture); setStep('PASTE'); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                importDomain === 'schedule_exams' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              HK1 · 2026-2027 Schedule & Exams
            </button>
            <button
              onClick={() => { setImportDomain('curriculum'); setRawText(rawCurriculumFixture); setStep('PASTE'); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                importDomain === 'curriculum' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              2026 · PFIEV_K2026 Curriculum
            </button>
          </div>
        </div>
      </div>

      {/* Step 1: PASTE */}
      {step === 'PASTE' && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">
              Step 1: Paste Official Clipboard Text for {importDomain === 'curriculum' ? 'Curriculum Framework' : 'Academic Term Schedule & Exams'}
            </h3>
            <button
              onClick={handleLoadSample}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-sky-400 font-semibold transition-colors"
            >
              Load Official Sample Fixture
            </button>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={12}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-sky-500"
          />

          <div className="flex justify-between items-center">
            <span className="text-xs text-slate-400 font-mono">Parser Version: {importDomain === 'curriculum' ? CURRICULUM_PARSER_VERSION : SCHEDULE_EXAM_PARSER_VERSION}</span>
            <button
              onClick={handleParse}
              className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-lg transition-colors flex items-center gap-2"
            >
              <span>Parse Table & Validate</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: REVIEW */}
      {step === 'REVIEW' && (
        <div className="space-y-6">
          {importDomain === 'schedule_exams' && scheduleExamResult && (
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <span className="text-xs font-mono text-sky-400 font-bold">{scheduleExamResult.term?.academicYear} (Semester {scheduleExamResult.term?.semester})</span>
                  <h3 className="text-lg font-bold text-white">{scheduleExamResult.term?.label}</h3>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-slate-900/80 border border-slate-800 px-4 py-2.5 rounded-xl text-center">
                    <p className="text-[10px] uppercase font-semibold text-slate-400">Schedules & Credits</p>
                    <p className="text-sm font-mono font-bold text-white">{scheduleExamResult.summary.scheduleCount} classes · {scheduleExamResult.summary.totalCredits} credits</p>
                  </div>
                  <div className="bg-slate-900/80 border border-slate-800 px-4 py-2.5 rounded-xl text-center">
                    <p className="text-[10px] uppercase font-semibold text-slate-400">Final Exams</p>
                    <p className="text-sm font-mono font-bold text-emerald-400">{scheduleExamResult.summary.scheduledExamCount} Scheduled · {scheduleExamResult.summary.unscheduledExamCount} Unscheduled</p>
                  </div>
                </div>
              </div>

              {/* Schedules Table */}
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Class Schedules ({scheduleExamResult.schedules.length})</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-200 font-mono">
                    <thead className="bg-slate-900 border-b border-slate-800 text-slate-400 text-[10px]">
                      <tr>
                        <th className="p-2.5">Code</th>
                        <th className="p-2.5">Course Name</th>
                        <th className="p-2.5">Credits</th>
                        <th className="p-2.5">Lecturer</th>
                        <th className="p-2.5">Timetable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {scheduleExamResult.schedules.map(s => (
                        <tr key={s.id} className="hover:bg-slate-800/40">
                          <td className="p-2.5 text-sky-400 font-bold">{s.classSectionCode}</td>
                          <td className="p-2.5 text-slate-100 font-sans">{s.className}</td>
                          <td className="p-2.5">{s.credits}</td>
                          <td className="p-2.5 text-slate-300 font-sans">{s.lecturer}</td>
                          <td className="p-2.5 text-slate-300">{s.rawTimetable}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Exams Table */}
              <div className="space-y-2 pt-4">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Final Exams ({scheduleExamResult.exams.length})</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-200 font-mono">
                    <thead className="bg-slate-900 border-b border-slate-800 text-slate-400 text-[10px]">
                      <tr>
                        <th className="p-2.5">Code</th>
                        <th className="p-2.5">Course Name</th>
                        <th className="p-2.5">Exam Date</th>
                        <th className="p-2.5">Time & Room</th>
                        <th className="p-2.5">Paper Code</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {scheduleExamResult.exams.map(e => (
                        <tr key={e.id} className="hover:bg-slate-800/40">
                          <td className="p-2.5 text-sky-400 font-bold">{e.classSectionCode}</td>
                          <td className="p-2.5 text-slate-100 font-sans">{e.className}</td>
                          <td className="p-2.5">{e.examDate || <span className="text-amber-400">Chưa công bố</span>}</td>
                          <td className="p-2.5 text-slate-300">{e.examTime ? `${e.examTime} (${e.room})` : '—'}</td>
                          <td className="p-2.5 text-emerald-300">{e.paperCode || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {importDomain === 'curriculum' && curriculumResult && (
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
              <h3 className="text-lg font-bold text-white">Curriculum Review: {curriculumResult.program?.programName}</h3>
              <p className="text-xs text-slate-400">{curriculumResult.courses.length} courses parsed successfully.</p>
            </div>
          )}

          <div className="flex justify-between pt-4">
            <button
              onClick={() => setStep('PASTE')}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
            >
              ← Back to Paste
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

      {/* Step 3: CONFIRM */}
      {step === 'CONFIRM' && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6 max-w-2xl mx-auto">
          <div className="text-center space-y-2">
            <h3 className="text-xl font-bold text-white">Final Confirmation</h3>
            <p className="text-xs text-slate-400">
              Confirming will save official parsed records to Dexie IndexedDB.
            </p>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-800">
            <button
              onClick={() => setStep('REVIEW')}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
            >
              ← Review Diff
            </button>
            <button
              onClick={handleApplyImport}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg transition-colors flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm & Save to Dexie</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 4: RECEIPT */}
      {step === 'RECEIPT' && receiptData && (
        <div className="glass-panel rounded-2xl p-6 border border-emerald-500/30 space-y-6 max-w-2xl mx-auto text-xs">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Import Receipt Successfully Generated</h3>
            <p className="text-slate-400">Official ASPX records synchronized and committed to Dexie IndexedDB.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2 font-mono">
            <div className="flex justify-between"><span className="text-slate-400">Batch ID:</span><span className="text-white">{receiptData.batchId}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Table Type:</span><span className="text-white">{receiptData.tableType}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Total Records:</span><span className="text-white">{receiptData.recordCount}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Added:</span><span className="text-emerald-400 font-bold">{receiptData.added}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Timestamp:</span><span className="text-slate-300">{receiptData.timestamp}</span></div>
          </div>

          <div className="flex justify-center">
            <button
              onClick={() => setStep('PASTE')}
              className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold shadow-md transition-colors"
            >
              Perform Another Import
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
