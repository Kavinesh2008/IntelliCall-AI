import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { authService } from '../../services/auth/authService';
import { formatRoleDisplayName } from '../../utils/format';

export const SettingsPage: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      showToast({
        title: 'Passwords do not match',
        description: 'Confirm password must match your new password.',
        variant: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      showToast({
        title: 'Password updated',
        description: 'Prior active sessions were revoked.',
        variant: 'success',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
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
          title="Change Password"
          description="Updating your password revokes older active sessions."
          action={<KeyRound className="h-4 w-4 text-[#38BDF8]" />}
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
            hint="Min 12 chars recommended with uppercase, lowercase, number, and special character."
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Input
            label="Confirm New Password"
            type="password"
            required
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
          />
          <Button type="submit" loading={submitting}>
            Update Password
          </Button>
        </form>
      </Card>

      <Card className="lg:col-span-6 space-y-5">
        <CardHeader
          title="Account Overview"
          description="Role and branch assignments are controlled by your organization"
          action={<ShieldCheck className="h-4 w-4 text-[#38BDF8]" />}
        />
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between rounded-xl neu-inset p-3.5">
            <span className="font-medium text-[#A5B4C8]">Full Name</span>
            <span className="font-bold text-[#F8FAFC]">{user?.fullName}</span>
          </div>
          {user?.username && (
            <div className="flex items-center justify-between rounded-xl neu-inset p-3.5">
              <span className="font-medium text-[#A5B4C8]">Username</span>
              <span className="font-mono font-bold text-[#F8FAFC]">@{user.username}</span>
            </div>
          )}
          <div className="flex items-center justify-between rounded-xl neu-inset p-3.5">
            <span className="font-medium text-[#A5B4C8]">Email</span>
            <span className="font-semibold text-[#F8FAFC]">{user?.email}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl neu-inset p-3.5">
            <span className="font-medium text-[#A5B4C8]">Assigned Role</span>
            <Badge variant="sky">{formatRoleDisplayName(user?.role)}</Badge>
          </div>
          {user?.role === ROLES.BRANCH_ADMIN && (
            <div className="flex items-center justify-between rounded-xl neu-inset p-3.5">
              <span className="font-medium text-[#A5B4C8]">Assigned Branch</span>
              <span className="font-bold text-[#F8FAFC]">
                {user.branchName || 'Assigned Branch'} {user.branchCode ? `(${user.branchCode})` : ''}
              </span>
            </div>
          )}
        </div>

        <div className="border-t border-slate-700/60/20 pt-4">
          <Button variant="danger" onClick={handleLogout} leftIcon={<LogOut className="h-4 w-4" />}>
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
};
