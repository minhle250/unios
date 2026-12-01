/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { BookOpen, ExternalLink, FileText, CheckCircle2, AlertTriangle, ShieldCheck, Sparkles, Play } from 'lucide-react';
import type { Course } from '../../types/unios';

interface CoursesViewProps {
  onOpenInteractionLab: (courseId: string) => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({ onOpenInteractionLab }) => {
  const courses = useLiveQuery(() => db.courses.toArray()) || [];
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  const selectedCourse = courses.find(c => c.id === selectedCourseId) || courses[0];

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Academic Courses & Workspaces</h1>
          <p className="text-xs text-slate-400 mt-1">Computer Science & Engineering Curriculum (8 Courses)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Course Sidebar List */}
        <div className="space-y-2.5">
          {courses.map(c => {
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
                  <span className="font-mono font-bold text-xs text-sky-400">{c.code}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    c.riskStatus === 'red' ? 'bg-red-500/20 text-red-300' :
                    c.riskStatus === 'orange' ? 'bg-amber-500/20 text-amber-300' :
                    c.riskStatus === 'yellow' ? 'bg-yellow-500/20 text-yellow-300' : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    Forecast {c.forecastGrade}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-100 text-sm mt-1.5">{c.title}</h3>
                <div className="flex items-center justify-between text-xs text-slate-400 mt-3 pt-2 border-t border-slate-800/60">
                  <span>{c.credits} Credits · {c.state}</span>
                  <span className="text-sky-300 font-medium">View Workspace →</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Course Detail Workspace */}
        {selectedCourse ? (
          <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sky-400 text-sm">{selectedCourse.code}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">{selectedCourse.state} State</span>
                </div>
                <h2 className="text-xl font-bold text-white mt-1">{selectedCourse.title}</h2>
              </div>
              <button
                onClick={() => onOpenInteractionLab(selectedCourse.id)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white text-xs font-semibold shadow-md shadow-sky-500/20 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>Interactive Learning Lab</span>
              </button>
            </div>

            {/* Next Action & Syllabus */}
            <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/20 space-y-1">
              <p className="text-[10px] font-semibold text-sky-400 uppercase tracking-wider">Required Next Action</p>
              <p className="text-sm font-bold text-slate-100">{selectedCourse.nextAction}</p>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Syllabus & Overview</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{selectedCourse.syllabus}</p>
            </div>

            {/* Verified Resources & Assignments */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60 space-y-3">
                <h4 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verified Resources ({selectedCourse.verifiedResources.length})</span>
                </h4>
                <ul className="space-y-2 text-xs text-slate-300">
                  {selectedCourse.verifiedResources.map((res, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span className="truncate">{res}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60 space-y-3">
                <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Assignments & Lessons</span>
                </h4>
                <ul className="space-y-2 text-xs text-slate-300">
                  {selectedCourse.assignments.map((asg, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                      <span className="truncate">{asg}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Mistake Log */}
            {selectedCourse.mistakeLog.length > 0 && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 space-y-3">
                <h4 className="text-xs font-semibold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Recent Mistakes Log</span>
                </h4>
                {selectedCourse.mistakeLog.map(m => (
                  <div key={m.id} className="text-xs space-y-1">
                    <p className="font-semibold text-red-200">{m.topic}</p>
                    <p className="text-slate-300">{m.description}</p>
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${m.corrected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                      {m.corrected ? 'Corrected' : 'Needs Review'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
