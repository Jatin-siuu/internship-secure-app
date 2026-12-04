\# Security Checklist — Secure Internship Application Portal



| Control | Implementation | Verification | Status |

| :--- | :--- | :--- | :---: |

| \*\*SQL Injection Prevention\*\* | All SQLite queries (`SELECT`, `INSERT`) use parameterized `?` placeholders in `server.js`—no raw string interpolation. | Automated test sends `' OR '1'='1` to `/api/internships?q=` and confirms safe `\[]` response. | Done |

| \*\*Secure HTTP Headers\*\* | Enabled `helmet()` middleware (CSP, `X-Content-Type-Options: nosniff`, frame protection) and disabled `X-Powered-By`. | Automated test checks `/health` headers for `nosniff`, `content-security-policy`, and absence of `x-powered-by`. | Done |

| \*\*Rate Limiting\*\* | Applied `express-rate-limit` to all `/api` routes (100 req / 15 min) plus a stricter limiter on `POST /api/applications` (15 req / 15 min). | Automated test exceeds the limit and confirms HTTP `429 Too Many Requests`. | Done |

| \*\*Dual Input Validation\*\* | Validated required fields, string lengths, email format, and role existence on both the frontend (`app.js`) and backend (`server.js`). | Automated test submits invalid fields and confirms HTTP `400` with field-level error messages. | Done |

| \*\*Safe URL Validation\*\* | Restricted optional `portfolioUrl` strictly to `http:` and `https:` protocols using the `URL` parser. | Automated test submits `javascript:alert(1)` and confirms HTTP `400` rejection. | Done |

| \*\*XSS Prevention\*\* | Rendered all dynamic API data using `textContent` and `createTextNode` (no `innerHTML`), backed by Helmet's Content Security Policy blocking inline scripts. | Code review of `public/app.js` and `public/index.html`; CSP header verified by test suite. | Done |

| \*\*Payload Size \& JSON Parsing\*\* | Capped JSON request bodies at `16kb` via `express.json({ limit: '16kb' })` and handled malformed JSON cleanly with HTTP `400`. | Error-handling middleware in `server.js`. | Done |

| \*\*Data Integrity \& Privacy\*\* | Enforced `PRAGMA foreign\_keys = ON` and `UNIQUE(internship\_id, email)` in SQLite; public `GET /api/applications` excludes applicant emails. | Automated test confirms duplicate submission returns HTTP `409 Conflict`. | Done |

| \*\*Safe Error Handling\*\* | Caught unexpected server/database errors and returned generic JSON messages without leaking stack traces or internal file paths. | Global Express error handler in `server.js`. | Done |

