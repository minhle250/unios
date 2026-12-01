# UniOS Change Log

## 2026-12-01 · Schedule Calendar v1.2

### Fixed
- Historical ASPX semester options can be concatenated into one clipboard line; parsing now uses a global regex.
- Options are filtered to the programme cohort academic year.
- Only a term with imported schedule rows is persisted and displayed.
- Empty HK2 and historical terms no longer appear.

### Planner projection
- Added Week and Day calendar projections.
- Week display filters classes by official teaching-week ranges.
- Day display filters classes by concrete date and orders them by period.
- Official periods remain authoritative; clock times are optional user configuration and are never invented.

### Exam projection
- Exam date selector contains only dates actually parsed.
- Dated exams are grouped by date and ordered morning-to-evening.
- Undated exams remain in a separate unpublished group.

### UI workflow
- Import receipt must provide Open Planner.
- The user is no longer left in a fixed import stage after confirmation.
- Dynamic Island remains frozen.
