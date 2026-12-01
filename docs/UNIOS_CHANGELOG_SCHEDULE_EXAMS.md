# UniOS Change Log

## 2026-12-01 · Schedule and Final Exam Import v1

### Official input
- Selected term: Học kỳ 1 năm học 2026-2027.
- 10 class-section schedule rows, total 21 credits.
- 10 final-exam rows.
- 7 rows have official final-exam schedules; 3 currently have no exam schedule.

### Identity and duplicate rules
- Academic term key: `academicYear + semester`.
- Schedule key: `termId + classSectionCode`.
- Exam key: `termId + classSectionCode + FINAL`.
- Re-importing the same key must produce UPDATE/UNCHANGED, never a duplicate.
- A different class-section code is a different schedule/exam record even if the course name is identical.

### Year and programme display
- Curriculum selector label: `current year + programme name`, e.g. `2026 · PFIEV_K2026`.
- Curriculum uniqueness remains based on `programCode`.
- Academic schedule/exam selector label uses the official selected term, e.g. `HK1 · 2026-2027`.
- Import logs must show added, updated, unchanged, conflict, and invalid counts in a collapsed history selector.

### Safety rules
- Empty official exam schedule remains `null`; do not infer a date.
- Raw ASPX text is authoritative input for this parser version.
- Official login credentials, cookies and session data are out of scope.

### Next UI work
1. Add term selector for schedule/exams (`HK1 · 2026-2027`).
2. Add programme/year selector for curriculum (`2026 · PFIEV_K2026`).
3. Fix Grades semester scope using the selected academic term.
4. Add diff/confirm before writing to Dexie.
5. Keep Dynamic Island frozen until core import flows are stable.
