/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Dexie, { type Table } from 'dexie';
import type {
  Course,
  ScheduleEvent,
  Exam,
  Task,
  Reminder,
  Resource,
  Note,
  ImportBatch,
  TuitionRecord,
  ConductResult,
  ImportStatus,
  AppSettings,
} from '../types/unios';
import type {
  TrainingProgram,
  CurriculumCourse,
} from '../features/import/curriculum/curriculumTextParser';
import type {
  ResolvedAcademicTerm,
  OfficialClassSchedule,
  OfficialFinalExam,
} from '../features/import/schedule-exams/scheduleExamTextParser';

export interface OfficialProgrammeRecord extends TrainingProgram {
  status?: ImportStatus;
}

export interface OfficialCurriculumCourseRecord extends CurriculumCourse {
  status?: ImportStatus;
  learnedGrade?: number | null;
  transferredGrade?: number | null;
}

export interface OfficialAcademicTermRecord extends ResolvedAcademicTerm {
  importedAt: string;
  teachingWeekOptions?: number[];
  defaultTeachingWeek?: number | null;
}

export class UniOSDB extends Dexie {
  courses!: Table<Course, string>;
  scheduleEvents!: Table<ScheduleEvent, string>;
  exams!: Table<Exam, string>;
  tasks!: Table<Task, string>;
  reminders!: Table<Reminder, string>;
  resources!: Table<Resource, string>;
  notes!: Table<Note, string>;
  importBatches!: Table<ImportBatch, string>;
  tuitionRecords!: Table<TuitionRecord, string>;
  conductResults!: Table<ConductResult, string>;
  settings!: Table<AppSettings & { id: string }, string>;

  // Version 2: Official ASPX imported tables
  programmes!: Table<OfficialProgrammeRecord, string>;
  curriculumCourses!: Table<OfficialCurriculumCourseRecord, string>;
  academicTerms!: Table<OfficialAcademicTermRecord, string>;
  officialSchedules!: Table<OfficialClassSchedule, string>;
  officialExams!: Table<OfficialFinalExam, string>;

  constructor() {
    super('UniOSDatabase');
    this.version(1).stores({
      courses: 'id, code, riskStatus',
      scheduleEvents: 'id, courseId, dayOfWeek',
      exams: 'id, courseId, date',
      tasks: 'id, courseId, completed, dueDate',
      reminders: 'id, completed, dueDate',
      resources: 'id, courseId, type, isFavorite',
      notes: 'id, courseId, updatedAt',
      importBatches: 'id, type, status',
      tuitionRecords: 'id, term, status',
      conductResults: 'id, term',
      settings: 'id',
    });

    this.version(2).stores({
      courses: 'id, code, riskStatus',
      scheduleEvents: 'id, courseId, dayOfWeek',
      exams: 'id, courseId, date',
      tasks: 'id, courseId, completed, dueDate',
      reminders: 'id, completed, dueDate',
      resources: 'id, courseId, type, isFavorite',
      notes: 'id, courseId, updatedAt',
      importBatches: 'id, type, status',
      tuitionRecords: 'id, term, status',
      conductResults: 'id, term',
      settings: 'id',
      programmes: 'programCode, programName, majorCode',
      curriculumCourses: 'id, programCode, courseCode, semester, sequence',
      academicTerms: 'id, academicYear, semester, programmeCode',
      officialSchedules: 'id, termId, courseCode, classSectionCode, sequence',
      officialExams: 'id, termId, courseCode, classSectionCode, examDate, sequence',
    });
  }
}

export const db = new UniOSDB();

// Initial seed data
export async function seedDatabaseIfNeeded() {
  const count = await db.courses.count();
  if (count > 0) return;

  const initialCourses: Course[] = [
    {
      id: 'CS101',
      code: 'CS101',
      title: 'Intro to Computer Science & Programming',
      credits: 4,
      unitId: 'loops',
      state: 'Hybrid',
      syllabus: 'Foundations of computation, algorithms, syntax, control flow, functions, and debugging.',
      verifiedResources: ['CS101_Syllabus_2026.pdf', 'Python_Style_Guide.pdf'],
      assignments: ['Assignment 1: Conditionals', 'Assignment 2: For & While Loops'],
      lessons: ['Lecture 1: Variables & Types', 'Lecture 2: Conditional Logic', 'Lecture 3: Iteration & Accumulators'],
      practice: ['CodingBat Python Warmup', 'Loop Trace Worksheet'],
      mistakeLog: [
        { id: 'm1', courseId: 'CS101', topic: 'Off-by-one errors in range()', description: 'Forgot upper bound is exclusive in Python ranges.', corrected: true, date: '2026-03-10' }
      ],
      gradeFormula: { processWeight: 0.3, midtermWeight: 0.3, finalWeight: 0.4, processScore: 9.2, midtermScore: 8.8, targetGrade: 9.0, safetyFloor: 7.5 },
      nextAction: 'Complete Assignment 2 loop accumulator checkpoint',
      forecastGrade: 8.9,
      riskStatus: 'deep-green',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs101' }],
    },
    {
      id: 'CS202',
      code: 'CS202',
      title: 'Data Structures & Algorithms',
      credits: 4,
      unitId: 'trees',
      state: 'LMS-linked',
      syllabus: 'Asymptotic complexity, dynamic arrays, linked lists, stacks, queues, trees, graphs, and sorting.',
      verifiedResources: ['CLRS_Summary_Notes.pdf', 'Graph_Traversals_CheatSheet.pdf'],
      assignments: ['Lab 3: AVL Tree Rotations', 'Problem Set 4: Dijkstra Shortest Path'],
      lessons: ['Lecture 7: Binary Search Trees', 'Lecture 8: Heap Sort & Priority Queues'],
      practice: ['LeetCode 104: Maximum Depth of Binary Tree', 'Graph BFS/DFS simulation'],
      mistakeLog: [
        { id: 'm2', courseId: 'CS202', topic: 'Memory leak in C++ node destructor', description: 'Failed to recursively delete child pointers in binary tree.', corrected: false, date: '2026-03-12' }
      ],
      gradeFormula: { processWeight: 0.3, midtermWeight: 0.3, finalWeight: 0.4, processScore: 7.2, midtermScore: 6.5, targetGrade: 8.0, safetyFloor: 5.8 },
      nextAction: 'Fix pointer deletion bug in Lab 3 binary search tree',
      forecastGrade: 6.8,
      riskStatus: 'yellow',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs202' }],
    },
    {
      id: 'CS210',
      code: 'CS210',
      title: 'Computer Organization & Assembly',
      credits: 3,
      unitId: 'pipelining',
      state: 'Library-built',
      syllabus: 'Boolean algebra, digital logic, instruction set architecture, RISC-V assembly, and memory hierarchy.',
      verifiedResources: ['RISC_V_Reference_Card.pdf', 'Cache_Mapping_Guide.pdf'],
      assignments: ['Project 1: RISC-V Simulator', 'Homework 3: Pipelined Hazard Detection'],
      lessons: ['Lecture 5: Arithmetic Logic Unit', 'Lecture 6: Datapath and Control'],
      practice: ['RARS Simulator exercises', 'Timing diagram tracing'],
      mistakeLog: [
        { id: 'm3', courseId: 'CS210', topic: 'Data hazard stall calculation', description: 'Miscounted clock cycles needed for forwarding unit bypass.', corrected: true, date: '2026-03-08' }
      ],
      gradeFormula: { processWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.5, processScore: 5.4, midtermScore: 5.8, targetGrade: 7.0, safetyFloor: 5.0 },
      nextAction: 'Review hazard forwarding paths for upcoming midterm',
      forecastGrade: 5.7,
      riskStatus: 'orange',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs210' }],
    },
    {
      id: 'CS301',
      code: 'CS301',
      title: 'Object-Oriented Software Design',
      credits: 3,
      unitId: 'patterns',
      state: 'Hybrid',
      syllabus: 'SOLID principles, design patterns (Singleton, Factory, Observer, Strategy), UML modeling, and unit testing.',
      verifiedResources: ['DesignPatterns_Summary.pdf', 'Refactoring_Guiding_Principles.pdf'],
      assignments: ['Team Project Milestone 2: Domain Model', 'Refactoring Kata'],
      lessons: ['Lecture 4: Dependency Injection', 'Lecture 5: The Strategy Pattern'],
      practice: ['Refactoring legacy Java monolith', 'Writing JUnit test doubles'],
      mistakeLog: [],
      gradeFormula: { processWeight: 0.4, midtermWeight: 0.2, finalWeight: 0.4, processScore: 9.5, midtermScore: 9.0, targetGrade: 9.0, safetyFloor: 8.0 },
      nextAction: 'Submit Milestone 2 UML class diagram and pull request',
      forecastGrade: 9.2,
      riskStatus: 'deep-green',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs301' }],
    },
    {
      id: 'CS311',
      code: 'CS311',
      title: 'Operating Systems & Concurrency',
      credits: 4,
      unitId: 'threads',
      state: 'LMS-linked',
      syllabus: 'Processes, threads, CPU scheduling, synchronization primitives, semaphores, deadlocks, and virtual memory.',
      verifiedResources: ['OSTEP_Chapters_Summary.pdf', 'Pthreads_Guide.pdf'],
      assignments: ['Lab 2: Custom Thread Scheduler in C', 'Homework 4: Banker Algorithm'],
      lessons: ['Lecture 8: Mutexes vs Semaphores', 'Lecture 9: Page Replacement Policies'],
      practice: ['Producer-Consumer deadlock tracing', 'LRU cache simulation'],
      mistakeLog: [
        { id: 'm4', courseId: 'CS311', topic: 'Race condition in shared counter', description: 'Forgot to acquire pthread_mutex_lock before incrementing global index.', corrected: true, date: '2026-03-05' }
      ],
      gradeFormula: { processWeight: 0.3, midtermWeight: 0.3, finalWeight: 0.4, processScore: 4.8, midtermScore: 5.2, targetGrade: 7.5, safetyFloor: 4.5 },
      nextAction: 'Redo semaphore synchronization lab before deadline',
      forecastGrade: 5.1,
      riskStatus: 'red',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs311' }],
    },
    {
      id: 'CS325',
      code: 'CS325',
      title: 'Database Management Systems',
      credits: 3,
      unitId: 'sql',
      state: 'Hybrid',
      syllabus: 'Relational model, SQL queries, normalization (1NF-3NF/BCNF), indexing, transactions, ACID, and NoSQL basics.',
      verifiedResources: ['PostgreSQL_Optimization_Guide.pdf', 'Relational_Algebra_Notes.pdf'],
      assignments: ['Project 3: E-commerce DB Schema & Queries', 'SQL Tuning Exercise'],
      lessons: ['Lecture 6: B+ Tree Indexes', 'Lecture 7: Transactions & Isolation Levels'],
      practice: ['LeetCode SQL 50 problems', 'Query execution plan analysis'],
      mistakeLog: [],
      gradeFormula: { processWeight: 0.3, midtermWeight: 0.3, finalWeight: 0.4, processScore: 8.8, midtermScore: 8.5, targetGrade: 8.5, safetyFloor: 7.0 },
      nextAction: 'Optimize nested SQL subqueries with JOIN indexes',
      forecastGrade: 8.6,
      riskStatus: 'green',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs325' }],
    },
    {
      id: 'CS401',
      code: 'CS401',
      title: 'Computer Networks & Security',
      credits: 3,
      unitId: 'protocols',
      state: 'LMS-linked',
      syllabus: 'OSI and TCP/IP models, routing protocols, sockets programming, TLS/SSL, cryptography, and network defense.',
      verifiedResources: ['Wireshark_Analysis_Lab.pdf', 'Network_Security_Overview.pdf'],
      assignments: ['Assignment 3: TCP Socket Chat Server', 'Packet Capture Analysis'],
      lessons: ['Lecture 5: TCP Flow Control & Congestion', 'Lecture 6: Public Key Cryptography'],
      practice: ['Wireshark handshake tracing', 'RSA encryption calculation'],
      mistakeLog: [],
      gradeFormula: { processWeight: 0.3, midtermWeight: 0.3, finalWeight: 0.4, processScore: 7.8, midtermScore: 7.5, targetGrade: 8.0, safetyFloor: 6.5 },
      nextAction: 'Implement TCP timeout and retransmission buffer',
      forecastGrade: 7.7,
      riskStatus: 'green',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs401' }],
    },
    {
      id: 'CS450',
      code: 'CS450',
      title: 'Software Engineering & Architecture',
      credits: 4,
      unitId: 'devops',
      state: 'Hybrid',
      syllabus: 'Agile methodologies, CI/CD pipelines, Docker containerization, cloud microservices, and system scalability.',
      verifiedResources: ['Docker_Compose_Best_Practices.pdf', 'CI_CD_Pipeline_Guide.pdf'],
      assignments: ['Capstone Sprint 3: Microservices Deployment', 'Architecture Review Board Paper'],
      lessons: ['Lecture 7: Container Orchestration with Kubernetes', 'Lecture 8: Twelve-Factor App Principles'],
      practice: ['Writing Dockerfile multi-stage builds', 'GitHub Actions workflow setup'],
      mistakeLog: [],
      gradeFormula: { processWeight: 0.4, midtermWeight: 0.2, finalWeight: 0.4, processScore: 9.0, midtermScore: 8.8, targetGrade: 9.0, safetyFloor: 7.5 },
      nextAction: 'Configure GitHub Actions CI test runner for capstone backend',
      forecastGrade: 8.9,
      riskStatus: 'deep-green',
      officialLinks: [{ title: 'Portal LMS', url: 'https://lms.university.edu/cs450' }],
    },
  ];

  const initialSchedule: ScheduleEvent[] = [
    { id: 'se1', courseId: 'CS101', title: 'CS101 Lecture', type: 'CLASS', dayOfWeek: 1, startTime: '08:00', endTime: '09:30', locked: true, location: 'Hall A1' },
    { id: 'se2', courseId: 'CS202', title: 'CS202 Algorithms Lab', type: 'CLASS', dayOfWeek: 1, startTime: '10:00', endTime: '12:00', locked: true, location: 'Lab B2' },
    { id: 'se3', courseId: 'CS311', title: 'CS311 OS & Concurrency', type: 'CLASS', dayOfWeek: 2, startTime: '13:30', endTime: '15:30', locked: true, location: 'Hall C3' },
    { id: 'se4', courseId: 'CS325', title: 'CS325 Databases', type: 'CLASS', dayOfWeek: 3, startTime: '08:00', endTime: '10:00', locked: true, location: 'Hall A2' },
    { id: 'se5', courseId: 'CS210', title: 'CS210 Computer Org', type: 'CLASS', dayOfWeek: 3, startTime: '10:30', endTime: '12:00', locked: true, location: 'Lab A4' },
    { id: 'se6', courseId: 'CS301', title: 'CS301 OO Design', type: 'CLASS', dayOfWeek: 4, startTime: '14:00', endTime: '16:00', locked: true, location: 'Hall B1' },
    { id: 'se7', courseId: 'CS450', title: 'CS450 Software Eng', type: 'CLASS', dayOfWeek: 5, startTime: '09:00', endTime: '11:30', locked: true, location: 'Hall D1' },
    { id: 'se8', courseId: 'CS311', title: 'OS Concurrency Deep Work', type: 'SELF-STUDY', dayOfWeek: 5, startTime: '13:00', endTime: '16:00', locked: false, location: 'Library 3F' },
  ];

  const initialExams: Exam[] = [
    { id: 'ex1', courseId: 'CS311', title: 'CS311 Midterm Exam (OS & Concurrency)', date: '2026-04-12 09:00', location: 'Hall A1', weight: 0.3, status: 'Upcoming' },
    { id: 'ex2', courseId: 'CS202', title: 'CS202 Algorithms Midterm', date: '2026-04-15 14:00', location: 'Lab B2', weight: 0.3, status: 'Upcoming' },
    { id: 'ex3', courseId: 'CS210', title: 'CS210 Computer Org Midterm', date: '2026-04-18 08:30', location: 'Hall C2', weight: 0.3, status: 'Upcoming' },
    { id: 'ex4', courseId: 'CS325', title: 'CS325 Database Final Exam', date: '2026-05-20 09:00', location: 'Main Hall', weight: 0.4, status: 'Upcoming' },
  ];

  const initialTasks: Task[] = [
    { id: 't1', title: 'Redo CS311 semaphore synchronization lab', courseId: 'CS311', dueDate: '2026-04-05', priority: 'high', completed: false },
    { id: 't2', title: 'Fix pointer deletion bug in CS202 binary tree Lab 3', courseId: 'CS202', dueDate: '2026-04-07', priority: 'high', completed: false },
    { id: 't3', title: 'Submit CS301 Milestone 2 UML diagram', courseId: 'CS301', dueDate: '2026-04-08', priority: 'medium', completed: false },
    { id: 't4', title: 'Complete CS101 assignment 2 loop accumulator', courseId: 'CS101', dueDate: '2026-04-09', priority: 'low', completed: true },
  ];

  const initialReminders: Reminder[] = [
    { id: 'r1', title: 'OS Lab office hours with TA', dueDate: '2026-04-03', reminderTime: '15:00', priority: 'high', completed: false },
    { id: 'r2', title: 'Algorithms problem set checkpoint', dueDate: '2026-04-06', reminderTime: '20:00', priority: 'medium', completed: false },
  ];

  const initialResources: Resource[] = [
    { id: 'res1', courseId: 'CS311', title: 'OSTEP Semaphores & Condition Variables Summary', type: 'PDF', verified: true, source: 'Official Course Pack', chapter: 'Chapter 31', tags: ['Concurrency', 'Mutex', 'Semaphore'], updatedAt: '2026-03-25', isFavorite: true, fileSize: '2.4 MB' },
    { id: 'res2', courseId: 'CS202', title: 'CLRS Red-Black Tree Notes & Rotations', type: 'PDF', verified: true, source: 'Library Archive', chapter: 'Chapter 13', tags: ['Trees', 'Algorithms'], updatedAt: '2026-03-20', isFavorite: true, fileSize: '4.1 MB' },
    { id: 'res3', courseId: 'CS325', title: 'PostgreSQL Index Optimization Guide', type: 'LINK', verified: true, source: 'Official Docs', chapter: 'Indexing', tags: ['SQL', 'Performance'], updatedAt: '2026-03-22', isFavorite: false },
    { id: 'res4', courseId: 'CS450', title: 'Twelve-Factor App Architecture Cheatsheet', type: 'WORKSHEET', verified: true, source: 'DevOps Module', chapter: 'Cloud Deployment', tags: ['Docker', 'Microservices'], updatedAt: '2026-03-28', isFavorite: true, fileSize: '1.2 MB' },
  ];

  const initialNotes: Note[] = [
    { id: 'n1', title: 'CS311 Concurrency & Mutex Notes', content: '# Concurrency Pitfalls\n\n- **Deadlock conditions**: Mutual exclusion, hold and wait, no preemption, circular wait.\n- **Semaphores**: Initialize to number of available resources.\n- *Action*: Always acquire locks in consistent hierarchical order.', courseId: 'CS311', updatedAt: '2026-03-29' },
    { id: 'n2', title: 'CS202 Tree Traversal Algorithms', content: '# Tree Traversals\n\n1. In-order (Left, Root, Right)\n2. Pre-order (Root, Left, Right)\n3. Post-order (Left, Right, Root)\n\n> Remember AVL balance factor = height(left) - height(right) must be in {-1, 0, 1}.', courseId: 'CS202', updatedAt: '2026-03-28' },
  ];

  const initialBatches: ImportBatch[] = [
    { id: 'ib1', type: 'timetable', source: 'ASPX Portal 2026-Spring', importedAt: '2026-03-01 10:00', verifiedAt: '2026-03-01 10:30', status: 'OFFICIAL', rawSnapshotHash: 'a9f83b21c4', diffSummary: '8 courses and 8 schedule slots synchronized successfully.' },
    { id: 'ib2', type: 'grade', source: 'ASPX Gradebook API', importedAt: '2026-03-15 14:20', verifiedAt: '2026-03-15 14:25', status: 'VERIFIED', rawSnapshotHash: '77e82a10b9', diffSummary: 'Midterm and process scores updated for 8 courses.' },
  ];

  const initialTuition: TuitionRecord[] = [
    { id: 'tr1', term: '2026 Spring Semester', totalFee: 24000000, paid: 24000000, status: 'PAID', deadline: '2026-02-28' },
    { id: 'tr2', term: '2025 Fall Semester', totalFee: 22000000, paid: 22000000, status: 'PAID', deadline: '2025-08-30' },
  ];

  const initialConduct: ConductResult[] = [
    { id: 'cr1', term: '2025 Fall Semester', score: 92, classification: 'Excellent', trainingScore: 95, remarks: 'Active in academic club and coding competitions.' },
  ];

  await db.courses.bulkPut(initialCourses);
  await db.scheduleEvents.bulkPut(initialSchedule);
  await db.exams.bulkPut(initialExams);
  await db.tasks.bulkPut(initialTasks);
  await db.reminders.bulkPut(initialReminders);
  await db.resources.bulkPut(initialResources);
  await db.notes.bulkPut(initialNotes);
  await db.importBatches.bulkPut(initialBatches);
  await db.tuitionRecords.bulkPut(initialTuition);
  await db.conductResults.bulkPut(initialConduct);
  await db.settings.put({
    id: 'user-settings',
    theme: 'dark',
    reducedMotion: false,
    reducedTransparency: false,
    autoSave: true,
  });
}
