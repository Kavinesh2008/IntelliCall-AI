import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ROLES } from '../constants/enums';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { SignUpPage } from '../pages/auth/SignUpPage';
import { BranchAdminsPage } from '../pages/branches/BranchAdminsPage';
import { BranchesPage } from '../pages/branches/BranchesPage';
import { CallHistoryPage } from '../pages/calls/CallHistoryPage';
import { CallsWorkspacePage } from '../pages/calls/CallsWorkspacePage';
import { CustomersPage } from '../pages/customers/CustomersPage';
import { DashboardPage } from '../pages/dashboards/DashboardPage';
import { FollowUpsPage } from '../pages/followups/FollowUpsPage';
import { LeadsPage } from '../pages/leads/LeadsPage';
import { NotificationsPage } from '../pages/notifications/NotificationsPage';
import { ProfilePage } from '../pages/profile/ProfilePage';
import { LandingPage } from '../pages/public/LandingPage';
import { ReportsPage } from '../pages/reports/ReportsPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { ProtectedRoute, RoleRoute } from './ProtectedRoute';

const BRANCH_OPS_ROLES = [
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/setup" element={<Navigate to="/signup" replace />} />
        <Route path="/register" element={<Navigate to="/signup" replace />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Authenticated Application Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />

            {/* Super Admin Only */}
            <Route element={<RoleRoute allowedRoles={[ROLES.SUPER_ADMIN]} />}>
              <Route path="/branches" element={<BranchesPage />} />
              <Route path="/branch-admins" element={<BranchAdminsPage />} />
              <Route path="/employees" element={<Navigate to="/branch-admins" replace />} />
              <Route path="/users/create" element={<Navigate to="/branch-admins" replace />} />
            </Route>

            {/* Branch Operations (Branch Admin & historical branch ops accounts) */}
            <Route element={<RoleRoute allowedRoles={BRANCH_OPS_ROLES} />}>
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/follow-ups" element={<FollowUpsPage />} />
              <Route path="/calls" element={<CallsWorkspacePage />} />
              <Route path="/call-history" element={<CallHistoryPage />} />
              <Route path="/reports" element={<ReportsPage />} />
            </Route>

            {/* Removed / Simplified Legacy Routes */}
            <Route path="/organizations" element={<Navigate to="/dashboard" replace />} />
            <Route path="/telephony-config" element={<Navigate to="/dashboard" replace />} />
            <Route path="/audit-logs" element={<Navigate to="/dashboard" replace />} />
            <Route path="/teams" element={<Navigate to="/dashboard" replace />} />
            <Route path="/tasks" element={<Navigate to="/dashboard" replace />} />
            <Route path="/analytics" element={<Navigate to="/dashboard" replace />} />
            <Route path="/performance" element={<Navigate to="/dashboard" replace />} />
            <Route path="/ai-intelligence" element={<Navigate to="/dashboard" replace />} />
            <Route path="/customer-memory" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
