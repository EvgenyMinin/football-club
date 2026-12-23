import dayjs from 'dayjs';

import type { TeamKey, TrainingRow } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export const fetchTrainings = async (
  groupId: string,
  upcomingFrom?: string,
): Promise<TrainingRow[]> => {
  const query = supabase.from('trainings').select('*').eq('group_id', groupId);
  if (upcomingFrom) query.gte('date', upcomingFrom);
  const { data, error } = await query;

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

type TrainingHistoryCursor = Pick<TrainingRow, 'date' | 'id'>;

const HISTORY_PAGE_SIZE = 10;

export const fetchTrainingHistory = async (
  groupId: string,
  before: string,
  cursor: TrainingHistoryCursor | null,
) => {
  const query = supabase
    .from('trainings')
    .select('*')
    .eq('group_id', groupId)
    .lt('date', before)
    .order('date', { ascending: false })
    .order('id', { ascending: false })
    .limit(HISTORY_PAGE_SIZE);

  if (cursor) {
    query.or(`date.lt.${cursor.date},and(date.eq.${cursor.date},id.lt.${cursor.id})`);
  }
  const { data, error } = await query;
  if (error) throw error;

  const trainings = data ?? [];
  const last = trainings.at(-1);
  const nextCursor =
    last && trainings.length === HISTORY_PAGE_SIZE ? { date: last.date, id: last.id } : null;
  return { trainings, nextCursor };
};

export const deleteTraining = async (id: string): Promise<void> => {
  const { error } = await supabase.from('trainings').delete().eq('id', id);
  if (error) throw error;
};

export const fetchTrainingById = async (id: string): Promise<TrainingRow | null> => {
  const { data, error } = await supabase.from('trainings').select('*').eq('id', id).maybeSingle();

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

export type TrainingTeamNameColumn = `team_${Lowercase<TeamKey>}_name`;
export type TrainingTeamNames = Partial<Pick<TrainingRow, TrainingTeamNameColumn>>;

export const updateTrainingTeamNames = async (
  id: string,
  names: TrainingTeamNames,
): Promise<TrainingRow> => {
  const { data, error } = await supabase
    .from('trainings')
    .update(names)
    .eq('id', id)
    .eq('is_completed', false)
    .select('*')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Не удалось сохранить названия команд. Обновите страницу сбора.');
  return data;
};
