# Nuvora — Architecture & Technical Design

## 1. System Overview

Nuvora is structured as a clean two-tier TypeScript application with strict separation between the React SPA (`client/`) and the Express/MongoDB REST API (`server/`).

```
┌───────────────────────────────┐        HTTPS / REST + JWT        ┌─────────────────────────────────┐
│        React + Vite SPA       │ ───────────────────────────────▶ │      Express.js REST API        │
│  TipTap + Zustand + Tailwind  │ ◀─────────────────────────────── │  Zod + Multer + Auth + RBAC     │
└───────────────────────────────┘                                  └───────────────┬─────────────────┘
                                                                                   │ Mongoose ODM
                                                                                   ▼
                                                                   ┌─────────────────────────────────┐
                                                                   │      MongoDB / Atlas            │
                                                                   │   Users & Documents (TipTap)    │
                                                                   └─────────────────────────────────┘
```

---

## 2. Frontend & Backend Responsibilities

### Frontend (`client/src/`)
- **`services/`**: Typed Axios client with bearer-token injection and centralized API error extraction. UI components never hardcode URLs or raw `fetch` logic.
- **`store/`**: Zustand stores (`authStore`, `documentStore`) manage authenticated session state, document listings, filters, and optimistic/local list synchronization.
- **`pages/`**: Route-level views (`LoginPage`, `RegisterPage`, `DashboardPage`, `DocumentEditorPage`) wrapped in `ProtectedRoute` for authenticated access.
- **`components/`**: Focused, reusable presentation and modal components (`DocumentCard`, `ImportModal`, `ShareModal`, `EditorToolbar`, `ConfirmModal`).

### Backend (`server/src/`)
- **`models/`**: Mongoose schemas with schema-level validation and indexes.
- **`middleware/`**: JWT authentication (`authenticate`), ObjectId parameter validation (`validateObjectId`), Multer memory-buffer upload filtering (`uploadDocumentMiddleware`), and centralized error handling (`errorHandler`).
- **`services/`**: Pure authorization helpers (`getUserRoleForDocument`, `canUserEditContent`, `canUserManageDocument`) and consistent response DTO formatting (`formatDocumentResponse`).
- **`controllers/` & `routes/`**: Zod-validated request parsing, permission checks, and MongoDB persistence.

---

## 3. Database Design

### `User` Collection
- `_id`: ObjectId
- `name`: String (2–80 chars)
- `email`: String (unique, lowercase, indexed)
- `passwordHash`: String (`select: false` so hashes are never returned by default)
- `avatar`: String (default initials)
- `createdAt`, `updatedAt`: Timestamps

### `Document` Collection
- `_id`: ObjectId
- `title`: String (1–200 chars, default `"Untitled Document"`)
- `content`: Mixed TipTap JSON validated to have `{ type: 'doc', content: [...] }`
- `owner`: ObjectId ref `User`
- `sharedWith`: Array of `{ userId: ObjectId ref User, permission: 'editor' | 'viewer', sharedAt: Date }`
- `version`: Number (optimistic concurrency version incremented on save)
- `isDeleted`: Boolean (`default: false`, supports recoverable Trash)
- `deletedAt`: Date | null
- `createdAt`, `updatedAt`: Timestamps
- **Indexes**:
  - `{ owner: 1, isDeleted: 1, updatedAt: -1 }` — fast "My Documents" & "Trash" queries
  - `{ 'sharedWith.userId': 1, isDeleted: 1, updatedAt: -1 }` — fast "Shared With Me" queries
  - `{ updatedAt: -1 }` — fast recent documents sorting

---

## 4. Authentication & Security

- Passwords are hashed with `bcryptjs` (salt rounds: 10).
- Login issues a signed JWT (`userId`, `email`) verified on every private endpoint by `authenticate`.
- All route `:id` and `:userId` parameters are validated as valid MongoDB ObjectIds before hitting Mongoose queries.
- Client-supplied `owner` or `role` fields are ignored on document creation; ownership is always derived from `req.user._id`.
- Helmet sets secure HTTP headers; CORS restricts origins to `CLIENT_URL`.

---

## 5. Document Persistence & Auto-Save

- TipTap stores documents as structured ProseMirror JSON (`editor.getJSON()`), preserving headings, lists, marks (bold, italic, underline), and alignment attributes without HTML sanitization pitfalls.
- In `DocumentEditorPage`, edits trigger an 800 ms debounced `PATCH /api/documents/:id` call.
- A `lastSavedContentRef` stores the serialized JSON string of the last persisted snapshot. If an update matches `lastSavedContentRef`, the save request is skipped to eliminate redundant network traffic.
- Explicit save states (`Saving...`, `Saved`, `Unsaved changes`, `Save failed` with one-click retry) and `Ctrl/Cmd+S` immediate save provide clear feedback.

---

## 6. Sharing & Role-Based Permissions

Every document resolves the current user's effective role on the server:
- **Owner (`doc.owner === userId`)**: Full access — read, edit content, rename title, delete document, invite/update/remove collaborators.
- **Editor (`sharedWith.permission === 'editor'`)**: Can read and update document content (`PATCH /api/documents/:id`). Blocked (`403 Forbidden`) from renaming, deleting, or modifying sharing settings.
- **Viewer (`sharedWith.permission === 'viewer'`)**: Read-only access (`GET /api/documents/:id`). Editor canvas is locked (`editable: false`) on the frontend and all mutation endpoints reject with `403 Forbidden` on the backend.
- **Unrelated Users**: Receive `403 Forbidden` on all document and share endpoints.

---

## 7. Key Tradeoffs & Prioritization

1. **Debounced Auto-Save vs. Real-Time WebSockets/CRDTs**:
   - *Decision*: Implemented REST-based debounced auto-save with structured TipTap JSON instead of Yjs/WebSockets.
   - *Why*: Within a 5-hour MVP budget, reliable persistence, strict backend RBAC, and clean error states deliver far more product value than half-finished real-time cursor sync. The TipTap JSON schema cleanly supports adding a Yjs provider later.
2. **In-Memory Multer Upload vs. Disk Storage**:
   - *Decision*: Used `multer.memoryStorage()` with a strict 2 MB limit and `.txt`/`.md` extension + MIME filtering.
   - *Why*: Cloud hosts like Render use ephemeral filesystems. Parsing small text/Markdown buffers directly in memory avoids orphaned temp files and keeps deployment stateless.
3. **Server-Side Markdown Parser vs. Client-Only Import**:
   - *Decision*: Built a dedicated `.txt`/`.md` to TipTap JSON converter on the backend.
   - *Why*: Guarantees valid, schema-checked TipTap JSON is persisted atomically in MongoDB upon upload, and keeps import logic reusable and unit-testable.
