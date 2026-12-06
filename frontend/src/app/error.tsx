"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-lg text-on-canvas font-body">
      <div className="max-w-md rounded-lg border border-outline/25 bg-surface-elevated p-xl text-center">
        <p className="font-eyebrow text-eyebrow uppercase text-error">
          Workspace unavailable
        </p>
        <h1 className="mt-sm font-headline text-headline-md text-on-surface-elevated">
          Unable to load sales data
        </h1>
        <p className="mt-sm font-body text-body-md text-secondary-muted">
          Check that the DemandLens API is running, then try loading the dashboard again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-lg inline-flex items-center justify-center rounded bg-primary px-lg py-sm font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change cursor-pointer"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
