import { Skeleton } from "@/components/ui/skeleton";

export default function AuthLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-6 w-28 rounded-full" />
      <Skeleton className="h-10 w-3/4 rounded-xl" />
      <Skeleton className="h-4 w-full rounded-lg" />
      <div className="flex flex-col gap-4 pt-2">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-13 w-full rounded-full" />
      </div>
    </div>
  );
}
