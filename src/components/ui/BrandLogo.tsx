import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BrandLogoProps {
  className?: string;
}

/** Custom SVG brand mark shared between the header, footer, and app favicon. */
export function BrandLogo({ className }: BrandLogoProps) {
  const gradId = React.useId();

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn('w-8 h-8 rounded-lg shadow-sm shadow-accent/20 shrink-0', className)}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${gradId})`} />
      <path
        d="M9.5 11L15 16L9.5 21"
        stroke="#07070a"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 21H22.5"
        stroke="#07070a"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
