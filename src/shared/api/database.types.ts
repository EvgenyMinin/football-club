type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined };

export type MemberRole = 'owner' | 'admin' | 'captain' | 'player';
export type SignupStatus = 'going' | 'maybe' | 'no';
export type TeamKey = 'A' | 'B' | 'C' | 'D';
export type MatchTeam = TeamKey;

export type PollDay = {
  day: number;
  publishDay: number;
  opens: string;
  closes: string;
  start: string;
  venue: string;
  topic: string;
};

export type PollSchedule = {
  owner: string;
  chat: string;
  days: PollDay[];
  enabled: boolean;
  revision: number;
  code: string;
};

export type ProfileRow = {
  id: string;
  name: string;
  avatar_url: string | null;
  is_virtual: boolean;
  created_at: string;
};

export type DonateClickRow = {
  id: string;
  user_id: string;
  created_at: string;
};

export type GroupRow = {
  id: string;
  name: string;
  invite_code: string;
  created_by: string | null;
  created_at: string;
};

export type GroupMemberRow = {
  group_id: string;
  user_id: string;
  role: MemberRole;
  joined_at: string;
};

export type TrainingMvpVoteRow = {
  id: string;
  training_id: string;
  voter_id: string;
  candidate_id: string;
  created_at: string;
};

export type TrainingRow = {
  id: string;
  group_id: string;
  title: string;
  date: string;
  max_players: number;
  team_count: number;
  created_at: string;
  team_a_name: string;
  team_b_name: string;
  team_c_name: string;
  team_d_name: string;
  is_completed: boolean;
  completed_at: string | null;
};

export type SignupRow = {
  training_id: string;
  user_id: string;
  status: SignupStatus;
  team: TeamKey | null;
  created_at: string;
};

export type MatchInsert = {
  training_id: string;
  team_a: MatchTeam;
  team_b: MatchTeam;
  mvp_user_id: string | null;
  is_published: boolean;
  round?: number;
};

export type MatchRow = {
  id: string;
  training_id: string;
  team_a: MatchTeam;
  team_b: MatchTeam;
  mvp_user_id: string | null;
  is_published: boolean;
  round: number;
  created_at: string;
};

export type PlayerMatchStatsRow = {
  match_id: string;
  user_id: string;
  team: MatchTeam;
  goals: number;
  assists: number;
  own_goals: number;
};

type TableDef<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type MonthlyAwardRow = {
  id: string;
  group_id: string;
  user_id: string;
  month: string;
  award_type: 'top_wins' | 'top_scorer' | 'top_assister' | 'top_g_plus_a' | 'top_utility';
  value: number;
  created_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<
        ProfileRow,
        Omit<ProfileRow, 'id' | 'created_at' | 'avatar_url' | 'is_virtual'> & {
          id?: string;
          avatar_url?: string | null;
          created_at?: string;
          is_virtual?: boolean;
        },
        Partial<ProfileRow>
      >;
      donate_clicks: TableDef<
        DonateClickRow,
        Omit<DonateClickRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        },
        Partial<DonateClickRow>
      >;
      groups: TableDef<
        GroupRow,
        Omit<GroupRow, 'id' | 'invite_code' | 'created_at' | 'created_by'> & {
          id?: string;
          invite_code?: string;
          created_by?: string | null;
          created_at?: string;
        },
        Partial<GroupRow>
      >;
      group_members: TableDef<
        GroupMemberRow,
        Omit<GroupMemberRow, 'joined_at' | 'role'> & {
          role?: MemberRole;
          joined_at?: string;
        },
        Partial<GroupMemberRow>
      >;
      trainings: TableDef<
        TrainingRow,
        Omit<
          TrainingRow,
          | 'id'
          | 'created_at'
          | 'max_players'
          | 'team_count'
          | 'team_a_name'
          | 'team_b_name'
          | 'team_c_name'
          | 'team_d_name'
          | 'is_completed'
        > & {
          id?: string;
          created_at?: string;
          max_players?: number;
          team_count?: number;
          team_a_name?: string;
          team_b_name?: string;
          team_c_name?: string;
          team_d_name?: string;
          is_completed?: boolean;
        },
        Partial<TrainingRow>
      >;
      training_mvp_votes: TableDef<
        TrainingMvpVoteRow,
        Omit<TrainingMvpVoteRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        },
        Partial<TrainingMvpVoteRow>
      >;
      training_signups: TableDef<
        SignupRow,
        Omit<SignupRow, 'created_at' | 'status' | 'team'> & {
          created_at?: string;
          status?: SignupStatus;
          team?: TeamKey | null;
        },
        Partial<SignupRow>
      >;
      matches: TableDef<
        MatchRow,
        Omit<MatchRow, 'id' | 'created_at' | 'is_published' | 'mvp_user_id' | 'round'> & {
          id?: string;
          created_at?: string;
          is_published?: boolean;
          mvp_user_id?: string | null;
          round?: number;
        },
        Partial<MatchRow>
      >;
      player_match_stats: TableDef<
        PlayerMatchStatsRow,
        Omit<PlayerMatchStatsRow, 'goals' | 'assists'> & {
          goals?: number;
          assists?: number;
        },
        Partial<PlayerMatchStatsRow>
      >;
      player_milestones: TableDef<
        { group_id: string; user_id: string; metric: string; milestone: number },
        { group_id: string; user_id: string; metric: string; milestone: number },
        { milestone?: number }
      >;
      monthly_awards: TableDef<
        MonthlyAwardRow,
        Omit<MonthlyAwardRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        },
        Partial<MonthlyAwardRow>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      telegram_poll_schedule: {
        Args: { p_group_id: string; p_enabled?: boolean };
        Returns: PollSchedule;
      };
      save_verified_poll_schedule: {
        Args: {
          p_group_id: string;
          p_owner: string;
          p_revision: number;
          p_chat: string;
          p_days: PollDay[];
        };
        Returns: undefined;
      };
      claim_scheduled_group_polls: {
        Args: Record<string, never>;
        Returns: { chat: string; closeAt: number; rule: PollDay }[];
      };
      telegram_training_polls: {
        Args: { p_group_id: string; p_enabled?: boolean };
        Returns: boolean | null;
      };
      adjust_match_stats: {
        Args: { p_match_id: string; p_request_id: string; p_changes: Json };
        Returns: undefined;
      };
      get_group_player_statistics: {
        Args: { p_group_id: string; p_start_date?: string; p_end_date?: string };
        Returns: Json;
      };
      get_player_statistics: {
        Args: { p_group_id: string; p_user_id: string };
        Returns: Json;
      };
      record_app_visit: {
        Args: { p_group_id?: string };
        Returns: undefined;
      };
      get_app_visit_analytics: {
        Args: { p_days: number; p_group_id?: string };
        Returns: {
          visits: number;
          active_users: number;
          players: { user_id: string; name: string; visits: number; last_visit: string }[];
          days: { day: string; visits: number }[];
          groups: { id: string; name: string }[];
        };
      };
      join_group_by_code: {
        Args: { code: string };
        Returns: string;
      };
      user_role: {
        Args: { gid: string; uid?: string };
        Returns: MemberRole;
      };
      is_owner: {
        Args: { gid: string; uid?: string };
        Returns: boolean;
      };
      is_admin: {
        Args: { gid: string; uid?: string };
        Returns: boolean;
      };
      can_manage_teams: {
        Args: { gid: string; uid?: string };
        Returns: boolean;
      };
      merge_profiles: {
        Args: { source_id: string; target_id: string };
        Returns: undefined;
      };
      remove_player_from_group: {
        Args: { target_id: string; g_id: string };
        Returns: undefined;
      };
      get_donate_stats: {
        Args: Record<PropertyKey, never> | { g_id: string };
        Returns: {
          user_id: string;
          name: string;
          clicks: number;
          last_click: string;
        }[];
      };
    };
    Enums: {
      member_role: MemberRole;
    };
    CompositeTypes: Record<string, never>;
  };
}
