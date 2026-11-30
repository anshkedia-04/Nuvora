import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { createMock } = vi.hoisted(() => ({
  createMock: vi.fn(),
}));

vi.mock('groq-sdk', () => {
  class MockGroq {
    chat = {
      completions: {
        create: createMock,
      },
    };
  }
  return { default: MockGroq };
});

import { createApp } from '../src/app';
import { User } from '../src/models/User';
import { DocumentModel } from '../src/models/Document';

const app = createApp();
let mongoServer: MongoMemoryServer | null = null;

async function registerAndGetToken(name: string, email: string, password = 'Password123!') {
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  expect(res.status).toBe(201);
  return {
    token: res.body.data.token as string,
    user: res.body.data.user as { _id: string; name: string; email: string },
  };
}

describe('Ajaia Docs AI Endpoints (/api/ai/*)', () => {
  beforeAll(async () => {
    try {
      mongoServer = await MongoMemoryServer.create();
      await mongoose.connect(mongoServer.getUri());
    } catch {
      const testUri = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/ajaia_docs_test';
      await mongoose.connect(testUri);
    }
  });

  beforeEach(async () => {
    await DocumentModel.deleteMany({});
    await User.deleteMany({});
    createMock.mockReset();
    process.env.GROQ_API_KEY = 'gsk_test_valid_mock_key_12345';
    process.env.GROQ_MODEL = 'llama-3.3-70b-versatile';
  });

  afterAll(async () => {
    delete process.env.GROQ_API_KEY;
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('rejects unauthenticated requests and unauthorized access to private documents', async () => {
    const unauth = await request(app).post('/api/ai/write').send({ prompt: 'Hello' });
    expect(unauth.status).toBe(401);

    const owner = await registerAndGetToken('Owner User', 'owner@ai.demo');
    const outsider = await registerAndGetToken('Outsider User', 'outsider@ai.demo');

    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Private Strategy' });
    const docId = createRes.body.data.document._id as string;

    const outsiderAsk = await request(app)
      .post('/api/ai/ask-document')
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ documentId: docId, question: 'What is in here?' });
    expect(outsiderAsk.status).toBe(403);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('rejects empty prompts and returns friendly errors for missing or invalid API keys', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@ai.demo');

    const emptyWrite = await request(app)
      .post('/api/ai/write')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ prompt: '   ' });
    expect(emptyWrite.status).toBe(400);
    expect(emptyWrite.body.error.code).toBe('VALIDATION_ERROR');

    // Missing API key
    process.env.GROQ_API_KEY = '';
    const missingKeyRes = await request(app)
      .post('/api/ai/write')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ prompt: 'Draft an executive summary' });
    expect(missingKeyRes.status).toBe(503);
    expect(missingKeyRes.body.error.code).toBe('AI_NOT_CONFIGURED');

    // Invalid API key (401 from Groq)
    process.env.GROQ_API_KEY = 'gsk_invalid_key';
    createMock.mockRejectedValueOnce({ status: 401, message: 'Invalid API Key' });
    const invalidKeyRes = await request(app)
      .post('/api/ai/write')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ prompt: 'Draft an executive summary' });
    expect(invalidKeyRes.status).toBe(502);
    expect(invalidKeyRes.body.error.code).toBe('AI_AUTH_ERROR');
  });

  it('generates structured TipTap JSON for AI Write and strips unsafe HTML tags', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@ai.demo');

    createMock.mockResolvedValueOnce({
      model: 'llama-3.3-70b-versatile',
      usage: { prompt_tokens: 45, completion_tokens: 80, total_tokens: 125 },
      choices: [
        {
          message: {
            content: JSON.stringify({
              blocks: [
                { type: 'heading', level: 1, text: 'Healthcare App Proposal' },
                {
                  type: 'paragraph',
                  text: 'A modern <script>alert(1)</script>patient portal for clinics.',
                },
                {
                  type: 'bulletList',
                  items: ['HIPAA-ready architecture', 'Real-time scheduling'],
                },
              ],
            }),
          },
        },
      ],
    });

    const res = await request(app)
      .post('/api/ai/write')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ prompt: 'Write a healthcare management proposal' });

    expect(res.status).toBe(200);
    expect(res.body.data.usage.totalTokens).toBe(125);
    expect(res.body.data.tiptapDoc.type).toBe('doc');
    expect(res.body.data.tiptapDoc.content[0].type).toBe('heading');
    expect(res.body.data.tiptapDoc.content[2].type).toBe('bulletList');
    expect(JSON.stringify(res.body.data.tiptapDoc)).not.toContain('<script>');
  });

  it('improves selected text, summarizes saved document content, and grounds Ask AI in document context', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@ai.demo');
    const viewer = await registerAndGetToken('Rahul Mehta', 'rahul@ai.demo');

    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title: 'Q3 Launch Checklist',
        content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Action item: Finalize Render deployment by Friday with Priya.',
                },
              ],
            },
          ],
        },
      });
    const docId = createRes.body.data.document._id as string;

    await request(app)
      .post(`/api/documents/${docId}/share`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'rahul@ai.demo', permission: 'viewer' });

    // Improve writing
    createMock.mockResolvedValueOnce({
      model: 'llama-3.3-70b-versatile',
      usage: { prompt_tokens: 20, completion_tokens: 25, total_tokens: 45 },
      choices: [{ message: { content: JSON.stringify({ text: 'Improved crisp sentence.' }) } }],
    });

    const improveRes = await request(app)
      .post('/api/ai/improve')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ documentId: docId, text: 'This sentence is kinda messy.' });
    expect(improveRes.status).toBe(200);
    expect(improveRes.body.data.text).toBe('Improved crisp sentence.');
    expect(improveRes.body.data.canApplyToDocument).toBe(true);

    // Summarization reads saved DB content
    createMock.mockResolvedValueOnce({
      model: 'llama-3.3-70b-versatile',
      usage: { prompt_tokens: 30, completion_tokens: 40, total_tokens: 70 },
      choices: [
        {
          message: {
            content: JSON.stringify({
              blocks: [
                { type: 'heading', level: 2, text: 'Summary' },
                { type: 'bulletList', items: ['Finalize Render deployment by Friday'] },
              ],
            }),
          },
        },
      ],
    });

    const summarizeRes = await request(app)
      .post('/api/ai/summarize')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ documentId: docId, style: 'bullet' });
    expect(summarizeRes.status).toBe(200);
    const summarizeCallArg = createMock.mock.calls[1][0];
    expect(summarizeCallArg.messages[1].content).toContain('Finalize Render deployment by Friday');

    // Viewer can ask AI questions (gets canApplyToDocument: false) and cannot PATCH document
    createMock.mockResolvedValueOnce({
      model: 'llama-3.3-70b-versatile',
      usage: { prompt_tokens: 35, completion_tokens: 20, total_tokens: 55 },
      choices: [
        {
          message: {
            content: 'Action item: Finalize Render deployment by Friday with Priya.',
          },
        },
      ],
    });

    const viewerAsk = await request(app)
      .post('/api/ai/ask-document')
      .set('Authorization', `Bearer ${viewer.token}`)
      .send({ documentId: docId, question: 'What are the action items?' });
    expect(viewerAsk.status).toBe(200);
    expect(viewerAsk.body.data.canApplyToDocument).toBe(false);
    expect(viewerAsk.body.data.answer).toContain('Render deployment');

    const viewerPatch = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${viewer.token}`)
      .send({
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Viewer overwrite' }] }],
        },
      });
    expect(viewerPatch.status).toBe(403);
  });

  it('supports change-tone, fix-grammar, continue, and generate-title endpoints', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@ai.demo');

    createMock
      .mockResolvedValueOnce({
        model: 'llama-3.3-70b-versatile',
        choices: [{ message: { content: JSON.stringify({ text: 'Formal phrasing here.' }) } }],
      })
      .mockResolvedValueOnce({
        model: 'llama-3.3-70b-versatile',
        choices: [{ message: { content: JSON.stringify({ text: 'Corrected grammar here.' }) } }],
      })
      .mockResolvedValueOnce({
        model: 'llama-3.3-70b-versatile',
        choices: [
          {
            message: {
              content: JSON.stringify({
                blocks: [{ type: 'paragraph', text: 'Next logical paragraph.' }],
              }),
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        model: 'llama-3.3-70b-versatile',
        choices: [{ message: { content: JSON.stringify({ title: 'Executive Launch Plan' }) } }],
      });

    const toneRes = await request(app)
      .post('/api/ai/change-tone')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ text: 'Hey let us do this!', tone: 'formal' });
    expect(toneRes.status).toBe(200);
    expect(toneRes.body.data.text).toBe('Formal phrasing here.');

    const grammarRes = await request(app)
      .post('/api/ai/fix-grammar')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ text: 'Me goes to store.' });
    expect(grammarRes.status).toBe(200);
    expect(grammarRes.body.data.text).toBe('Corrected grammar here.');

    const continueRes = await request(app)
      .post('/api/ai/continue')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ text: 'Initial intro.' });
    expect(continueRes.status).toBe(200);
    expect(continueRes.body.data.text).toBe('Next logical paragraph.');

    const titleRes = await request(app)
      .post('/api/ai/generate-title')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ text: 'Product launch plan for Q3.' });
    expect(titleRes.status).toBe(200);
    expect(titleRes.body.data.title).toBe('Executive Launch Plan');
  });
});
