import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Document as DocxDocument, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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

function buildMinimalPdfBuffer(text: string): Buffer {
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

describe('Ajaia Docs API - Auth, Permissions, Trash, Versioning & Multi-Format Import', () => {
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
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('rejects unauthenticated requests to protected document endpoints', async () => {
    const res = await request(app).get('/api/documents');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);

    const createRes = await request(app)
      .post('/api/documents')
      .send({ title: 'Unauthorized Doc' });
    expect(createRes.status).toBe(401);
  });

  it('supports owner CRUD, soft-delete to Trash, restore, and permanent deletion', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@test.demo');

    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Architecture Spec' });

    expect(createRes.status).toBe(201);
    const docId = createRes.body.data.document._id as string;
    expect(createRes.body.data.document.role).toBe('owner');
    expect(createRes.body.data.document.version).toBe(1);

    // Move to Trash (soft delete)
    const trashRes = await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(trashRes.status).toBe(200);
    expect(trashRes.body.data.permanent).toBe(false);

    // Not listed in active documents, appears in Trash filter
    const activeList = await request(app)
      .get('/api/documents?filter=all')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(activeList.body.data.documents).toHaveLength(0);

    const trashList = await request(app)
      .get('/api/documents?filter=trash')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(trashList.body.data.documents).toHaveLength(1);
    expect(trashList.body.data.documents[0]._id).toBe(docId);

    // Cannot open directly while trashed
    const trashedGet = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(trashedGet.status).toBe(404);

    // Restore from Trash
    const restoreRes = await request(app)
      .post(`/api/documents/${docId}/restore`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.document.isDeleted).toBe(false);

    // Accessible again
    const restoredGet = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(restoredGet.status).toBe(200);

    // Permanent delete
    const permDeleteRes = await request(app)
      .delete(`/api/documents/${docId}?permanent=true`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(permDeleteRes.status).toBe(200);
    expect(permDeleteRes.body.data.permanent).toBe(true);

    const afterDeleteRes = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(afterDeleteRes.status).toBe(404);
  });

  it('detects optimistic version conflicts when expectedVersion is stale', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@test.demo');
    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Concurrent Doc' });
    const docId = createRes.body.data.document._id as string;

    const firstPatch = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        expectedVersion: 1,
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First save' }] }],
        },
      });
    expect(firstPatch.status).toBe(200);
    expect(firstPatch.body.data.document.version).toBe(2);

    // Stale save claiming expectedVersion: 1 should return 409 VERSION_CONFLICT
    const stalePatch = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        expectedVersion: 1,
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Stale save' }] }],
        },
      });
    expect(stalePatch.status).toBe(409);
    expect(stalePatch.body.error.code).toBe('VERSION_CONFLICT');
    expect(stalePatch.body.error.details.latestDocument.version).toBe(2);
  });

  it('enforces sharing permissions: editor can edit content, viewer cannot edit, unrelated user cannot access', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@test.demo');
    const editor = await registerAndGetToken('Priya Sharma', 'priya@test.demo');
    const viewer = await registerAndGetToken('Rahul Mehta', 'rahul@test.demo');
    const outsider = await registerAndGetToken('Outsider User', 'outsider@test.demo');

    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Product Roadmap' });
    const docId = createRes.body.data.document._id as string;

    await request(app)
      .post(`/api/documents/${docId}/share`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'priya@test.demo', permission: 'editor' });

    await request(app)
      .post(`/api/documents/${docId}/share`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'rahul@test.demo', permission: 'viewer' });

    const outsiderGet = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderGet.status).toBe(403);

    const editorPatch = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${editor.token}`)
      .send({
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Edited by Priya' }] }],
        },
      });
    expect(editorPatch.status).toBe(200);

    const editorRename = await request(app)
      .patch(`/api/documents/${docId}/rename`)
      .set('Authorization', `Bearer ${editor.token}`)
      .send({ title: 'Hijacked Title' });
    expect(editorRename.status).toBe(403);

    const editorTrash = await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${editor.token}`);
    expect(editorTrash.status).toBe(403);

    const viewerPatch = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${viewer.token}`)
      .send({
        content: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Viewer tamper' }] }],
        },
      });
    expect(viewerPatch.status).toBe(403);
  });

  it('imports .md, .txt, .html, .docx, .pdf, .json, and .csv files and rejects unsupported files', async () => {
    const owner = await registerAndGetToken('Ansh Kedia', 'ansh@test.demo');

    // .md
    const mdRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', Buffer.from('# Launch Plan\n\n- **Step 1**: Verify', 'utf-8'), {
        filename: 'launch-plan.md',
        contentType: 'text/markdown',
      });
    expect(mdRes.status).toBe(201);
    expect(mdRes.body.data.document.content.content[0].type).toBe('heading');

    // .txt
    const txtRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', Buffer.from('Hello Ajaia\nSecond line', 'utf-8'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(txtRes.status).toBe(201);
    expect(txtRes.body.data.document.content.content).toHaveLength(2);

    // .html
    const htmlRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach(
        'file',
        Buffer.from('<h1>HTML Spec</h1><p>With <strong>bold</strong> text.</p>', 'utf-8'),
        {
          filename: 'spec.html',
          contentType: 'text/html',
        }
      );
    expect(htmlRes.status).toBe(201);
    expect(htmlRes.body.data.document.title).toBe('spec');
    expect(htmlRes.body.data.document.content.content[0].type).toBe('heading');

    // .docx
    const docxDoc = new DocxDocument({
      sections: [
        {
          children: [
            new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Word Title')] }),
            new Paragraph({ children: [new TextRun({ text: 'Word Body', bold: true })] }),
          ],
        },
      ],
    });
    const docxBuffer = await Packer.toBuffer(docxDoc);
    const docxRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', docxBuffer, {
        filename: 'proposal.docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    expect(docxRes.status).toBe(201);
    expect(docxRes.body.data.document.title).toBe('proposal');
    expect(JSON.stringify(docxRes.body.data.document.content)).toContain('Word Title');

    // .pdf
    const pdfBuffer = buildMinimalPdfBuffer('Hello PDF World');
    const pdfRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', pdfBuffer, {
        filename: 'brief.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfRes.status).toBe(201);
    expect(pdfRes.body.data.document.title).toBe('brief');
    expect(JSON.stringify(pdfRes.body.data.document.content)).toContain('Hello PDF World');

    // .json
    const jsonPayload = JSON.stringify({
      title: 'Exported',
      content: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'From JSON' }] }],
      },
    });
    const jsonRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', Buffer.from(jsonPayload, 'utf-8'), {
        filename: 'backup.json',
        contentType: 'application/json',
      });
    expect(jsonRes.status).toBe(201);
    expect(JSON.stringify(jsonRes.body.data.document.content)).toContain('From JSON');

    // .csv
    const csvRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', Buffer.from('Name,Role\nAnsh,Owner\nPriya,Editor', 'utf-8'), {
        filename: 'team.csv',
        contentType: 'text/csv',
      });
    expect(csvRes.status).toBe(201);
    expect(csvRes.body.data.document.content.content[1].type).toBe('bulletList');

    // Unsupported extension (.exe)
    const invalidRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${owner.token}`)
      .attach('file', Buffer.from('MZ', 'utf-8'), {
        filename: 'program.exe',
        contentType: 'application/octet-stream',
      });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
  });
});
