import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  Download,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { NOTE_CATEGORIES, type NoteCategory, type NoteRecord, type QaItem } from '../types';
import { RichEditorToolbar } from './RichEditorToolbar';
import { AiStudyPanel } from './AiStudyPanel';
import { sanitizeNoteHtml } from '../utils/sanitize';
import {
  countWords,
  estimateReadingTimeMinutes,
  formatFileSize,
  htmlToPlainText,
  validateUploadFile,
} from '../utils/noteUtils';
import { downloadAsDocx, downloadAsPdf, downloadAsTxt } from '../utils/exportUtils';

interface ConvertDashboardProps {
  activeNote: NoteRecord | null;
  user: User | null;
  onSaveNote: (payload: {
    id?: string;
    title: string;
    category: NoteCategory;
    contentHtml: string;
    sourceFileName: string;
    summary: string;
    keyPoints: string[];
    qaItems: QaItem[];
  }) => Promise<NoteRecord>;
  onSignIn: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function ConvertDashboard({
  activeNote,
  user,
  onSaveNote,
  onSignIn,
  onNotify,
}: ConvertDashboardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('Untitled Note');
  const [category, setCategory] = useState<NoteCategory>('General');
  const [contentHtml, setContentHtml] = useState('');
  const [sourceFileName, setSourceFileName] = useState('');

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Processing state
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState('');
  const [proofreading, setProofreading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedLabel, setSavedLabel] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Study tools state
  const [summary, setSummary] = useState('');
  const [keyPoints, setKeyPoints] = useState<string[]>([]);
  const [qaItems, setQaItems] = useState<QaItem[]>([]);
  const [suggestedTitle, setSuggestedTitle] = useState('');
  const [suggestedCategory, setSuggestedCategory] = useState<NoteCategory | ''>('');
  const [studyTask, setStudyTask] = useState<'summary' | 'points' | 'qa' | 'meta' | null>(null);
  const [studyError, setStudyError] = useState('');

  // Load opened note from My Notes
  useEffect(() => {
    if (!activeNote) return;
    setEditingId(activeNote.id);
    setTitle(activeNote.title);
    setCategory(activeNote.category);
    const safeHtml = sanitizeNoteHtml(activeNote.contentHtml);
    setContentHtml(safeHtml);
    setSourceFileName(activeNote.sourceFileName);
    setSummary(activeNote.summary);
    setKeyPoints(activeNote.keyPoints);
    setQaItems(activeNote.qaItems);
    setSuggestedTitle('');
    setSuggestedCategory('');
    setOcrError('');
    setStudyError('');
    if (editorRef.current) {
      editorRef.current.innerHTML = safeHtml;
    }
  }, [activeNote]);

  // Revoke object URL on unmount / change
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const plainText = htmlToPlainText(contentHtml);
  const wordCount = countWords(plainText);
  const readTime = estimateReadingTimeMinutes(wordCount);
  const hasText = plainText.length > 0;

  const setEditorContent = (rawHtml: string) => {
    const clean = sanitizeNoteHtml(rawHtml);
    setContentHtml(clean);
    if (editorRef.current) {
      editorRef.current.innerHTML = clean;
    }
  };

  const applySelectedFile = (file: File) => {
    setUploadError('');
    setOcrError('');
    const check = validateUploadFile(file);
    if (!check.valid) {
      setUploadError(check.error ?? 'Invalid file.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(url);
    setSourceFileName(file.name);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) applySelectedFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) applySelectedFile(file);
  };

  const handleRemoveFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadError('');
    setOcrError('');
  };

  const handleExtractText = async () => {
    if (!selectedFile) return;
    setOcrLoading(true);
    setOcrError('');
    try {
      const dataUrl = await readFileAsBase64(selectedFile);
      const response = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: dataUrl,
          mimeType: selectedFile.type || (selectedFile.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
          fileName: selectedFile.name,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `OCR failed with status ${response.status}.`);
      }
      if (!data.contentHtml) {
        throw new Error('No readable text was returned from the image.');
      }
      setEditorContent(data.contentHtml);
      if (data.suggestedTitle) {
        setSuggestedTitle(data.suggestedTitle);
        if (title === 'Untitled Note' || !title.trim()) {
          setTitle(data.suggestedTitle);
        }
      }
      if (data.suggestedCategory) {
        setSuggestedCategory(data.suggestedCategory as NoteCategory);
        if (category === 'General') {
          setCategory(data.suggestedCategory as NoteCategory);
        }
      }
      setSavedLabel('Unsaved changes');
      onNotify('Handwritten text extracted into the editor.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process this file.';
      setOcrError(msg);
      onNotify(msg, 'error');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleFormatCommand = (cmd: string, value?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(cmd, false, value);
    setContentHtml(sanitizeNoteHtml(editorRef.current.innerHTML));
    setSavedLabel('Unsaved changes');
  };

  const handleEditorInput = () => {
    if (!editorRef.current) return;
    setContentHtml(editorRef.current.innerHTML);
    setSavedLabel('Unsaved changes');
  };

  const handleProofread = async () => {
    if (!hasText) return;
    setProofreading(true);
    try {
      const response = await fetch('/api/ai/proofread', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentHtml }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Spelling and grammar check failed.');
      }
      setEditorContent(data.correctedHtml);
      setSavedLabel('Unsaved changes');
      onNotify(data.changesSummary || 'Spelling and grammar updated.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not check grammar.', 'error');
    } finally {
      setProofreading(false);
    }
  };

  const handleCopyText = async () => {
    if (!hasText) return;
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      onNotify('Note text copied to clipboard.', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Unable to copy automatically. Select text and press Ctrl+C.', 'error');
    }
  };

  const handleClearConfirmed = () => {
    setConfirmClear(false);
    setEditingId(undefined);
    setTitle('Untitled Note');
    setCategory('General');
    setEditorContent('');
    setSummary('');
    setKeyPoints([]);
    setQaItems([]);
    setSuggestedTitle('');
    setSuggestedCategory('');
    setStudyError('');
    setSavedLabel('');
    onNotify('Editor cleared.', 'info');
  };

  const handleSave = async () => {
    if (!hasText) {
      onNotify('Extract or type some note content before saving.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await onSaveNote({
        id: editingId,
        title: title.trim() || 'Untitled Note',
        category,
        contentHtml: sanitizeNoteHtml(contentHtml),
        sourceFileName: sourceFileName || (selectedFile?.name ?? ''),
        summary,
        keyPoints,
        qaItems,
      });
      setEditingId(saved.id);
      setTitle(saved.title);
      setSavedLabel(saved.storage === 'cloud' ? 'Saved to cloud' : 'Saved in browser');
      onNotify(
        saved.storage === 'cloud'
          ? 'Note saved to your cloud library.'
          : 'Note saved locally in this browser. Sign in with Google to sync.',
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save note.';
      let friendly = msg;
      try {
        const parsed = JSON.parse(msg);
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // plain string
      }
      onNotify(friendly, 'error');
    } finally {
      setSaving(false);
    }
  };

  const runStudyEndpoint = async (
    task: 'summary' | 'points' | 'qa' | 'meta',
    endpoint: string,
    onSuccess: (data: Record<string, unknown>) => void,
  ) => {
    if (!hasText) return;
    setStudyTask(task);
    setStudyError('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: plainText }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'AI study tool request failed.');
      }
      onSuccess(data);
    } catch (err) {
      setStudyError(err instanceof Error ? err.message : 'Unable to generate study aid.');
    } finally {
      setStudyTask(null);
    }
  };

  const handleAppendToNote = (htmlSnippet: string) => {
    const next = `${contentHtml}${contentHtml ? '<br/>' : ''}${htmlSnippet}`;
    setEditorContent(next);
    setSavedLabel('Unsaved changes');
    onNotify('Added section to the note editor.', 'success');
  };

  const handleExport = async (format: 'pdf' | 'docx' | 'txt') => {
    setExportOpen(false);
    if (!hasText) {
      onNotify('Add or extract note text before downloading.', 'error');
      return;
    }
    setExporting(true);
    const payload = {
      title: title.trim() || 'Converted Note',
      category,
      contentHtml: sanitizeNoteHtml(contentHtml),
      summary,
      keyPoints,
      qaItems,
    };
    try {
      if (format === 'txt') downloadAsTxt(payload);
      else if (format === 'pdf') downloadAsPdf(payload);
      else await downloadAsDocx(payload);
      onNotify(`Downloaded ${format.toUpperCase()} file.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const isPdf = selectedFile?.type === 'application/pdf' || selectedFile?.name.toLowerCase().endsWith('.pdf');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
      {/* Workspace top bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
          <div className="flex-1 min-w-0">
            <label htmlFor="note-title-input" className="sr-only">Note title</label>
            <input
              id="note-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setSavedLabel('Unsaved changes');
              }}
              title="Click to rename note"
              placeholder="Note title..."
              maxLength={180}
              className="w-full font-display text-2xl font-bold tracking-tight text-slate-900 bg-transparent border-b border-slate-200/80 hover:border-slate-300 focus:border-blue-600 focus:outline-none py-1 transition-colors"
            />
          </div>
          <div className="w-full sm:w-auto shrink-0">
            <label htmlFor="note-category-select" className="sr-only">Note category</label>
            <select
              id="note-category-select"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as NoteCategory);
                setSavedLabel('Unsaved changes');
              }}
              className="w-full sm:w-auto px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 hover:border-blue-300 focus:border-blue-600 min-h-[40px]"
            >
              {NOTE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={onSignIn}
              className="col-span-2 sm:col-auto inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors whitespace-nowrap min-h-[42px]"
            >
              <Cloud className="w-4 h-4" />
              Sync with Google
            </button>
          )}

          {/* Export dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((prev) => !prev)}
              disabled={exporting}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors whitespace-nowrap min-h-[42px]"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Exporting...' : 'Download'}
            </button>
            {exportOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  aria-hidden="true"
                  onClick={() => setExportOpen(false)}
                />
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-48 rounded-xl bg-white border border-slate-200 shadow-lg py-1.5 z-20"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExport('pdf')}
                    className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                  >
                    Download as PDF (.pdf)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExport('docx')}
                    className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                  >
                    Download as Word (.docx)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExport('txt')}
                    className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                  >
                    Download as Text (.txt)
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !hasText}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap min-h-[42px]"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {editingId ? 'Update Note' : 'Save Note'}
          </button>
        </div>
      </div>

      {/* Main 2-column conversion studio */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Upload & OCR Preview */}
        <section
          aria-label="Upload handwritten notes"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Source Document</h2>
            {selectedFile && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-blue-700 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  aria-label="Remove uploaded file"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label="Choose handwritten note image or PDF"
          />

          <div className="p-5 flex-1 flex flex-col">
            {!selectedFile ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex-1 min-h-[340px] rounded-xl border-2 border-dashed transition-colors flex flex-col items-center justify-center p-6 text-center bg-dot-paper ${
                  isDragging
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-300 hover:border-blue-400'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center mb-4">
                  <FileUp className="w-6 h-6" />
                </div>
                <p className="font-display text-base font-semibold text-slate-900">
                  Drop handwritten notes here
                </p>
                <p className="text-sm text-slate-500 mt-1.5 max-w-xs">
                  Upload clear photos or scans in JPG, JPEG, PNG, or PDF format (up to 15 MB).
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 px-5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm font-medium text-slate-800 hover:border-blue-400 hover:text-blue-700 transition-colors min-h-[44px]"
                >
                  Choose file
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-4">
                <div className="relative rounded-xl border border-slate-200 bg-slate-50 overflow-hidden min-h-[300px] flex-1 flex items-center justify-center">
                  {isPdf && previewUrl ? (
                    <iframe
                      title={`Preview of ${selectedFile.name}`}
                      src={previewUrl}
                      className="w-full h-[360px] bg-white"
                    />
                  ) : previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={`Uploaded handwritten note preview: ${selectedFile.name}`}
                      className="w-full max-h-[380px] object-contain"
                    />
                  ) : null}

                  {ocrLoading && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="absolute inset-0 bg-blue-950/35 backdrop-blur-[2px] flex flex-col items-center justify-center text-white overflow-hidden"
                    >
                      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-sky-300 to-transparent animate-scan-sweep" />
                      <Loader2 className="w-8 h-8 animate-spin mb-3" />
                      <p className="text-sm font-medium">Reading handwriting with AI OCR...</p>
                      <p className="text-xs text-blue-100 mt-1">Preserving headings, lists, and paragraphs</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                  <div className="flex items-center gap-2 min-w-0">
                    {isPdf ? (
                      <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-blue-700 shrink-0" />
                    )}
                    <span className="truncate font-medium text-slate-700">{selectedFile.name}</span>
                  </div>
                  <span className="font-mono tabular-nums shrink-0">{formatFileSize(selectedFile.size)}</span>
                </div>

                <button
                  type="button"
                  onClick={handleExtractText}
                  disabled={ocrLoading}
                  className="w-full py-3 rounded-xl bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]"
                >
                  {ocrLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Extracting Text...
                    </>
                  ) : (
                    'Extract Handwritten Text'
                  )}
                </button>
              </div>
            )}

            {uploadError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-xs sm:text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {ocrError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-xs sm:text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{ocrError}</span>
              </div>
            )}
          </div>
        </section>

        {/* Right: Editable Rich Text Output */}
        <section
          aria-label="Editable digital note"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden"
        >
          <RichEditorToolbar
            onCommand={handleFormatCommand}
            onProofread={handleProofread}
            onCopy={handleCopyText}
            onClearRequest={() => setConfirmClear(true)}
            proofreading={proofreading}
            copied={copied}
            hasText={hasText}
          />

          {confirmClear && (
            <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-amber-900">Clear the current editor and study aids?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-1 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClearConfirmed}
                  className="px-3 py-1 rounded-md text-xs font-medium text-white bg-red-600 hover:bg-red-700"
                >
                  Clear editor
                </button>
              </div>
            </div>
          )}

          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleEditorInput}
            aria-label="Converted note editor"
            role="textbox"
            aria-multiline="true"
            data-testid="note-editor"
            data-placeholder="Your extracted handwritten text will appear here. You can also start typing or formatting notes directly."
            className="note-editor-surface flex-1 min-h-[380px] max-h-[540px] overflow-y-auto px-6 py-5 text-[15px]"
          />

          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2 tabular-nums">
              <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
              <span aria-hidden="true">·</span>
              <span>{plainText.length} characters</span>
              {readTime > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{readTime} min read</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {savedLabel === 'Saved to cloud' || savedLabel === 'Saved in browser' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : null}
              <span>{savedLabel || (user ? 'Cloud sync ready' : 'Local browser mode')}</span>
            </div>
          </div>
        </section>
      </div>

      {/* AI Study Tools Panel */}
      <AiStudyPanel
        hasText={hasText}
        summary={summary}
        keyPoints={keyPoints}
        qaItems={qaItems}
        suggestedTitle={suggestedTitle}
        suggestedCategory={suggestedCategory}
        activeTask={studyTask}
        error={studyError}
        onGenerateSummary={() =>
          void runStudyEndpoint('summary', '/api/ai/summarize', (d) => {
            setSummary(String(d.summary ?? ''));
            setSavedLabel('Unsaved changes');
          })
        }
        onGenerateKeyPoints={() =>
          void runStudyEndpoint('points', '/api/ai/keypoints', (d) => {
            setKeyPoints(Array.isArray(d.keyPoints) ? d.keyPoints.map(String) : []);
            setSavedLabel('Unsaved changes');
          })
        }
        onGenerateQa={() =>
          void runStudyEndpoint('qa', '/api/ai/qa', (d) => {
            setQaItems(
              Array.isArray(d.qaItems)
                ? d.qaItems.map((item: { question?: string; answer?: string }) => ({
                    question: String(item?.question ?? ''),
                    answer: String(item?.answer ?? ''),
                  }))
                : [],
            );
            setSavedLabel('Unsaved changes');
          })
        }
        onSuggestMeta={() =>
          void runStudyEndpoint('meta', '/api/ai/suggest-meta', (d) => {
            setSuggestedTitle(String(d.title ?? ''));
            setSuggestedCategory(String(d.category ?? 'General') as NoteCategory);
          })
        }
        onApplyTitleAndCategory={(nextTitle, nextCat) => {
          if (nextTitle) setTitle(nextTitle);
          if (nextCat) setCategory(nextCat);
          setSavedLabel('Unsaved changes');
          onNotify('Applied suggested title and category.', 'success');
        }}
        onAppendToNote={handleAppendToNote}
      />
    </div>
  );
}
