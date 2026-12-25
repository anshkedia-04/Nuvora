# AI Workflow Note — Nuvora

## 1. AI Tools Used
- **Antigravity AI Coding Agent**: Used for initial TypeScript scaffolding, Express/Mongoose CRUD boilerplate, TipTap editor components, test generation, and doc drafting.
- **Groq SDK (`openai/gpt-oss-120b`)**: Integrated into the backend API (`server/src/services/groqService.ts` & `aiService.ts`) to power Nuvora's in-editor AI Writing Assistant and Document Q&A.

---

## 2. Where AI Materially Sped Up Work
- **Multi-format parsing & export**: Quickly scaffolded converters for `.txt`, `.md`, `.html`, `.docx`, `.pdf`, `.json`, and `.csv` into TipTap JSON, plus `.docx`/Markdown/HTML export serializers.
- **UI & component boilerplate**: Accelerated Tailwind CSS layout iteration, modal scaffolding (`ImportModal`, `ShareModal`, `ConfirmModal`), and Zustand store wiring.
- **Test scaffolding**: Generated initial Vitest + Supertest integration cases for RBAC, Trash, and AI endpoints.

---

## 3. What AI Output Was Changed or Rejected
- **Express v5 param types**: AI-generated `req.params.id` calls failed `tsc` under `@types/express` v5 (`string | string[]`); narrowed explicitly in `validateObjectId.ts` and controllers.
- **Editor vs. Owner permissions**: Tightened AI-generated authorization so `editor` collaborators cannot rename or trash documents (Owner only), and `viewer` users cannot insert AI output into documents.
- **Groq model & token budget**: Switched from `llama-3.3-70b-versatile` (unavailable on the active Groq key) to `openai/gpt-oss-120b` after querying the Groq models API, and raised `generateTitle` `max_tokens` from `80` to `400` so reasoning tokens didn't truncate titles.
- **Production proxy & safety fixes**: Added `app.set('trust proxy', 1)` for Render rate limiting, `npm install --include=dev` in `render.yaml`, side-by-side AI panel docking (`md:static`), and strict Zod JSON validation + HTML tag stripping instead of inserting raw model HTML.
- **No mocked AI in production**: Rejected stubbed responses; all `/api/ai/*` routes call Groq directly (mocked only inside Vitest).

---

## 4. How Implementation Was Verified
- **Automated Tests**: `14/14` backend tests (Vitest + Supertest + `mongodb-memory-server`) and `8/8` frontend tests (Vitest + React Testing Library) passing.
- **Production Builds**: `tsc` (server) and `tsc -b && vite build` (client) passing with zero errors.
- **Live E2E QA**: Tested directly on `https://nuvora-ruby.vercel.app` + `https://nuvora-api-hq25.onrender.com` + MongoDB Atlas (registration, demo login, live Groq AI generation, reload persistence, sharing search, Trash/Restore, and Viewer read-only enforcement).
