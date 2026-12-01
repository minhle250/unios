/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { FolderArchive, FileText, Download, Upload, Star, ShieldCheck, Search, HardDrive } from 'lucide-react';
import type { Resource } from '../../types/unios';

export const LibraryView: React.FC = () => {
  const resources = useLiveQuery(() => db.resources.toArray()) || [];
  const [search, setSearch] = useState('');

  const filtered = resources.filter(r => r.title.toLowerCase().includes(search.toLowerCase()) || r.tags.some(t => t.toLowerCase().includes(search.toLowerCase())));

  const exportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(resources, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `unios_library_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Academic Resource Library</h1>
          <p className="text-xs text-slate-400 mt-1">Verified lecture notes, reference PDFs, textbooks, and worksheets</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={exportJSON}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
          >
            <Download className="w-4 h-4 text-sky-400" />
            <span>Export Library JSON</span>
          </button>
        </div>
      </div>

      {/* Storage Warning Banner */}
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-300">
        <HardDrive className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
        <div>
          <span className="font-semibold">Storage Notice:</span> Browser storage is not a permanent backup. Export your UniOS backup regularly to prevent data loss.
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-3 glass-panel px-4 py-2.5 rounded-xl border border-slate-800">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter resources by title, course, or tag..."
          className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
        />
      </div>

      {/* Resources Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(res => (
          <div key={res.id} className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-semibold">{res.courseId}</span>
                <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              </div>
              <h3 className="font-bold text-slate-100 text-sm">{res.title}</h3>
              <p className="text-xs text-slate-400">{res.source} · {res.chapter}</p>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                {res.tags.map((tag, idx) => (
                  <span key={idx} className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-300">{tag}</span>
                ))}
              </div>
              <span className="font-mono text-[11px] text-sky-400">{res.fileSize || 'Link'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
