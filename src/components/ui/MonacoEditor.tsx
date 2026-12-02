'use client';

import Editor, { loader, type EditorProps } from '@monaco-editor/react';

// Serve Monaco assets from self-hosted /public/monaco/vs so no external CDN is required.
loader.config({ paths: { vs: '/monaco/vs' } });

export { Editor as MonacoEditor, type EditorProps };
export default Editor;
