import { Routes, Route, Navigate } from 'react-router-dom';

import { GroupsPage } from 'pages/groups';
import { LoginPage } from 'pages/login';

export const App = () => (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/groups" element={<GroupsPage />} />
    <Route path="/" element={<Navigate to="/groups" replace />} />
    <Route path="*" element={<Navigate to="/groups" replace />} />
  </Routes>
);
