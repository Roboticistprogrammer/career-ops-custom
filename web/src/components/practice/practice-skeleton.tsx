import { Skeleton } from "@/components/ui/skeleton";

export function PracticeSkeleton() {
  return (
    <div aria-label="Loading interview practice">
      <div className="flex gap-6 border-b border-border px-6 py-3.5">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-5 w-24" />)}
      </div>
      <div className="mx-auto max-w-6xl space-y-4 px-6 py-8">
        <Skeleton className="h-9 w-56" />
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
      </div>
    </div>
  );
}
