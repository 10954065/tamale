import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Loading placeholder for a grid of cards (fixtures, teams, news). */
export function CardGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-40 rounded-xl bg-sand-300/60" />
      ))}
    </div>
  );
}

/** Loading placeholder for a table or list. */
export function TableSkeleton({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-sand-400/70 bg-white", className)} aria-busy="true" aria-label="Loading">
      <Skeleton className="h-11 rounded-none bg-forest-900/90" />
      <div className="divide-y divide-sand-300/60">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-6 rounded bg-sand-300/70" />
            <Skeleton className="h-4 flex-1 bg-sand-300/70" />
            <Skeleton className="h-4 w-16 bg-sand-300/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
