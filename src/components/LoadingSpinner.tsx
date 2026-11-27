/**
 * src/components/LoadingSpinner.tsx
 * Accessible loading indicator. Respects prefers-reduced-motion.
 */

interface LoadingSpinnerProps {
  label?: string;
}

/** Animated ring spinner with a visually hidden label for screen readers. */
export function LoadingSpinner({ label = 'Loading…' }: LoadingSpinnerProps): JSX.Element {
  return (
    <div role="status" aria-label={label} className="flex items-center justify-center p-8">
      <div
        className="h-10 w-10 rounded-full border-4 border-gray-200 border-t-black motion-safe:animate-spin"
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
