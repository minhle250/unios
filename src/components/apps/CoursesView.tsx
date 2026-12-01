/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import {
  BookOpen,
  Calendar,
  FileCheck2,
  GitBranch,
  Sparkles,
  User,
  MapPin,
} from 'lucide-react';

interface CoursesViewProps {
  onOpenInteractionLab: (courseId: string) => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({ onOpenInteractionLab }) => {
  const programmes = useLiveQuery(() => db.programmes.toArray()) || [];
  const curriculumCourses = useLiveQuery(() => db.curriculumCourses.toArray()) || [];
  const academicTerms = useLiveQuery(() => db.academicTerms.toArray()) || [];
  const officialSchedules = useLiveQuery(() => db.officialSchedules.toArray()) || [];
  const officialExams = useLiveQuery(() => db.officialExams.toArray()) || [];
  const settings = useLiveQuery(() => db.settings.get('user-settings'));

  const [selectedProgramCode, setSelectedProgramCode] = useState<string>('');
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [semesterFilter, setSemesterFilter] = useState<number | 'ALL'>('ALL');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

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

  const availableSemesters = useMemo(() => {
    const sems = new Set(
      curriculumCourses
        .filter((c) => c.programCode === selectedProgramCode)
        .map((c) => c.semester)
    );
    return [...sems].sort((a, b) => a - b);
  }, [curriculumCourses, selectedProgramCode]);

  const scopedCourses = useMemo(
    () =>
      curriculumCourses
        .filter((c) => c.programCode === selectedProgramCode)
        .filter((c) => semesterFilter === 'ALL' || c.semester === semesterFilter)
        .sort((a, b) => a.sequence - b.sequence || a.courseCode.localeCompare(b.courseCode)),
    [curriculumCourses, selectedProgramCode, semesterFilter]
  );

  const selectedCourse =
    scopedCourses.find((c) => c.id === selectedCourseId) || scopedCourses[0];

  const matchingSchedules = useMemo(
    () =>
      selectedCourse && selectedTermId
        ? officialSchedules.filter(
            (s) => s.termId === selectedTermId && s.courseCode === selectedCourse.courseCode
          )
        : [],
    [officialSchedules, selectedCourse, selectedTermId]
  );

  const matchingExams = useMemo(
    () =>
      selectedCourse && selectedTermId
        ? officialExams.filter(
            (e) => e.termId === selectedTermId && e.courseCode === selectedCourse.courseCode
          )
        : [],
    [officialExams, selectedCourse, selectedTermId]
  );

  const handleSelectProgramme = async (programCode: string) => {
    setSelectedProgramCode(programCode);
    setSelectedCourseId(null);
    const current = await db.settings.get('user-settings');
    if (current) {
      await db.settings.update('user-settings', { selectedProgramCode: programCode });
    }
  };

  const handleSelectTerm = async (termId: string) => {
    setSelectedTermId(termId);
    const current = await db.settings.get('user-settings');
    if (current) {
      await db.settings.update('user-settings', { selectedTermId: termId });
    }
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Official Curriculum Courses & Workspaces
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {activeProgramme
              ? `${activeProgramme.programCode} · ${activeProgramme.programName} (${scopedCourses.length} visible courses)`
              : 'Import an official Curriculum to browse your programme courses'}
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

          {availableSemesters.length > 0 && (
            <select
              aria-label="Semester Filter"
              value={String(semesterFilter)}
              onChange={(e) =>
                setSemesterFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200"
            >
              <option value="ALL">All Semesters</option>
              {availableSemesters.map((s) => (
                <option key={s} value={s}>
                  HK{s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {programmes.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 border border-slate-800 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-base font-bold text-white">No Official Curriculum Imported</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Open Import Center to parse and confirm your official Curriculum table.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Course Sidebar List */}
          <div className="space-y-2.5 max-h-[70vh] overflow-y-auto pr-1">
            {scopedCourses.map((c) => {
              const isSelected = selectedCourse?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCourseId(c.id)}
                  className={`p-4 rounded-2xl cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-sky-500/10 border-sky-500/50 shadow-lg shadow-sky-500/10'
                      : 'glass-panel border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-sky-400">
                      {c.courseCode}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-slate-800 text-slate-300">
                      HK{c.semester} · TT {c.sequence}
                    </span>
                  </div>
                  <h3 className="font-semibold text-slate-100 text-sm mt-1.5">
                    {c.courseName}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-slate-400 mt-3 pt-2 border-t border-slate-800/60">
                    <span>{c.credits} Credits · {c.status ?? c.source}</span>
                    <span className="text-sky-300 font-medium">Inspect →</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Course Detail Workspace */}
          {selectedCourse ? (
            <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 flex-wrap gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sky-400 text-sm">
                      {selectedCourse.courseCode}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                      HK{selectedCourse.semester} · {selectedCourse.credits} Credits
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono">
                      {selectedCourse.source}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white mt-1">
                    {selectedCourse.courseName}
                  </h2>
                </div>
                <button
                  onClick={() => onOpenInteractionLab(selectedCourse.courseCode)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white text-xs font-semibold shadow-md shadow-sky-500/20 transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Practice Workspace</span>
                </button>
              </div>

              {/* Official Term Schedule Link */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  <span>Official Class Sections in Selected Term</span>
                </h4>
                {matchingSchedules.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    No class section imported for this course in the selected term.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {matchingSchedules.map((s) => (
                      <div
                        key={s.id}
                        className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-sky-300">
                            {s.classSectionCode}
                          </span>
                          <span className="font-mono text-slate-400">
                            Weeks: {s.rawWeeks}
                          </span>
                        </div>
                        <p className="text-slate-200 flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-indigo-400" />
                          <span>{s.lecturer}</span>
                        </p>
                        <p className="text-slate-300 font-mono flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{s.rawTimetable}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Official Final Exams Link */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4" />
                  <span>Final Exam Status</span>
                </h4>
                {matchingExams.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">
                    No exam record imported for this course in the selected term.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {matchingExams.map((ex) => (
                      <div
                        key={ex.id}
                        className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60 text-xs flex items-center justify-between"
                      >
                        <span className="font-mono text-slate-300">{ex.classSectionCode}</span>
                        <span className="font-mono text-emerald-300">
                          {ex.examDate
                            ? `${ex.examDate} · ${ex.examTime ?? '—'} · Room ${ex.room ?? '—'}`
                            : 'Chưa công bố'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Dependency Relations */}
              <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60 space-y-2">
                <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <GitBranch className="w-4 h-4" />
                  <span>Recorded Curriculum Relations ({selectedCourse.unclassifiedRelations.length})</span>
                </h4>
                {selectedCourse.unclassifiedRelations.length === 0 ? (
                  <p className="text-xs text-slate-500">No dependency relations recorded in clipboard text.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-300">
                    {selectedCourse.unclassifiedRelations.map((rel, idx) => (
                      <li key={idx} className="font-mono">
                        {rel.courseCode} — {rel.courseName} ({rel.type})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
