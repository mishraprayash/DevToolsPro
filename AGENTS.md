<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# DevTools Pro — Agent Instructions

## Critical Constraints & Context

1. **Next.js & React Version Quirks**: Running **Next.js 16.2.6** (App Router) and **React 19.2.4**. DO NOT assume typical Next.js 13/14 or React 17/18 behaviors. Consult `node_modules/next/dist/docs/` for specific API compatibility.
2. **Tailwind CSS v4 Integration**: Styling uses Tailwind CSS v4.
   - **No `tailwind.config.*` files exist.**
   - All customizations/theme overrides must reside under the `@theme` directive inside `src/app/globals.css`.
   - Never use `@apply` in CSS; compose utility classes directly in JSX.
3. **Strict Code & Type Architecture**:
   - `import * as React from 'react'` is required (do not use `import React`).
   - Use the `@/` path alias for all internal source imports.
   - Utility/pure functions (in `src/tools/`) must **never throw** to the UI. Return a result object matching:
     `type Result = { success: true; data: unknown } | { success: false; error: string };`
   - Interactive components MUST begin with `'use client'`.
   - All shared components must use named exports: `export { Component, type ComponentProps }`.
   - Page components use `export default function Page()` (Next.js convention).

## Workflow: Adding a New Tool

1. **Pure Logic**: Create `src/tools/<tool-name>/utils.ts` (pure functions only, no React imports).
2. **Interactive UI**: Create `src/app/tools/<tool-name>/page.tsx` (`'use client'`, wires state to utils).
3. **Register**: Add the tool definition to `src/components/homepage/ToolGrid.tsx` and `src/components/layout/CommandPalette.tsx`.

## Executable Dev Commands

- **Start Dev Server**: `npm run dev`
- **Lint Code**: `npm run lint`
- **Production Build**: `npm run build`
- **Start Production**: `npm run start`
- **Unit Tests (Vitest)**: `npm test` — `**/__tests__/*.test.ts` for pure logic in `src/`
- **E2E Smoke Tests (Playwright)**: `npm run test:e2e` (or `npm run test:e2e:ui`) — specs in `e2e/`, config in `playwright.config.ts`. Builds and serves production on port 3100 (reuses a running server locally). First time: `npx playwright install chromium`.

> **Note**: Vitest (unit) and Playwright (e2e) are the only test runners; do not add others. Vitest excludes `e2e/`. Every tool in `src/tools/registry.ts` is smoke-tested automatically (loads, `<h1>`, no console/page errors, valid breadcrumb category link), so a new tool needs no e2e changes unless it has a key flow worth covering.

## CI/CD, Releases & Commit Style

- **CI gate**: `.github/workflows/ci.yml` runs on every PR and push to `main` — `npm ci`, `npm run lint`, `npx tsc --noEmit`, `npm test -- --coverage`, `npm run build`, then the Playwright smoke suite. Both jobs are required checks, so a red pipeline blocks the merge and therefore the Vercel production deploy.
- **Deployment**: Vercel GitHub App — Preview per PR, Production on every push to `main`. Do not commit `.vercel` or environment secrets; the feedback integration is optional at build time.
- **Releases**: `release-please` (`release-please-config.json` + `.release-please-manifest.json`) maintains a release PR that bumps `package.json` and `CHANGELOG.md`; merging it tags `vX.Y.Z` and publishes a GitHub Release. Never bump the version or tag by hand.
- **Commit messages are the changelog input.** Use Conventional Commits: `feat:`, `fix:`, `perf:`, `security:`, `refactor:`, `chore:`, `ci:`, `docs:`, `test:`, `build:`, with `!` or a `BREAKING CHANGE:` footer for breaking changes. Types other than feat/fix/perf/security are hidden from release notes.
- **Package manager**: npm only (`package-lock.json` is the single lockfile). Do not add `pnpm-lock.yaml`, `yarn.lock` or a `packageManager` field without migrating the workflows and docs too.
- **Post-deploy check**: `.github/workflows/production-smoke.yml` runs `e2e/production.spec.ts` against the live URL after every successful Production deployment (`playwright.production.config.ts`). Add a check there when a deployment-level invariant matters (new required header, new static asset, critical route).
- **Preview frameworks are self-hosted**: `scripts/copy-vendor.mjs` copies Tailwind/Bootstrap/Font Awesome into the gitignored `public/vendor/`; the HTML sandbox injects those paths. Never point the sandbox back at a CDN or widen the app CSP — the iframe is `sandbox="allow-scripts"` with an opaque origin and needs the `/vendor` CORS header for fonts.
- **Dependencies**: `.github/dependabot.yml` groups weekly minor/patch npm and Actions updates. Do not auto-merge; CI must pass and majors are reviewed by hand.

