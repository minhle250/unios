/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { GraduationCap } from 'lucide-react';

export const GradesView: React.FC = () => {
  const programmes = useLiveQuery(() => db.programmes.toArray()) || [];
  const curriculumCourses = useLiveQuery(() => db.curriculumCourses.toArray()) || [];
  const academicTerms = useLiveQuery(() => db.academicTerms.toArray()) || [];
  const officialSchedules = useLiveQuery(() => db.officialSchedules.toArray()) || [];
  const settings = useLiveQuery(() => db.settings.get('user-settings'));

  const [selectedProgramCode, setSelectedProgramCode] = useState<string>('');
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [activeSemester, setActiveSemester] = useState<1 | 2 | 'ALL'>(() => {
    const saved = localStorage.getItem('unios_grades_semester');
    if (saved === '1' || saved === '2') return Number(saved) as 1 | 2;
    if (saved === 'ALL') return 'ALL';
    return 1; // Default to semester 1
  });

  useEffect(() => {
    localStorage.setItem('unios_grades_semester', String(activeSemester));
  }, [activeSemester]);

  useEffect(() => {
    if (programmes.length === 0) {
      setSelectedProgramCode('');
      return;
    }
    const preferred =
      settings?.selectedProgramCode &&
      programmes.some((p) => p.programCode === settings.selectedProgramCode)
        ? settings.selectedProgramCode
        : programmes[0].programCode;
    setSelectedProgramCode((prev) =>
      prev && programmes.some((p) => p.programCode === prev) ? prev : preferred
    );
  }, [programmes, settings?.selectedProgramCode]);

  const programmeTerms = useMemo(
    () => academicTerms.filter((t) => t.programmeCode === selectedProgramCode),
    [academicTerms, selectedProgramCode]
  );

  useEffect(() => {
    if (programmeTerms.length === 0) {
      setSelectedTermId('');
      return;
    }
    const preferred =
      settings?.selectedTermId &&
      programmeTerms.some((t) => t.id === settings.selectedTermId)
        ? settings.selectedTermId
        : programmeTerms[0].id;
    setSelectedTermId((prev) =>
      prev && programmeTerms.some((t) => t.id === prev) ? prev : preferred
    );
  }, [programmeTerms, settings?.selectedTermId]);

  const activeProgramme = programmes.find((p) => p.programCode === selectedProgramCode);
  const activeTerm = programmeTerms.find((t) => t.id === selectedTermId);

  const handleSelectProgramme = async (programCode: string) => {
    setSelectedProgramCode(programCode);
    const current = await db.settings.get('user-settings');
    if (current) {
      await db.settings.update('user-settings', { selectedProgramCode: programCode });
    }
  };

  const handleSelectTerm = async (termId: string) => {
    setSelectedTermId(termId);
    const term = programmeTerms.find((t) => t.id === termId);
    if (term && (term.semester === 1 || term.semester === 2)) {
      setActiveSemester(term.semester);
    }
    const current = await db.settings.get('user-settings');
    if (current) {
      await db.settings.update('user-settings', { selectedTermId: termId });
    }
  };

  const enrolledCourseCodesInTerm = useMemo(() => {
    if (!selectedTermId) return new Set<string>();
    return new Set(
      officialSchedules
        .filter((s) => s.termId === selectedTermId)
        .map((s) => s.courseCode)
    );
  }, [officialSchedules, selectedTermId]);

  // Scope strictly to selected Curriculum programme and activeSemester (never mix seeded CSE courses)
  const filteredCourses = useMemo(
    () =>
      curriculumCourses
        .filter((c) => c.programCode === selectedProgramCode)
        .filter((c) => activeSemester === 'ALL' || c.semester === activeSemester)
        .sort((a, b) => {
          if (a.sequence !== b.sequence) return a.sequence - b.sequence;
          return a.courseCode.localeCompare(b.courseCode);
        }),
    [curriculumCourses, selectedProgramCode, activeSemester]
  );

  const totalCredits = filteredCourses.reduce((acc, c) => acc + c.credits, 0);
  const gradedCourses = filteredCourses.filter(
    (c) => c.learnedGrade != null || c.transferredGrade != null
  );
  const gradedCredits = gradedCourses.reduce((acc, c) => acc + c.credits, 0);
  const weightedGradeSum = gradedCourses.reduce(
    (acc, c) => acc + (c.learnedGrade ?? c.transferredGrade ?? 0) * c.credits,
    0
  );
  const recordedAverage =
    gradedCredits > 0 ? (weightedGradeSum / gradedCredits).toFixed(2) : null;

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Official Grades & Semester Scope
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {activeProgramme
              ? `${activeProgramme.programCode} · ${activeProgramme.programName}${activeTerm ? ` · ${activeTerm.label}` : ''}`
              : 'Import an official Curriculum to inspect semester-scoped grades'}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {programmes.length > 0 && (
            <select
              aria-label="Curriculum Programme"
              value={selectedProgramCode}
              onChange={(e) => handleSelectProgramme(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-sky-300"
            >
              {programmes.map((p) => (
                <option key={p.programCode} value={p.programCode}>
                  {p.programCode} · {p.programName}
                </option>
              ))}
            </select>
          )}

          {programmeTerms.length > 0 && (
            <select
              aria-label="Academic Term"
              value={selectedTermId}
              onChange={(e) => handleSelectTerm(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-emerald-300"
            >
              {programmeTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          )}

          {/* Semester Selector */}
          <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-xl p-1">
            {[
              { label: 'HK1', val: 1 as const },
              { label: 'HK2', val: 2 as const },
              { label: 'All', val: 'ALL' as const },
            ].map((tab) => (
              <button
                key={String(tab.val)}
                onClick={() => setActiveSemester(tab.val)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeSemester === tab.val
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="glass-panel px-4 py-2 rounded-xl border border-emerald-500/30 flex items-center gap-3">
            <div>
              <p className="text-[10px] uppercase font-semibold text-emerald-400">
                Scope ({activeSemester === 'ALL' ? 'All Semesters' : `HK${activeSemester}`})
              </p>
              <p className="font-mono text-xl font-extrabold text-white">
                {recordedAverage ?? '—'}{' '}
                <span className="text-xs text-slate-400">
                  {recordedAverage ? '/ 10.0' : 'No grades yet'}
                </span>
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {filteredCourses.length} courses · {totalCredits} credits
              </p>
            </div>
          </div>
        </div>
      </div>

      {programmes.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 border border-slate-800 text-center space-y-2">
          <GraduationCap className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-base font-bold text-white">No Official Curriculum Imported</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Import and confirm your Curriculum table in Import Center to view semester-scoped courses and credits.
          </p>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-200">
              <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                <tr>
                  <th className="px-4 py-3">TT</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Sem</th>
                  <th className="px-4 py-3">Credits</th>
                  <th className="px-4 py-3">Term Enrollment</th>
                  <th className="px-4 py-3">Learned Grade</th>
                  <th className="px-4 py-3">Transferred</th>
                  <th className="px-4 py-3">Registration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredCourses.map((c) => {
                  const isEnrolled = enrolledCourseCodesInTerm.has(c.courseCode);
                  return (
                    <tr key={c.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-slate-400">{c.sequence}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono font-bold text-sky-400">{c.courseCode}</p>
                        <p className="text-slate-100 font-medium">{c.courseName}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-300">HK{c.semester}</td>
                      <td className="px-4 py-3.5 font-mono">{c.credits}</td>
                      <td className="px-4 py-3.5">
                        {selectedTermId ? (
                          isEnrolled ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
                              In {activeTerm?.label}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">—</span>
                          )
                        ) : (
                          <span className="text-[11px] text-slate-500">No term imported</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-300">
                        {c.learnedGrade != null ? c.learnedGrade : '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-300">
                        {c.transferredGrade != null ? c.transferredGrade : '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        {c.canRegister ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                            Được đăng ký
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">Unconfirmed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredCourses.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-slate-500">
                      No courses found for selected semester.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
