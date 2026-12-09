export default function DashboardLoading() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-background pt-20 text-foreground">
      <div className="product-page px-4 sm:px-6 lg:px-10">
        <div className="space-y-6">
          <div className="h-3 w-24 rounded bg-muted animate-pulse" />
          <div className="h-9 w-52 rounded bg-muted animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-xl border border-border bg-card animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
