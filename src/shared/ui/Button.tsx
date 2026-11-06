import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from 'shared/lib/cn';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
}

export const Button = ({
  children,
  type = 'button',
  variant = 'primary',
  className,
  ...rest
}: ButtonProps) => (
  <button
    type={type}
    className={cn(
      'inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none',
      variant === 'primary' &&
        'bg-green-600 text-white hover:bg-green-700 focus:ring-green-500',
      variant === 'secondary' &&
        'bg-slate-800 text-slate-100 hover:bg-slate-700 focus:ring-slate-500',
      variant === 'danger' &&
        'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
      className,
    )}
    {...rest}
  >
    {children}
  </button>
);
