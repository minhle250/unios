/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { Calendar as CalendarIcon, Clock, Lock, Unlock, Plus, Filter, CheckSquare } from 'lucide-react';
import type { ScheduleEvent, Task } from '../../types/unios';

export const PlannerView: React.FC = () => {
  const schedule = useLiveQuery(() => db.scheduleEvents.toArray()) || [];
  const tasks = useLiveQuery(() => db.tasks.toArray()) || [];
  const [filterType, setFilterType] = useState<string>('ALL');

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const filteredSchedule = filterType === 'ALL'
    ? schedule
    : schedule.filter(s => s.type === filterType);

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Academic Planner & Schedule</h1>
          <p className="text-xs text-slate-400 mt-1">Class blocks, self-study sessions, review blocks, and exam deadlines</p>
        </div>
        <div className="flex items-center gap-2">
          {['ALL', 'CLASS', 'SELF-STUDY', 'REVIEW'].map(type => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filterType === type ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Weekly Timetable Grid */}
        <div className="lg:col-span-3 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {days.slice(0, 5).map((dayName, index) => {
              const dayIndex = index + 1;
              const dayEvents = filteredSchedule.filter(e => e.dayOfWeek === dayIndex);
              return (
                <div key={dayIndex} className="glass-panel rounded-2xl p-4 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-bold text-slate-200 text-sm">{dayName}</span>
                    <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono">
                      {dayEvents.length} events
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {dayEvents.length > 0 ? (
                      dayEvents.map(ev => (
                        <div
                          key={ev.id}
                          className={`p-3 rounded-xl border text-xs space-y-1.5 transition-all ${
                            ev.locked
                              ? 'bg-sky-500/10 border-sky-500/30'
                              : 'bg-slate-800/60 border-slate-700/60'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-sky-400">{ev.startTime}-{ev.endTime}</span>
                            {ev.locked ? (
                              <span title="Official class block locked">
                                <Lock className="w-3 h-3 text-sky-400" />
                              </span>
                            ) : (
                              <span title="Editable study block">
                                <Unlock className="w-3 h-3 text-slate-400" />
                              </span>
                            )}
                          </div>
                          <p className="font-semibold text-slate-100">{ev.title}</p>
                          <p className="text-[11px] text-slate-400">{ev.location} · <span className="uppercase text-sky-300 font-medium">{ev.type}</span></p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500 text-center py-6">No scheduled events</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tasks & Reminders Sidebar */}
        <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-slate-100 text-sm flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-sky-400" />
              <span>Pending Tasks</span>
            </h3>
            <span className="text-xs font-mono bg-sky-500/20 text-sky-400 px-2 py-0.5 rounded-full">
              {tasks.filter(t => !t.completed).length} active
            </span>
          </div>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
            {tasks.map(t => (
              <div
                key={t.id}
                onClick={async () => {
                  await db.tasks.update(t.id, { completed: !t.completed });
                }}
                className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                  t.completed ? 'bg-slate-900/40 border-slate-800 opacity-60 line-through' : 'bg-slate-800/60 border-slate-700/60 hover:border-sky-500/40'
                }`}
              >
                <input
                  type="checkbox"
                  checked={t.completed}
                  onChange={() => {}}
                  className="mt-1 rounded border-slate-700 text-sky-500 focus:ring-0 cursor-pointer"
                />
                <div>
                  <p className="font-medium text-slate-100 text-xs">{t.title}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Due {t.dueDate} · {t.courseId}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
