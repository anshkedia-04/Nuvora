# AI Workflow & Engineering Verification

## 1. AI Tools & Models Used

- **Antigravity AI Coding Agent**: Used for architecture scaffolding, TypeScript code generation across Express/Mongoose and React/TipTap, test authoring, and documentation drafting.
- **Groq SDK (`groq-sdk`) in Production App**: Integrated into the Ajaia Docs backend (`server/src/services/groqService.ts`, `server/src/services/aiService.ts`) using `openai/gpt-oss-120b` (configurable via `GROQ_MODEL`).

---

## 2. How Groq Is Integrated in Ajaia Docs

- **Backend-Only API Key Isolation**: `GROQ_API_KEY` is read exclusively from backend environment variables (`server/src/config/env.ts`) and never exposed to the browser bundle.
- **Dedicated Prompt Modules (`server/src/prompts/`)**:
  - `writingPrompts.ts`: System prompts for AI Write, Generate Ideas, Custom Prompt, Improve/Rewrite/Shorten/Expand/Simplify, Fix Grammar, Change Tone, Continue Writing, and Generate Title.
  - `summarizationPrompts.ts`: Style-specific prompts for Short, Detailed, and Bullet Point summaries.
  - `documentChatPrompts.ts`: Strictly grounded Q&A prompt instructing the model to answer only from document context and never fabricate missing details.
- **Structured Output Validation & Safe TipTap Conversion**:
  - Generation prompts request structured JSON (`{ blocks: [...] }` or `{ text: "..." }`), which is validated via Zod in `aiService.ts`, stripped of any raw HTML tags, and safely converted into TipTap JSON nodes (`heading`, `paragraph`, `bulletList`, `orderedList`) rather than injecting raw model HTML.
- **Cost Control, Rate Limiting & Permissions**:
  - All `/api/ai/*` endpoints require JWT authentication (`authenticate`) and per-user rate limiting (`aiRateLimiter`, 30 req/min).
  - Document-aware AI requests verify ownership or collaborator access in MongoDB before reading document context.
  - Viewers can ask questions and preview summaries/generations (`canApplyToDocument: false`), while only Editors and Owners can insert or replace content in the document.
  - Request timeouts (`AbortController`), empty-input checks, context truncation limits, and friendly error mappings (`AI_NOT_CONFIGURED`, `AI_AUTH_ERROR`, `AI_RATE_LIMIT`, `AI_TIMEOUT`) protect user experience.

---

## 3. Code Modified, Constrained, or Rejected

- **Express v5 Type Compatibility**: Initial `req.params.id` usages failed `tsc` under `@types/express` v5; narrowed cleanly in `validateObjectId.ts` and controllers.
- **Mongoose Duplicate Index Warning**: Removed redundant `userSchema.index({ email: 1 })` where `unique: true` already created the index.
- **Editor Permissions Alignment**: Restricted document renaming and Trash/delete actions strictly to `owner`, and disabled AI document insertion/replacement for `viewer` roles.
- **No Fake Collaborator or Mocked AI Responses**: Production AI routes call the official Groq SDK directly; unit/integration tests mock `groq-sdk` only inside Vitest (`server/tests/ai.test.ts` and `client/src/tests/AiAssistantPanel.test.tsx`).

---

## 4. Verification & Testing

- **Backend TypeScript Compilation**: `npm --prefix server run build` (`tsc`)
- **Backend Automated Tests**: `npm --prefix server test` (Vitest + Supertest + `mongodb-memory-server`) covering auth, owner CRUD, Trash/Restore, version conflict detection, RBAC, 7 import formats, and all 8 `/api/ai/*` endpoints.
- **Frontend Production Build & Component Tests**: `npm --prefix client run build` (`tsc -b && vite build`) and `npm --prefix client test` covering `DocumentCard`, `ImportModal`, `exportDocument`, and `AiAssistantPanel`.
