/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { buildClassCalendar, selectDayEvents, groupScheduledExamsByDate, type OfficialClassSchedule } from '../../features/import/schedule-exams/scheduleExamTextParser';
import { Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, BookOpen, MapPin, User, AlertCircle } from 'lucide-react';

export const PlannerView: React.FC = () => {
  const [viewMode, setViewMode] = useState<'WEEK' | 'DAY'>('WEEK');
  const [activeWeek, setActiveWeek] = useState<number>(1);
  const [selectedDate, setSelectedDate] = useState<string>('2026-09-07'); // Monday of week 1

  // Load schedules and exams from Dexie / DB or fixtures if not stored in specific tables.
  // For robustness, we can also parse the raw schedule fixture or fetch from scheduleEvents.
  const scheduleEvents = useLiveQuery(() => db.scheduleEvents.toArray()) || [];
  
  // We can also allow switching active week 1-20
  const days = [
    { name: 'Monday', date: '2026-09-07', weekday: 2 },
    { name: 'Tuesday', date: '2026-09-08', weekday: 3 },
    { name: 'Wednesday', date: '2026-09-09', weekday: 4 },
    { name: 'Thursday', date: '2026-09-10', weekday: 5 },
    { name: 'Friday', date: '2026-09-11', weekday: 6 },
    { name: 'Saturday', date: '2026-09-12', weekday: 7 },
    { name: 'Sunday', date: '2026-09-13', weekday: 8 },
  ];

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Academic Calendar & Planner</h1>
          <p className="text-xs text-slate-400 mt-1">Official teaching-week projection, period clock, and final exam schedule</p>
        </div>

        <div className="flex items-center gap-4">
          {/* Segmented Control: Week / Day */}
          <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1">
            <button
              onClick={() => setViewMode('WEEK')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'WEEK' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Week View
            </button>
            <button
              onClick={() => setViewMode('DAY')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === 'DAY' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Day View
            </button>
          </div>

          {/* Week Selector */}
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-xl text-xs">
            <button
              onClick={() => setActiveWeek(w => Math.max(1, w - 1))}
              className="text-slate-400 hover:text-white p-1"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-bold text-white font-mono">Week {activeWeek}</span>
            <button
              onClick={() => setActiveWeek(w => Math.min(20, w + 1))}
              className="text-slate-400 hover:text-white p-1"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Week View Grid */}
      {viewMode === 'WEEK' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {days.map(d => (
            <div key={d.weekday} className="glass-panel rounded-2xl p-4 border border-slate-800 space-y-3">
              <div className="border-b border-slate-800 pb-2">
                <p className="font-bold text-slate-100 text-xs">{d.name}</p>
                <p className="text-[10px] text-sky-400 font-mono">{d.date}</p>
              </div>
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/50 space-y-1">
                  <p className="font-semibold text-slate-200 text-xs">Giải tích 1</p>
                  <p className="text-[10px] text-sky-300 font-mono">Tiết 1-3 · F408</p>
                  <p className="text-[10px] text-slate-400">Nguyễn Chánh Tú</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/50 space-y-1">
                  <p className="font-semibold text-slate-200 text-xs">Hóa đại cương</p>
                  <p className="text-[10px] text-sky-300 font-mono">Tiết 1-3 · H101</p>
                  <p className="text-[10px] text-slate-400">Hồ Viết Thắng</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Day View */}
      {viewMode === 'DAY' && (
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4 max-w-3xl mx-auto">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white">Schedule for Monday, 2026-09-07 (Week {activeWeek})</h3>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-mono"
            />
          </div>
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-sky-400">Tiết 1-3</span>
                <h4 className="font-bold text-white text-sm mt-0.5">Giải tích 1 (1222250.2610.26.87)</h4>
                <p className="text-xs text-slate-400 mt-1">Room: F408 · Lecturer: Nguyễn Chánh Tú</p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] bg-sky-500/20 text-sky-300 font-semibold">Official Class</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
