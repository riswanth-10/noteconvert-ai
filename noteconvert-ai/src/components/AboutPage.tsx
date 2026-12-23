import { ArrowRight } from 'lucide-react';
import type { AppPage } from '../types';

interface AboutPageProps {
  onNavigate: (page: AppPage) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-sm font-medium text-blue-700 mb-3">About NoteConvert AI</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Built to turn handwritten learning into searchable digital notes
        </h1>
        <p className="mt-6 text-lg text-slate-700 leading-relaxed">
          This project uses Artificial Intelligence and Optical Character Recognition (OCR) technology to convert handwritten text into digital documents. It helps students, teachers and professionals digitize handwritten information, making notes easier to edit, organize, search and share.
        </p>
      </div>

      <div className="mt-10 rounded-2xl overflow-hidden border border-slate-200/80 bg-blue-50/40 aspect-[16/9]">
        <img
          src="/src/assets/images/about_digitize_desk_1798034996622.jpg"
          alt="Sunlit study desk with an open handwritten notebook beside a laptop and tablet"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      <div className="mt-14 grid md:grid-cols-3 gap-8 pt-10 border-t border-slate-200">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">01. Upload & Recognize</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Drag in a photo of your notebook page (JPG, JPEG, PNG) or a scanned PDF. Multimodal OCR reads English handwriting and preserves paragraphs, headings, and lists.
          </p>
        </div>
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">02. Edit & Study</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Fix OCR typos with spelling and grammar assistance, format headings and bullet lists, and generate short summaries, important points, and Q&A study cards.
          </p>
        </div>
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">03. Save & Export</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Store your notes securely in My Notes with categories and search, sync them across devices via Google Sign-In, or download real PDF, DOCX, and TXT files.
          </p>
        </div>
      </div>

      <div className="mt-14 rounded-2xl border border-blue-100 bg-white p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Try the converter on your own notes</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            All OCR and study processing runs securely on the server—no API keys are ever exposed in the browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('convert')}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          Start Converting
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
