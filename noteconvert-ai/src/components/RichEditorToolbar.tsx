import {
  Bold,
  Check,
  Copy,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  RotateCcw,
  SpellCheck,
  Underline,
} from 'lucide-react';

interface RichEditorToolbarProps {
  onCommand: (cmd: string, value?: string) => void;
  onProofread: () => void;
  onCopy: () => void;
  onClearRequest: () => void;
  proofreading: boolean;
  copied: boolean;
  hasText: boolean;
}

export function RichEditorToolbar({
  onCommand,
  onProofread,
  onCopy,
  onClearRequest,
  proofreading,
  copied,
  hasText,
}: RichEditorToolbarProps) {
  const preventFocusLoss = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  return (
    <div
      role="toolbar"
      aria-label="Text formatting tools"
      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200 bg-slate-50/70"
    >
      <div className="flex flex-wrap items-center gap-0.5">
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('formatBlock', 'H1')}
          aria-label="Heading"
          title="Heading"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Heading1 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('formatBlock', 'H2')}
          aria-label="Subheading"
          title="Subheading"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Heading2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('formatBlock', 'P')}
          aria-label="Normal paragraph"
          title="Paragraph"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Pilcrow className="w-4 h-4" />
        </button>

        <span aria-hidden="true" className="w-px h-5 bg-slate-200 mx-1.5" />

        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('bold')}
          aria-label="Bold"
          title="Bold"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('italic')}
          aria-label="Italic"
          title="Italic"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('underline')}
          aria-label="Underline"
          title="Underline"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Underline className="w-4 h-4" />
        </button>

        <span aria-hidden="true" className="w-px h-5 bg-slate-200 mx-1.5" />

        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('insertUnorderedList')}
          aria-label="Bullet list"
          title="Bullet list"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={preventFocusLoss}
          onClick={() => onCommand('insertOrderedList')}
          aria-label="Numbered list"
          title="Numbered list"
          className="p-2 rounded-md text-slate-700 hover:bg-white hover:text-blue-700 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onProofread}
          disabled={!hasText || proofreading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-white text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap min-h-[34px]"
        >
          <SpellCheck className="w-3.5 h-3.5" />
          {proofreading ? 'Checking...' : 'Fix Grammar'}
        </button>

        <button
          type="button"
          onClick={onCopy}
          disabled={!hasText}
          aria-label="Copy note text"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap min-h-[34px]"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>

        <button
          type="button"
          onClick={onClearRequest}
          disabled={!hasText}
          aria-label="Clear editor"
          title="Clear or reset editor"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap min-h-[34px]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Clear
        </button>
      </div>
    </div>
  );
}
