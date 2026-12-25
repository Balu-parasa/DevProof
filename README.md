# DevProof — Full Application Documentation

**MERN stack application**

![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)

## 1. Problem Statement
Developers increasingly ship AI-generated code (from tools like Cursor, Copilot, or Claude) without systematically checking for syntax errors, security risks, or edge cases. **DevProof** solves this by providing a structured workspace where developers upload or record AI-generated code, receive instant automated static analysis (without executing untrusted code), review findings, optionally attach test results, and explicitly confirm verification before shipping.

---

## 2. Tech Stack & Folder Structure
- **Backend**: Node.js, Express, MongoDB + Mongoose, JWT (`jsonwebtoken`), `bcrypt`, `@babel/parser`, `dotenv`, `cors`
- **Frontend**: React 18, Vite, React Router DOM, Tailwind CSS (`Manrope` + `JetBrains Mono`)

```text
devproof/
├── server/
│   ├── index.js                  # Express app, 1MB JSON limit, env guard, MongoDB connection
│   ├── .env / .env.example       # MONGODB_URI, JWT_SECRET, PORT
│   └── src/
│       ├── models/
│       │   ├── user.js           # User schema (email, hashed password)
│       │   ├── entries.js        # Entry schema (code, findings, riskLevel, autoChecklist, status, etc.)
│       │   └── testcases.js      # TestCase schema (entryId, input, expected, actual, passed)
│       ├── routes/
│       │   ├── auth.js           # /api/auth (register, login, me)
│       │   ├── entries.js        # /api/entries (CRUD, confirm, bulk-confirm)
│       │   └── testcases.js      # /api/entries/:entryId/testcases (CRUD)
│       └── utils/
│           ├── analyzer.js       # @babel/parser syntax check, risk scan, outline & test suggestions
│           └── status.js         # Server-side status recalculation
└── client/
    ├── index.html                # Google Fonts (Manrope, JetBrains Mono)
    ├── vite.config.js            # Vite + @vitejs/plugin-react
    ├── tailwind.config.js        # Custom navy (#1E1147) and violet (#6D3FE8) theme
    └── src/
        ├── App.jsx               # Routes (/, /login, /dashboard, /entries/:id)
        ├── context/AuthContext.jsx
        ├── services/api.js       # Fetch wrapper using VITE_API_URL (default http://localhost:3000)
        ├── components/
        │   ├── AppNavbar.jsx
        │   ├── ProtectedRoute.jsx
        │   └── StatusBadge.jsx
        └── pages/
            ├── LandingPage.jsx   # Hero, sample preview, Record / Test / Verify cards
            ├── LoginPage.jsx     # Login & Register toggle
            ├── DashboardPage.jsx # Status counts, drag-and-drop upload, bulk confirm, entry list
            └── EntryPage.jsx     # Review & Confirm, findings, code/explanation, tests, outline
```

---

## 3. Core Features & Workflows

### A. Authentication & Access Control
- **Register / Login** (`/login`): Users register or log in with email and password (`bcrypt` hashing, 7-day JWT stored in `localStorage` as `devproof_token`).
- **Protected Routes**: `/dashboard` and `/entries/:id` require a valid token; `/api/entries` and `/api/entries/:entryId/testcases` enforce ownership (`ownerId === req.user.id`), returning `404` if another user's entry is requested and `400` for invalid ObjectIds.

### B. Multi-File Drag-and-Drop Upload & Single Entry Creation (`/dashboard`)
- **Batch Upload**: Accepts up to **20** `.js`, `.jsx`, `.ts`, or `.tsx` files (max **100 KB** each). Prompts once for `Project Name` and `AI Tool`, sends one file per request (`POST /api/entries`), displays upload progress (`X of Y`), and lists any skipped/failed files.
- **Single Entry Form**: Allows pasting a single snippet manually with `Project Name`, `Task`, `AI Tool`, and `Code`.
- **Risk-First Sorting**: Entries on the dashboard are sorted **High risk → Medium risk → Low risk**, then newest first.

### C. Automated Static Analysis & Assist (`server/src/utils/analyzer.js`)
Runs automatically on the server on **create** (`POST /api/entries`) and on **code change** (`PUT /api/entries/:id`) without executing the code:
1. **Syntax Check (`@babel/parser`)**: Parses JS/JSX/TS/TSX. Syntax errors are recorded as `High` severity findings with line numbers.
2. **Risk Scan**: Detects:
   - Hardcoded secrets (`API_KEY`, `SECRET`, `PASSWORD`, `TOKEN`, `sk-`, `AIza`, `ghp_`, etc.) — `High`
   - `eval()` / `new Function()` — `High`
   - `innerHTML` / `outerHTML` / `dangerouslySetInnerHTML` — `High`
   - `async` code without `try/catch` or `.catch()` — `Medium`
   - Unvalidated `req.body` / `req.query` / `req.params` — `Medium`
   - Computes `riskLevel` (`High`, `Medium`, or `Low`). Clients cannot override `findings` or `riskLevel`.
3. **Automatic Checklist**: Populates the 4 items (`input validation`, `authentication`, `no exposed secrets`, `error handling`) with `"No issue found"`, `"Needs review"` (with line numbers), or `"Not applicable"`.
4. **Code Outline & Suggested Tests**: Extracts `functions`, `imports` (including `require()`), and `routes` (`app.get`, `router.post`, etc.), and generates `suggestedTests` (`input` + `expected`). Outlines never count as the developer's explanation.

### D. Status Flow & Review & Confirm (`/entries/:id` & `/dashboard`)
Status is controlled strictly by the server:
- **`Needs review`**: Syntax error or at least one finding detected.
- **`Auto-checked`**: No syntax errors and no known patterns found *(explicitly noted in the UI as not guaranteeing the code is correct)*.
- **`Verified`**: Developer confirms the entry and no test case is failing:
  - For **`Auto-checked`** entries: check the review checkbox and click **Confirm & Verify** (or use **Confirm Selected** bulk confirm on the Dashboard after the warning prompt).
  - For **`Needs review`** entries: write a **20+ character note** for each finding before confirming.

### E. Optional Test Cases & Code Change Reset
- **Test Cases**: Optional. When added, `input`, `expected`, and `actual` are required, and `passed` is unchecked (`false`) by default. Developers can click **Accept Suggestion** to pre-fill `input` and `expected`, run the test, and enter `actual`. Any failing test (`passed: false`) blocks `Verified` and reverts status.
- **Code Change Reset**: Editing and saving different `code` triggers a confirmation warning, deletes all test cases for that entry, clears `developerConfirmed` and `findingNotes`, and reruns `@babel/parser` + the risk scan.

---

## 4. API Endpoints
- `POST /api/auth/register` — `{ email, password }` → `{ token }`
- `POST /api/auth/login` — `{ email, password }` → `{ token }`
- `GET /api/auth/me` — Returns current user
- `GET /api/entries` — List current user's entries
- `POST /api/entries` — Create entry + run static analysis
- `GET /api/entries/:id` — Get single entry
- `PUT /api/entries/:id` — Update entry (reruns analysis & resets confirmations if `code` changed)
- `DELETE /api/entries/:id` — Delete entry and its test cases
- `POST /api/entries/:id/confirm` — Confirm entry (`findingNotes` required if findings exist)
- `POST /api/entries/bulk-confirm` — Bulk confirm selected `Auto-checked` entries
- `GET /api/entries/:entryId/testcases` — List test cases for entry
- `POST /api/entries/:entryId/testcases` — Add test case (`input`, `expected`, `actual` required)
- `PUT /api/entries/:entryId/testcases/:id` — Update test case
- `DELETE /api/entries/:entryId/testcases/:id` — Delete test case

---

## 5. Run Commands
```powershell
# Terminal 1: Backend
cd server
npm start

# Terminal 2: Frontend
cd client
npm run dev
```

## 6. Setup
Requires Node.js 18+ and MongoDB (local or Atlas).

```bash
git clone https://github.com/Balu-parasa/DevProof.git
cd DevProof/server && npm install
cd ../client && npm install
```

Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and `JWT_SECRET`.

## 7. AI Development Experience
I used Code0 for the initial backend and Antigravity for later fixes and features.

1. **Database models.** Code0 help: generated the Mongoose schemas. I verified: reviewed the fields and found `explanation` was required. Outcome: made it optional so new entries can be created.
2. **Authentication API.** Code0 help: generated register and login with bcrypt and JWT. I verified: tested registration and login. Outcome: working token-based login.
3. **Entry API.** Code0 help: generated the CRUD routes. I verified: reviewed the code and found editing code deleted the entry. Outcome: fixed using Antigravity and retested.

## 8. Known Limitations
- The scan is pattern-based and can miss problems or raise false alarms.
- Uploaded code is never executed; test results are entered by the user.
- Uploads are limited to 20 JS/TS files of 100 KB each.

## 9. Screenshots

![Landing page](screenshots/landing.png)
![Dashboard](screenshots/dashboard.png)
![Needs review](screenshots/needs-review.png)
![Verified entry](screenshots/verified.png)
