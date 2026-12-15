import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ROLES } from '../constants/enums';
import { AnalyticsPage } from '../pages/analytics/AnalyticsPage';
import { AuditLogsPage } from '../pages/audit/AuditLogsPage';
import { AcceptInvitationPage } from '../pages/auth/AcceptInvitationPage';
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
import { EmployeesPage } from '../pages/employees/EmployeesPage';
import { ForbiddenPage } from '../pages/errors/ForbiddenPage';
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
import { CreateUserPage } from '../pages/users/CreateUserPage';
import { CallingAccessRoute, ProtectedRoute, RoleRoute } from './ProtectedRoute';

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
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

        {/* Authenticated Application Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/403" element={<ForbiddenPage />} />

            {/* Super Admin Organization Governance */}
            <Route element={<RoleRoute allowedRoles={[ROLES.SUPER_ADMIN]} label="Organization Administration" />}>
              <Route path="/branches" element={<BranchesPage />} />
              <Route path="/branch-admins" element={<BranchAdminsPage />} />
              <Route path="/organizations" element={<OrganizationsPage />} />
              <Route path="/telephony-config" element={<TelephonyConfigPage />} />
              <Route path="/audit-logs" element={<AuditLogsPage />} />
              <Route path="/users/create" element={<CreateUserPage />} />
            </Route>

            {/* Staff Management (Branch Admin, Branch Manager, Team Leader) */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TEAM_LEADER]}
                  label="Employee Management"
                />
              }
            >
              <Route path="/employees" element={<EmployeesPage />} />
            </Route>

            {/* Team Management */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[
                    ROLES.SUPER_ADMIN,
                    ROLES.BRANCH_ADMIN,
                    ROLES.BRANCH_MANAGER,
                    ROLES.TEAM_LEADER,
                  ]}
                  label="Team Management"
                />
              }
            >
              <Route path="/teams" element={<TeamsPage />} />
            </Route>

            {/* Leads & Call History */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[
                    ROLES.SUPER_ADMIN,
                    ROLES.BRANCH_ADMIN,
                    ROLES.BRANCH_MANAGER,
                    ROLES.TEAM_LEADER,
                    ROLES.TELECALLER,
                  ]}
                  label="Lead & Call Management"
                />
              }
            >
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/call-history" element={<CallHistoryPage />} />
            </Route>

            {/* Customers */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER, ROLES.TELECALLER]}
                  label="Customer Directory"
                />
              }
            >
              <Route path="/customers" element={<CustomersPage />} />
            </Route>

            {/* Follow-up Monitoring & Queue */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[
                    ROLES.BRANCH_ADMIN,
                    ROLES.BRANCH_MANAGER,
                    ROLES.TEAM_LEADER,
                    ROLES.TELECALLER,
                  ]}
                  label="Follow-up Management"
                />
              }
            >
              <Route path="/follow-ups" element={<FollowUpsPage />} />
            </Route>

            {/* Calling Workspace (Telecaller OR Employee with canMakeCalls=true + extension) */}
            <Route element={<CallingAccessRoute />}>
              <Route path="/calls" element={<CallsWorkspacePage />} />
            </Route>

            {/* Performance Analytics */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[
                    ROLES.SUPER_ADMIN,
                    ROLES.BRANCH_MANAGER,
                    ROLES.TEAM_LEADER,
                    ROLES.TELECALLER,
                  ]}
                  label="Performance Analytics"
                />
              }
            >
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/performance" element={<Navigate to="/analytics" replace />} />
            </Route>

            {/* Reports & Exports */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[
                    ROLES.SUPER_ADMIN,
                    ROLES.BRANCH_ADMIN,
                    ROLES.BRANCH_MANAGER,
                    ROLES.TEAM_LEADER,
                  ]}
                  label="Reports & Exports"
                />
              }
            >
              <Route path="/reports" element={<ReportsPage />} />
            </Route>

            {/* Employee Tasks */}
            <Route
              element={
                <RoleRoute
                  allowedRoles={[ROLES.EMPLOYEE, ROLES.TELECALLER, ROLES.TEAM_LEADER]}
                  label="Task Workspace"
                />
              }
            >
              <Route path="/tasks" element={<TasksPage />} />
            </Route>

            {/* Deprecated Experimental Routes */}
            <Route path="/ai-intelligence" element={<Navigate to="/dashboard" replace />} />
            <Route path="/customer-memory" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
