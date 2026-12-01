/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { FileText, Plus, Download, Trash2 } from 'lucide-react';
import type { Note } from '../../types/unios';

export const NotesView: React.FC = () => {
  const notes = useLiveQuery(() => db.notes.toArray()) || [];
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const selectedNote = notes.find(n => n.id === selectedNoteId) || notes[0];

  const updateContent = async (content: string) => {
    if (!selectedNote) return;
    await db.notes.update(selectedNote.id, { content, updatedAt: new Date().toISOString().slice(0, 10) });
  };

  const createNewNote = async () => {
    const id = 'note_' + Date.now();
    const newNote: Note = {
      id,
      title: 'New Academic Note',
      content: '# New Lecture Note\n\n- Topic: \n- Key takeaways: ',
      courseId: 'CS101',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    await db.notes.add(newNote);
    setSelectedNoteId(id);
  };

  const exportMarkdown = () => {
    if (!selectedNote) return;
    const blob = new Blob([selectedNote.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedNote.title.toLowerCase().replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Academic Notes & Scratchpad</h1>
          <p className="text-xs text-slate-400 mt-1">Lightweight Markdown editor with autosave to IndexedDB</p>
        </div>
        <button
          onClick={createNewNote}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Notes list */}
        <div className="space-y-2">
          {notes.map(n => {
            const isSelected = selectedNote?.id === n.id;
            return (
              <div
                key={n.id}
                onClick={() => setSelectedNoteId(n.id)}
                className={`p-3.5 rounded-2xl cursor-pointer transition-all border ${
                  isSelected ? 'bg-sky-500/10 border-sky-500/50' : 'glass-panel border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100 text-sm">{n.title}</span>
                  <span className="text-[10px] font-mono text-slate-500">{n.updatedAt}</span>
                </div>
                <p className="text-xs text-slate-400 truncate mt-1">{n.content}</p>
              </div>
            );
          })}
        </div>

        {/* Editor workspace */}
        {selectedNote ? (
          <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 space-y-4 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <input
                type="text"
                value={selectedNote.title}
                onChange={async (e) => {
                  await db.notes.update(selectedNote.id, { title: e.target.value });
                }}
                className="bg-transparent font-bold text-white text-base focus:outline-none w-full"
              />
              <button
                onClick={exportMarkdown}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export .md</span>
              </button>
            </div>

            <textarea
              value={selectedNote.content}
              onChange={(e) => updateContent(e.target.value)}
              placeholder="Write Markdown notes here..."
              rows={14}
              className="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-sky-500/50 resize-y"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
};
