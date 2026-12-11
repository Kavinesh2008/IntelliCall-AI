import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Server } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { appEnv, isMockDataMode } from '../../config/env';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { authService } from '../../services/auth/authService';

export const SettingsPage: React.FC = () => {
  const { logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      showToast({
        title: 'Password updated',
        description: 'Prior active sessions were revoked cleanly.',
        variant: 'success',
      });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      showToast({
        title: 'Password change failed',
        description: normalizeApiError(err).message,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-6">
        <CardHeader
          title="Security & Password"
          description="Changing your password revokes older JWT sessions via tokenVersion"
          action={<KeyRound className="h-4 w-4 text-[#20E58B]" />}
        />
        <form onSubmit={handleChangePassword} className="space-y-4">
          <Input
            label="Current Password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <Input
            label="New Password"
            type="password"
            required
            hint="Min 8 chars including uppercase, lowercase, and a number."
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Button type="submit" loading={submitting}>
            Update Password
          </Button>
        </form>
      </Card>

      <Card className="lg:col-span-6 space-y-5">
        <CardHeader
          title="Workspace Environment"
          description="Frontend connection & service mode diagnostics"
          action={<Server className="h-4 w-4 text-[#20E58B]" />}
        />
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between rounded-xl bg-[#0B100E] p-3.5">
            <span className="text-[#9BAAA2]">API Base URL</span>
            <span className="font-mono text-[#F5F8F6]">{appEnv.apiBaseUrl}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#0B100E] p-3.5">
            <span className="text-[#9BAAA2]">Service Data Mode</span>
            <Badge variant={isMockDataMode() ? 'amber' : 'emerald'}>
              {appEnv.dataMode.toUpperCase()}
            </Badge>
          </div>
        </div>

        <div className="border-t border-white/[0.08] pt-4">
          <Button variant="danger" onClick={handleLogout} leftIcon={<LogOut className="h-4 w-4" />}>
            Sign Out & Revoke Token
          </Button>
        </div>
      </Card>
    </div>
  );
};
