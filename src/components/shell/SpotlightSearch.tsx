/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Search, BookOpen, CheckSquare, FileText, FolderOpen, ArrowRight, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';

interface SpotlightSearchProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectApp: (app: string) => void;
}

export const SpotlightSearch: React.FC<SpotlightSearchProps> = ({ isOpen, onClose, onSelectApp }) => {
  const [query, setQuery] = useState('');

  const courses = useLiveQuery(() => db.courses.toArray()) || [];
  const tasks = useLiveQuery(() => db.tasks.toArray()) || [];
  const notes = useLiveQuery(() => db.notes.toArray()) || [];
  const resources = useLiveQuery(() => db.resources.toArray()) || [];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else {
          // Open
        }
      } else if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredCourses = courses.filter(c => c.title.toLowerCase().includes(query.toLowerCase()) || c.code.toLowerCase().includes(query.toLowerCase()));
  const filteredTasks = tasks.filter(t => t.title.toLowerCase().includes(query.toLowerCase()));
  const filteredNotes = notes.filter(n => n.title.toLowerCase().includes(query.toLowerCase()) || n.content.toLowerCase().includes(query.toLowerCase()));
  const filteredResources = resources.filter(r => r.title.toLowerCase().includes(query.toLowerCase()) || r.tags.some(tag => tag.toLowerCase().includes(query.toLowerCase())));

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-start justify-center pt-24 px-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl glass-panel rounded-2xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-800 gap-3">
          <Search className="w-5 h-5 text-sky-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, tasks, notes, resources, or commands..."
            className="w-full bg-transparent text-slate-100 placeholder-slate-500 text-sm focus:outline-none"
          />
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results Container */}
        <div className="max-h-96 overflow-y-auto p-3 space-y-4 text-xs text-slate-200">
          {/* Apps Navigation Shortcuts */}
          <div>
            <p className="text-[10px] uppercase font-semibold text-slate-500 px-2 pb-1.5 tracking-wider">Navigation Apps</p>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { name: 'Home', id: 'home' },
                { name: 'Courses', id: 'courses' },
                { name: 'Planner', id: 'planner' },
                { name: 'Grades', id: 'grades' },
                { name: 'Library', id: 'library' },
                { name: 'Notes', id: 'notes' },
              ].map(app => (
                <button
                  key={app.id}
                  onClick={() => {
                    onSelectApp(app.id);
                    onClose();
                  }}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-800/40 hover:bg-slate-800 text-slate-200 transition-colors text-left group"
                >
                  <span className="font-medium">{app.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 transition-colors" />
                </button>
              ))}
            </div>
          </div>

          {/* Courses */}
          {filteredCourses.length > 0 && (
            <div>
              <p className="text-[10px] uppercase font-semibold text-slate-500 px-2 pb-1.5 tracking-wider">Courses</p>
              <div className="space-y-1">
                {filteredCourses.map(c => (
                  <div
                    key={c.id}
                    onClick={() => {
                      onSelectApp('courses');
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-800/80 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-100">{c.code}: {c.title}</p>
                        <p className="text-[11px] text-slate-400">Forecast: {c.forecastGrade} · {c.credits} Credits</p>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-medium ${c.riskStatus === 'red' ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {c.riskStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tasks */}
          {filteredTasks.length > 0 && (
            <div>
              <p className="text-[10px] uppercase font-semibold text-slate-500 px-2 pb-1.5 tracking-wider">Tasks & Deadlines</p>
              <div className="space-y-1">
                {filteredTasks.map(t => (
                  <div
                    key={t.id}
                    onClick={() => {
                      onSelectApp('planner');
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-800/80 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckSquare className="w-4 h-4 text-amber-400 shrink-0" />
                      <div>
                        <p className="font-medium text-slate-100">{t.title}</p>
                        <p className="text-[11px] text-slate-400">Due {t.dueDate}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          {filteredNotes.length > 0 && (
            <div>
              <p className="text-[10px] uppercase font-semibold text-slate-500 px-2 pb-1.5 tracking-wider">Notes & Scratchpad</p>
              <div className="space-y-1">
                {filteredNotes.map(n => (
                  <div
                    key={n.id}
                    onClick={() => {
                      onSelectApp('notes');
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-800/80 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-purple-400 shrink-0" />
                      <div>
                        <p className="font-medium text-slate-100">{n.title}</p>
                        <p className="text-[11px] text-slate-400 truncate max-w-md">{n.content.substring(0, 60)}...</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredCourses.length === 0 && filteredTasks.length === 0 && filteredNotes.length === 0 && (
            <div className="text-center py-8 text-slate-500">
              No matching records found for "{query}".
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="px-4 py-2.5 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Tip: Press ESC to close</span>
          <span>UniOS Spotlight v2.4</span>
        </div>
      </div>
    </div>
  );
};
