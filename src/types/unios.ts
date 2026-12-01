/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CourseState = 'LMS-linked' | 'Library-built' | 'Hybrid';

export type RiskStatus = 'red' | 'orange' | 'yellow' | 'green' | 'deep-green';

export interface Mistake {
  id: string;
  courseId: string;
  topic: string;
  description: string;
  corrected: boolean;
  date: string;
}

export interface GradeFormula {
  processWeight: number; // e.g. 0.3 (30%)
  midtermWeight: number; // e.g. 0.3 (30%)
  finalWeight: number;   // e.g. 0.4 (40%)
  processScore: number;  // 0 - 10
  midtermScore: number;  // 0 - 10
  finalScore?: number;   // 0 - 10 (optional if not taken yet)
  targetGrade: number;   // e.g. 8.5
  safetyFloor: number;   // e.g. 6.5
}

export interface Course {
  id: string;
  code: string;
  title: string;
  credits: number;
  unitId: string;
  state: CourseState;
  syllabus: string;
  verifiedResources: string[];
  assignments: string[];
  lessons: string[];
  practice: string[];
  mistakeLog: Mistake[];
  gradeFormula: GradeFormula;
  nextAction: string;
  forecastGrade: number;
  riskStatus: RiskStatus;
  officialLinks: { title: string; url: string }[];
  semester?: number;
  sequence?: number;
}

export type EventType = 'CLASS' | 'SELF-STUDY' | 'REVIEW' | 'BUFFER';

export interface ScheduleEvent {
  id: string;
  courseId: string;
  title: string;
  type: EventType;
  dayOfWeek: number; // 1 = Monday ... 7 = Sunday
  startTime: string; // "08:00"
  endTime: string;   // "09:30"
  locked: boolean;   // true for official class blocks
  location: string;
}

export interface Exam {
  id: string;
  courseId: string;
  title: string;
  date: string; // ISO string or YYYY-MM-DD HH:mm
  location: string;
  weight: number;
  status: 'Upcoming' | 'Completed' | 'Verified';
}

export interface Task {
  id: string;
  title: string;
  courseId: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
}

export interface Reminder {
  id: string;
  title: string;
  dueDate: string;
  reminderTime: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
}

export type ResourceType = 'PDF' | 'LINK' | 'NOTE' | 'WORKSHEET';

export interface Resource {
  id: string;
  courseId: string;
  title: string;
  type: ResourceType;
  verified: boolean;
  source: string;
  chapter: string;
  tags: string[];
  updatedAt: string;
  isFavorite: boolean;
  fileSize?: string;
  url?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  courseId: string;
  updatedAt: string;
}

export type ImportType = 'timetable' | 'exam' | 'grade' | 'curriculum' | 'tuition' | 'conduct';
export type ImportStatus = 'OFFICIAL' | 'VERIFIED' | 'MANUAL' | 'STALE' | 'CONFLICT';

export interface ImportBatch {
  id: string;
  type: ImportType;
  source: string;
  importedAt: string;
  verifiedAt: string;
  status: ImportStatus;
  rawSnapshotHash: string;
  diffSummary: string;
}

export interface TuitionRecord {
  id: string;
  term: string;
  totalFee: number;
  paid: number;
  status: 'PAID' | 'PENDING' | 'OVERDUE';
  deadline: string;
}

export interface ConductResult {
  id: string;
  term: string;
  score: number;
  classification: string;
  trainingScore: number;
  remarks: string;
}

export interface AppSettings {
  theme: 'dark' | 'light' | 'high-contrast';
  reducedMotion: boolean;
  reducedTransparency: boolean;
  autoSave: boolean;
  selectedProgramCode?: string;
  selectedTermId?: string;
}
