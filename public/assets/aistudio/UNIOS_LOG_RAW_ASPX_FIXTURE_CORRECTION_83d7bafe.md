# UniOS Log — Raw ASPX Fixture Correction

## Root cause
The earlier Schedule & Exams fixture was manually normalized. It did not faithfully represent the clipboard output produced by the official ASPX page.

## Correction
- The fixture is now the untouched clipboard text supplied by the user.
- Dense concatenated headers and semester options are retained.
- Credits must be produced by parser output, never by manually completed demo objects.
- A dedicated raw-input contract test prevents regression.

## Contract
- 13 dropdown options detected.
- Imported term: HK1 2026-2027 only.
- 10 schedule rows, 21 credits.
- 10 exam rows: 7 dated, 3 undated.

## Rule
Fixtures are evidence. They must never be beautified, shortened, or completed by hand.
