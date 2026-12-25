# Architecture Note — Nuvora

## 1. System Overview
Nuvora is a two-tier TypeScript application separating a **React + Vite SPA** (`client/`) from an **Express + MongoDB REST API** (`server/`).

```
React + Vite + TipTap (Vercel) ──HTTPS + JWT──▶ Express REST API + Groq SDK (Render) ──▶ MongoDB Atlas
```

- **Frontend (`client/src/`)**: React 19, TypeScript, Tailwind CSS v4, React Router, Zustand (`authStore`, `documentStore`), TipTap (`StarterKit`, `Underline`, `TextAlign`, `Placeholder`).
- **Backend (`server/src/`)**: Express.js, TypeScript, Mongoose ODM, `bcryptjs` + JWT auth, Zod validation, Multer (in-memory uploads), `express-rate-limit`, and `groq-sdk`.

---

## 2. Database & Persistence
- **`User`**: `name`, `email` (unique index), `passwordHash` (`select: false`), `avatar`.
- **`Document`**: `title`, `content` (structured TipTap `doc` JSON), `owner` (`ObjectId` ref `User`), `sharedWith` (`[{ userId, permission: 'editor' | 'viewer', sharedAt }]`), `version` (optimistic concurrency counter), `isDeleted` / `deletedAt` (recoverable Trash).
- **Auto-Save**: Editor changes debounce at `800 ms` (`PATCH /api/documents/:id`), skip unchanged snapshots via serialized JSON comparison, and check `expectedVersion` (`409 VERSION_CONFLICT` if stale).

---

## 3. Sharing & Access Control
Every request resolves the caller's role in `documentPermissions.ts` from MongoDB:
- **Owner**: Read, edit, rename, trash/restore/delete, and manage sharing permissions.
- **Editor**: Read and edit content (`PATCH /api/documents/:id`); blocked (`403`) from renaming, deleting, or managing shares.
- **Viewer**: Read-only (`403` on all edits); editor canvas is locked and AI panel allows preview/Q&A without modifying the document.
- **Unrelated Users**: Rejected with `403 Forbidden`.

---

## 4. File Handling & Groq AI Pipeline
- **Multi-Format Import & Export**: Multer parses uploads in memory (5 MB max) via `tiptapParser.ts` (`.txt`, `.md`, `.html`, `.docx` via `mammoth`, `.pdf` via `pdf-parse`, `.json`, `.csv`). Client exports to `.docx`, `.md`, `.html`, `.txt`, `.json`, and Print/PDF.
- **Groq AI Proxy**: `GROQ_API_KEY` stays strictly on the backend. Requests pass JWT auth, a `30 req/min` rate limiter, and MongoDB access checks. Model outputs (`openai/gpt-oss-120b`) are requested as JSON, validated with Zod, stripped of raw HTML, and converted safely into TipTap nodes.

---

## 5. Prioritization & Tradeoffs
- **Prioritized**: Reliable structured TipTap persistence, strict backend RBAC, multi-format import/export, recoverable Trash, optimistic conflict detection, and practical Groq AI tools.
- **Deprioritized**: Real-time multi-cursor CRDT sync (Yjs/WebSockets), inline comment threads, and full revision diff history—deliberately cut to ship a deeper, bug-free MVP within the timebox.
- **Next 2–4 Hours**: Add Yjs WebSocket live cursors, version snapshot history, and anchored comments.
