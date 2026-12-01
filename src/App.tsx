/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { seedDatabaseIfNeeded } from './db/db';
import { TopMenuBar } from './components/shell/TopMenuBar';
import { Dock } from './components/shell/Dock';
import { SpotlightSearch } from './components/shell/SpotlightSearch';
import { HomeView } from './components/apps/HomeView';
import { CoursesView } from './components/apps/CoursesView';
import { PlannerView } from './components/apps/PlannerView';
import { GradesView } from './components/apps/GradesView';
import { RecordsView } from './components/apps/RecordsView';
import { LibraryView } from './components/apps/LibraryView';
import { NotesView } from './components/apps/NotesView';
import { CalculatorView } from './components/apps/CalculatorView';
import { ImportCenterView } from './components/apps/ImportCenterView';
import { SettingsView } from './components/apps/SettingsView';
import { InteractionLabModal } from './components/apps/InteractionLabModal';

export default function App() {
  const [activeApp, setActiveApp] = useState<string>('home');
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [interactionCourseId, setInteractionCourseId] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    seedDatabaseIfNeeded().then(() => {
      setIsInitialized(true);
    });
  }, []);

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center text-slate-400 font-mono text-sm">
        Initializing UniOS Academic Shell...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col selection:bg-sky-500 selection:text-white">
      {/* Top Menu Bar */}
      <TopMenuBar
        activeApp={activeApp}
        onOpenSpotlight={() => setIsSpotlightOpen(true)}
        onOpenSettings={() => {
          setActiveApp('settings');
          setIsSettingsOpen(true);
        }}
      />

      {/* Main Content Viewport */}
      <main className="flex-1 px-4 md:px-8 pt-16 pb-24 overflow-y-auto">
        {activeApp === 'home' && <HomeView onNavigate={(app) => setActiveApp(app)} />}
        {activeApp === 'courses' && <CoursesView onOpenInteractionLab={(cid) => setInteractionCourseId(cid)} />}
        {activeApp === 'planner' && <PlannerView />}
        {activeApp === 'grades' && <GradesView />}
        {activeApp === 'records' && <RecordsView />}
        {activeApp === 'library' && <LibraryView />}
        {activeApp === 'notes' && <NotesView />}
        {activeApp === 'calculator' && <CalculatorView />}
        {activeApp === 'import' && <ImportCenterView onNavigatePlanner={() => setActiveApp('planner')} />}
        {activeApp === 'settings' && <SettingsView />}
      </main>

      {/* Bottom macOS-inspired Dock */}
      <Dock activeApp={activeApp} onSelectApp={(app) => setActiveApp(app)} />

      {/* Spotlight Search Modal */}
      <SpotlightSearch
        isOpen={isSpotlightOpen}
        onClose={() => setIsSpotlightOpen(false)}
        onSelectApp={(app) => setActiveApp(app)}
      />

      {/* Interactive Learning Lab Modal */}
      {interactionCourseId && (
        <InteractionLabModal
          courseId={interactionCourseId}
          onClose={() => setInteractionCourseId(null)}
        />
      )}
    </div>
  );
}
