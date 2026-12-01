/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import {
  buildTeachingWeekOptions,
  groupSchedulesByWeekday,
  groupScheduledExamsByDate,
} from '../../features/import/schedule-exams/scheduleExamTextParser';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  MapPin,
  User,
  FileCheck2,
} from 'lucide-react';

type PlannerMode = 'WEEK' | 'DAY' | 'EXAM';

function formatPeriodRange(startPeriod: number, endPeriod: number): string {
  return startPeriod === endPeriod
    ? `Tiết ${startPeriod}`
    : `Tiết ${startPeriod}-${endPeriod}`;
}

export const PlannerView: React.FC = () => {
  const academicTerms = useLiveQuery(() => db.academicTerms.toArray()) || [];
  const officialSchedules = useLiveQuery(() => db.officialSchedules.toArray()) || [];
  const officialExams = useLiveQuery(() => db.officialExams.toArray()) || [];
  const settings = useLiveQuery(() => db.settings.get('user-settings'));

  const [viewMode, setViewMode] = useState<PlannerMode>('WEEK');
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [activeWeek, setActiveWeek] = useState<number>(4);
  const [selectedWeekday, setSelectedWeekday] = useState<number>(2);
  const [selectedExamDate, setSelectedExamDate] = useState<string>('ALL');
  const [showUnpublishedExams, setShowUnpublishedExams] = useState<boolean>(false);

  // Synchronize selectedTermId with persisted terms & settings
  useEffect(() => {
    if (academicTerms.length === 0) {
      setSelectedTermId('');
      return;
    }
    const preferred =
      settings?.selectedTermId && academicTerms.some((t) => t.id === settings.selectedTermId)
        ? settings.selectedTermId
        : academicTerms[0].id;
    setSelectedTermId((prev) =>
      prev && academicTerms.some((t) => t.id === prev) ? prev : preferred
    );
  }, [academicTerms, settings?.selectedTermId]);

  const handleSelectTerm = async (termId: string) => {
    setSelectedTermId(termId);
    setSelectedExamDate('ALL');
    const current = await db.settings.get('user-settings');
    if (current) {
      await db.settings.update('user-settings', { selectedTermId: termId });
    }
  };

  const activeTerm = academicTerms.find((t) => t.id === selectedTermId);

  const termSchedules = useMemo(
    () =>
      officialSchedules
        .filter((s) => s.termId === selectedTermId)
        .sort((a, b) => a.sequence - b.sequence),
    [officialSchedules, selectedTermId]
  );

  const termExams = useMemo(
    () =>
      officialExams
        .filter((e) => e.termId === selectedTermId)
        .sort((a, b) => a.sequence - b.sequence),
    [officialExams, selectedTermId]
  );

  // Use teachingWeekOptions & defaultTeachingWeek persisted from ParseResult (or parser helper)
  const teachingWeekOptions = useMemo(() => {
    if (activeTerm?.teachingWeekOptions && activeTerm.teachingWeekOptions.length > 0) {
      return activeTerm.teachingWeekOptions;
    }
    return buildTeachingWeekOptions(termSchedules);
  }, [activeTerm?.teachingWeekOptions, termSchedules]);

  const defaultTeachingWeek = useMemo(() => {
    if (activeTerm?.defaultTeachingWeek != null) {
      return activeTerm.defaultTeachingWeek;
    }
    return teachingWeekOptions[0] ?? null;
  }, [activeTerm?.defaultTeachingWeek, teachingWeekOptions]);

  useEffect(() => {
    if (
      teachingWeekOptions.length > 0 &&
      !teachingWeekOptions.includes(activeWeek) &&
      defaultTeachingWeek !== null
    ) {
      setActiveWeek(defaultTeachingWeek);
    }
  }, [teachingWeekOptions, defaultTeachingWeek, activeWeek]);

  // Official Week/Day grouping via authoritative parser helper
  const weekdayGroups = useMemo(
    () => groupSchedulesByWeekday(termSchedules, activeWeek),
    [termSchedules, activeWeek]
  );

  const totalWeekClasses = useMemo(
    () => weekdayGroups.reduce((sum, g) => sum + g.events.length, 0),
    [weekdayGroups]
  );

  const activeDayGroup = useMemo(
    () => weekdayGroups.find((g) => g.weekday === selectedWeekday) ?? weekdayGroups[0],
    [weekdayGroups, selectedWeekday]
  );

  const examDayGroups = useMemo(
    () => groupScheduledExamsByDate(termExams),
    [termExams]
  );

  const unscheduledExams = useMemo(
    () => termExams.filter((e) => !e.examDate),
    [termExams]
  );

  const visibleExamGroups = useMemo(
    () =>
      selectedExamDate === 'ALL'
        ? examDayGroups
        : examDayGroups.filter((g) => g.date === selectedExamDate),
    [examDayGroups, selectedExamDate]
  );

  const minWeek = teachingWeekOptions[0] ?? 4;
  const maxWeek = teachingWeekOptions.at(-1) ?? 20;

  return (
    <div className="space-y-6 pb-20 pt-4 max-w-7xl mx-auto animate-in fade-in duration-300">
      {/* Header & Controls */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Academic Calendar & Planner
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {activeTerm
              ? `${activeTerm.label} · ${termSchedules.length} official classes · ${termExams.length} final exam records`
              : 'Import official Schedule & Exams to populate your academic planner'}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {academicTerms.length > 0 && (
            <select
              aria-label="Academic Term"
              value={selectedTermId}
              onChange={(e) => handleSelectTerm(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-sky-300"
            >
              {academicTerms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.label}
                </option>
              ))}
            </select>
          )}

          {/* Segmented Control: Week / Day / Exam */}
          <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1">
            {(['WEEK', 'DAY', 'EXAM'] as PlannerMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === mode
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'WEEK' ? 'Week' : mode === 'DAY' ? 'Day' : 'Exams'}
              </button>
            ))}
          </div>

          {/* Teaching Week Selector (Week & Day modes) */}
          {viewMode !== 'EXAM' && teachingWeekOptions.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 px-2.5 py-1 rounded-xl text-xs">
              <button
                onClick={() => setActiveWeek((w) => Math.max(minWeek, w - 1))}
                disabled={activeWeek <= minWeek}
                className="text-slate-400 hover:text-white disabled:opacity-30 p-1"
                aria-label="Previous week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                aria-label="Teaching Week"
                value={activeWeek}
                onChange={(e) => setActiveWeek(Number(e.target.value))}
                className="bg-transparent font-bold text-white font-mono focus:outline-none"
              >
                {teachingWeekOptions.map((w) => (
                  <option key={w} value={w} className="bg-slate-900 text-white">
                    Tuần {w}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setActiveWeek((w) => Math.min(maxWeek, w + 1))}
                disabled={activeWeek >= maxWeek}
                className="text-slate-400 hover:text-white disabled:opacity-30 p-1"
                aria-label="Next week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {academicTerms.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 border border-slate-800 text-center space-y-2">
          <CalendarIcon className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-base font-bold text-white">No Official Schedule Imported</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Open Import Center to parse and confirm your official ASPX Curriculum and Schedule & Exams.
          </p>
        </div>
      ) : (
        <>
          {/* WEEK MODE */}
          {viewMode === 'WEEK' && (
            <div className="space-y-3">
              {totalWeekClasses === 0 && (
                <div className="glass-panel rounded-2xl p-4 border border-slate-800 text-xs text-slate-400 text-center">
                  Không có lịch học trong Tuần {activeWeek}.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
                {weekdayGroups.map((group) => (
                  <div
                    key={group.weekday}
                    className="glass-panel rounded-2xl p-3.5 border border-slate-800 space-y-3 min-h-[180px]"
                  >
                    <div className="border-b border-slate-800 pb-2 flex items-center justify-between">
                      <p className="font-bold text-slate-100 text-xs">{group.label}</p>
                      <span className="text-[10px] font-mono text-slate-500">
                        {group.events.length}
                      </span>
                    </div>

                    {group.events.length === 0 ? (
                      <p className="text-[11px] text-slate-600 italic py-4 text-center">
                        Trống
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {group.events.map((schedule) => {
                          const dayMeetings = schedule.meetings.filter(
                            (m) => m.weekday === group.weekday
                          );
                          return dayMeetings.map((meeting, idx) => (
                            <div
                              key={`${schedule.id}:${meeting.weekday}:${idx}`}
                              className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/60 space-y-1.5"
                            >
                              <p className="font-semibold text-slate-100 text-xs leading-snug">
                                {schedule.className}
                              </p>
                              <p className="text-[11px] text-sky-300 font-mono font-semibold">
                                {formatPeriodRange(meeting.startPeriod, meeting.endPeriod)} · {meeting.room}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {schedule.lecturer}
                              </p>
                              <p className="text-[10px] text-slate-500 font-mono truncate">
                                {schedule.classSectionCode}
                              </p>
                            </div>
                          ));
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DAY MODE */}
          {viewMode === 'DAY' && activeDayGroup && (
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-5 max-w-3xl mx-auto">
              <div className="flex items-center justify-between flex-wrap gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {activeDayGroup.label} · Tuần {activeWeek}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Official periods and rooms for selected teaching week
                  </p>
                </div>

                <select
                  aria-label="Select Weekday"
                  value={selectedWeekday}
                  onChange={(e) => setSelectedWeekday(Number(e.target.value))}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-semibold"
                >
                  {weekdayGroups.map((group) => (
                    <option key={group.weekday} value={group.weekday}>
                      {group.label} ({group.events.length})
                    </option>
                  ))}
                </select>
              </div>

              {activeDayGroup.events.length === 0 ? (
                <div className="py-10 text-center space-y-1">
                  <p className="text-sm font-semibold text-slate-300">
                    Không có lịch học trong ngày này.
                  </p>
                  <p className="text-xs text-slate-500">
                    Select another weekday or teaching week above.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeDayGroup.events.map((schedule) => {
                    const dayMeetings = schedule.meetings.filter(
                      (m) => m.weekday === activeDayGroup.weekday
                    );
                    return dayMeetings.map((meeting, idx) => (
                      <div
                        key={`${schedule.id}:${meeting.weekday}:${idx}`}
                        className="p-4 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <span className="font-mono text-xs font-bold text-sky-400">
                            {formatPeriodRange(meeting.startPeriod, meeting.endPeriod)}
                          </span>
                          <h4 className="font-bold text-white text-sm">
                            {schedule.className}{' '}
                            <span className="font-mono text-xs text-slate-400">
                              ({schedule.classSectionCode})
                            </span>
                          </h4>
                          <div className="flex items-center gap-4 text-xs text-slate-400">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-sky-400" />
                              {meeting.room}
                            </span>
                            <span className="flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-indigo-400" />
                              {schedule.lecturer}
                            </span>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[10px] bg-sky-500/20 text-sky-300 font-semibold shrink-0">
                          Tuần {schedule.rawWeeks}
                        </span>
                      </div>
                    ));
                  })}
                </div>
              )}
            </div>
          )}

          {/* EXAM MODE */}
          {viewMode === 'EXAM' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <FileCheck2 className="w-4 h-4 text-indigo-400" />
                  <span>
                    {examDayGroups.length} published exam dates · {unscheduledExams.length} unpublished
                  </span>
                </div>

                {examDayGroups.length > 0 && (
                  <select
                    aria-label="Exam Date Filter"
                    value={selectedExamDate}
                    onChange={(e) => setSelectedExamDate(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                  >
                    <option value="ALL">All Published Dates ({examDayGroups.length})</option>
                    {examDayGroups.map((group) => (
                      <option key={group.date} value={group.date}>
                        {group.date} ({group.exams.length})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {visibleExamGroups.length === 0 ? (
                <div className="glass-panel rounded-2xl p-6 border border-slate-800 text-center text-xs text-slate-400">
                  No published final exam dates for this selection.
                </div>
              ) : (
                <div className="space-y-4">
                  {visibleExamGroups.map((group) => (
                    <div
                      key={group.date}
                      className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                        <div>
                          <span className="font-mono text-xs font-bold text-sky-400">
                            {group.date}
                          </span>
                          <p className="text-xs text-slate-300 capitalize">{group.label}</p>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          {group.exams.length} exam(s)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {group.exams.map((ex) => (
                          <div
                            key={ex.id}
                            className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60 flex items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <p className="font-bold text-slate-100 text-xs truncate">
                                {ex.className}
                              </p>
                              <p className="text-[11px] font-mono text-slate-400">
                                {ex.classSectionCode}
                                {ex.examGroup ? ` · Group ${ex.examGroup}` : ''}
                                {ex.paperCode ? ` · Xuất ${ex.paperCode}` : ''}
                              </p>
                            </div>
                            <div className="text-right shrink-0 space-y-0.5">
                              <p className="font-mono text-xs font-bold text-emerald-300 flex items-center justify-end gap-1">
                                <Clock className="w-3 h-3" />
                                {ex.examTime ?? '—'}
                              </p>
                              <p className="font-mono text-[11px] text-sky-300">
                                Room {ex.room ?? '—'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Collapsed Undated Exams Group */}
              {unscheduledExams.length > 0 && (
                <div className="glass-panel rounded-2xl border border-amber-500/30 overflow-hidden">
                  <button
                    onClick={() => setShowUnpublishedExams((v) => !v)}
                    className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-900/40 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      {showUnpublishedExams ? (
                        <ChevronDown className="w-4 h-4 text-amber-300" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-amber-300" />
                      )}
                      <h3 className="text-sm font-bold text-amber-300">
                        Chưa công bố ({unscheduledExams.length})
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Empty official exam schedules (dates not inferred)
                    </span>
                  </button>

                  {showUnpublishedExams && (
                    <div className="p-4 pt-0 grid grid-cols-1 md:grid-cols-3 gap-3 border-t border-slate-800/70">
                      {unscheduledExams.map((ex) => (
                        <div
                          key={ex.id}
                          className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1 mt-3"
                        >
                          <p className="font-semibold text-slate-200 text-xs">{ex.className}</p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {ex.classSectionCode}
                          </p>
                          <span className="inline-block text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-medium">
                            Chưa công bố
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
