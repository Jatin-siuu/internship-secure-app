# Secure Internship Application Portal (Task 4)

A full-stack internship board and secure application portal built with **Node.js**, **Express**, **SQLite**, and vanilla **HTML/CSS/JavaScript**. It connects the frontend to the backend API with visible loading, error, and retry states, client + server validation, automated integration tests, and core API security controls.

## Features
- **Connected Frontend (`public/`)**: Loads seeded internships from the API with live search, domain/mode filtering, loading spinner, empty state, and a built-in **Test Error & Retry State** flow.
- **Dual-Validated Application Form**: Validates role selection, name, email, optional `http`/`https` portfolio URL, and cover note length on both the browser and server before saving to SQLite.
- **Security Hardening**:
  - Parameterized SQL queries (`?` placeholders) to prevent SQL injection.
  - Secure HTTP headers via `helmet` and disabled `X-Powered-By`.
  - Rate limiting via `express-rate-limit` on `/api` and a stricter limit on `POST /api/applications`.
  - Safe DOM rendering using `textContent` (no `innerHTML`) and a `16kb` JSON body limit.
  - Duplicate application protection via `UNIQUE(internship_id, email)` and foreign key enforcement.

## Project Structure
- `server.js` — Express API, SQLite schema/seeding, validation, and security middleware
- `seed.json` — Integration test internship records (`INT-101` to `INT-105`)
- `public/index.html`, `public/styles.css`, `public/app.js` — Frontend UI and API client
- `api.test.js` — Automated integration & security test suite (`node:test`)
- `TEST_REPORT.md` — Automated test results (7/7 passing) and manual verification log
- `SECURITY_CHECKLIST.md` — Summary of implemented and verified security controls

## Quick Start
```bash
npm install
npm start
