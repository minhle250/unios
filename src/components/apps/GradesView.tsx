/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { GraduationCap, TrendingUp, Filter, BookOpen } from 'lucide-react';
import type { Course } from '../../types/unios';

export const GradesView: React.FC = () => {
  const courses = useLiveQuery(() => db.courses.toArray()) || [];
  const [activeSemester, setActiveSemester] = useState<1 | 2 | 'ALL'>(() => {
    const saved = localStorage.getItem('unios_grades_semester');
    if (saved === '1' || saved === '2') return Number(saved) as 1 | 2;
    if (saved === 'ALL') return 'ALL';
    return 1; // Default to semester 1
  });

  useEffect(() => {
    localStorage.setItem('unios_grades_semester', String(activeSemester));
  }, [activeSemester]);

  // Filter courses by semester
  const filteredCourses = courses.filter(c => {
    if (activeSemester === 'ALL') return true;
    const sem = c.semester ?? (c.unitId?.includes('sem_2') ? 2 : 1);
    return sem === activeSemester;
  }).sort((a, b) => {
    const seqA = a.sequence ?? 999;
    const seqB = b.sequence ?? 999;
    if (seqA !== seqB) return seqA - seqB;
    return a.code.localeCompare(b.code);
  });

  const totalCredits = filteredCourses.reduce((acc, c) => acc + c.credits, 0);
  const weightedSum = filteredCourses.reduce((acc, c) => acc + c.forecastGrade * c.credits, 0);
  const semesterAverage = totalCredits > 0 ? (weightedSum / totalCredits).toFixed(2) : '0.00';

  const getRiskBadge = (risk: string) => {
    switch (risk) {
      case 'red': return { label: 'Critical Risk (<5.0)', bg: 'bg-red-500/20 text-red-300 border-red-500/40' };
      case 'orange': return { label: 'At Risk (5.0-5.9)', bg: 'bg-orange-500/20 text-orange-300 border-orange-500/40' };
      case 'yellow': return { label: 'Borderline (6.0-6.4)', bg: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40' };
      case 'green': return { label: 'Good Standing (6.5-7.9)', bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
      default: return { label: 'Distinction (8.0+)', bg: 'bg-teal-500/20 text-teal-300 border-teal-500/40' };
    }
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Grade Forecasting & Risk Analysis</h1>
          <p className="text-xs text-slate-400 mt-1">Semester scoping, process & final weights, safety floors and target grades</p>
        </div>

        <div className="flex items-center gap-4">
          {/* Semester Selector */}
          <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-xl p-1">
            {[
              { label: 'HK1', val: 1 as const },
              { label: 'HK2', val: 2 as const },
              { label: 'All', val: 'ALL' as const },
            ].map(tab => (
              <button
                key={String(tab.val)}
                onClick={() => setActiveSemester(tab.val)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeSemester === tab.val ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="glass-panel px-4 py-2 rounded-xl border border-emerald-500/30 flex items-center gap-3">
            <div>
              <p className="text-[10px] uppercase font-semibold text-emerald-400">Semester Average ({activeSemester === 'ALL' ? 'All' : `HK${activeSemester}`})</p>
              <p className="font-mono text-xl font-extrabold text-white">{semesterAverage} <span className="text-xs text-slate-400">/ 10.0</span></p>
              <p className="text-[10px] text-slate-400 mt-0.5">{filteredCourses.length} courses · {totalCredits} credits</p>
            </div>
          </div>
        </div>
      </div>

      {/* Grades Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-200">
            <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Sem</th>
                <th className="px-4 py-3">Credits</th>
                <th className="px-4 py-3">Process (30%)</th>
                <th className="px-4 py-3">Midterm (30%)</th>
                <th className="px-4 py-3">Final (40%)</th>
                <th className="px-4 py-3">Forecast</th>
                <th className="px-4 py-3">Safety Floor</th>
                <th className="px-4 py-3">Status Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredCourses.map(c => {
                const f = c.gradeFormula;
                const risk = getRiskBadge(c.riskStatus);
                const sem = c.semester ?? 1;
                return (
                  <tr key={c.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-mono font-bold text-sky-400">{c.code}</p>
                      <p className="text-slate-100 font-medium">{c.title}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-300">HK{sem}</td>
                    <td className="px-4 py-3.5 font-mono">{c.credits}</td>
                    <td className="px-4 py-3.5 font-mono">{f.processScore} ({f.processWeight * 100}%)</td>
                    <td className="px-4 py-3.5 font-mono">{f.midtermScore} ({f.midtermWeight * 100}%)</td>
                    <td className="px-4 py-3.5 font-mono text-slate-400">Pending ({f.finalWeight * 100}%)</td>
                    <td className="px-4 py-3.5 font-mono font-bold text-white text-sm">{c.forecastGrade}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-300">{f.safetyFloor}</td>
                    <td className="px-4 py-3.5">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${risk.bg}`}>
                        {risk.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filteredCourses.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-slate-500">
                    No courses found for selected semester.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
