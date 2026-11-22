import dayjs from 'dayjs';

import type { TrainingRow } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export const fetchTrainings = async (groupId: string): Promise<TrainingRow[]> => {
  const { data, error } = await supabase.from('trainings').select('*').eq('group_id', groupId);

  if (error) throw error;
  if (!data) return [];

  const today = dayjs().startOf('day');

  // Сортируем на клиенте: сначала будущие (по возрастанию даты),
  // затем прошедшие (по убыванию даты)
  return data.sort((a, b) => {
    const dateA = dayjs(a.date);
    const dateB = dayjs(b.date);

    const aIsPast = dateA.isBefore(today);
    const bIsPast = dateB.isBefore(today);

    if (aIsPast && !bIsPast) return 1; // Прошедшие идут вниз
    if (!aIsPast && bIsPast) return -1; // Будущие идут вверх

    if (!aIsPast && !bIsPast) {
      // Если обе в будущем — сортируем по возрастанию (ближайшая сверху)
      return dateA.diff(dateB);
    } else {
      // Если обе в прошлом — сортируем по убыванию (последняя сверху)
      return dateB.diff(dateA);
    }
  });
};

export const deleteTraining = async (id: string): Promise<void> => {
  const { error } = await supabase.from('trainings').delete().eq('id', id);
  if (error) throw error;
};

export const fetchTrainingById = async (id: string): Promise<TrainingRow> => {
  const { data, error } = await supabase.from('trainings').select('*').eq('id', id).single();

  if (error) throw error;
  return data;
};

export const completeTraining = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('trainings')
    .update({ is_completed: true, completed_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
};
