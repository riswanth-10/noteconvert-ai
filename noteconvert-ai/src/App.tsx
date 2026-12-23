import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { ConvertDashboard } from './components/ConvertDashboard';
import { MyNotesPage } from './components/MyNotesPage';
import { AboutPage } from './components/AboutPage';
import { ContactPage } from './components/ContactPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  auth,
  deleteCloudNote,
  deleteLocalNote,
  fetchCloudNotes,
  loadLocalNotes,
  renameCloudNote,
  renameLocalNote,
  saveCloudNote,
  saveLocalNote,
  signInWithGoogle,
  signOutUser,
  type SaveNoteInput,
} from './firebase';
import type { AppPage, NoteRecord } from './types';

interface ToastState {
  message: string;
  tone: 'success' | 'error' | 'info';
}

export default function App() {
  const [page, setPage] = useState<AppPage>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'convert';
    }
    return 'home';
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [activeNote, setActiveNote] = useState<NoteRecord | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load saved notes from Firestore when signed in, or local browser storage for guests
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    setNotesLoading(true);

    if (user) {
      fetchCloudNotes(user.uid)
        .then((cloudNotes) => {
          if (!cancelled) setNotes(cloudNotes);
        })
        .catch((err) => {
          console.error(err);
          if (!cancelled) {
            notify('Could not load cloud notes. Check your connection or permissions.', 'error');
            setNotes([]);
          }
        })
        .finally(() => {
          if (!cancelled) setNotesLoading(false);
        });
    } else {
      setNotes(loadLocalNotes());
      setNotesLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [authReady, user, notify]);

  const handleNavigate = (nextPage: AppPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      notify('Signed in with Google. Your notes now sync to the cloud.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        notify('Unable to sign in with Google right now.', 'error');
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveNote(null);
    notify('Signed out. Local browser notes remain available.', 'info');
  };

  const handleSaveNote = async (payload: SaveNoteInput): Promise<NoteRecord> => {
    if (user) {
      const isExistingCloud = payload.id && !payload.id.startsWith('local_');
      const saved = await saveCloudNote(user.uid, {
        ...payload,
        id: isExistingCloud ? payload.id : undefined,
      });
      setNotes((prev) => {
        const filtered = prev.filter((n) => n.id !== saved.id);
        return [saved, ...filtered];
      });
      return saved;
    }

    const saved = saveLocalNote(payload);
    setNotes(loadLocalNotes());
    return saved;
  };

  const handleRenameNote = async (note: NoteRecord, newTitle: string) => {
    if (user && note.storage === 'cloud') {
      await renameCloudNote(user.uid, note.id, newTitle);
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, title: newTitle, updatedAt: Date.now() } : n)),
      );
      if (activeNote?.id === note.id) {
        setActiveNote({ ...activeNote, title: newTitle });
      }
    } else {
      const next = renameLocalNote(note.id, newTitle);
      setNotes(next);
      if (activeNote?.id === note.id) {
        setActiveNote({ ...activeNote, title: newTitle });
      }
    }
  };

  const handleDeleteNote = async (note: NoteRecord) => {
    if (user && note.storage === 'cloud') {
      await deleteCloudNote(user.uid, note.id);
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
    } else {
      setNotes(deleteLocalNote(note.id));
    }
    if (activeNote?.id === note.id) {
      setActiveNote(null);
    }
  };

  const handleOpenNote = (note: NoteRecord) => {
    setActiveNote(note);
    handleNavigate('convert');
  };

  const handleNewNote = () => {
    setActiveNote(null);
    handleNavigate('convert');
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-note-canvas text-slate-900">
        <Header currentPage={page} onNavigate={handleNavigate} />

        <main className="flex-1">
          {page === 'home' && <HomePage onNavigate={handleNavigate} />}
          {page === 'convert' && (
            <ConvertDashboard
              activeNote={activeNote}
              user={user}
              onSaveNote={handleSaveNote}
              onSignIn={handleSignIn}
              onNotify={notify}
            />
          )}
          {page === 'notes' && (
            <MyNotesPage
              notes={notes}
              loading={notesLoading}
              user={user}
              authReady={authReady}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onNewNote={handleNewNote}
              onOpenNote={handleOpenNote}
              onRenameNote={handleRenameNote}
              onDeleteNote={handleDeleteNote}
              onNotify={notify}
            />
          )}
          {page === 'about' && <AboutPage onNavigate={handleNavigate} />}
          {page === 'contact' && <ContactPage />}
        </main>

        <Footer onNavigate={handleNavigate} />

        {/* Subtle toast notifications */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm w-[calc(100vw-2rem)] sm:w-auto flex items-center gap-3 px-4 py-3 rounded-xl border bg-white shadow-lg border-slate-200 text-sm text-slate-800"
          >
            {toast.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
            {toast.tone === 'error' && <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />}
            {toast.tone === 'info' && <Info className="w-4 h-4 text-blue-600 shrink-0" />}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
