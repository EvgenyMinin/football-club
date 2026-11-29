import { useEffect } from 'react';

import { createPortal } from 'react-dom';

import { Button } from './Button';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
  error?: string | null;
  variant?: 'danger' | 'primary';
  hideCancel?: boolean; // <-- Добавили новый пропс
}

export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Удалить',
  cancelText = 'Отмена',
  isLoading = false,
  error,
  variant = 'danger',
  hideCancel = false, // <-- По умолчанию false
}: ConfirmModalProps) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoading) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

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

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
        onClick={() => !isLoading && onClose()}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
      >
        <h3 className="mb-2 text-lg font-bold text-slate-100">{title}</h3>
        <p className="mb-6 text-sm text-slate-400">{message}</p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-950/50 p-3 text-sm text-red-400">{error}</div>
        )}

        <div className="flex justify-end gap-3">
          {/* Показываем кнопку отмены только если hideCancel === false */}
          {!hideCancel && (
            <Button variant="secondary" onClick={onClose} disabled={isLoading}>
              {cancelText}
            </Button>
          )}
          <Button
            variant={variant}
            onClick={onConfirm}
            isLoading={isLoading}
            className={hideCancel ? 'w-full' : ''}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
