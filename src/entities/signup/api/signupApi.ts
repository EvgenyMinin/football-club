import type { SignupRow, SignupStatus, TeamKey } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export type SignupWithProfile = SignupRow & {
  profile: { name: string, is_virtual: boolean } | null;
};

export const fetchSignups = async (trainingId: string): Promise<SignupWithProfile[]> => {
  // 1. Получаем записи
  const { data: signups, error: signupsError } = await supabase
    .from('training_signups')
    .select('*')
    .eq('training_id', trainingId);

  if (signupsError) throw signupsError;
  if (!signups || signups.length === 0) return [];

  // 2. Получаем профили для этих записей
  const userIds = signups.map((s) => s.user_id);
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, name, is_virtual',)
    .in('id', userIds);

  if (profilesError) throw profilesError;

  // 3. Соединяем данные на клиенте
  const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);

  return signups.map((signup) => ({
    ...signup,
    profile: profileMap.get(signup.user_id) || null,
  }));
};

export const upsertSignup = async (
  trainingId: string,
  userId: string,
  status: SignupStatus,
): Promise<SignupRow> => {
  const { data, error } = await supabase
    .from('training_signups')
    .upsert(
      { training_id: trainingId, user_id: userId, status },
      { onConflict: 'training_id,user_id' },
    )
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateSignupTeam = async (
  trainingId: string,
  userId: string,
  team: TeamKey | null,
): Promise<void> => {
  const { error } = await supabase
    .from('training_signups')
    .update({ team })
    .eq('training_id', trainingId)
    .eq('user_id', userId);

  if (error) throw error;
};

// Добавить игрока на сбор (от имени админа)
export const adminAddSignup = async (trainingId: string, userId: string): Promise<void> => {
  const { error } = await supabase
    .from('training_signups')
    .upsert(
      { training_id: trainingId, user_id: userId, status: 'going' },
      { onConflict: 'training_id,user_id' },
    );
  if (error) throw error;
};

// Убрать игрока со сбора
export const adminRemoveSignup = async (trainingId: string, userId: string): Promise<void> => {
  const { error } = await supabase
    .from('training_signups')
    .delete()
    .eq('training_id', trainingId)
    .eq('user_id', userId);
  if (error) throw error;
};

export const adminAddSignupsBulk = async (trainingId: string, userIds: string[]): Promise<void> => {
  if (userIds.length === 0) return;

  // Формируем массив объектов для вставки
  const rows = userIds.map((userId) => ({
    training_id: trainingId,
    user_id: userId,
    status: 'going' as const,
  }));

  // Один запрос на всех
  const { error } = await supabase
    .from('training_signups')
    .upsert(rows, { onConflict: 'training_id,user_id' });

  if (error) throw error;
};

export const updateSignupTeamsBulk = async (
  trainingId: string,
  assignments: { userId: string; team: TeamKey | null }[],
): Promise<void> => {
  if (assignments.length === 0) return;

  // Формируем массив строк для upsert
  const rows = assignments.map((a) => ({
    training_id: trainingId,
    user_id: a.userId,
    team: a.team,
    // status не передаем, чтобы при конфликте он не перезаписался
  }));

  // Одним запросом обновляем/вставляем всё разом
  const { error } = await supabase
    .from('training_signups')
    .upsert(rows, { onConflict: 'training_id,user_id' });

  if (error) throw error;
};

export const resetAllTeams = async (trainingId: string): Promise<void> => {
  const { error } = await supabase
    .from('training_signups')
    .update({ team: null })
    .eq('training_id', trainingId)
    .not('team', 'is', null); // Обновляем только тех, у кого есть команда

  if (error) throw error;
};
