# UniOS Log - Schedule Projection v2.0

## Evidence
The attached PDF shows the same course repeated on every weekday. Home still contains fictional CS course records.

## Root causes
1. Planner projected every active schedule row into every day column instead of using meeting.weekday.
2. Demo data remained as a fallback/source after official import.
3. Calendar dates were fabricated without an official teaching-week anchor.
4. Historical dropdown labels were treated as persisted terms instead of reference options.

## Changes
- Raw ASPX parser and normalized records remain the source of truth.
- Added continuous week selector min..max.
- Added week-range filtering and weekday-only projection.
- Added exam-date grouping and time sorting.
- Removed requirement to fabricate dates for teaching weeks.
- Required Home/Planner to remove official-looking demo records.

## Contract
- Weeks: 4..20.
- Week 9: empty.
- Term persisted: 2026-2027:S1 only.
- Schedule: 10 rows, 21 credits.
- Exams: 10 rows, 7 dated, 3 undated.
