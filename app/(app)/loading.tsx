// Shown instantly while a page loads, so taps feel immediate.
export default function Loading() {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="h-12 rounded-xl bg-muted" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="h-20 rounded-2xl bg-muted/70" />
      ))}
    </div>
  );
}
