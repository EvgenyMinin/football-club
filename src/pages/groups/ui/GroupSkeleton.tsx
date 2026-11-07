import { Skeleton } from 'shared/ui';

export const GroupSkeleton = () => (
  <div className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-center gap-3">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-5 w-16 rounded-full" />
    </div>
    <div className="flex items-center gap-2">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="h-6 w-20" />
    </div>
  </div>
);
