# UniOS Change Log

## 2026-12-01 · Flexible year/term import refinement

### Requested behavior
- UniOS imports any supported cohort year and academic term.
- Programme year is extracted from programme name, e.g. `PFIEV_K2026` → `2026`.
- Academic-year display uses start year plus one: `2026-2027`.
- Copied ASPX semester dropdown options are filters/reference only; they are not automatically persisted.
- Only confirmed imported curricula and terms appear in selectors.

### Parser changes
- Schedule & Exams parser advanced to v1.1.0.
- The parser resolves term from class-section code segment:
  - `YY10` → semester 1
  - `YY20` → semester 2
  - `YY30` → summer
- Programme cohort year is the fallback only when class-code term detection is unavailable.
- Course code is extracted from class-section code for cross-module joins.

### UI changes requested
- Import Center modes renamed to `Curriculum` and `Schedule & Exams`.
- Curriculum selector label: `2026 · PFIEV_K2026`.
- Term selector label: `HK1 · 2026-2027`.
- Import history remains collapsed and displays batch counts.
- Optional destructive delete exists in selector context menus with explicit warning.

### Safety decisions
- Historical options copied from ASPX do not create empty term records.
- Re-importing stable keys never creates duplicates.
- Deleting official source data must not silently delete user-created grades, notes, tasks, evidence or resources.
- Dynamic Island remains frozen.
