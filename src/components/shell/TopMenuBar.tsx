/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Search, Bell, Settings, Command, Cpu, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { StatusIsland } from './StatusIsland';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';

interface TopMenuBarProps {
  onOpenSpotlight: () => void;
  onOpenSettings: () => void;
  activeApp: string;
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({ onOpenSpotlight, onOpenSettings, activeApp }) => {
  const [currentTime, setCurrentTime] = useState<string>('');
  const [showNotifications, setShowNotifications] = useState(false);

  const tasks = useLiveQuery(() => db.tasks.toArray()) || [];
  const exams = useLiveQuery(() => db.exams.toArray()) || [];
  const courses = useLiveQuery(() => db.courses.toArray()) || [];

  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
        '  ' +
        now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
      );
    };
    updateDateTime();
    const interval = setInterval(updateDateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const pendingTasksCount = tasks.filter(t => !t.completed).length;
  const atRiskCourses = courses.filter(c => c.riskStatus === 'red' || c.riskStatus === 'orange');

  return (
    <header className="glass-menubar fixed top-0 left-0 right-0 h-12 z-40 px-4 flex items-center justify-between select-none">
      {/* Left: Brand & Active App */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 cursor-pointer group">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center shadow-md shadow-sky-500/20 group-hover:scale-105 transition-transform">
            <Cpu className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-sm tracking-tight text-white">UniOS</span>
        </div>
        <div className="h-4 w-[1px] bg-slate-700/60" />
        <span className="text-xs font-medium text-slate-300 capitalize">
          {activeApp}
        </span>
      </div>

      {/* Center: Dynamic Status Island */}
      <div className="hidden md:flex items-center justify-center">
        <StatusIsland />
      </div>

      {/* Right: Quick actions & Time */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSpotlight}
          className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-xs text-slate-400 hover:text-slate-200 transition-colors"
          title="Spotlight Search (Cmd+K)"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="px-1.5 py-0.5 text-[10px] bg-slate-900 border border-slate-700 rounded text-slate-400">⌘K</kbd>
        </button>

        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-1.5 rounded-md hover:bg-slate-800/80 text-slate-300 relative transition-colors"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {pendingTasksCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 glass-panel rounded-xl shadow-2xl p-4 z-50 text-slate-200 text-xs border border-slate-700/80 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 font-semibold text-slate-100">
                <span>Academic Center Alerts</span>
                <span className="text-[10px] bg-sky-500/20 text-sky-400 px-2 py-0.5 rounded-full">
                  {pendingTasksCount} Tasks · {atRiskCourses.length} Risks
                </span>
              </div>
              <div className="mt-3 space-y-2.5 max-h-64 overflow-y-auto">
                {atRiskCourses.map(c => (
                  <div key={c.id} className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-300">{c.code}: Forecast {c.forecastGrade}</p>
                      <p className="text-[11px] text-slate-400">Action: {c.nextAction}</p>
                    </div>
                  </div>
                ))}
                {tasks.filter(t => !t.completed).slice(0, 3).map(t => (
                  <div key={t.id} className="p-2 rounded-lg bg-slate-800/60 border border-slate-700/50 flex items-start gap-2">
                    <Clock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-slate-200">{t.title}</p>
                      <p className="text-[11px] text-slate-400">Due {t.dueDate}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded-md hover:bg-slate-800/80 text-slate-300 transition-colors"
          title="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        <div className="hidden lg:block text-xs font-mono font-medium text-slate-300 pl-2 border-l border-slate-700/60">
          {currentTime}
        </div>
      </div>
    </header>
  );
};
