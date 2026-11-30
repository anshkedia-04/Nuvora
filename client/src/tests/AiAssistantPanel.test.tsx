import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AiAssistantPanel } from '../components/editor/AiAssistantPanel';
import { aiService } from '../services/aiService';

describe('AiAssistantPanel', () => {
  it('renders Groq branding, tabs, and validates empty prompt', async () => {
    const user = userEvent.setup();

    render(
      <AiAssistantPanel
        isOpen
        documentId="doc-1"
        documentTitle="Launch Plan"
        selectedText=""
        canEdit
        canManage
        onClose={vi.fn()}
        onInsertIntoDocument={vi.fn()}
        onReplaceSelection={vi.fn()}
      />
    );

    expect(screen.getByText('AI Writing Assistant')).toBeInTheDocument();
    expect(screen.getByText('Powered by Groq')).toBeInTheDocument();
    expect(screen.getByText('Ask AI')).toBeInTheDocument();

    await user.click(screen.getByText('Generate Draft'));
    expect(
      screen.getByText(/Please describe what you would like to write/i)
    ).toBeInTheDocument();
  });

  it('prevents viewers from inserting AI output into the document', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(aiService, 'write').mockResolvedValueOnce({
      text: 'Preview text',
      tiptapDoc: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Preview text' }] }],
      },
      model: 'llama-3.3-70b-versatile',
      usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
      canApplyToDocument: false,
    });

    render(
      <AiAssistantPanel
        isOpen
        documentId="doc-1"
        documentTitle="Launch Plan"
        selectedText=""
        canEdit={false}
        canManage={false}
        onClose={vi.fn()}
        onInsertIntoDocument={vi.fn()}
        onReplaceSelection={vi.fn()}
      />
    );

    expect(screen.getByText(/View-only mode/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Write' }));
    await user.type(
      screen.getByPlaceholderText(/Write a professional project proposal/i),
      'Draft summary'
    );
    await user.click(screen.getByText('Generate Draft'));

    const insertBtn = await screen.findByText('Insert into Document');
    expect(insertBtn).toBeDisabled();
    spy.mockRestore();
  });
});
