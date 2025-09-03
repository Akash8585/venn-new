import { Skeleton } from "@/components/ui/skeleton";

export function EmailLoadingSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="space-y-1 p-2">
      {[...Array(count)].map((_, i) => (
        <div key={i} className="p-3 h-[70px] flex gap-3 items-center">
          <Skeleton className="h-4 w-4 rounded bg-notion-dark-bgHover" />
          <Skeleton className="h-6 w-6 rounded-full bg-notion-dark-bgHover" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-1/4 rounded bg-notion-dark-bgHover" />
            <Skeleton className="h-3 w-3/4 rounded bg-notion-dark-bgHover" />
          </div>
          <Skeleton className="h-3 w-12 rounded bg-notion-dark-bgHover" />
        </div>
      ))}
    </div>
  );
}

export function EmailLoadingMoreSkeleton() {
  return (
    <div className="p-3 flex flex-col items-center justify-center my-4">
      {/* Text indicator */}
      <div className="text-sm text-muted-foreground mb-2">Loading more emails...</div>
      
      {/* Loading indicator */}
      <div className="p-3 h-[70px] flex gap-3 items-center w-full max-w-2xl bg-muted/30 rounded-md border border-border/30">
        <div className="h-5 w-5 rounded-full border-t-2 border-blue-500 animate-spin"></div>
        <Skeleton className="h-4 w-4 rounded bg-notion-dark-bgHover" />
        <Skeleton className="h-6 w-6 rounded-full bg-notion-dark-bgHover" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-4 w-1/4 rounded bg-notion-dark-bgHover" />
          <Skeleton className="h-3 w-3/4 rounded bg-notion-dark-bgHover" />
        </div>
        <Skeleton className="h-3 w-12 rounded bg-notion-dark-bgHover" />
      </div>
    </div>
  );
} 