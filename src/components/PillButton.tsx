/**
 * src/components/PillButton.tsx
 * Reusable pill-shaped button. Full-width by default.
 * Minimum 44px tall for WCAG 2.2 touch target.
 */

import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'dark' | 'light' | 'outline';
  fullWidth?: boolean;
}

/**
 * Pill button with consistent styling and accessible focus rings.
 */
export function PillButton({
  children,
  variant = 'dark',
  fullWidth = true,
  className = '',
  ...rest
}: PillButtonProps): JSX.Element {
  const base =
    'inline-flex items-center justify-center rounded-full px-6 font-semibold transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:opacity-40';
  const height = 'min-h-[44px]';
  const width = fullWidth ? 'w-full' : '';

  const variantStyles = {
    dark: 'bg-black text-white hover:opacity-80',
    light: 'bg-white text-black hover:opacity-80',
    outline: 'border-2 border-black bg-transparent text-black hover:bg-black hover:text-white',
  };

  return (
    <button
      className={`${base} ${height} ${width} ${variantStyles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
