/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { groupScheduledExamsByDate } from '../../features/import/schedule-exams/scheduleExamTextParser';
import {
  Calendar,
  TrendingUp,
  Clock,
  BookOpen,
  ArrowRight,
  ShieldAlert,
  FileCheck2,
} from 'lucide-react';

interface HomeViewProps {
  onNavigate: (app: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onNavigate }) => {
  const programmes = useLiveQuery(() => db.programmes.toArray()) || [];
  const curriculumCourses = useLiveQuery(() => db.curriculumCourses.toArray()) || [];
  const academicTerms = useLiveQuery(() => db.academicTerms.toArray()) || [];
  const officialSchedules = useLiveQuery(() => db.officialSchedules.toArray()) || [];
  const officialExams = useLiveQuery(() => db.officialExams.toArray()) || [];
  const importBatches = useLiveQuery(() => db.importBatches.toArray()) || [];
  const tasks = useLiveQuery(() => db.tasks.toArray()) || [];
  const settings = useLiveQuery(() => db.settings.get('user-settings'));

  const activeProgramme =
    programmes.find((p) => p.programCode === settings?.selectedProgramCode) || programmes[0];
  const activeTerm =
    academicTerms.find((t) => t.id === settings?.selectedTermId) || academicTerms[0];

  const scopedCurriculumCourses = useMemo(
    () =>
      activeProgramme
        ? curriculumCourses.filter((c) => c.programCode === activeProgramme.programCode)
        : [],
    [curriculumCourses, activeProgramme]
  );

  const termSchedules = useMemo(
    () =>
      activeTerm
        ? officialSchedules
            .filter((s) => s.termId === activeTerm.id)
            .sort((a, b) => a.sequence - b.sequence)
        : [],
    [officialSchedules, activeTerm]
  );

  const termExams = useMemo(
    () =>
      activeTerm
        ? officialExams
            .filter((e) => e.termId === activeTerm.id)
            .sort((a, b) => a.sequence - b.sequence)
        : [],
    [officialExams, activeTerm]
  );

  const scheduledExamGroups = useMemo(
    () => groupScheduledExamsByDate(termExams),
    [termExams]
  );
  const upcomingDatedExams = useMemo(
    () => scheduledExamGroups.flatMap((g) => g.exams),
    [scheduledExamGroups]
  );
  const unscheduledExamCount = termExams.filter((e) => !e.examDate).length;

  const termTotalCredits = termSchedules.reduce((sum, s) => sum + s.credits, 0);
  const curriculumVisibleCredits = scopedCurriculumCourses.reduce((sum, c) => sum + c.credits, 0);

  const pendingTasks = tasks.filter((t) => !t.completed);
  const nextTask = pendingTasks[0];
  const latestBatch = importBatches.at(-1);

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      {/* Top Answer Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Next Action & Task */}
        <div className="glass-panel rounded-2xl p-5 border border-sky-500/30 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-sky-400 uppercase tracking-wider">
              <span>Next Immediate Action</span>
              <Clock className="w-4 h-4" />
            </div>
            <p className="text-base font-bold text-slate-100 mt-2">
              {nextTask ? nextTask.title : 'No pending tasks'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {nextTask ? `Course: ${nextTask.courseId} · Due ${nextTask.dueDate}` : 'All local tasks complete'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('planner')}
            className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors"
          >
            <span>Open Planner</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2. Official Curriculum & Verification Status */}
        <div className="glass-panel rounded-2xl p-5 border border-amber-500/30 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <span>Official Curriculum Status</span>
              <ShieldAlert className="w-4 h-4" />
            </div>
            {activeProgramme ? (
              <div className="mt-2">
                <p className="text-base font-bold text-slate-100">
                  {activeProgramme.programCode} · {activeProgramme.programName}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {scopedCurriculumCourses.length} courses · {curriculumVisibleCredits} / {activeProgramme.requiredCredits} credits imported
                </p>
              </div>
            ) : (
              <p className="text-sm font-semibold text-slate-300 mt-2">
                No official curriculum imported yet
              </p>
            )}
          </div>
          <button
            onClick={() => onNavigate('courses')}
            className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors"
          >
            <span>Inspect Curriculum Courses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3. Active Term Credits & Scope */}
        <div className="glass-panel rounded-2xl p-5 border border-emerald-500/30 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              <span>Active Official Term</span>
              <TrendingUp className="w-4 h-4" />
            </div>
            {activeTerm ? (
              <>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-3xl font-mono font-extrabold text-white">
                    {termTotalCredits}
                  </span>
                  <span className="text-xs text-emerald-400 font-medium">Credits</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {activeTerm.label} · {termSchedules.length} Official Classes
                </p>
              </>
            ) : (
              <p className="text-sm font-semibold text-slate-300 mt-2">
                No official term imported yet
              </p>
            )}
          </div>
          <button
            onClick={() => onNavigate('grades')}
            className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            <span>View Grades & Semester Scope</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Secondary Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Official Class Sections */}
        <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-sky-400" />
              <span>
                {activeTerm
                  ? `Official Classes (${activeTerm.label})`
                  : 'Official Academic Schedule'}
              </span>
            </h2>
            <button
              onClick={() => onNavigate('planner')}
              className="text-xs text-sky-400 hover:underline"
            >
              Full Planner →
            </button>
          </div>

          {termSchedules.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 space-y-2">
              <p>No official schedules persisted yet.</p>
              <button
                onClick={() => onNavigate('import')}
                className="px-4 py-2 rounded-xl bg-sky-600/20 border border-sky-500/40 text-sky-300 font-semibold"
              >
                Go to Import Center
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {termSchedules.slice(0, 5).map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100 text-sm truncate">
                      {s.className}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {s.lecturer} · Weeks {s.rawWeeks}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-semibold text-sky-300">
                      {s.rawTimetable}
                    </p>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-mono">
                      {s.credits} TC
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Official Verification & Exams */}
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5 border border-amber-500/30 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <span>Portal Verification</span>
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100">ASPX Sync Ledger</p>
              <p className="text-xs text-slate-400 mt-1 truncate">
                {latestBatch ? latestBatch.diffSummary : 'No official import batches yet'}
              </p>
            </div>
            <button
              onClick={() => onNavigate('import')}
              className="w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <span>Open Import Center</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-400 uppercase tracking-wider">
              <span>Official Final Exams</span>
              <BookOpen className="w-4 h-4" />
            </div>
            {termExams.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No official exam records imported yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingDatedExams.slice(0, 4).map((ex) => (
                  <div
                    key={ex.id}
                    className="p-2.5 rounded-xl bg-slate-800/40 border border-slate-700/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-200 text-xs truncate">
                        {ex.className}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {ex.examDate} · {ex.examTime ?? '—'} · {ex.room ?? '—'}
                      </p>
                    </div>
                  </div>
                ))}
                {unscheduledExamCount > 0 && (
                  <p className="text-[11px] text-amber-300">
                    + {unscheduledExamCount} exam(s) Chưa công bố
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
