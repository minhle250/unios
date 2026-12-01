/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Home,
  BookOpen,
  Calendar,
  GraduationCap,
  FileSpreadsheet,
  FolderArchive,
  FileText,
  Calculator,
  UploadCloud,
  Settings as SettingsIcon,
} from 'lucide-react';

interface DockProps {
  activeApp: string;
  onSelectApp: (app: string) => void;
}

interface DockItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

export const Dock: React.FC<DockProps> = ({ activeApp, onSelectApp }) => {
  const items: DockItem[] = [
    { id: 'home', label: 'Home', icon: Home, color: 'from-sky-500 to-blue-600' },
    { id: 'courses', label: 'Courses', icon: BookOpen, color: 'from-indigo-500 to-purple-600' },
    { id: 'planner', label: 'Planner', icon: Calendar, color: 'from-amber-500 to-orange-600' },
    { id: 'grades', label: 'Grades', icon: GraduationCap, color: 'from-emerald-500 to-teal-600' },
    { id: 'records', label: 'Academic Records', icon: FileSpreadsheet, color: 'from-cyan-500 to-blue-600' },
    { id: 'library', label: 'Library', icon: FolderArchive, color: 'from-pink-500 to-rose-600' },
    { id: 'notes', label: 'Notes', icon: FileText, color: 'from-violet-500 to-indigo-600' },
    { id: 'calculator', label: 'Calculator', icon: Calculator, color: 'from-yellow-500 to-amber-600' },
    { id: 'import', label: 'Import Center', icon: UploadCloud, color: 'from-teal-500 to-emerald-600' },
    { id: 'settings', label: 'Settings', icon: SettingsIcon, color: 'from-slate-600 to-slate-800' },
  ];

  return (
    <nav aria-label="Dock Navigation" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 select-none">
      <div className="glass-dock px-3 py-2 rounded-2xl flex items-center gap-2 md:gap-3">
        {items.map(item => {
          const Icon = item.icon;
          const isActive = activeApp === item.id;
          return (
            <div key={item.id} className="relative group flex flex-col items-center">
              {/* Tooltip */}
              <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-[10px] font-medium text-slate-200 whitespace-nowrap shadow-xl z-50">
                {item.label}
              </div>

              <button
                onClick={() => onSelectApp(item.id)}
                className={`w-11 h-11 md:w-12 md:h-12 rounded-xl flex items-center justify-center transition-all duration-200 shadow-md relative group-hover:scale-110 group-hover:-translate-y-1.5 ${
                  isActive
                    ? 'bg-gradient-to-br ' + item.color + ' ring-2 ring-white/30 shadow-sky-500/30'
                    : 'bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className={`w-5 h-5 md:w-5.5 md:h-5.5 ${isActive ? 'text-white' : 'text-slate-300'}`} />
              </button>

              {/* Active Dot Indicator */}
              {isActive && (
                <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-sky-400 shadow-sm shadow-sky-400" />
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
};
