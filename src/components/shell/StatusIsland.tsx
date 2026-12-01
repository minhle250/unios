/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Clock, AlertCircle, Play, Pause, CheckCircle, ChevronDown, Sparkles } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';

export const StatusIsland: React.FC = () => {
  const [expanded, setExpanded] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  const courses = useLiveQuery(() => db.courses.toArray()) || [];
  const tasks = useLiveQuery(() => db.tasks.toArray()) || [];

  const nextTask = tasks.find(t => !t.completed) || tasks[0];
  const atRiskCourse = courses.find(c => c.riskStatus === 'red' || c.riskStatus === 'orange');

  useEffect(() => {
    let interval: any = null;
    if (isRunning && timerSeconds > 0) {
      interval = setInterval(() => {
        setTimerSeconds(s => s - 1);
      }, 1000);
    } else if (timerSeconds === 0) {
      setIsRunning(false);
    }
    return () => clearInterval(interval);
  }, [isRunning, timerSeconds]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div
      className={`relative transition-all duration-300 ease-out cursor-pointer select-none ${
        expanded
          ? 'w-96 p-4 bg-slate-900/95 border border-sky-500/30 shadow-2xl rounded-2xl'
          : 'w-72 px-3 py-1.5 bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-full shadow-lg flex items-center justify-between'
      }`}
      onClick={() => !expanded && setExpanded(true)}
    >
      {!expanded ? (
        <div className="flex items-center justify-between w-full text-xs">
          <div className="flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="font-medium text-slate-200 truncate">
              {nextTask ? nextTask.title : 'Study Session Active'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-sky-400 shrink-0">
            <Clock className="w-3 h-3" />
            <span>{formatTime(timerSeconds)}</span>
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-xs text-slate-200">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2 font-semibold text-sky-400">
              <Sparkles className="w-4 h-4" />
              <span>UniOS Academic Status Island</span>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(false);
              }}
              className="text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/50">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Current Focus</p>
              <p className="font-medium text-slate-100 truncate mt-0.5">
                {nextTask ? nextTask.title : 'No pending tasks'}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Timer</p>
              <p className="font-mono font-bold text-sky-400 text-sm mt-0.5">{formatTime(timerSeconds)}</p>
            </div>
          </div>

          {atRiskCourse && (
            <div className="flex items-center gap-2 p-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <div className="truncate">
                <span className="font-semibold">{atRiskCourse.code} At Risk</span> ({atRiskCourse.forecastGrade}): {atRiskCourse.nextAction}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsRunning(!isRunning);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium shadow-sm transition-colors"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isRunning ? 'Pause Timer' : 'Start Focus'}</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setTimerSeconds(25 * 60);
                setIsRunning(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              Reset 25m
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
