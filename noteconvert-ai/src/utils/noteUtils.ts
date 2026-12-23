import { BLUEPRINT_LIMITS, NOTE_CATEGORIES, type NoteCategory, type NoteRecord, type QaItem } from '../types';

export const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'pdf']);
export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export function htmlToPlainText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/(p|div|h1|h2|h3|h4|li|blockquote)\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingTimeMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 200));
}

export function validateUploadFile(file: { name: string; type: string; size: number }): {
  valid: boolean;
  error?: string;
} {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = file.type.toLowerCase();
  const isAllowed = ALLOWED_MIME_TYPES.has(mime) || ALLOWED_EXTENSIONS.has(ext);
  if (!isAllowed) {
    return {
      valid: false,
      error: 'Unsupported format. Please upload a JPG, JPEG, PNG, or PDF file.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'File is larger than 15 MB. Please upload a smaller image or PDF.',
    };
  }
  return { valid: true };
}

export function sanitizeFileName(rawTitle: string): string {
  const cleaned = rawTitle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-_]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return cleaned || 'noteconvert-note';
}

export function normalizeCategory(value: string): NoteCategory {
  return (NOTE_CATEGORIES as readonly string[]).includes(value) ? (value as NoteCategory) : 'General';
}

export function filterAndSortNotes(
  notes: NoteRecord[],
  searchQuery: string,
  categoryFilter: 'All' | NoteCategory,
): NoteRecord[] {
  const q = searchQuery.trim().toLowerCase();
  return notes
    .filter((note) => {
      if (categoryFilter !== 'All' && note.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.category.toLowerCase().includes(q) ||
        note.contentText.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function clampNoteFields(input: {
  title: string;
  category: string;
  contentHtml: string;
  sourceFileName: string;
  summary: string;
  keyPoints: string[];
  qaItems: QaItem[];
}) {
  const title = (input.title.trim() || 'Untitled Note').slice(0, BLUEPRINT_LIMITS.maxTitleLength);
  const category = normalizeCategory(input.category);
  const contentHtml = input.contentHtml.slice(0, BLUEPRINT_LIMITS.maxContentHtmlLength);
  const contentText = htmlToPlainText(contentHtml).slice(0, BLUEPRINT_LIMITS.maxContentTextLength);
  const sourceFileName = input.sourceFileName.trim().slice(0, BLUEPRINT_LIMITS.maxSourceFileNameLength);
  const summary = input.summary.trim().slice(0, BLUEPRINT_LIMITS.maxSummaryLength);
  const keyPoints = input.keyPoints
    .filter((p) => typeof p === 'string' && p.trim().length > 0)
    .map((p) => p.trim().slice(0, 500))
    .slice(0, BLUEPRINT_LIMITS.maxKeyPoints);
  const qaItems = input.qaItems
    .filter((item) => item && typeof item.question === 'string' && typeof item.answer === 'string')
    .map((item) => ({
      question: item.question.trim().slice(0, BLUEPRINT_LIMITS.maxQuestionLength),
      answer: item.answer.trim().slice(0, BLUEPRINT_LIMITS.maxAnswerLength),
    }))
    .filter((item) => item.question.length > 0 && item.answer.length > 0)
    .slice(0, BLUEPRINT_LIMITS.maxQaItems);

  return {
    title,
    category,
    contentHtml,
    contentText,
    sourceFileName,
    summary,
    keyPoints,
    qaItems,
  };
}

export function validateContactForm(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (!name) errors.name = 'Please enter your name.';
  else if (name.length > BLUEPRINT_LIMITS.maxContactNameLength) {
    errors.name = `Name must be under ${BLUEPRINT_LIMITS.maxContactNameLength} characters.`;
  }

  if (!email) errors.email = 'Please enter your email address.';
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  } else if (email.length > BLUEPRINT_LIMITS.maxContactEmailLength) {
    errors.email = `Email must be under ${BLUEPRINT_LIMITS.maxContactEmailLength} characters.`;
  }

  if (!subject) errors.subject = 'Please add a subject.';
  else if (subject.length > BLUEPRINT_LIMITS.maxContactSubjectLength) {
    errors.subject = `Subject must be under ${BLUEPRINT_LIMITS.maxContactSubjectLength} characters.`;
  }

  if (message.length < 5) errors.message = 'Please write at least 5 characters.';
  else if (message.length > BLUEPRINT_LIMITS.maxContactMessageLength) {
    errors.message = `Message must be under ${BLUEPRINT_LIMITS.maxContactMessageLength} characters.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function formatShortDate(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
