import { ArrowRight, BookOpen, Download, FileText, Layers } from 'lucide-react';
import type { AppPage } from '../types';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
}

const CAPABILITIES = [
  {
    number: '01.',
    title: 'Handwriting Recognition',
    description:
      'Upload JPG, JPEG, PNG, or PDF notebook pages. OCR preserves headings, paragraphs, bullet points, and numbered lists while marking illegible words clearly.',
  },
  {
    number: '02.',
    title: 'Structured Rich Editing',
    description:
      'Refine extracted notes directly in the workspace with headings, subheadings, bold, italic, underline, lists, and one-click grammar correction.',
  },
  {
    number: '03.',
    title: 'Study Aids from Your Notes',
    description:
      'Turn raw lecture pages into concise summaries, key takeaway bullets, practice Q&A pairs, and suggested titles and categories.',
  },
  {
    number: '04.',
    title: 'Real Document Exports',
    description:
      'Download finished notes as formatted PDF, DOCX, or TXT files—or save them to My Notes to search, rename, categorize, and revisit anytime.',
  },
];

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <div>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-blue-700 mb-4">
              Handwritten OCR for students and educators
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight text-slate-900 leading-[1.12]">
              Transform Your Handwriting into Digital Notes.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Convert handwritten notes into editable, searchable and downloadable digital documents using AI.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('convert')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-blue-700 text-white text-sm sm:text-base font-medium hover:bg-blue-800 transition-all duration-150 shadow-sm hover:shadow-md min-h-[44px]"
              >
                Start Converting
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm sm:text-base font-medium hover:border-blue-300 hover:text-blue-700 transition-colors duration-150 min-h-[44px]"
              >
                Open My Notes
              </button>
            </div>
            <p className="mt-6 text-xs sm:text-sm text-slate-500">
              Supports JPG, JPEG, PNG, and PDF <span aria-hidden="true" className="mx-1.5">·</span> Exports to PDF, DOCX, and TXT
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-blue-100 bg-gradient-to-br from-sky-50 to-white shadow-sm aspect-[4/3]">
              <img
                src="/src/assets/images/hero_notes_transform_1798034997058.jpg"
                alt="Illustration showing handwritten spiral notebook pages transforming into clean digital document sheets"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Section */}
      <section className="border-t border-slate-200/70 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                From paper page to organized study material
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed max-w-md">
                Built around the exact steps students take after a lecture—capture a page, clean up formatting, create review prompts, and keep everything searchable.
              </p>
              <div className="mt-8 rounded-2xl overflow-hidden border border-slate-200/80 bg-blue-50/40 aspect-[4/3]">
                <img
                  src="/src/assets/images/workflow_paper_to_study_1798034999035.jpg"
                  alt="Isometric illustration of stacked paper sheets turning into digital study cards"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200/80 border-t border-b border-slate-200/80 lg:border-t-0">
              {CAPABILITIES.map((cap) => (
                <div key={cap.number} className="py-7 first:pt-2 grid sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-2 font-mono text-sm font-medium text-blue-700 tabular-nums">
                    {cap.number}
                  </div>
                  <div className="sm:col-span-10">
                    <h3 className="font-display text-lg font-semibold text-slate-900">{cap.title}</h3>
                    <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                      {cap.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Focused Workflow Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="rounded-2xl bg-gradient-to-br from-blue-700 via-blue-700 to-sky-600 px-6 py-12 sm:px-12 sm:py-14 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Ready to digitize your next notebook page?
            </h2>
            <p className="mt-3 text-blue-100 text-sm sm:text-base leading-relaxed">
              Drop an image or PDF into the converter to extract clean editable text, proofread OCR typos, and export real documents right away.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('convert')}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-blue-700 text-sm sm:text-base font-semibold hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            Start Converting
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm text-slate-600">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-slate-900">Multiple Formats</p>
              <p className="mt-0.5">Accepts JPG, JPEG, PNG, and PDF uploads up to 15 MB.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-slate-900">Study Tools Built In</p>
              <p className="mt-0.5">Generate summaries, key takeaways, and practice Q&A.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Layers className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-slate-900">Organized Library</p>
              <p className="mt-0.5">Search by title, rename, categorize, and reopen notes.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Download className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-slate-900">Portable Exports</p>
              <p className="mt-0.5">Download clean PDF, Word DOCX, or plain TXT files.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
