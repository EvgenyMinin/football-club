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

import { AppUpdateNotice } from './AppUpdateNotice';
import { AppVisitTracker } from './AppVisitTracker';
import { GroupLayout } from './GroupLayout';
import { ScrollToTop } from './providers/ScrollToTop';

export const App = () => (
  <>
    <ScrollToTop />
    <AppVisitTracker />
    <AppUpdateNotice>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/groups" element={<GroupsPage />} />
        <Route path="/groups/:groupId" element={<GroupLayout />}>
          <Route index element={<Navigate to="/groups" replace />} />
          <Route path="trainings" element={<TrainingsPage />} />
          <Route path="trainings/:trainingId" element={<TrainingDetailPage />} />
          <Route path="trainings/:trainingId/matches/:matchId" element={<MatchDetailPage />} />
          <Route path="stats" element={<StatsPage />} />
          <Route path="stats/:userId" element={<PlayerPage />} />
          <Route path="members" element={<GroupMembersPage />} />
          <Route path="players" element={<GroupPlayersPage />} />
          <Route path="trainings/history" element={<TrainingsHistoryPage />} />
        </Route>
        <Route path="/update-password" element={<UpdatePasswordPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/" element={<Navigate to="/groups" replace />} />
        <Route path="*" element={<Navigate to="/groups" replace />} />
      </Routes>
    </AppUpdateNotice>
  </>
);
