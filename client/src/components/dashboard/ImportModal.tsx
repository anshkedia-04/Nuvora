import { useRef, useState } from 'react';
import { Upload, FileText, X, AlertCircle } from 'lucide-react';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const SUPPORTED_IMPORT_EXTENSIONS = [
  '.txt',
  '.md',
  '.markdown',
  '.html',
  '.htm',
  '.docx',
  '.pdf',
  '.json',
  '.csv',
];

const DISPLAY_FORMATS = ['.txt', '.md', '.html', '.docx', '.pdf', '.json', '.csv'];

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (file: File) => Promise<void>;
}

export function ImportModal({ isOpen, onClose, onImport }: ImportModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  const validateAndSelectFile = (file: File | undefined) => {
    setValidationError(null);
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isSupported = SUPPORTED_IMPORT_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!isSupported) {
      setSelectedFile(null);
      setValidationError(
        `Unsupported format "${file.name}". Supported formats: ${DISPLAY_FORMATS.join(', ')}.`
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null);
      setValidationError('File exceeds the 5 MB maximum size limit.');
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setValidationError('Selected file is empty.');
      return;
    }

    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setValidationError(null);
    try {
      await onImport(selectedFile);
      setSelectedFile(null);
      onClose();
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to import file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (isUploading) return;
    setSelectedFile(null);
    setValidationError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Import Document</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Convert an existing file into an editable Nuvora document (up to 5 MB).
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close import modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {DISPLAY_FORMATS.map((fmt) => (
            <span
              key={fmt}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
            >
              {fmt}
            </span>
          ))}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            validateAndSelectFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-50/60'
              : 'border-slate-200 bg-slate-50/70 hover:border-blue-300 hover:bg-slate-50'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            data-testid="import-file-input"
            accept=".txt,.md,.markdown,.html,.htm,.docx,.pdf,.json,.csv"
            className="hidden"
            onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
          />
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Upload className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-800">
            Click to choose a file or drag and drop
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supports Word (.docx), PDF (.pdf), Markdown (.md), HTML, Text, JSON, and CSV
          </p>
        </div>

        {selectedFile && (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0 text-blue-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">{selectedFile.name}</p>
                <p className="text-xs text-slate-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              aria-label="Clear selected file"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {validationError && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading ? 'Importing...' : 'Import & Open'}
          </button>
        </div>
      </div>
    </div>
  );
}
