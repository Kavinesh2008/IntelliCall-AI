import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ROLES } from '../constants/enums';
import { AuditLogsPage } from '../pages/audit/AuditLogsPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { SetupPage } from '../pages/auth/SetupPage';
import { BranchesPage } from '../pages/branches/BranchesPage';
import { CallHistoryPage } from '../pages/calls/CallHistoryPage';
import { CallsWorkspacePage } from '../pages/calls/CallsWorkspacePage';
import { CustomersPage } from '../pages/customers/CustomersPage';
import { DashboardPage } from '../pages/dashboards/DashboardPage';
import { EmployeesPage } from '../pages/employees/EmployeesPage';
import { FollowUpsPage } from '../pages/followups/FollowUpsPage';
import { LeadsPage } from '../pages/leads/LeadsPage';
import { NotificationsPage } from '../pages/notifications/NotificationsPage';
import { OrganizationsPage } from '../pages/organizations/OrganizationsPage';
import { ProfilePage } from '../pages/profile/ProfilePage';
import { LandingPage } from '../pages/public/LandingPage';
import { ReportsPage } from '../pages/reports/ReportsPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { TasksPage } from '../pages/tasks/TasksPage';
import { TeamsPage } from '../pages/teams/TeamsPage';
import { TelephonyConfigPage } from '../pages/telephony/TelephonyConfigPage';
import { ProtectedRoute, RoleRoute } from './ProtectedRoute';

const OPS_ROLES = [
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
  ROLES.TELECALLER,
  ROLES.EMPLOYEE,
];

const MGMT_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.BRANCH_ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.TEAM_LEADER,
];

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/register" element={<Navigate to="/login" replace />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Authenticated Application Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/analytics" element={<Navigate to="/reports" replace />} />
            <Route path="/performance" element={<Navigate to="/reports" replace />} />
            <Route path="/ai-intelligence" element={<Navigate to="/dashboard" replace />} />
            <Route path="/customer-memory" element={<Navigate to="/customers" replace />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />

            {/* Operational Telecalling & CRM */}
            <Route element={<RoleRoute allowedRoles={OPS_ROLES} />}>
              <Route path="/teams" element={<TeamsPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/call-history" element={<CallHistoryPage />} />
              <Route path="/follow-ups" element={<FollowUpsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
            </Route>

            {/* Calling Workspace strictly for Telecallers & calling-enabled Employees */}
            <Route element={<RoleRoute allowedRoles={[ROLES.TELECALLER, ROLES.EMPLOYEE]} />}>
              <Route path="/calls" element={<CallsWorkspacePage />} />
            </Route>

            {/* Branch & Employee Admin */}
            <Route element={<RoleRoute allowedRoles={MGMT_ROLES} />}>
              <Route path="/branches" element={<BranchesPage />} />
              <Route path="/employees" element={<EmployeesPage />} />
            </Route>

            {/* Organization & Central Telephony Admin */}
            <Route element={<RoleRoute allowedRoles={[ROLES.SUPER_ADMIN]} />}>
              <Route path="/organizations" element={<OrganizationsPage />} />
              <Route path="/telephony-config" element={<TelephonyConfigPage />} />
            </Route>

            {/* Audit Logs */}
            <Route
              element={
                <RoleRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER]} />
              }
            >
              <Route path="/audit-logs" element={<AuditLogsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
