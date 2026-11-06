import type { HTMLAttributes } from 'react';

import { cn } from 'shared/lib/cn';

export const Skeleton = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('animate-pulse rounded-md bg-slate-800', className)} {...props} />
);
