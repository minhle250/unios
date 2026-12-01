/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { parseCurriculumTable, CURRICULUM_PARSER_VERSION, type CurriculumParseResult, type CurriculumCourse } from '../../features/import/curriculum/curriculumTextParser';
import { UploadCloud, CheckCircle2, AlertTriangle, FileText, ArrowRight, RefreshCw, ShieldCheck, HelpCircle } from 'lucide-react';

const SAMPLE_CURRICULUM_TEXT = `Chương trình đào tạo:

Mã chương trìnhTên chương trình đào tạoSố học kỳTổng số tín chỉ yêu cầuSố tín chỉ bắt buộcSố tín chỉ tự chọnMã ngànhTên ngành

1233021

PFIEV_K2026

10

155

155

0

PFIEV

Chi tiết Khung chương trình & Tiến độ, kết quả học tậpTTHọc kỳKý hiệuMã HPTên học phầnSố tín chỉTự chọnHT ĐATQ ĐAĐiểm họcĐiểm chuyểnĐăng ký được?Quan hệ về trình tự học với các học phần khác:Ghi chúHọc phần cần học trước:Học song hành với học phần:Cần học phần tiên quyết:

1

1

1222250

Giải tích 1

5

Được

2

1

1222280

Tiếng Pháp 1

3

Được

3

1

1223640

Nhập môn ngành (PBL1)

2

Được

4

1

2090150

Triết học Mác - Lênin

3

Được

5

1

1223590

Hóa đại cương

2

Được

6

1

1223600

TN Hóa đại cương

1

Được

7

1

1223630

Nhập môn công nghệ số và ứng dụng trí tuệ nhân tạo

2

Được

8

1

1223610

Kỹ thuật lập trình

2

Được

9

1

1223620

TH kỹ thuật lập trình

1

Được

10

2

2090170

Lịch sử Đảng Cộng sản Việt Nam

2

Được

11

2

1222260

Giải tích 2

4

1222250- Giải tích 1

12

2

1222270

Đại số tuyến tính

3

Được

13

2

4130311

Anh văn A2.2

4

4130501- Anh văn A2.1

14

2

1222290

Tiếng Pháp 2

3

1222280- Tiếng Pháp 1

15

2

1222320

Vật lý 1

4

1222250- Giải tích 1

16

2

1223650

Vẽ kỹ thuật

2

Được`;

export const ImportCenterView: React.FC = () => {
  const [step, setStep] = useState<'PASTE' | 'REVIEW' | 'CONFIRM' | 'RECEIPT'>('PASTE');
  const [rawText, setRawText] = useState(SAMPLE_CURRICULUM_TEXT);
  const [parseResult, setParseResult] = useState<CurriculumParseResult | null>(null);
  const [selectedInclusions, setSelectedInclusions] = useState<Record<string, boolean>>({});
  const [displayMode, setDisplayMode] = useState<'semester' | 'flat'>('semester');
  const [densityMode, setDensityMode] = useState<'compact' | 'comfortable'>('comfortable');
  const [filterChangesOnly, setFilterChangesOnly] = useState(false);
  const [filterWarningsOnly, setFilterWarningsOnly] = useState(false);
  const [showMetadata, setShowMetadata] = useState(true);
  const [showEmptyCols, setShowEmptyCols] = useState(true);
  const [sortBy, setSortBy] = useState<'sequence' | 'semester' | 'code'>('sequence');
  const [receiptData, setReceiptData] = useState<any>(null);

  const existingCourses = useLiveQuery(() => db.courses.toArray()) || [];

  const handleParse = () => {
    const res = parseCurriculumTable(rawText);
    setParseResult(res);

    // Default inclusions: ADD and UPDATE checked by default, UNCHANGED unchecked, INVALID unchecked
    const inclusions: Record<string, boolean> = {};
    res.courses.forEach(c => {
      const exists = existingCourses.some(ec => ec.code === c.courseCode);
      inclusions[c.courseCode] = !exists; // ADD checked by default
    });
    setSelectedInclusions(inclusions);
    setStep('REVIEW');
  };

  const handleApplyImport = async () => {
    if (!parseResult || !parseResult.program) return;

    let addedCount = 0;
    let updatedCount = 0;
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

    for (const c of parseResult.courses) {
      if (!selectedInclusions[c.courseCode]) continue;

      const existing = existingCourses.find(ec => ec.code === c.courseCode);
      const courseRecord = {
        id: c.courseCode,
        code: c.courseCode,
        title: c.courseName,
        credits: c.credits,
        unitId: `sem_${c.semester}`,
        semester: c.semester,
        sequence: c.sequence,
        state: 'LMS-linked' as const,
        syllabus: `Imported from ASPX Official Program ${parseResult.program.programCode}`,
        verifiedResources: [],
        assignments: [],
        lessons: [],
        practice: [],
        mistakeLog: [],
        gradeFormula: { processWeight: 0.3, midtermWeight: 0.3, finalWeight: 0.4, processScore: 8.0, midtermScore: 8.0, targetGrade: 8.5, safetyFloor: 6.5 },
        nextAction: 'Review official syllabus and schedule',
        forecastGrade: 8.0,
        riskStatus: 'green' as const,
        officialLinks: [],
      };

      if (existing) {
        await db.courses.update(existing.id, courseRecord);
        updatedCount++;
      } else {
        await db.courses.put(courseRecord);
        addedCount++;
      }
    }

    const batchId = 'ib_' + Date.now();
    await db.importBatches.add({
      id: batchId,
      type: 'curriculum',
      source: 'OFFICIAL_ASPX',
      importedAt: now,
      verifiedAt: now,
      status: 'VERIFIED',
      rawSnapshotHash: parseResult.program.rawSnapshotHash,
      diffSummary: `Added ${addedCount}, Updated ${updatedCount} courses from curriculum program ${parseResult.program.programCode}`,
    });

    setReceiptData({
      batchId,
      tableType: 'Curriculum Framework',
      recordCount: parseResult.courses.length,
      added: addedCount,
      updated: updatedCount,
      unchanged: parseResult.courses.length - addedCount - updatedCount,
      conflicts: 0,
      warnings: parseResult.warnings,
      timestamp: now,
    });
    setStep('RECEIPT');
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Official Curriculum Import Center</h1>
          <p className="text-xs text-slate-400 mt-1">Parser Version {CURRICULUM_PARSER_VERSION} · Authoritative ASPX Table Parser</p>
        </div>
        <div className="flex items-center gap-2">
          {['PASTE', 'REVIEW', 'CONFIRM', 'RECEIPT'].map((s, idx) => (
            <span
              key={s}
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                step === s ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40' : 'bg-slate-800 text-slate-500'
              }`}
            >
              {idx + 1}. {s}
            </span>
          ))}
        </div>
      </div>

      {/* Step 1: PASTE */}
      {step === 'PASTE' && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">Step 1: Paste Official ASPX Curriculum Clipboard Text</h3>
            <button
              onClick={() => setRawText(SAMPLE_CURRICULUM_TEXT)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-sky-400 font-semibold transition-colors"
            >
              Load Sample Fixture
            </button>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={12}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-sky-500"
          />

          <div className="flex justify-end">
            <button
              onClick={handleParse}
              className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-lg transition-colors flex items-center gap-2"
            >
              <span>Parse Curriculum Table</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: REVIEW */}
      {step === 'REVIEW' && parseResult && (
        <div className="space-y-6">
          {/* Programme Summary & Progress */}
          <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <span className="text-xs font-mono text-sky-400 font-bold">{parseResult.program?.programCode}</span>
                <h3 className="text-lg font-bold text-white">{parseResult.program?.programName}</h3>
                <p className="text-xs text-slate-400 mt-0.5">Major: {parseResult.program?.majorCode} · Semesters: {parseResult.program?.totalSemesters}</p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 px-4 py-3 rounded-xl">
                <p className="text-[10px] uppercase font-semibold text-slate-400">Programme Credit Progress</p>
                <p className="text-lg font-mono font-bold text-white">
                  {parseResult.summary.visibleCredits} / {parseResult.program?.requiredCredits} <span className="text-xs text-amber-400 font-normal">({parseResult.summary.isComplete ? 'Complete' : 'Incomplete'})</span>
                </p>
              </div>
            </div>

            {parseResult.warnings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5 text-xs text-amber-300">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Parser Warnings ({parseResult.warnings.length})</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-slate-300 font-mono text-[11px]">
                  {parseResult.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Limitation Notice for UNCLASSIFIED relations */}
            <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-start gap-3 text-xs text-sky-300">
              <HelpCircle className="w-4 h-4 shrink-0 text-sky-400 mt-0.5" />
              <div>
                <span className="font-semibold">Clipboard Limitation Notice:</span> Clipboard text không giữ vị trí các ô trống. Cần HTML table để phân loại chính xác học phần học trước, song hành hoặc tiên quyết.
              </div>
            </div>
          </div>

          {/* Course Table & Diff Review */}
          <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <h3 className="text-sm font-bold text-slate-100">Parsed Courses & Diff Status ({parseResult.courses.length})</h3>
              <div className="flex items-center gap-3 text-xs text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filterChangesOnly}
                    onChange={(e) => setFilterChangesOnly(e.target.checked)}
                    className="rounded border-slate-700 text-sky-500"
                  />
                  <span>Changes only</span>
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-200">
                <thead className="bg-slate-900 border-b border-slate-800 text-slate-400 uppercase text-[10px] font-semibold">
                  <tr>
                    <th className="p-3">Include</th>
                    <th className="p-3">Sem</th>
                    <th className="p-3">Code</th>
                    <th className="p-3">Course Name</th>
                    <th className="p-3">Credits</th>
                    <th className="p-3">Status Diff</th>
                    <th className="p-3">Relations</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {parseResult.courses.map(c => {
                    const existing = existingCourses.find(ec => ec.code === c.courseCode);
                    const status = existing ? 'UPDATE' : 'ADD';
                    const isChecked = selectedInclusions[c.courseCode] ?? true;

                    return (
                      <tr key={c.id} className="hover:bg-slate-800/40">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => setSelectedInclusions({ ...selectedInclusions, [c.courseCode]: e.target.checked })}
                            className="rounded border-slate-700 text-sky-500 cursor-pointer"
                          />
                        </td>
                        <td className="p-3">{c.semester}</td>
                        <td className="p-3 text-sky-400 font-bold">{c.courseCode}</td>
                        <td className="p-3 text-slate-100 font-sans">{c.courseName}</td>
                        <td className="p-3">{c.credits}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${existing ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                            {status}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] text-slate-400 font-sans">
                          {c.unclassifiedRelations.length > 0 ? c.unclassifiedRelations.map(r => r.courseName).join(', ') : 'None'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-800">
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
        </div>
      )}

      {/* Step 3: CONFIRM */}
      {step === 'CONFIRM' && parseResult && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6 max-w-2xl mx-auto">
          <div className="text-center space-y-2">
            <h3 className="text-xl font-bold text-white">Final Confirmation</h3>
            <p className="text-xs text-slate-400">
              You are about to write parsed official curriculum data into Dexie IndexedDB. No data has been modified until now.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Program Code:</span>
              <span className="font-mono text-sky-400 font-bold">{parseResult.program?.programCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Total Courses Selected:</span>
              <span className="font-mono text-white font-bold">{Object.values(selectedInclusions).filter(Boolean).length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Source:</span>
              <span className="font-mono text-emerald-400">OFFICIAL_ASPX</span>
            </div>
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
            <p className="text-slate-400">Official ASPX curriculum synchronized and committed to Dexie IndexedDB.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2 font-mono">
            <div className="flex justify-between"><span className="text-slate-400">Batch ID:</span><span className="text-white">{receiptData.batchId}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Table Type:</span><span className="text-white">{receiptData.tableType}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Total Records:</span><span className="text-white">{receiptData.recordCount}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Added:</span><span className="text-emerald-400 font-bold">{receiptData.added}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Updated:</span><span className="text-amber-400 font-bold">{receiptData.updated}</span></div>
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
