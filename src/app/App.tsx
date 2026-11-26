import { Navigate, Route, Routes } from 'react-router-dom';

import { AnalyticsPage } from 'pages/analytics';
import { GroupMembersPage } from 'pages/group-members';
import { GroupPlayersPage } from 'pages/group-players';
import { GroupsPage } from 'pages/groups';
import { LoginPage } from 'pages/login';
import { MatchDetailPage } from 'pages/match-detail';
import { PlayerPage } from 'pages/player';
import { StatsPage } from 'pages/stats';
import { TrainingDetailPage } from 'pages/training-detail';
import { TrainingsHistoryPage } from 'pages/training-history';
import { TrainingsPage } from 'pages/trainings';
import { UpdatePasswordPage } from 'pages/update-password';

import { ScrollToTop } from './providers/ScrollToTop';

export const App = () => (
  <>
    <ScrollToTop />
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/groups" element={<GroupsPage />} />
      <Route path="/groups/:groupId/trainings" element={<TrainingsPage />} />
      <Route path="/groups/:groupId/trainings/:trainingId" element={<TrainingDetailPage />} />
      <Route
        path="/groups/:groupId/trainings/:trainingId/matches/:matchId"
        element={<MatchDetailPage />}
      />
      <Route path="/groups/:groupId/stats" element={<StatsPage />} />
      <Route path="/groups/:groupId/stats/:userId" element={<PlayerPage />} />
      <Route path="/groups/:groupId/members" element={<GroupMembersPage />} />
      <Route path="/groups/:groupId/players" element={<GroupPlayersPage />} />
      <Route path="/groups/:groupId/trainings/history" element={<TrainingsHistoryPage />} />
      <Route path="/update-password" element={<UpdatePasswordPage />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="/" element={<Navigate to="/groups" replace />} />
      <Route path="*" element={<Navigate to="/groups" replace />} />
    </Routes>
  </>
);
