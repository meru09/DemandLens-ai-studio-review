export default function Loading() {
  return (
    <main className="min-h-screen bg-canvas px-lg py-xl text-on-canvas font-body sm:px-xl">
      <div className="mx-auto max-w-[1360px]">
        <p className="font-eyebrow text-eyebrow uppercase text-chart-forecast">
          Demand intelligence
        </p>
        <h1 className="mt-sm font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
          DemandLens workspace
        </h1>
        <p className="mt-sm font-body text-body-md text-secondary-muted">
          Loading business demand data…
        </p>

        <div className="mt-xl grid gap-lg sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-md border border-outline/20 bg-surface-elevated"
            />
          ))}
        </div>
      </div>
    </main>
  );
}
