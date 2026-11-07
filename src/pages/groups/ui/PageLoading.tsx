import { Skeleton } from 'shared/ui';

export const PageLoading = () => (
  <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
    <header className="flex items-center justify-between">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-9 w-24" />
    </header>
    <div className="space-y-2">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  </div>
);
