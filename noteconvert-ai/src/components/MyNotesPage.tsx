import { useMemo, useState } from 'react';
import {
  Cloud,
  Download,
  FileText,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { NOTE_CATEGORIES, type NoteCategory, type NoteRecord } from '../types';
import { countWords, filterAndSortNotes, formatShortDate } from '../utils/noteUtils';
import { downloadAsDocx, downloadAsPdf, downloadAsTxt } from '../utils/exportUtils';

interface MyNotesPageProps {
  notes: NoteRecord[];
  loading: boolean;
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNewNote: () => void;
  onOpenNote: (note: NoteRecord) => void;
  onRenameNote: (note: NoteRecord, newTitle: string) => Promise<void>;
  onDeleteNote: (note: NoteRecord) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function MyNotesPage({
  notes,
  loading,
  user,
  authReady,
  onSignIn,
  onSignOut,
  onNewNote,
  onOpenNote,
  onRenameNote,
  onDeleteNote,
  onNotify,
}: MyNotesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | NoteCategory>('All');
  const [renameTarget, setRenameTarget] = useState<NoteRecord | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<NoteRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openExportId, setOpenExportId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterAndSortNotes(notes, searchQuery, categoryFilter),
    [notes, searchQuery, categoryFilter],
  );

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    setBusyId(renameTarget.id);
    try {
      await onRenameNote(renameTarget, trimmed);
      setRenameTarget(null);
      onNotify('Note renamed.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to rename note.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await onDeleteNote(deleteTarget);
      setDeleteTarget(null);
      onNotify('Note deleted.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete note.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (note: NoteRecord, format: 'pdf' | 'docx' | 'txt') => {
    setOpenExportId(null);
    const payload = {
      title: note.title,
      category: note.category,
      contentHtml: note.contentHtml,
      summary: note.summary,
      keyPoints: note.keyPoints,
      qaItems: note.qaItems,
    };
    try {
      if (format === 'txt') downloadAsTxt(payload);
      else if (format === 'pdf') downloadAsPdf(payload);
      else await downloadAsDocx(payload);
      onNotify(`Exported "${note.title}" as ${format.toUpperCase()}.`, 'success');
    } catch {
      onNotify('Unable to export note.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">My Notes</h1>
          <p className="mt-1 text-sm text-slate-600">
            {notes.length} {notes.length === 1 ? 'saved note' : 'saved notes'}{' '}
            <span aria-hidden="true" className="mx-1">·</span>
            {user ? 'Synced with your Google account' : 'Stored locally in this browser'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {authReady && (
            user ? (
              <div className="flex items-center gap-3 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-sm">
                <span className="text-slate-700 font-medium truncate max-w-[180px]">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-blue-200 bg-blue-50/70 text-sm font-medium text-blue-700 hover:bg-blue-100/70 transition-colors min-h-[40px] whitespace-nowrap"
              >
                <Cloud className="w-4 h-4" />
                Sign in with Google
              </button>
            )
          )}

          <button
            type="button"
            onClick={onNewNote}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 transition-colors min-h-[40px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Convert New Note
          </button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="notes-search" className="sr-only">Search saved notes by title</label>
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="notes-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes by title or content..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 min-h-[42px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter notes by category">
          {(['All', ...NOTE_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notes Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
              <div className="h-5 w-2/3 bg-slate-200 rounded" />
              <div className="h-3 w-1/3 bg-slate-100 rounded" />
              <div className="h-3 w-full bg-slate-100 rounded mt-4" />
              <div className="h-3 w-5/6 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-16 text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {notes.length === 0 ? 'No saved notes yet' : 'No notes match your search'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
            {notes.length === 0
              ? 'Upload a handwritten notebook page, convert it to editable text, and save it here for quick access.'
              : 'Try clearing your search query or switching the category filter back to All.'}
          </p>
          <button
            type="button"
            onClick={notes.length === 0 ? onNewNote : () => { setSearchQuery(''); setCategoryFilter('All'); }}
            className="mt-6 px-5 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 transition-colors min-h-[44px]"
          >
            {notes.length === 0 ? 'Start Converting' : 'Reset filters'}
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((note) => {
            const words = countWords(note.contentText);
            return (
              <article
                key={note.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col hover:border-blue-300 transition-colors"
              >
                <div className="flex-1">
                  <button
                    type="button"
                    onClick={() => onOpenNote(note)}
                    className="text-left w-full group"
                  >
                    <h2 className="font-display text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-1">
                      {note.title}
                    </h2>
                  </button>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {note.category}
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    {formatShortDate(note.updatedAt)}
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    {words} {words === 1 ? 'word' : 'words'}
                  </p>
                  <p className="mt-3 text-sm text-slate-600 line-clamp-3 leading-relaxed">
                    {note.contentText || 'Empty note'}
                  </p>
                </div>

                <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenNote(note)}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800 transition-colors"
                  >
                    Open &amp; Edit
                  </button>

                  <div className="flex items-center gap-1 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameTarget(note);
                        setRenameValue(note.title);
                      }}
                      aria-label={`Rename "${note.title}"`}
                      title="Rename note"
                      className="p-2 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setOpenExportId(openExportId === note.id ? null : note.id)}
                      aria-label={`Download "${note.title}"`}
                      title="Download note"
                      className="p-2 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    {openExportId === note.id && (
                      <>
                        <div className="fixed inset-0 z-10" aria-hidden="true" onClick={() => setOpenExportId(null)} />
                        <div className="absolute right-8 bottom-9 w-36 rounded-lg bg-white border border-slate-200 shadow-lg py-1 z-20 text-xs">
                          <button type="button" onClick={() => handleDownload(note, 'pdf')} className="w-full text-left px-3 py-2 hover:bg-blue-50 hover:text-blue-700">PDF (.pdf)</button>
                          <button type="button" onClick={() => handleDownload(note, 'docx')} className="w-full text-left px-3 py-2 hover:bg-blue-50 hover:text-blue-700">Word (.docx)</button>
                          <button type="button" onClick={() => handleDownload(note, 'txt')} className="w-full text-left px-3 py-2 hover:bg-blue-50 hover:text-blue-700">Text (.txt)</button>
                        </div>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(note)}
                      aria-label={`Delete "${note.title}"`}
                      title="Delete note"
                      className="p-2 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rename Dialog */}
      {renameTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <h2 id="rename-dialog-title" className="font-display text-lg font-bold text-slate-900">
              Rename note
            </h2>
            <div>
              <label htmlFor="rename-input" className="sr-only">New note title</label>
              <input
                id="rename-input"
                type="text"
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                maxLength={180}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-blue-600"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === renameTarget.id || !renameValue.trim()}
                className="px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 disabled:opacity-50"
              >
                Save title
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl">
            <h2 id="delete-dialog-title" className="font-display text-lg font-bold text-slate-900">
              Delete note?
            </h2>
            <p className="text-sm text-slate-600">
              This will permanently remove <span className="font-medium text-slate-900">“{deleteTarget.title}”</span> from your library.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={busyId === deleteTarget.id}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                Delete note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
