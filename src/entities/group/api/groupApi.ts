import type { GroupRow, MemberRole } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export type GroupSummary = Pick<GroupRow, 'id' | 'name' | 'invite_code' | 'created_at'>;

export type GroupMemberWithProfile = {
  user_id: string;
  role: MemberRole;
  profile: { name: string } | null;
};

export type GroupPlayerWithRole = {
  id: string;
  name: string;
  role: MemberRole;
  is_virtual: boolean;
};

export type DonateClickStats = {
  user_id: string;
  name: string;
  clicks: number;
  last_click: string;
};

export const fetchGroups = async (): Promise<GroupSummary[]> => {
  const { data, error } = await supabase
    .from('groups')
    .select('id, name, invite_code, created_at')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data ?? [];
};

export const fetchGroupRole = async (
  groupId: string,
  userId: string,
): Promise<MemberRole | null> => {
  const { data, error } = await supabase
    .from('group_members')
    .select('role')
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data?.role ?? null;
};

export const fetchGroupMembers = async (groupId: string): Promise<GroupMemberWithProfile[]> => {
  const { data: members, error: membersError } = await supabase
    .from('group_members')
    .select('user_id, role')
    .eq('group_id', groupId);

  if (membersError) throw membersError;
  if (!members || members.length === 0) return [];

  const userIds = members.map((m) => m.user_id);
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, name')
    .in('id', userIds);

  if (profilesError) throw profilesError;

  const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);

  return members.map((m) => ({
    ...m,
    profile: profileMap.get(m.user_id) || null,
  }));
};

export const updateMemberRole = async (
  groupId: string,
  userId: string,
  role: MemberRole,
): Promise<void> => {
  const { error } = await supabase
    .from('group_members')
    .update({ role })
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .select('user_id')
    .single();

  if (error) throw error;
};

// Получить всех игроков группы
export const fetchGroupPlayers = async (groupId: string): Promise<GroupPlayerWithRole[]> => {
  const { data: members, error: membersError } = await supabase
    .from('group_members')
    .select('user_id, role')
    .eq('group_id', groupId);

  if (membersError) throw membersError;
  if (!members || members.length === 0) return [];

  const userIds = members.map((m) => m.user_id);
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, name, is_virtual, avatar_url')
    .in('id', userIds);

  if (profilesError) throw profilesError;

  return profiles.map((p) => {
    const member = members.find((m) => m.user_id === p.id);
    return {
      id: p.id,
      name: p.name,
      role: member?.role || 'player',
      is_virtual: p.is_virtual ?? false, // <-- Добавили это поле
      avatar_url: p.avatar_url || null,
    };
  });
};

// Создать нового игрока (без регистрации)
export const createPlayer = async (groupId: string, name: string) => {
  // 1. Создаем профиль (помечаем как виртуального)
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .insert({ name, is_virtual: true })
    .select('id, name, is_virtual')
    .single();

  if (profileError) throw profileError;

  // 2. Добавляем в группу с ролью player
  const { error: memberError } = await supabase
    .from('group_members')
    .insert({ group_id: groupId, user_id: profile.id, role: 'player' });

  if (memberError) throw memberError;

  return profile;
};

export const updatePlayerName = async (userId: string, name: string): Promise<void> => {
  const { error } = await supabase.from('profiles').update({ name }).eq('id', userId);

  if (error) throw error;
};

export const mergeProfiles = async (sourceId: string, targetId: string): Promise<void> => {
  const { error } = await supabase.rpc('merge_profiles', {
    source_id: sourceId,
    target_id: targetId,
  });

  if (error) throw error;
};

export const removePlayerFromGroup = async (groupId: string, userId: string): Promise<void> => {
  const { error } = await supabase.rpc('remove_player_from_group', {
    target_id: userId,
    g_id: groupId,
  });
  if (error) throw error;
};

export const fetchDonateClicks = async (): Promise<DonateClickStats[]> => {
  const { data, error } = await supabase.rpc('get_donate_stats');

  if (error) throw error;
  return data ?? [];
};
