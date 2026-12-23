export const NOTE_CATEGORIES = [
  'General',
  'Lecture Notes',
  'Study Guide',
  'Mathematics',
  'Science',
  'Humanities',
  'Meeting Notes',
  'Personal',
] as const;

export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export interface QaItem {
  question: string;
  answer: string;
}

export interface NoteRecord {
  id: string;
  ownerId: string;
  title: string;
  category: NoteCategory;
  contentHtml: string;
  contentText: string;
  sourceFileName: string;
  summary: string;
  keyPoints: string[];
  qaItems: QaItem[];
  createdAt: number;
  updatedAt: number;
  storage: 'cloud' | 'local';
}

export type AppPage = 'home' | 'convert' | 'notes' | 'about' | 'contact';

export const BLUEPRINT_LIMITS = {
  maxTitleLength: 180,
  maxContentHtmlLength: 250000,
  maxContentTextLength: 150000,
  maxSourceFileNameLength: 200,
  maxSummaryLength: 12000,
  maxKeyPoints: 40,
  maxQaItems: 30,
  maxQuestionLength: 500,
  maxAnswerLength: 2000,
  maxContactNameLength: 120,
  maxContactEmailLength: 160,
  maxContactSubjectLength: 180,
  maxContactMessageLength: 4000,
} as const;
