/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import {
  Calendar,
  AlertTriangle,
  CheckCircle2,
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
  const courses = useLiveQuery(() => db.courses.toArray()) || [];
  const schedule = useLiveQuery(() => db.scheduleEvents.toArray()) || [];
  const exams = useLiveQuery(() => db.exams.toArray()) || [];
  const tasks = useLiveQuery(() => db.tasks.toArray()) || [];
  const importBatches = useLiveQuery(() => db.importBatches.toArray()) || [];

  const nextTask = tasks.find(t => !t.completed) || tasks[0];
  const atRiskCourses = courses.filter(c => c.riskStatus === 'red' || c.riskStatus === 'orange');
  const nextExam = exams[0];

  // Calculate overall semester credit-weighted average
  const totalCredits = courses.reduce((acc, c) => acc + c.credits, 0);
  const weightedSum = courses.reduce((acc, c) => acc + c.forecastGrade * c.credits, 0);
  const semesterGPA = totalCredits > 0 ? (weightedSum / totalCredits).toFixed(2) : '0.00';

  const staleBatch = importBatches.find(b => b.status === 'STALE' || b.status === 'CONFLICT') || importBatches[0];

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      {/* Top Answer Cards - Primary 5 Questions Answered in 10s */}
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
              {nextTask ? nextTask.title : 'All tasks completed!'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Course: {nextTask ? nextTask.courseId : 'N/A'} · Due {nextTask?.dueDate || 'Today'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('planner')}
            className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors"
          >
            <span>Open Planner & Tasks</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2. Academic Risk Radar */}
        <div className="glass-panel rounded-2xl p-5 border border-red-500/30 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 rounded-full blur-2xl pointer-events-none" />
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-red-400 uppercase tracking-wider">
              <span>Academic Risk Radar</span>
              <ShieldAlert className="w-4 h-4" />
            </div>
            {atRiskCourses.length > 0 ? (
              <div className="mt-2">
                <p className="text-base font-bold text-red-300">
                  {atRiskCourses.length} course(s) at risk
                </p>
                <p className="text-xs text-slate-400 mt-1 truncate">
                  Critical: {atRiskCourses[0].code} ({atRiskCourses[0].title}) — Forecast {atRiskCourses[0].forecastGrade}
                </p>
              </div>
            ) : (
              <p className="text-base font-bold text-emerald-400 mt-2">All courses in safe standing</p>
            )}
          </div>
          <button
            onClick={() => onNavigate('grades')}
            className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300 transition-colors"
          >
            <span>Inspect Grade Risk Analysis</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3. GPA Forecast & Status */}
        <div className="glass-panel rounded-2xl p-5 border border-emerald-500/30 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              <span>Forecast Semester GPA</span>
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-mono font-extrabold text-white">{semesterGPA}</span>
              <span className="text-xs text-emerald-400 font-medium">/ 10.0 Scale</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Total Credits: {totalCredits} · 8 Rigorous CSE Courses
            </p>
          </div>
          <button
            onClick={() => onNavigate('grades')}
            className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            <span>View Grade Scenarios</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Secondary Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Schedule & Timeline */}
        <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-sky-400" />
              <span>Today's Academic Timeline</span>
            </h2>
            <button
              onClick={() => onNavigate('planner')}
              className="text-xs text-sky-400 hover:underline"
            >
              Full Planner →
            </button>
          </div>

          <div className="space-y-3">
            {schedule.slice(0, 4).map(ev => (
              <div key={ev.id} className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                  <div>
                    <p className="font-semibold text-slate-100 text-sm">{ev.title}</p>
                    <p className="text-xs text-slate-400">{ev.location} · {ev.type}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-semibold text-sky-300">{ev.startTime} - {ev.endTime}</p>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${ev.locked ? 'bg-sky-500/20 text-sky-300' : 'bg-slate-700 text-slate-300'}`}>
                    {ev.locked ? 'Locked Class' : 'Self Study'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Official Data Verification & Exams */}
        <div className="space-y-6">
          {/* Official Data Re-verification */}
          <div className="glass-panel rounded-2xl p-5 border border-amber-500/30 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <span>Portal Verification</span>
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100">ASPX Portal Sync Status</p>
              <p className="text-xs text-slate-400 mt-1">
                Last verified batch: <span className="text-sky-300 font-mono">{staleBatch?.source || 'ASPX Portal'}</span>
              </p>
            </div>
            <button
              onClick={() => onNavigate('import')}
              className="w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <span>Open Import & Diff Center</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Upcoming Exams */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-400 uppercase tracking-wider">
              <span>Upcoming Exams</span>
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="space-y-2.5">
              {exams.slice(0, 3).map(ex => (
                <div key={ex.id} className="p-2.5 rounded-xl bg-slate-800/40 border border-slate-700/50 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-200 text-xs">{ex.title}</p>
                    <p className="text-[11px] text-slate-400">{ex.date} · {ex.location}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-indigo-500/20 text-indigo-300 font-medium">
                    {(ex.weight * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
