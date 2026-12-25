# Nuvora — Submission Summary

## Live Links
- **Live Product URL (Vercel)**: https://nuvora-ruby.vercel.app
- **Backend API URL (Render)**: https://nuvora-api-hq25.onrender.com/api (Health Check: https://nuvora-api-hq25.onrender.com/api/health)
- **Database**: MongoDB Atlas (M0 Free Tier)
- **Walkthrough Video URL**: https://www.loom.com/share/b8b6b8b2028e4dd3823be91acd6624d2 *(also saved in `WALKTHROUGH_URL.txt` & `LIVE_PRODUCT_URL.txt`)*

## Demo Credentials
All seeded accounts share the password **`AjaiaDemo123!`**:
- **Ansh Kedia**: `ansh@ajaia.demo`
- **Priya Sharma**: `priya@ajaia.demo`
- **Rahul Mehta**: `rahul@ajaia.demo`

## Included Deliverables
- **Source Code**:
  - `client/` — React 19, Vite, TypeScript, Tailwind CSS v4, Zustand, TipTap SPA (`vercel.json` included)
  - `server/` — Node.js, Express.js, TypeScript, Mongoose, JWT, Multer, Groq SDK REST API (`render.yaml` included)
  - `package.json` — Root install, dev, seed, build, and test scripts
- **Documentation**:
  - `README.md` — Product overview, local setup, environment variables, demo credentials, supported formats, API overview, and deployment guide
  - `ARCHITECTURE.md` — System architecture, database schema & indexes, auth, TipTap persistence, RBAC sharing, Groq integration, tradeoffs, and next steps
  - `AI_WORKFLOW.md` — AI tools used, Groq architecture, code changes/rejections, and verification methodology
  - `SUBMISSION.md` — This manifest
  - `WALKTHROUGH_URL.txt` — Walkthrough video URL file
- **Automated Tests**:
  - Backend (14 tests across 3 files): `server/tests/documents.test.ts`, `server/tests/importAndParser.test.ts`, `server/tests/ai.test.ts`
  - Frontend (8 tests across 4 files): `client/src/tests/DocumentCard.test.tsx`, `client/src/tests/ImportModal.test.tsx`, `client/src/tests/exportDocument.test.ts`, `client/src/tests/AiAssistantPanel.test.tsx`
- **Screenshots**:
  - `screenshots/01-login.png` — Login & seeded demo quick-fill accounts
  - `screenshots/02-dashboard.png` — Bento Overview dashboard, recent pastel cards & Groq AI promo card
  - `screenshots/03-editor-ai.png` — TipTap document editor with docked Groq AI Writing Assistant panel
  - `screenshots/04-sharing-modal.png` — Role-based document sharing modal (Owner / Editor / Viewer)

## Scope & Status
- **Working End-to-End**: Registration/JWT auth, document CRUD + rename, rich-text TipTap editing + debounced auto-save + version conflict detection, multi-format import (`.txt`, `.md`, `.html`, `.docx`, `.pdf`, `.json`, `.csv`), multi-format export (`.docx`, `.md`, `.html`, `.txt`, `.json`, Print/PDF), Owner/Editor/Viewer RBAC sharing, recoverable Trash, and Groq AI Writing Assistant + grounded Ask AI chat.
- **Intentionally Deprioritized**: Real-time multi-cursor CRDT sync (WebSockets/Yjs), inline comment threads, and multi-revision diff history.
- **Next 2–4 Hours**: Add Yjs WebSocket collaboration for live presence/cursors, version snapshot restore history, and inline comment threads.
