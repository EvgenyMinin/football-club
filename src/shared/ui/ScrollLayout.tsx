import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from 'shared/lib';

import { PullToRefresh } from './PullToRefresh';

type ScrollLayoutProps = {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  scrollKey?: string;
};

export function ScrollLayout({
  header,
  footer,
  children,
  className,
  contentClassName,
  scrollKey,
}: ScrollLayoutProps) {
  const scrollArea = useRef<HTMLElement>(null);

  useEffect(() => {
    if (scrollArea.current) scrollArea.current.scrollTop = 0;
  }, [scrollKey]);

  return (
    <div className={cn('app-viewport flex flex-col overflow-hidden', className)}>
      {header}
      <main
        ref={scrollArea}
        className={cn(
          'app-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-none',
          contentClassName,
        )}
      >
        <PullToRefresh key={scrollKey} area={scrollArea} />
        {children}
      </main>
      {footer}
    </div>
  );
}
