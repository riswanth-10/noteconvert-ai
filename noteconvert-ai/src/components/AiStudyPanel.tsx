import { useState } from 'react';
import {
  AlignLeft,
  Check,
  HelpCircle,
  ListChecks,
  Loader2,
  Plus,
  Tag,
} from 'lucide-react';
import type { NoteCategory, QaItem } from '../types';

type StudyTab = 'summary' | 'points' | 'qa' | 'meta';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface AiStudyPanelProps {
  hasText: boolean;
  summary: string;
  keyPoints: string[];
  qaItems: QaItem[];
  suggestedTitle: string;
  suggestedCategory: NoteCategory | '';
  activeTask: StudyTab | null;
  error: string;
  onGenerateSummary: () => void;
  onGenerateKeyPoints: () => void;
  onGenerateQa: () => void;
  onSuggestMeta: () => void;
  onApplyTitleAndCategory: (title: string, category: NoteCategory) => void;
  onAppendToNote: (htmlSnippet: string) => void;
}

export function AiStudyPanel({
  hasText,
  summary,
  keyPoints,
  qaItems,
  suggestedTitle,
  suggestedCategory,
  activeTask,
  error,
  onGenerateSummary,
  onGenerateKeyPoints,
  onGenerateQa,
  onSuggestMeta,
  onApplyTitleAndCategory,
  onAppendToNote,
}: AiStudyPanelProps) {
  const [tab, setTab] = useState<StudyTab>('summary');
  const [appliedMeta, setAppliedMeta] = useState(false);

  const tabs: Array<{ id: StudyTab; label: string; icon: typeof AlignLeft }> = [
    { id: 'summary', label: 'Summary', icon: AlignLeft },
    { id: 'points', label: 'Important Points', icon: ListChecks },
    { id: 'qa', label: 'Questions & Answers', icon: HelpCircle },
    { id: 'meta', label: 'Title & Category', icon: Tag },
  ];

  const handleApplyMeta = () => {
    if (!suggestedTitle && !suggestedCategory) return;
    onApplyTitleAndCategory(suggestedTitle, (suggestedCategory || 'General') as NoteCategory);
    setAppliedMeta(true);
    setTimeout(() => setAppliedMeta(false), 1800);
  };

  return (
    <section
      aria-label="AI Study Tools"
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Study Tools</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate summaries, takeaways, review questions, and title suggestions from your note text.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Study tool tabs">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {error && (
          <div
            role="alert"
            className="mb-4 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {tab === 'summary' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Create a concise 3–5 sentence overview based strictly on your note content.
              </p>
              <button
                type="button"
                onClick={onGenerateSummary}
                disabled={!hasText || activeTask !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs sm:text-sm font-medium hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {activeTask === 'summary' && <Loader2 className="w-4 h-4 animate-spin" />}
                {summary ? 'Regenerate Summary' : 'Generate Summary'}
              </button>
            </div>

            {summary ? (
              <div className="rounded-xl bg-blue-50/50 border border-blue-100 p-4 space-y-3">
                <p className="text-sm text-slate-800 leading-relaxed">{summary}</p>
                <button
                  type="button"
                  onClick={() => onAppendToNote(`<h2>Summary</h2><p>${escapeHtml(summary)}</p>`)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Append to note editor
                </button>
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-4 border-t border-slate-100">
                {hasText
                  ? 'Click "Generate Summary" to create a concise overview.'
                  : 'Extract handwritten notes or type into the editor to enable study tools.'}
              </p>
            )}
          </div>
        )}

        {tab === 'points' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Distill the most important concepts into a clean bulleted review list.
              </p>
              <button
                type="button"
                onClick={onGenerateKeyPoints}
                disabled={!hasText || activeTask !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs sm:text-sm font-medium hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {activeTask === 'points' && <Loader2 className="w-4 h-4 animate-spin" />}
                {keyPoints.length ? 'Refresh Points' : 'Extract Key Points'}
              </button>
            </div>

            {keyPoints.length > 0 ? (
              <div className="rounded-xl bg-blue-50/50 border border-blue-100 p-4 space-y-3">
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-800">
                  {keyPoints.map((pt, idx) => (
                    <li key={idx}>{pt}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    onAppendToNote(
                      `<h2>Important Points</h2><ul>${keyPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Append list to note editor
                </button>
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-4 border-t border-slate-100">
                {hasText
                  ? 'Click "Extract Key Points" to turn your notes into scannable bullets.'
                  : 'Add or extract note content first to pull out key points.'}
              </p>
            )}
          </div>
        )}

        {tab === 'qa' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Create practice questions and answers directly from your uploaded notes.
              </p>
              <button
                type="button"
                onClick={onGenerateQa}
                disabled={!hasText || activeTask !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs sm:text-sm font-medium hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {activeTask === 'qa' && <Loader2 className="w-4 h-4 animate-spin" />}
                {qaItems.length ? 'Regenerate Q&A' : 'Generate Q&A'}
              </button>
            </div>

            {qaItems.length > 0 ? (
              <div className="space-y-3">
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {qaItems.map((item, idx) => (
                    <div key={idx} className="p-4 bg-white">
                      <p className="text-sm font-semibold text-slate-900">
                        <span className="font-mono text-blue-700 mr-2 tabular-nums">Q{idx + 1}.</span>
                        {item.question}
                      </p>
                      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed pl-7">{item.answer}</p>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAppendToNote(
                      `<h2>Study Questions &amp; Answers</h2>${qaItems
                        .map((item, i) => `<p><strong>Q${i + 1}: ${escapeHtml(item.question)}</strong><br/>A: ${escapeHtml(item.answer)}</p>`)
                        .join('')}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Append Q&A to note editor
                </button>
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-4 border-t border-slate-100">
                {hasText
                  ? 'Click "Generate Q&A" to build study prompts from your notes.'
                  : 'Add or extract note content first to generate study questions.'}
              </p>
            )}
          </div>
        )}

        {tab === 'meta' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Let the AI suggest a descriptive title and matching subject category for this note.
              </p>
              <button
                type="button"
                onClick={onSuggestMeta}
                disabled={!hasText || activeTask !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs sm:text-sm font-medium hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {activeTask === 'meta' && <Loader2 className="w-4 h-4 animate-spin" />}
                Suggest Title &amp; Category
              </button>
            </div>

            {suggestedTitle || suggestedCategory ? (
              <div className="rounded-xl bg-blue-50/50 border border-blue-100 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500">Suggested title</p>
                  <p className="text-sm font-semibold text-slate-900">{suggestedTitle}</p>
                  <p className="text-xs text-slate-500 pt-1">
                    Category: <span className="font-medium text-blue-700">{suggestedCategory || 'General'}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleApplyMeta}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-blue-200 text-xs sm:text-sm font-medium text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {appliedMeta ? <Check className="w-4 h-4 text-emerald-600" /> : null}
                  {appliedMeta ? 'Applied' : 'Apply to note'}
                </button>
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-4 border-t border-slate-100">
                {hasText
                  ? 'Click "Suggest Title & Category" to auto-organize this note.'
                  : 'Add or extract note content first to get suggestions.'}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
