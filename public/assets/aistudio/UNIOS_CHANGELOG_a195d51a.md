# UniOS Change Log

## 2026-12-01 · Curriculum Import Foundation

### Input received
- Official ASPX screenshot of `Chương trình đào tạo`.
- Raw clipboard text copied with mouse selection from the official table.
- Programme: `1233021 · PFIEV_K2026`.
- Visible scope: 16 courses across semesters 1–2.

### Verified facts
- Programme semesters: 10.
- Required credits: 155.
- Compulsory credits: 155.
- Elective credits: 0.
- Visible semester 1 credits: 21.
- Visible semester 2 credits: 22.
- Visible total: 43 credits.
- Current sample is incomplete: 43/155 credits.

### Implementation decisions
1. Curriculum parser is versioned as `1.0.0`.
2. The official raw text is treated as the parser input.
3. The screenshot is used only to verify visual column structure.
4. Empty ASPX cells disappear from clipboard text.
5. Course relationships found only in clipboard text remain `UNCLASSIFIED`.
6. Absence of `Được` does not mean registration is forbidden; `canRegister` remains `null`.
7. Absence of elective text does not prove a course is compulsory; `isElective` remains `null`.
8. The parser reports incomplete curriculum and abnormal data through warnings.
9. No imported data should be written before Preview, Diff and explicit confirmation in the UI.
10. Real identity, credentials, cookies and session data are outside UniOS import scope.

### Files
- `curriculumTextParser.ts`: authoritative parser and types.
- `curriculumTextParser.test.ts`: Vitest contract tests.
- `pfiev-k2026-curriculum.txt`: exact raw fixture.

### Expected parser contract
- 1 programme parsed.
- 16 visible courses parsed.
- Semester 1: 21 credits.
- Semester 2 visible subset: 22 credits.
- Total visible: 43 credits.
- `isComplete === false`.
- Relations from clipboard text remain `UNCLASSIFIED`.

### Next step
Build the UniOS Import Center vertical slice:

`Paste → Parse → Validate → Preview Diff → Confirm → Save to Dexie → Import Receipt`

### Required next official input
- Remaining curriculum rows from sequence 17 onward.
- Preferably the `outerHTML` of the curriculum `<table>` to preserve empty cells and classify prior/corequisite/prerequisite columns exactly.
