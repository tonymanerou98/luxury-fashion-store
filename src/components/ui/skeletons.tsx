export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Laster produkter">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse bg-sand" />
          <div className="mt-4 h-3 w-1/3 animate-pulse bg-sand" />
          <div className="mt-2 h-4 w-2/3 animate-pulse bg-sand" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="container-luxe py-16" aria-busy="true" aria-label="Laster">
      <div className="h-4 w-32 animate-pulse bg-sand" />
      <div className="mt-6 h-12 w-2/3 max-w-xl animate-pulse bg-sand" />
      <div className="mt-12 grid gap-8 lg:grid-cols-2">
        <div className="aspect-[4/5] animate-pulse bg-sand" />
        <div className="space-y-4">
          <div className="h-6 w-1/2 animate-pulse bg-sand" />
          <div className="h-4 w-full animate-pulse bg-sand" />
          <div className="h-4 w-5/6 animate-pulse bg-sand" />
        </div>
      </div>
    </div>
  );
}
