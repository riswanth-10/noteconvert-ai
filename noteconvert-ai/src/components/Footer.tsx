import type { AppPage } from '../types';

interface FooterProps {
  onNavigate: (page: AppPage) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200/80 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-base font-bold text-slate-900">NoteConvert AI</p>
          <p className="text-sm text-slate-500 mt-1">
            Handwritten notes turned into clean, editable digital documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
          <button type="button" onClick={() => onNavigate('home')} className="hover:text-blue-700 transition-colors whitespace-nowrap">
            Home
          </button>
          <button type="button" onClick={() => onNavigate('convert')} className="hover:text-blue-700 transition-colors whitespace-nowrap">
            Convert Notes
          </button>
          <button type="button" onClick={() => onNavigate('notes')} className="hover:text-blue-700 transition-colors whitespace-nowrap">
            My Notes
          </button>
          <button type="button" onClick={() => onNavigate('about')} className="hover:text-blue-700 transition-colors whitespace-nowrap">
            About
          </button>
          <button type="button" onClick={() => onNavigate('contact')} className="hover:text-blue-700 transition-colors whitespace-nowrap">
            Contact
          </button>
        </div>

        <p className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
          © {year} NoteConvert AI
        </p>
      </div>
    </footer>
  );
}
