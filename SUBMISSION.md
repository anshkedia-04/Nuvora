# Nuvora — Submission Summary

## Deliverables

- **Source code**:
  - Frontend SPA: `client/`
  - Backend REST API: `server/`
  - Root scripts & deployment config: `package.json`, `render.yaml`, `client/vercel.json`
- **Documentation**:
  - `README.md` — Setup, environment variables, demo credentials, supported upload/export formats, API overview, and deployment guide
  - `ARCHITECTURE.md` — System architecture, database design, auth, persistence, sharing model, AI integration, and tradeoffs
  - `AI_WORKFLOW.md` — AI tools used, Groq integration details, manual modifications, verification methodology, and limitations
- **Automated tests**:
  - Backend integration & unit tests (14 tests across 3 files): `server/tests/documents.test.ts`, `server/tests/importAndParser.test.ts`, `server/tests/ai.test.ts`
  - Frontend unit & component tests (8 tests across 4 files): `client/src/tests/DocumentCard.test.tsx`, `client/src/tests/ImportModal.test.tsx`, `client/src/tests/exportDocument.test.ts`, `client/src/tests/AiAssistantPanel.test.tsx`
- **Demo credentials**:
  - `ansh@ajaia.demo` / `AjaiaDemo123!`
  - `priya@ajaia.demo` / `AjaiaDemo123!`
  - `rahul@ajaia.demo` / `AjaiaDemo123!`
- **Live application URL**: *Running locally at `http://localhost:5173` (external deployment intentionally skipped per local setup preference; Vercel + Render configs ready in `client/vercel.json` and `render.yaml`)*
- **Backend API URL**: *Running locally at `http://localhost:5000/api`*
- **Walkthrough video URL**: *Pending recording — see `WALKTHROUGH_URL.txt`*
- **Screenshots or demo GIF**: *Not yet captured externally; local UI verified via live browser QA*
