/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { FileSpreadsheet, Award, CreditCard, ShieldCheck } from 'lucide-react';

export const RecordsView: React.FC = () => {
  const tuition = useLiveQuery(() => db.tuitionRecords.toArray()) || [];
  const conduct = useLiveQuery(() => db.conductResults.toArray()) || [];
  const courses = useLiveQuery(() => db.courses.toArray()) || [];

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Academic Records & Administrative Status</h1>
        <p className="text-xs text-slate-400 mt-1">Official curriculum framework, conduct training results, and tuition fee status</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tuition Status */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-400" />
            <span>Tuition & Financial Status</span>
          </h3>
          <div className="space-y-3">
            {tuition.map(t => (
              <div key={t.id} className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-100 text-sm">{t.term}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Deadline: {t.deadline}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-white">{(t.paid / 1000000).toFixed(1)}M / {(t.totalFee / 1000000).toFixed(1)}M VND</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold">
                    {t.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Conduct & Training Result */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-sky-400" />
            <span>Conduct & Training Result</span>
          </h3>
          <div className="space-y-3">
            {conduct.map(cr => (
              <div key={cr.id} className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100 text-sm">{cr.term}</span>
                  <span className="px-2 py-0.5 rounded text-xs bg-sky-500/20 text-sky-300 font-bold font-mono">
                    {cr.score} pts · {cr.classification}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{cr.remarks}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
