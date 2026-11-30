import bcrypt from 'bcryptjs';
import { User, buildDefaultAvatar } from '../models/User';
import { DocumentModel } from '../models/Document';

export const DEMO_PASSWORD = 'AjaiaDemo123!';

export const DEMO_USERS = [
  {
    name: 'Ansh Kedia',
    email: 'ansh@ajaia.demo',
  },
  {
    name: 'Priya Sharma',
    email: 'priya@ajaia.demo',
  },
  {
    name: 'Rahul Mehta',
    email: 'rahul@ajaia.demo',
  },
];

export async function seedDemoDatabase(options: { forceReset?: boolean } = {}): Promise<void> {
  const existingUserCount = await User.countDocuments();
  if (existingUserCount > 0 && !options.forceReset) {
    return;
  }

  if (options.forceReset) {
    await DocumentModel.deleteMany({});
    await User.deleteMany({});
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const createdUsers = [];
  for (const demoUser of DEMO_USERS) {
    let user = await User.findOne({ email: demoUser.email });
    if (!user) {
      user = await User.create({
        name: demoUser.name,
        email: demoUser.email,
        passwordHash,
        avatar: buildDefaultAvatar(demoUser.name),
      });
    }
    createdUsers.push(user);
  }

  const [ansh, priya, rahul] = createdUsers;

  const existingDocs = await DocumentModel.countDocuments();
  if (existingDocs > 0 && !options.forceReset) {
    return;
  }

  await DocumentModel.create([
    {
      title: 'Product Requirements Document',
      owner: ansh._id,
      sharedWith: [
        { userId: priya._id, permission: 'editor', sharedAt: new Date() },
        { userId: rahul._id, permission: 'viewer', sharedAt: new Date() },
      ],
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [{ type: 'text', text: 'Ajaia Docs — Product Requirements' }],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'A lightweight, collaborative document management workspace designed for fast writing, clean organization, and role-based sharing.',
              },
            ],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Core MVP Objectives' }],
          },
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [
                      { type: 'text', marks: [{ type: 'bold' }], text: 'Rich Text Editing: ' },
                      {
                        type: 'text',
                        text: 'Structured JSON persistence with debounced auto-save and formatting toolbar.',
                      },
                    ],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [
                      { type: 'text', marks: [{ type: 'bold' }], text: 'Role-Based Sharing: ' },
                      {
                        type: 'text',
                        text: 'Owner, Editor, and Viewer permissions enforced across API and UI.',
                      },
                    ],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [
                      { type: 'text', marks: [{ type: 'bold' }], text: 'Document Import: ' },
                      {
                        type: 'text',
                        text: 'Seamless .txt and .md file imports converted directly into editable documents.',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
    {
      title: 'Weekly Team Update',
      owner: priya._id,
      sharedWith: [{ userId: ansh._id, permission: 'editor', sharedAt: new Date() }],
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [{ type: 'text', text: 'Weekly Team Update' }],
          },
          {
            type: 'paragraph',
            content: [
              { type: 'text', marks: [{ type: 'italic' }], text: 'Sprint Summary — Engineering & Product' },
            ],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Completed This Week' }],
          },
          {
            type: 'orderedList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Finalized MongoDB schema and JWT auth middleware.' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Shipped TipTap editor canvas with auto-save indicators.' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
    {
      title: 'Project Planning Notes',
      owner: ansh._id,
      sharedWith: [],
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [{ type: 'text', text: 'Project Planning Notes' }],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Private scratchpad for launch milestones, QA checklist items, and deployment verification.',
              },
            ],
          },
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Verify Render backend health check and Atlas IP allowlist.' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Confirm Vercel SPA routing rewrite for /documents/:id.' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
    {
      title: 'Engineering Roadmap',
      owner: rahul._id,
      sharedWith: [
        { userId: ansh._id, permission: 'viewer', sharedAt: new Date() },
        { userId: priya._id, permission: 'editor', sharedAt: new Date() },
      ],
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [{ type: 'text', text: 'Engineering Roadmap — Q2 & Q3' }],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Prioritized technical initiatives following the Ajaia Docs MVP launch.',
              },
            ],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Phase 2 Enhancements' }],
          },
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Real-time multi-cursor editing via Yjs & WebSockets.' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Version history snapshots and restore points.' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Export documents to Markdown and PDF.' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  ]);
}
