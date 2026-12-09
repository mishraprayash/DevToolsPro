'use client';

import * as React from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store/useStore';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GithubIcon } from '@/components/ui/GithubIcon';
import { InstallAppButton } from '@/components/layout/InstallAppButton';
import { tools, toolsMap, type ToolCategory } from '@/tools/registry';

const categoryLinks: { cat: ToolCategory; ids: string[] }[] = [
  { cat: 'Formatting', ids: ['json', 'yaml-json', 'html-preview', 'css-sandbox'] },
  { cat: 'Encoding', ids: ['encoder', 'number-base', 'qr-code', 'curl-converter'] },
  { cat: 'Security', ids: ['jwt', 'hash', 'password', 'aes'] },
];

export function Footer() {
  const { setFeedbackOpen } = useAppStore();

  const categoryToolsMap = React.useMemo(() => {
    return categoryLinks.map(({ cat, ids }) => ({
      cat,
      tools: ids.map(id => toolsMap.get(id)).filter(Boolean) as typeof tools,
    }));
  }, []);

  return (
    <footer className="border-t border-border bg-bg-secondary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2.5 group">
              <BrandLogo />
              <span className="font-outfit font-semibold text-base text-text-primary">DevTools Pro</span>
            </Link>
            <p className="mt-3 text-xs text-text-secondary leading-relaxed max-w-xs">
              An offline-first suite of {tools.length} developer utilities. Open source, privacy-first, keyboard-driven.
            </p>
          </div>

          {categoryToolsMap.map(({ cat, tools: catTools }) => (
            <div key={cat}>
              <h3 className="text-xs font-semibold text-text-primary uppercase tracking-wider mb-3">{cat}</h3>
              <ul className="space-y-1.5">
                {catTools.map((tool) => (
                  <li key={tool.id}>
                    <Link href={`/tools/${tool.id}`} className="text-xs text-text-secondary hover:text-text-primary transition-colors">
                      {tool.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[11px] text-text-muted">
            © {new Date().getFullYear()} DevTools Pro. All rights reserved.
            <span className="ml-2 text-text-muted/70">v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
          </p>
          <div className="flex items-center gap-4">
            <InstallAppButton />
            <button
              onClick={() => setFeedbackOpen(true)}
              className="text-[11px] text-text-muted hover:text-text-primary transition-colors cursor-pointer"
            >
              Feedback
            </button>
            <a
              href="https://github.com/mishraprayash/DevToolsPro"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-muted hover:text-text-primary transition-colors"
              aria-label="GitHub"
            >
              <GithubIcon className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
