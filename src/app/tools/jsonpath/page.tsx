'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';

const Editor = dynamic(() => import('@/components/ui/MonacoEditor'), {
  ssr: false,
  loading: () => <div className="h-full w-full flex items-center justify-center text-text-muted text-xs font-mono">Loading editor...</div>,
});
import { Search, Code, Braces } from 'lucide-react';
import { ToolLayout } from '@/components/tool/ToolLayout';
import { evaluateJsonPath } from '@/tools/jsonpath/utils';
import { JsonTreeViewer } from '@/components/ui/JsonTreeViewer';
import { useAppStore } from '@/lib/store/useStore';
import { defineEditorThemes } from '@/tools/editor-theme';
import { useToolShortcuts } from '@/lib/hooks/useToolShortcuts';
import { copyText } from '@/lib/utils/copyText';
import { OutputActions, downloadOutput } from '@/components/tool/OutputActions';
import { ExamplePills } from '@/components/ui/ExamplePills';
import { useTextFileDrop } from '@/lib/hooks/useTextFileDrop';
import { TextFileDropOverlay } from '@/components/ui/TextFileDropOverlay';

const DEFAULT_JSON = `{
  "store": {
    "book": [
      {
        "category": "reference",
        "author": "Nigel Rees",
        "title": "Sayings of the Century",
        "price": 8.95
      },
      {
        "category": "fiction",
        "author": "Evelyn Waugh",
        "title": "Sword of Honour",
        "price": 12.99
      },
      {
        "category": "fiction",
        "author": "J. R. R. Tolkien",
        "title": "The Lord of the Rings",
        "isbn": "0-395-19395-8",
        "price": 22.99
      }
    ],
    "bicycle": {
      "color": "red",
      "price": 19.95
    }
  }
}`;

const examples = [
  { label: 'All authors', hint: '[*]', path: '$.store.book[*].author' },
  { label: 'Cheap books', hint: 'filter', path: '$.store.book[?(@.price < 10)]' },
  { label: 'Has ISBN', hint: 'deep scan', path: '$..book[?(@.isbn)].title' },
  { label: 'Every price', hint: 'recursive', path: '$..price' },
];

export default function Page() {
  const { theme } = useAppStore();
  const monacoTheme = theme === 'dark' ? 'app-dark' : 'app-light';
  const editorBg = theme === 'dark' ? 'bg-[#1e1e1e]' : 'bg-white';
  const [jsonInput, setJsonInput] = React.useState(DEFAULT_JSON);
  const [path, setPath] = React.useState('$.store.book[*].author');
  const [output, setOutput] = React.useState<unknown>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [activeExample, setActiveExample] = React.useState(0);
  const { isDragging, dropProps } = useTextFileDrop(setJsonInput);

  React.useEffect(() => {
    let cancelled = false;
    evaluateJsonPath(jsonInput, path).then((res) => {
      if (cancelled) return;
      if (res.success) {
        setOutput(res.data);
        setError(null);
      } else {
        setError(res.error);
      }
    });
    return () => { cancelled = true; };
  }, [jsonInput, path]);

  const resultJson = output === null || output === undefined || error ? '' : JSON.stringify(output, null, 2);
  useToolShortcuts({
    onCopy: () => void copyText(resultJson, 'Result'),
    onDownload: () => downloadOutput(resultJson, 'jsonpath-result.json'),
  });

  return (
    <ToolLayout
      name="JSONPath Playground"
      description="Test JSONPath queries against complex JSON payloads and extract data in real-time."
      category="Formatting"
    >
      <div className="space-y-6">
        
        {/* Query Input */}
        <div className="relative">
          <label className="block text-sm font-bold text-text-primary mb-2 flex items-center gap-2">
            <Search className="h-4 w-4 text-accent" /> JSONPath Expression
          </label>
          <input
            type="text"
            value={path}
            onChange={(e) => { setPath(e.target.value); setActiveExample(-1); }}
            placeholder="$.store.book[*].author"
            className="w-full h-12 px-4 font-mono rounded-lg bg-bg-tertiary border border-border text-text-primary focus:border-accent focus:outline-none transition-colors"
          />
          <div className="mt-3">
            <ExamplePills
              examples={examples}
              activeIndex={activeExample}
              onSelect={(i) => { setActiveExample(i); setPath(examples[i].path); }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[600px]">
          
          {/* Source JSON */}
          <div className="flex flex-col space-y-3 h-full">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <Code className="h-4 w-4 text-emerald-500" /> Source JSON
              </h2>
            </div>
            <div className={`relative flex-1 rounded-xl border border-border ${editorBg} overflow-hidden`} {...dropProps}>
              <TextFileDropOverlay show={isDragging} />
              <Editor
                height="100%"
                defaultLanguage="json"
                theme={monacoTheme}
                beforeMount={defineEditorThemes}
                value={jsonInput}
                onChange={(val) => setJsonInput(val || '')}
                options={{ minimap: { enabled: false }, fontSize: 14, tabSize: 2 }}
              />
            </div>
          </div>

          {/* Results */}
          <div className="flex flex-col space-y-3 h-full">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <Braces className="h-4 w-4 text-blue-500" /> Extraction Results
              </h2>
              <div className="flex items-center gap-2 text-xs text-text-muted">
                {Array.isArray(output) && !error && <span>{output.length} matches</span>}
                <OutputActions value={resultJson} filename="jsonpath-result.json" />
              </div>
            </div>
            <div className="flex-1 rounded-xl border border-border bg-bg-secondary overflow-hidden flex flex-col">
              {error ? (
                <div className="p-4 text-sm text-red-400 font-mono">{error}</div>
              ) : (
                <div className="flex-1 overflow-auto p-4 custom-scrollbar">
                   {output === null ? (
                     <div className="text-text-muted text-sm">Enter a valid JSONPath to see results.</div>
                   ) : (
                     <JsonTreeViewer data={output} />
                   )}
                </div>
              )}
            </div>
          </div>
          
        </div>
      </div>
    </ToolLayout>
  );
}
