import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampNoteFields,
  countWords,
  filterAndSortNotes,
  htmlToPlainText,
  sanitizeFileName,
  validateContactForm,
  validateUploadFile,
} from './noteUtils';
import type { NoteRecord } from '../types';

test('htmlToPlainText preserves structure and decodes entities', () => {
  const html = '<h1>Biology &amp; Cells</h1><p>Mitochondria produce ATP.</p><ul><li>Inner membrane</li><li>Matrix</li></ul>';
  const text = htmlToPlainText(html);
  assert.match(text, /Biology & Cells/);
  assert.match(text, /Mitochondria produce ATP\./);
  assert.match(text, /• Inner membrane/);
});

test('countWords handles empty and multiline text', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n  '), 0);
  assert.equal(countWords('Newton first law\nobject at rest'), 6);
});

test('validateUploadFile accepts JPG, PNG, PDF and rejects invalid types or huge files', () => {
  assert.equal(validateUploadFile({ name: 'page1.jpg', type: 'image/jpeg', size: 1024 }).valid, true);
  assert.equal(validateUploadFile({ name: 'scan.png', type: 'image/png', size: 2048 }).valid, true);
  assert.equal(validateUploadFile({ name: 'lecture.pdf', type: 'application/pdf', size: 4096 }).valid, true);
  assert.equal(validateUploadFile({ name: 'script.exe', type: 'application/octet-stream', size: 512 }).valid, false);
  assert.equal(validateUploadFile({ name: 'empty.png', type: 'image/png', size: 0 }).valid, false);
  assert.equal(validateUploadFile({ name: 'huge.pdf', type: 'application/pdf', size: 16 * 1024 * 1024 }).valid, false);
});

test('sanitizeFileName produces safe slug', () => {
  assert.equal(sanitizeFileName('Lecture 04: Linear Algebra!'), 'lecture-04-linear-algebra');
  assert.equal(sanitizeFileName('   '), 'noteconvert-note');
});

test('filterAndSortNotes filters by title/category and sorts newest first', () => {
  const notes: NoteRecord[] = [
    {
      id: '1',
      ownerId: 'u1',
      title: 'Organic Chemistry Intro',
      category: 'Science',
      contentHtml: '<p>Alkanes and alkenes</p>',
      contentText: 'Alkanes and alkenes',
      sourceFileName: 'chem.jpg',
      summary: '',
      keyPoints: [],
      qaItems: [],
      createdAt: 1000,
      updatedAt: 1000,
      storage: 'local',
    },
    {
      id: '2',
      ownerId: 'u1',
      title: 'Calculus Integrals',
      category: 'Mathematics',
      contentHtml: '<p>Integration by parts</p>',
      contentText: 'Integration by parts',
      sourceFileName: 'calc.png',
      summary: '',
      keyPoints: [],
      qaItems: [],
      createdAt: 2000,
      updatedAt: 3000,
      storage: 'local',
    },
  ];
  assert.equal(filterAndSortNotes(notes, '', 'All')[0].id, '2');
  assert.equal(filterAndSortNotes(notes, 'organic', 'All').length, 1);
  assert.equal(filterAndSortNotes(notes, '', 'Mathematics').length, 1);
  assert.equal(filterAndSortNotes(notes, 'organic', 'Mathematics').length, 0);
});

test('clampNoteFields enforces blueprint limits and normalizes invalid category', () => {
  const clamped = clampNoteFields({
    title: 'A'.repeat(250),
    category: 'UnknownCategory',
    contentHtml: '<p>Hello</p>',
    sourceFileName: 'scan.png',
    summary: 'Summary text',
    keyPoints: ['Point 1', ''],
    qaItems: [{ question: 'Q1?', answer: 'A1.' }, { question: '', answer: 'ignored' }],
  });
  assert.equal(clamped.title.length, 180);
  assert.equal(clamped.category, 'General');
  assert.equal(clamped.keyPoints.length, 1);
  assert.equal(clamped.qaItems.length, 1);
});

test('validateContactForm rejects invalid email and short message', () => {
  const bad = validateContactForm({ name: '', email: 'not-an-email', subject: 'Hi', message: 'yo' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.message);

  const good = validateContactForm({
    name: 'Sam Patel',
    email: 'sam@university.edu',
    subject: 'Feedback',
    message: 'Loving the handwriting OCR for my lecture notes.',
  });
  assert.equal(good.valid, true);
});
