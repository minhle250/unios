/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Clock, Sparkles } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';

export const StatusIsland: React.FC = () => {
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const tasks = useLiveQuery(() => db.tasks.toArray()) || [];
  const nextTask = tasks.find(t => !t.completed) || tasks[0];

  useEffect(() => {
    const interval = setInterval(() => {
      setTimerSeconds(s => (s > 0 ? s - 1 : 25 * 60));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="relative w-72 px-3 py-1.5 bg-slate-950/80 border border-slate-800 rounded-full shadow-lg flex items-center justify-between select-none">
      <div className="flex items-center gap-2 truncate">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
        <span className="font-medium text-slate-200 text-xs truncate">
          {nextTask ? nextTask.title : 'Study Session Active'}
        </span>
      </div>
      <div className="flex items-center gap-1.5 text-[11px] font-mono text-sky-400 shrink-0">
        <Clock className="w-3 h-3" />
        <span>{formatTime(timerSeconds)}</span>
      </div>
    </div>
  );
};
