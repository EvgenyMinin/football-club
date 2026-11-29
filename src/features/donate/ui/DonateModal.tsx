import { useEffect, useState } from 'react';

import { createPortal } from 'react-dom';

import { cn } from 'shared/lib';

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Внутренний компонент для красивого копирования номера
const CopyablePhone = ({ phone }: { phone: string }) => {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(phone);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Не удалось скопировать', err);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className={cn(
        'group relative flex w-full items-center justify-between overflow-hidden rounded-xl border p-4 text-left transition-all',
        isCopied
          ? 'border-green-800 bg-green-900/20'
          : 'border-slate-700 bg-slate-800/50 hover:bg-slate-800 active:scale-[0.98]',
      )}
    >
      <div>
        <p className="mb-1 text-xs text-slate-400">СБП (нажмите чтобы скопировать)</p>
        <p className="text-xl font-bold tracking-wider whitespace-nowrap text-slate-100">{phone}</p>
      </div>

      <div
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors',
          isCopied
            ? 'bg-green-500/20 text-green-400'
            : 'bg-slate-700 text-slate-300 group-hover:bg-slate-600',
        )}
      >
        {isCopied ? (
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
        )}
      </div>
    </button>
  );
};

export const DonateModal = ({ isOpen, onClose }: DonateModalProps) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const { style } = document.body;
    const previousOverflow = style.overflow;
    style.overflow = 'hidden';
    return () => {
      style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const phoneNumber = '+7 (902) 507-85-92';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        className="animate-in fade-in zoom-in-95 relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl duration-200"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
            <svg
              className="h-8 w-8"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>

          <h2 className="mb-2 text-xl font-bold text-slate-100">Поддержать автора</h2>
          <p className="mb-6 text-sm text-slate-400">
            Если приложение помогает вам организовывать игры и экономит время, вы можете поддержать
            его разработку. Спасибо! ❤️
          </p>

          <div className="mb-6 w-full">
            <CopyablePhone phone={phoneNumber} />
          </div>

          <button
            onClick={onClose}
            className="w-full rounded-lg bg-slate-800 px-4 py-2.5 text-base font-medium text-slate-100 transition-colors hover:bg-slate-700"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
