import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwright output
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
    // Vitest coverage report
    "coverage/**",
    // Self-hosted Monaco Editor minified assets
    "public/monaco/**",
    // Self-hosted preview framework assets (scripts/copy-vendor.mjs)
    "public/vendor/**",
  ]),
  // The codebase intentionally uses synchronous setState inside effects for
  // debounced input sync, selection reset, and secondary-output propagation
  // patterns. These are idiomatic here and not real cascading-render bugs.
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);

export default eslintConfig;
