/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, seedDatabaseIfNeeded } from '../../db/db';
import { Settings as SettingsIcon, Download, Upload, HardDrive, RefreshCw, Shield } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const settings = useLiveQuery(() => db.settings.get('user-settings')) || {
    theme: 'dark',
    reducedMotion: false,
    reducedTransparency: false,
    autoSave: true,
  };

  const [statusMsg, setStatusMsg] = useState('');

  const requestPersistentStorage = async () => {
    if (navigator.storage && navigator.storage.persist) {
      const persisted = await navigator.storage.persist();
      setStatusMsg(persisted ? 'Persistent storage granted successfully!' : 'Persistent storage request denied by browser.');
    } else {
      setStatusMsg('Storage persistence API not supported in this browser.');
    }
  };

  const resetDatabase = async () => {
    if (window.confirm('Reset all UniOS local data to default demo state?')) {
      await db.delete();
      window.location.reload();
    }
  };

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-4xl mx-auto animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">UniOS Settings & Local Storage Architecture</h1>
        <p className="text-xs text-slate-400 mt-1">Dexie IndexedDB storage manager, backup export/import, and accessibility preferences</p>
      </div>

      <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6">
        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
          <HardDrive className="w-4 h-4 text-sky-400" />
          <span>Local Storage & Persistence</span>
        </h3>

        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-800/50 border border-slate-700/60">
            <div>
              <p className="font-semibold text-slate-100">Request Persistent Storage</p>
              <p className="text-slate-400 mt-0.5">Prevent browser from automatically evicting local IndexedDB records under storage pressure.</p>
            </div>
            <button
              onClick={requestPersistentStorage}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold transition-colors shrink-0"
            >
              Request Persistence
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-800/50 border border-slate-700/60">
            <div>
              <p className="font-semibold text-slate-100">Reset Demo State</p>
              <p className="text-slate-400 mt-0.5">Clear all modified local records and re-seed 8 Computer Science courses.</p>
            </div>
            <button
              onClick={resetDatabase}
              className="px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 font-semibold transition-colors shrink-0"
            >
              Reset Database
            </button>
          </div>

          {statusMsg && (
            <p className="text-sky-400 font-medium text-center p-2 rounded bg-sky-500/10 border border-sky-500/20">{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
};
