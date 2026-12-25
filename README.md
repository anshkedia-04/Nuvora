# Nuvora

**Create. Collaborate. Get Work Done.**

Nuvora is a lightweight, AI-native collaborative document management platform inspired by Google Docs, Notion, and Linear. Users can create, edit, format, organize, import, export, and share rich-text documents with role-based permissions and Groq-powered writing assistance.

- **Live App**: https://nuvora-ruby.vercel.app
- **Backend Health Check**: https://nuvora-api-hq25.onrender.com/api/health
- **GitHub Repository**: https://github.com/anshkedia-04/Nuvora

---

## Features

- **Authentication & Protected Workspace**: Email/password registration and login with bcrypt password hashing and JWT authentication.
- **Document Dashboard**: Clean sidebar navigation (`All Documents`, `My Documents`, `Shared With Me`, `Recent`, `Trash`), real-time title search, document cards showing owner, sharing status, preview snippet, and relative timestamps, plus loading skeletons, empty states, recoverable Trash, and confirmation modals.
- **Rich-Text Editor (TipTap)**: Focused white document canvas with StarterKit, Underline, TextAlign, and Placeholder extensions. Supports Undo, Redo, Bold, Italic, Underline, Heading 1, Heading 2, Normal Paragraph, Bulleted List, Numbered List, Text Alignment (Left, Center, Right, Justify), Clear Formatting, live word/character count, and Print / Save as PDF.
- **Structured Persistence, Auto-Save & Conflict Detection**: Stores document content as structured TipTap JSON in MongoDB with debounced auto-save (`Saving...`, `Saved`, `Unsaved changes`, `Save failed`, `Version conflict`), dirty-checking, and optimistic version checks (`409 VERSION_CONFLICT`).
- **Multi-Format File Import & Export**: Import `.txt`, `.md`, `.html`, `.docx`, `.pdf`, `.json`, and `.csv` files (up to 5 MB) into editable TipTap JSON documents; export any document as `.docx`, `.md`, `.html`, `.txt`, `.json`, or Print/PDF.
- **Role-Based Sharing**: Share documents with other registered users by email with **Owner**, **Editor**, and **Viewer** permissions enforced on both the backend API and frontend UI.
- **Groq-Powered AI Writing Assistant**: Native AI sidebar & inline selection BubbleMenu powered by Groq (`openai/gpt-oss-120b`) for AI Write, Generate Ideas, Suggest Title, Improve Writing, Fix Grammar, Change Tone, Continue Writing, Summarize (Short / Detailed / Bullets), Custom Prompts, and grounded Document Chat (`Ask AI`).

---

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Zustand, TipTap, Lucide React, Sonner, Axios
- **Backend**: Node.js, Express.js, TypeScript, Mongoose ODM, JWT (`jsonwebtoken`), `bcryptjs`, Multer, Zod, Helmet, CORS
- **Database**: MongoDB (Local MongoDB or MongoDB Atlas)
- **Testing**: Vitest, Supertest, MongoDB Memory Server, React Testing Library

---

## Prerequisites

- **Node.js** v20+ (tested on v22.19.0)
- **npm** v10+
- **MongoDB** (local MongoDB Community Server running on `127.0.0.1:27017` OR a MongoDB Atlas connection string)

---

## Environment Variables

### Backend (`server/.env`)

Copy `server/.env.example` to `server/.env`:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/ajaia_docs
JWT_SECRET=replace-with-a-strong-random-secret-at-least-32-chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
SEED_DEMO_DATA=true
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
GROQ_TIMEOUT_MS=25000
```

### Frontend (`client/.env`)

Copy `client/.env.example` to `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Installation & Running Locally

1. **Install dependencies** (from project root):
   ```bash
   npm run install:all
   ```

2. **Seed demo users and documents** (optional—also runs automatically on server startup if the database is empty and `SEED_DEMO_DATA=true`):
   ```bash
   npm run seed
   ```

3. **Run the backend API server** (in terminal 1):
   ```bash
   npm run dev:server
   ```
   Backend runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

4. **Run the frontend Vite dev server** (in terminal 2):
   ```bash
   npm run dev:client
   ```
   Frontend runs at `http://localhost:5173`.

5. **Run production builds and automated tests**:
   ```bash
   npm run build
   npm test
   ```

---

## Demo Credentials

All seeded demo accounts share the same password:

- **Password**: `AjaiaDemo123!`
- **Accounts**:
  - **Ansh Kedia**: `ansh@ajaia.demo`
  - **Priya Sharma**: `priya@ajaia.demo`
  - **Rahul Mehta**: `rahul@ajaia.demo`

Seeded documents include shared collaborations across these accounts (for example, *Product Requirements Document* is owned by Ansh, shared with Priya as Editor and Rahul as Viewer).

---

## Supported Upload & Export Formats

### Import
- **Word Document**: `.docx` (converted via `mammoth` into structured headings, lists, and inline marks)
- **PDF Document**: `.pdf` (text extracted via `pdf-parse`)
- **Markdown**: `.md`, `.markdown`
- **HTML**: `.html`, `.htm`
- **Plain Text**: `.txt`
- **Structured Data**: `.json` (TipTap/Ajaia JSON or formatted JSON), `.csv`
- **Maximum File Size**: `5 MB`

### Export
- Word (`.docx`), Markdown (`.md`), HTML (`.html`), Plain Text (`.txt`), TipTap JSON (`.json`), and Print / Save as PDF (`window.print()`).

Unsupported formats and oversized files are rejected on both client and server with clear error messages.

---

## API Overview

### Health
- `GET /api/health` — API health check

### Authentication
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` — Fetch current authenticated user

### Users
- `GET /api/users/search?email=` — Search registered users by email or name

### Documents
- `GET /api/documents?filter=all|owned|shared|recent|trash&search=` — List accessible or trashed documents
- `POST /api/documents` — Create a new document
- `POST /api/documents/import` — Import `.txt`, `.md`, `.html`, `.docx`, `.pdf`, `.json`, or `.csv` file into a new document
- `GET /api/documents/:id` — Get document by ID (requires owner, editor, or viewer)
- `PATCH /api/documents/:id` — Update document content with optional `expectedVersion` conflict check (owner or editor)
- `PATCH /api/documents/:id/rename` — Rename document (owner only)
- `DELETE /api/documents/:id` — Move document to Trash, or pass `?permanent=true` to permanently delete (owner only)
- `POST /api/documents/:id/restore` — Restore a trashed document (owner only)

### Sharing
- `POST /api/documents/:id/share` — Share document with user (`editor` or `viewer`, owner only)
- `GET /api/documents/:id/shares` — List owner and collaborators
- `PATCH /api/documents/:id/share/:userId` — Update collaborator permission (owner only)
- `DELETE /api/documents/:id/share/:userId` — Remove collaborator (owner only)

### AI Assistant (Groq Backend Proxy, Rate-Limited)
- `POST /api/ai/write` — Draft structured content, brainstorm ideas, or run custom prompts
- `POST /api/ai/improve` — Improve, rewrite, shorten, expand, or simplify text
- `POST /api/ai/summarize` — Generate short, detailed, or bullet-point summaries
- `POST /api/ai/continue` — Continue writing from document or selection context
- `POST /api/ai/change-tone` — Rewrite text in 7 tones (professional, formal, casual, friendly, persuasive, academic, concise)
- `POST /api/ai/fix-grammar` — Proofread spelling, grammar, and punctuation
- `POST /api/ai/generate-title` — Suggest a concise title from document content
- `POST /api/ai/ask-document` — Grounded Q&A chat over the current document

---

## Deployment Instructions

### 1. Database (MongoDB Atlas)
1. Create a free M0 cluster on MongoDB Atlas.
2. Create a database user and allow network access (or `0.0.0.0/0` for Render free-tier dynamic IPs).
3. Copy the SRV connection string for `MONGODB_URI`.

### 2. Backend (Render)
1. Push this repository to GitHub (`.gitignore` already excludes `.env` files, `node_modules/`, and `dist/`).
2. Create a new **Web Service** on Render (or use the included `render.yaml` Blueprint).
3. Set Root Directory to `server`, Build Command to `npm install --include=dev && npm run build`, Start Command to `npm start`, Health Check Path to `/api/health`.
4. Configure environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas SRV string>`
   - `JWT_SECRET=<random 32+ char secret>`
   - `JWT_EXPIRES_IN=7d`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
   - `SEED_DEMO_DATA=true`
   - `GROQ_API_KEY=<your Groq API key>`
   - `GROQ_MODEL=openai/gpt-oss-120b`
   - `GROQ_TIMEOUT_MS=25000`
5. Verify `/api/health` returns `200 OK`.

### 3. Frontend (Vercel)
1. Import the repository in Vercel and set Root Directory to `client`.
2. Framework preset: **Vite** (Build Command: `npm run build`, Output Directory: `dist`).
3. Set environment variable `VITE_API_URL` to `https://<your-render-service>.onrender.com/api`.
4. Deploy, then copy your live Vercel URL back into Render's `CLIENT_URL` env var so CORS allows requests from your frontend.
5. `client/vercel.json` is already configured to serve static assets (`/nuvora-logo.jpg`, `/assets/*`) and rewrite SPA routes (`/documents/:id`, `/login`, etc.) to `index.html`.
