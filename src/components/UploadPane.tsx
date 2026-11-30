import { useRef, useState } from 'react';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  language: string;
  onError?: (message: string) => void;
}

export function UploadPane({ label, value: _value, onChange, language: _language, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const readFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) { onError?.('File exceeds the 5 MB limit.'); return; }
    try { onChange(await file.text()); } catch { onError?.('Could not read this file.'); }
  };
  return (
    <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50">
      <span className="font-semibold text-sm text-slate-700 dark:text-slate-200">{label}</span>
      <div
        className={`relative rounded-md ${dragging ? 'ring-2 ring-violet-500' : ''}`}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); const file = event.dataTransfer.files[0]; if (file) void readFile(file); }}
      >
        <input ref={inputRef} type="file" accept=".json,.txt,.log,.yaml,.yml,.xml,.csv,text/*" className="sr-only" aria-label={`Upload ${label}`} onChange={(event) => { const file = event.target.files?.[0]; if (file) void readFile(file); event.target.value = ''; }} />
        <button type="button" onClick={() => inputRef.current?.click()} className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-md hover:bg-white dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500" title="Drag and drop or choose a text file">
          Upload file
        </button>
      </div>
    </div>
  );
}
