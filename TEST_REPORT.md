\# Test Report — Secure Internship Application Portal



\## Summary

\- \*\*Date:\*\* 2026-12-04

\- \*\*Command:\*\* `node --test`

\- \*\*Test File:\*\* `api.test.js`

\- \*\*Database Mode:\*\* In-memory SQLite (`:memory:`) with `seed.json`

\- \*\*Result:\*\* \*\*7 / 7 passed\*\* (`0 failed`, `0 skipped`) — Total suite duration: `205.85ms`



\## Automated Test Cases



| # | Test Case | Expected Behavior | Status | Duration |

| :- | :--- | :--- | :---: | ---: |

| 1 | `sets secure HTTP headers and hides x-powered-by` | Returns `200`, sets `x-content-type-options: nosniff` and `content-security-policy`, omits `x-powered-by` | PASS | 61.23ms |

| 2 | `loads all 5 seeded internships and supports filtering` | Returns all 5 seeded records; `?mode=Remote` returns only the 3 Remote roles | PASS | 31.70ms |

| 3 | `returns 503 when error state is simulated for retry testing` | Returns `503 Service Unavailable` with error JSON for `?simulateError=1` | PASS | 3.60ms |

| 4 | `protects search queries against SQL injection with parameterized SQL` | Input `' OR '1'='1` is treated as plain text and returns `\[]` | PASS | 7.18ms |

| 5 | `rejects invalid application input and unsafe URLs with 400` | Rejects short name, invalid email, `javascript:` URL, and short cover note with field errors | PASS | 57.13ms |

| 6 | `creates a valid application and blocks duplicate submissions` | First valid `POST /api/applications` returns `201`; duplicate email + role returns `409` | PASS | 6.49ms |

| 7 | `enforces rate limiting on application submissions (429)` | Blocks requests exceeding the configured submission threshold with `429 Too Many Requests` | PASS | 19.22ms |



\## Manual Browser Verification (`http://localhost:3000`)

\- \*\*Loading \& Render State:\*\* Verified loading spinner appears while fetching `/api/internships`, followed by all 5 seeded internship cards.

\- \*\*Error \& Retry State:\*\* Clicked \*\*Test Error \& Retry State\*\* to trigger a `503` response; verified error banner appeared and clicking \*\*Retry\*\* restored the listings.

\- \*\*Client + Server Validation:\*\* Tested empty/invalid form inputs and verified inline field errors display before submission and server responses render cleanly.

\- \*\*End-to-End Submission:\*\* Submitted a valid internship application and confirmed it saved to SQLite and appeared under \*\*Recent Submissions\*\*.

