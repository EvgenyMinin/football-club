import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from 'shared/lib';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  isLoading?: boolean;
}

export const Button = ({
  children,
  type = 'button',
  variant = 'primary',
  isLoading = false,
  className,
  disabled,
  ...rest
}: ButtonProps) => {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-base font-medium transition-colors focus:ring-2 focus:ring-offset-2 focus:outline-none disabled:pointer-events-none disabled:opacity-50',
        variant === 'primary' && 'bg-green-600 text-white hover:bg-green-700 focus:ring-green-500',
        variant === 'secondary' &&
          'bg-slate-800 text-slate-100 hover:bg-slate-700 focus:ring-slate-500',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
        className,
      )}
      {...rest}
    >
      {isLoading && (
        <span
          className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
};
