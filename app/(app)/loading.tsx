import { Skeleton } from "@/components/ui";

export default function AppLoading() {
  return (
    <div className="animate-fade-up space-y-6" aria-busy="true">
      <p className="sr-only">Loading page…</p>
      <div className="space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <Skeleton className="h-44 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-96 w-full rounded-2xl lg:col-span-7" />
        <div className="space-y-6 lg:col-span-5">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-52 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
