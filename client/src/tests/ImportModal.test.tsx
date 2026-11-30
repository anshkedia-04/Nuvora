import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ImportModal } from '../components/dashboard/ImportModal';

describe('ImportModal', () => {
  it('accepts supported formats like .docx and .html and invokes onImport', async () => {
    const user = userEvent.setup();
    const onImport = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(<ImportModal isOpen onClose={onClose} onImport={onImport} />);

    const fileInput = screen.getByTestId('import-file-input') as HTMLInputElement;
    const docxFile = new File(['mock-docx'], 'notes.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    await user.upload(fileInput, docxFile);
    expect(screen.getByText('notes.docx')).toBeInTheDocument();

    await user.click(screen.getByText('Import & Open'));
    expect(onImport).toHaveBeenCalledWith(docxFile);
  });

  it('shows validation error for unsupported file extensions', () => {
    render(<ImportModal isOpen onClose={vi.fn()} onImport={vi.fn()} />);

    const fileInput = screen.getByTestId('import-file-input') as HTMLInputElement;
    const badFile = new File(['binary'], 'archive.zip', { type: 'application/zip' });

    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(screen.getByText(/Unsupported format "archive.zip"/i)).toBeInTheDocument();
  });
});
