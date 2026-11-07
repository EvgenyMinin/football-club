import type { GroupRow, MemberRole } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export type GroupSummary = Pick<GroupRow, 'id' | 'name' | 'invite_code' | 'created_at'>;

export type GroupMemberWithProfile = {
  user_id: string;
  role: MemberRole;
  profile: { name: string } | null;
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
    .eq('user_id', userId);

  if (error) throw error;
};
