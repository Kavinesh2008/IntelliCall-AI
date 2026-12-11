import React, { useState } from 'react';
import { ShieldCheck, UserCircle } from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Select } from '../../components/common/Select';
import { WORK_STATUS } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { employeeService } from '../../services/employees/employeeService';
import { formatDateTime, getId } from '../../utils/format';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [workStatus, setWorkStatus] = useState<string>(user?.workStatus || WORK_STATUS.AVAILABLE);
  const [availableForLeads, setAvailableForLeads] = useState<boolean>(
    user?.isAvailableForLeads !== false
  );
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await employeeService.updateWorkStatus(getId(user), {
        workStatus,
        isAvailableForLeads: availableForLeads,
      });
      await refreshUser();
      showToast({ title: 'Availability updated', variant: 'success' });
    } catch (err) {
      showToast({ title: 'Update failed', description: normalizeApiError(err).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardHeader title="My Profile" description="Verified identity and access scope from the backend" />
        <div className="flex items-center gap-4 border-b border-white/[0.08] pb-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#00C878]/35 bg-[#00C878]/15 text-xl font-bold text-[#20E58B]">
            <UserCircle className="h-8 w-8" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F8F6]">{user.fullName}</h2>
            <p className="text-xs text-[#9BAAA2]">{user.email}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="emerald">{user.role}</Badge>
              <Badge variant={getStatusVariant(user.status)}>{user.status}</Badge>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-xl bg-[#0B100E] p-3.5">
            <p className="text-[#9BAAA2]">Employee Code</p>
            <p className="mt-1 font-mono text-[#F5F8F6]">{user.employeeId || '—'}</p>
          </div>
          <div className="rounded-xl bg-[#0B100E] p-3.5">
            <p className="text-[#9BAAA2]">Phone Number</p>
            <p className="mt-1 font-mono text-[#F5F8F6]">{user.phone || '—'}</p>
          </div>
          <div className="rounded-xl bg-[#0B100E] p-3.5">
            <p className="text-[#9BAAA2]">Organization ID</p>
            <p className="mt-1 font-mono text-[#F5F8F6]">{user.organizationId || 'Unassigned'}</p>
          </div>
          <div className="rounded-xl bg-[#0B100E] p-3.5">
            <p className="text-[#9BAAA2]">Branch ID</p>
            <p className="mt-1 font-mono text-[#F5F8F6]">{user.branchId || 'Org-wide / Unassigned'}</p>
          </div>
          <div className="rounded-xl bg-[#0B100E] p-3.5">
            <p className="text-[#9BAAA2]">Designation</p>
            <p className="mt-1 text-[#F5F8F6]">{user.designation || '—'}</p>
          </div>
          <div className="rounded-xl bg-[#0B100E] p-3.5">
            <p className="text-[#9BAAA2]">Last Login</p>
            <p className="mt-1 text-[#F5F8F6]">{formatDateTime(user.lastLoginAt)}</p>
          </div>
        </div>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader
          title="Work Availability"
          description="Controls eligibility for intelligent lead routing"
          action={<ShieldCheck className="h-4 w-4 text-[#20E58B]" />}
        />
        {!user.organizationId ? (
          <p className="text-xs text-[#9BAAA2]">
            Availability controls activate once your account is assigned to an organization.
          </p>
        ) : (
          <form onSubmit={handleSaveAvailability} className="space-y-4">
            <Select
              label="Current Work Status"
              value={workStatus}
              onChange={(e) => setWorkStatus(e.target.value)}
              options={Object.values(WORK_STATUS).map((w) => ({ label: w, value: w }))}
            />
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#0B100E] p-3.5 text-xs text-[#F5F8F6]">
              <input
                type="checkbox"
                checked={availableForLeads}
                onChange={(e) => setAvailableForLeads(e.target.checked)}
                className="accent-[#00C878]"
              />
              Accept automatic lead distribution assignments
            </label>
            <Button type="submit" className="w-full" loading={saving}>
              Update Availability
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
};
