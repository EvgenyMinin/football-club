import { useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { supabase } from 'shared/api/supabase';
import { Button, Input } from 'shared/ui';

import { AvatarUploader } from '../../upload-avatar';

const schema = z.object({
  name: z.string().min(2, 'Минимум 2 символа'),
});
type FormData = z.infer<typeof schema>;

export const EditProfileModal = ({
  isOpen,
  onClose,
  userId,
  currentName,
  currentAvatarUrl,
}: {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  currentName: string;
  currentAvatarUrl: string | null;
}) => {
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: currentName },
  });

  const onSubmit = async (values: FormData) => {
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ name: values.name })
        .eq('id', userId);

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ['group'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Ошибка сохранения');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm">
      <div className="relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <h3 className="mb-4 text-lg font-bold text-slate-100">Редактировать профиль</h3>

        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-slate-800">
              {currentAvatarUrl ? (
                <img src={currentAvatarUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-slate-400">
                  {currentName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <AvatarUploader userId={userId} />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
            <div>
              <label htmlFor="name" className="mb-1 block text-xs text-slate-400">
                Имя
              </label>
              <Input id="name" placeholder="Имя" {...register('name')} />
              {errors.name && (
                <div className="mt-1 text-xs text-red-400">{errors.name.message}</div>
              )}
            </div>

            {error && <div className="text-xs text-red-400">{error}</div>}

            <div className="flex gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
                Закрыть
              </Button>
              <Button type="submit" isLoading={isLoading} className="flex-1">
                Сохранить
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
