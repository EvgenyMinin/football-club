import type { GroupRow, MemberRole } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

export type GroupSummary = Pick<
  GroupRow,
  'id' | 'name' | 'invite_code' | 'created_at'
>;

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
