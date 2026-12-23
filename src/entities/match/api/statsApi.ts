import type { PlayerMatchStatsRow, TeamKey } from 'shared/api/database.types';
import { supabase } from 'shared/api/supabase';

// Queries started together (e.g. all cards on the match list) share one read.
// Each match has its own cache entry so a single goal only reloads that match.
type Batch = {
  ids: Set<string>;
  rows: Promise<Map<string, PlayerMatchStatsRow[]>>;
};

let pendingBatch: Batch | undefined;

export async function fetchMatchStats(matchId: string): Promise<PlayerMatchStatsRow[]> {
  if (!pendingBatch) {
    const ids = new Set<string>();
    const rows = Promise.resolve().then(async () => {
      pendingBatch = undefined;
      const { data, error } = await supabase
        .from('player_match_stats')
        .select('*')
        .in('match_id', [...ids]);
      if (error) throw error;

      const grouped = new Map<string, PlayerMatchStatsRow[]>();
      for (const row of data) {
        const match = grouped.get(row.match_id) ?? [];
        match.push(row);
        grouped.set(row.match_id, match);
      }
      return grouped;
    });
    pendingBatch = { ids, rows };
  }
  pendingBatch.ids.add(matchId);
  const rows = await pendingBatch.rows;
  return rows.get(matchId) ?? [];
}

export async function fetchPlayerNames(ids: string[]) {
  const { data, error } = await supabase.from('profiles').select('id, name').in('id', ids);
  if (error) throw error;
  return data;
}

export type MatchStatChange = {
  user_id: string;
  team: TeamKey;
  field: 'goals' | 'assists' | 'own_goals';
  delta: 1 | -1;
};

export const adjustMatchStats = async (
  matchId: string,
  requestId: string,
  changes: MatchStatChange[],
) => {
  const { error } = await supabase.rpc('adjust_match_stats', {
    p_match_id: matchId,
    p_request_id: requestId,
    p_changes: changes,
  });
  if (error) throw error;
};

export const updateMatchStatus = async (matchId: string, isPublished: boolean): Promise<void> => {
  const { error } = await supabase
    .from('matches')
    .update({ is_published: isPublished })
    .eq('id', matchId)
    .select('id')
    .single();

  if (error) throw error;
};

export const initializeMatchStats = async (
  matchId: string,
  teamAPlayers: string[],
  teamBPlayers: string[],
  teamA: TeamKey,
  teamB: TeamKey,
): Promise<void> => {
  const allPlayers = [
    ...teamAPlayers.map((id) => ({
      match_id: matchId,
      user_id: id,
      team: teamA,
      goals: 0,
      assists: 0,
      own_goals: 0,
    })),
    ...teamBPlayers.map((id) => ({
      match_id: matchId,
      user_id: id,
      team: teamB,
      goals: 0,
      assists: 0,
      own_goals: 0,
    })),
  ];

  if (allPlayers.length === 0) return;

  // onConflict: 'match_id,user_id' гарантирует, что если у игрока уже есть голы в этом матче, они не перезапишутся нулями
  const { error } = await supabase
    .from('player_match_stats')
    .upsert(allPlayers, { onConflict: 'match_id,user_id', ignoreDuplicates: true });

  if (error) throw error;
};
