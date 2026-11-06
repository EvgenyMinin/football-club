import { forwardRef, type InputHTMLAttributes } from 'react';

import { cn } from 'shared/lib/cn';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  (props, ref) => (
    <input
      ref={ref}
      className={cn(
        'block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-green-500 focus:ring-1 focus:ring-green-500 focus:outline-none disabled:opacity-50',
        props.className,
      )}
      {...props}
    />
  ),
);

Input.displayName = 'Input';
