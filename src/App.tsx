import { useEffect, useMemo, useState } from 'react';
import { DiffEditor } from '@monaco-editor/react';
import { createUnifiedPatch, textStats, type TextDiffOptions } from './lib/textDiff';
import { parseAndDiff, sortKeysRecursive, type JsonChange } from './lib/jsonDiff';
import { useLocalStorage } from './hooks/useLocalStorage';
import { UploadPane } from './components/UploadPane';

type Mode = 'text' | 'json';
type Theme = 'light' | 'dark';

const languages = ['plaintext', 'json', 'yaml', 'xml', 'sql', 'javascript', 'typescript', 'python', 'html', 'css', 'markdown'] as const;

function App() {
  const [mode, setMode] = useLocalStorage<Mode>('diff-mode', 'text');
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('diff-theme') as Theme | null;
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [textOriginal, setTextOriginal] = useLocalStorage('diff-text-original', '');
  const [textModified, setTextModified] = useLocalStorage('diff-text-modified', '');
  const [language, setLanguage] = useLocalStorage('diff-language', 'plaintext');
  const [inline, setInline] = useLocalStorage('diff-inline', false);
  const [textOptions, setTextOptions] = useLocalStorage<TextDiffOptions>('diff-text-options', {
    ignoreTrimWhitespace: false, ignoreWhitespace: false, ignoreCase: false, ignoreBlankLines: false, ignoreLineEndings: false,
  });
  const [jsonOriginal, setJsonOriginal] = useLocalStorage('diff-json-original', '{\n  "name": "Example",\n  "active": true\n}');
  const [jsonModified, setJsonModified] = useLocalStorage('diff-json-modified', '{\n  "name": "Updated",\n  "active": true\n}');
  const [sortKeys, setSortKeys] = useLocalStorage('diff-json-sort', false);
  const [ignoreArrayOrder, setIgnoreArrayOrder] = useLocalStorage('diff-json-array-order', false);
  const [ignoredKeys, setIgnoredKeys] = useLocalStorage('diff-json-ignore-keys', '');
  const [changeFilter, setChangeFilter] = useState<'all' | 'added' | 'removed' | 'changed'>('all');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('diff-theme', theme);
  }, [theme]);

  const normalizeText = (text: string) => {
    let result = textOptions.ignoreLineEndings ? text.replace(/\r\n?/g, '\n') : text;
    if (textOptions.ignoreBlankLines) result = result.split('\n').filter((line) => line.trim()).join('\n');
    if (textOptions.ignoreWhitespace) result = result.replace(/\s+/g, '');
    else if (textOptions.ignoreTrimWhitespace) result = result.split('\n').map((line) => line.trim()).join('\n');
    return textOptions.ignoreCase ? result.toLowerCase() : result;
  };

  const textComparison = useMemo(() => {
    setLoading(true);
    const result = normalizeText(textOriginal);
    const modified = normalizeText(textModified);
    const stats = textStats(result, modified);
    setLoading(false);
    return { original: result, modified, stats };
  }, [textOriginal, textModified, textOptions]);

  const jsonKeys = ignoredKeys.split(',').map((key) => key.trim()).filter(Boolean);
  const jsonResult = useMemo(() => parseAndDiff(jsonOriginal, jsonModified, { sortKeys, ignoreArrayOrder, ignoreKeys: jsonKeys }), [jsonOriginal, jsonModified, sortKeys, ignoreArrayOrder, ignoredKeys]);
  const validJson = jsonResult.original.valid && jsonResult.modified.valid;
  const prettifiedOriginal = validJson && jsonResult.original.value !== undefined ? JSON.stringify(jsonResult.original.value, null, 2) : jsonOriginal;
  const prettifiedModified = validJson && jsonResult.modified.value !== undefined ? JSON.stringify(jsonResult.modified.value, null, 2) : jsonModified;
  const filteredChanges = jsonResult.changes.filter((change) => changeFilter === 'all' || change.type === changeFilter);

  const rerun = () => { setNotice('Comparison updated'); window.setTimeout(() => setNotice(''), 1500); };
  const swap = () => {
    if (mode === 'text') { setTextOriginal(textModified); setTextModified(textOriginal); }
    else { setJsonOriginal(jsonModified); setJsonModified(jsonOriginal); }
  };
  const clear = () => {
    if (mode === 'text') { setTextOriginal(''); setTextModified(''); }
    else { setJsonOriginal(''); setJsonModified(''); }
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); rerun(); }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 's') { event.preventDefault(); swap(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  const downloadPatch = () => {
    const patch = createUnifiedPatch(textOriginal, textModified, textOptions);
    const url = URL.createObjectURL(new Blob([patch], { type: 'text/plain' }));
    const link = document.createElement('a'); link.href = url; link.download = 'diff.patch'; link.click(); URL.revokeObjectURL(url);
  };
  const copyPatch = async () => { await navigator.clipboard.writeText(createUnifiedPatch(textOriginal, textModified, textOptions)); setNotice('Unified patch copied'); };

  const prettifyJson = (side: 'original' | 'modified') => {
    const result = side === 'original' ? parseJson(jsonOriginal) : parseJson(jsonModified);
    if (result) (side === 'original' ? setJsonOriginal : setJsonModified)(JSON.stringify(result, null, 2));
  };
  const parseJson = (text: string): unknown | undefined => { try { return JSON.parse(text) as unknown; } catch { return undefined; } };
  const minifyJson = (side: 'original' | 'modified') => {
    const result = parseJson(side === 'original' ? jsonOriginal : jsonModified);
    if (result !== undefined) (side === 'original' ? setJsonOriginal : setJsonModified)(JSON.stringify(result));
  };

  const optionToggle = (key: keyof TextDiffOptions, label: string) => (
    <label key={key} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
      <input type="checkbox" checked={textOptions[key]} onChange={(event) => setTextOptions({ ...textOptions, [key]: event.target.checked })} className="h-4 w-4 accent-violet-600" />{label}
    </label>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="h-16 px-4 md:px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="flex items-center gap-3"><div className="h-9 w-9 rounded-lg bg-violet-600 text-white grid place-items-center font-bold">≠</div><h1 className="font-bold text-lg">DC-DiffCheck</h1></div>
        <button aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} className="h-9 w-9 grid place-items-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 focus:ring-2 focus:ring-violet-500">{theme === 'light' ? '☾' : '☀'}</button>
      </header>

      <nav className="px-4 md:px-6 pt-4" aria-label="Diff modes">
        <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
          {(['text', 'json'] as Mode[]).map((item) => <button key={item} role="tab" aria-selected={mode === item} onClick={() => setMode(item)} className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px ${mode === item ? 'border-violet-600 text-violet-600' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>{item === 'text' ? 'Text Diff' : 'JSON Diff'}</button>)}
        </div>
      </nav>

      <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto">
        {mode === 'text' ? (
          <>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <button onClick={() => setInline(false)} className={`px-3 py-2 text-sm rounded-md border ${!inline ? 'bg-violet-600 text-white border-violet-600' : 'border-slate-300 dark:border-slate-700'}`}>Side by side</button>
              <button onClick={() => setInline(true)} className={`px-3 py-2 text-sm rounded-md border ${inline ? 'bg-violet-600 text-white border-violet-600' : 'border-slate-300 dark:border-slate-700'}`}>Inline</button>
              <select aria-label="Syntax language" value={language} onChange={(event) => setLanguage(event.target.value)} className="ml-auto h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                {languages.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <button onClick={swap} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800">Swap sides</button>
              <button onClick={clear} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800">Clear</button>
              <button onClick={copyPatch} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800">Copy patch</button>
              <button onClick={downloadPatch} className="h-9 px-3 rounded-md bg-slate-900 dark:bg-violet-600 text-white">Download patch</button>
            </div>
            <div className="grid md:grid-cols-2 gap-3 mb-3">
              <div>{(['ignoreTrimWhitespace', 'ignoreWhitespace', 'ignoreCase', 'ignoreBlankLines', 'ignoreLineEndings'] as (keyof TextDiffOptions)[]).map((key) => optionToggle(key, key === 'ignoreTrimWhitespace' ? 'Ignore trim whitespace' : key === 'ignoreWhitespace' ? 'Ignore all whitespace' : key === 'ignoreCase' ? 'Ignore case' : key === 'ignoreBlankLines' ? 'Ignore blank lines' : 'Ignore line endings'))}</div>
            </div>
            <div className="flex flex-wrap gap-4 mb-3 px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm">
              <span className="text-emerald-600 font-semibold">+ {textComparison.stats.added} added</span><span className="text-red-500 font-semibold">− {textComparison.stats.removed} removed</span><span className="text-amber-600 font-semibold">~ {textComparison.stats.changed} changed</span>
            </div>
            {loading && <div role="status" className="absolute z-20 top-20 right-6 rounded-md bg-violet-600 text-white px-3 py-2">Comparing…</div>}
            <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
              <div className="grid md:grid-cols-2"><UploadPane label="Original" value={textOriginal} onChange={setTextOriginal} language={language} onError={setNotice} /><div className="hidden md:block"><UploadPane label="Modified" value={textModified} onChange={setTextModified} language={language} onError={setNotice} /></div></div>
              <DiffEditor height="62vh" language={language} original={textComparison.original} modified={textComparison.modified} theme={theme === 'dark' ? 'vs-dark' : 'light'} options={{ renderSideBySide: !inline, originalEditable: true, readOnly: false, minimap: { enabled: false }, wordWrap: 'on', automaticLayout: true }} />
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <button onClick={() => prettifyJson('original')} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700">Prettify originals</button>
              <button onClick={() => minifyJson('original')} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700">Minify originals</button>
              <button onClick={() => { try { const original = JSON.parse(jsonOriginal) as Parameters<typeof sortKeysRecursive>[0]; const modified = JSON.parse(jsonModified) as Parameters<typeof sortKeysRecursive>[0]; setJsonOriginal(JSON.stringify(sortKeysRecursive(original), null, 2)); setJsonModified(JSON.stringify(sortKeysRecursive(modified), null, 2)); } catch { setNotice('Cannot sort invalid JSON'); } }} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700">Sort keys</button>
              <button onClick={swap} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700">Swap sides</button><button onClick={clear} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700">Clear</button>
            </div>
            <div className="grid md:grid-cols-[1fr_1fr_auto] gap-3 mb-3 items-end">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sortKeys} onChange={(event) => setSortKeys(event.target.checked)} className="accent-violet-600" />Sort keys before comparing</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ignoreArrayOrder} onChange={(event) => setIgnoreArrayOrder(event.target.checked)} className="accent-violet-600" />Ignore array order</label>
              <label className="text-sm">Ignore keys<input value={ignoredKeys} onChange={(event) => setIgnoredKeys(event.target.value)} placeholder="updatedAt,id" className="block mt-1 h-9 w-52 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" /></label>
            </div>
            {!jsonResult.original.valid && jsonResult.original.error && <div role="alert" className="mb-3 rounded-md border border-red-300 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 px-3 py-2 text-sm">Original: {jsonResult.original.error}{jsonResult.original.line ? ` (line ${jsonResult.original.line}, column ${jsonResult.original.column})` : ''}</div>}
            {!jsonResult.modified.valid && jsonResult.modified.error && <div role="alert" className="mb-3 rounded-md border border-red-300 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 px-3 py-2 text-sm">Modified: {jsonResult.modified.error}{jsonResult.modified.line ? ` (line ${jsonResult.modified.line}, column ${jsonResult.modified.column})` : ''}</div>}
            <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 mb-3">
              <div className="grid md:grid-cols-2"><UploadPane label="Original JSON" value={jsonOriginal} onChange={setJsonOriginal} language="json" onError={setNotice} /><div className="hidden md:block"><UploadPane label="Modified JSON" value={jsonModified} onChange={setJsonModified} language="json" onError={setNotice} /></div></div>
              <DiffEditor height="48vh" language="json" original={prettifiedOriginal} modified={prettifiedModified} theme={theme === 'dark' ? 'vs-dark' : 'light'} options={{ renderSideBySide: true, originalEditable: true, readOnly: false, minimap: { enabled: false }, automaticLayout: true }} />
            </div>
            {validJson && (
              <section className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b border-slate-200 dark:border-slate-800"><h2 className="font-semibold">Semantic changes</h2><div className="flex gap-1">{(['all', 'added', 'removed', 'changed'] as const).map((item) => <button key={item} onClick={() => setChangeFilter(item)} className={`px-2.5 py-1 text-xs rounded-md ${changeFilter === item ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{item}</button>)}</div></div>
                {jsonResult.changes.length === 0 ? <div className="p-8 text-center text-emerald-600 font-semibold">No differences found</div> : <div className="overflow-auto"><table className="w-full text-sm text-left"><thead className="text-xs uppercase text-slate-500"><tr><th className="p-3">Path</th><th className="p-3">Type</th><th className="p-3">Old value</th><th className="p-3">New value</th></tr></thead><tbody>{filteredChanges.map((change: JsonChange, index) => <tr key={`${change.path}-${index}`} className="border-t border-slate-200 dark:border-slate-800"><td className="p-3 font-mono break-all">{change.path}</td><td className="p-3"><span className={`px-2 py-1 rounded text-xs ${change.type === 'added' ? 'bg-emerald-100 text-emerald-700' : change.type === 'removed' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{change.type}</span></td><td className="p-3 font-mono">{change.oldValue === undefined ? '—' : JSON.stringify(change.oldValue)}</td><td className="p-3 font-mono">{change.newValue === undefined ? '—' : JSON.stringify(change.newValue)}</td></tr>)}</tbody></table></div>}
              </section>
            )}
          </>
        )}
      </main>
      {notice && <div role="status" className="fixed bottom-14 right-4 rounded-md bg-slate-900 dark:bg-violet-600 text-white px-3 py-2 text-sm shadow-lg">{notice}</div>}
      <footer className="h-10 px-4 flex items-center justify-center border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">Runs 100% in your browser & Made By Deepak Chauhan😀</footer>
    </div>
  );
}

export default App;
