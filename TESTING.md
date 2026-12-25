# DevProof QA Testing Log

All API tests below were executed against the running Express + MongoDB server (`server/index.js`).

| # | Test | Expected Result | Actual Result | Status |
|---|------|-----------------|---------------|--------|
| 1 | Register user (`POST /api/auth/register`) | `201` with JWT token | Returned JWT token | Pass |
| 2 | Login user (`POST /api/auth/login`) | `200` with JWT token | Returned JWT token | Pass |
| 3 | Login with wrong password | `400` Invalid credentials | Returned `400` | Pass |
| 4 | Create clean entry + tamper `status`, `riskLevel`, `findings` | Server ignores tampered fields, sets `Auto-checked`, `Low`, `0` findings | `status=Auto-checked`, `risk=Low`, `findings=0` | Pass |
| 5 | Bulk confirm 2 `Auto-checked` entries (`POST /api/entries/bulk-confirm`) | Both confirmed (`confirmedIds.Count = 2`) | `confirmedIds.Count = 2` | Pass |
| 6 | Create entry with syntax error (`const x = ;`) | `Needs review`, `Syntax error` finding | `status=Needs review`, `rule=Syntax error` | Pass |
| 7 | Create entry with hardcoded password | `Needs review`, `Hardcoded secret` finding | `status=Needs review`, `rule=Hardcoded secret` | Pass |
| 8 | Confirm `Needs review` entry without notes | `400` error | Returned `400` | Pass |
| 9 | Confirm `Needs review` entry with 20+ char note | `200`, status becomes `Verified` | `status=Verified` | Pass |
| 10 | Add failing test case (`passed: false`) to `Verified` entry | Reverts `Verified` to `Needs review` | `status=Needs review` | Pass |
| 11 | Edit code to clean snippet (`const ok = 1;`) | Clears tests & confirmation, reruns scan → `Auto-checked` | `status=Auto-checked`, `tests=0` | Pass |
| 12 | Request entry with invalid ObjectId (`not-an-id`) | `400` Invalid ID | Returned `400` | Pass |
| 13 | Second user tries GET, confirm, and bulk-confirm on User 1's entry | `404` on GET/confirm, `0` confirmed on bulk-confirm | `404`, `404`, `confirmedIds.Count = 0` | Pass |
| 14 | Delete entry (`DELETE /api/entries/:id`) | `200` Entry deleted | `Entry deleted` | Pass |
| 15 | Frontend production build (`cd client && npm run build`) | Clean Vite build with 0 errors | `43 modules transformed`, built cleanly | Pass |
