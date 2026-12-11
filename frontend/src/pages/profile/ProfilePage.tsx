import React from 'react';
import { UserCircle } from 'lucide-react';
import { Badge, getStatusVariant } from '../../components/common/Badge';
import { Card, CardHeader } from '../../components/common/Card';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTime, formatRoleDisplayName } from '../../utils/format';

export const ProfilePage: React.FC = () => {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl">
      <Card>
        <CardHeader
          title="My Profile"
          description="Verified account identity and assigned scope"
        />
        <div className="flex items-center gap-4 border-b border-slate-700/60/20 pb-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B6FF5] to-[#22D3EE] text-xl font-bold text-white shadow-md">
            {user.fullName?.slice(0, 2).toUpperCase() || <UserCircle className="h-8 w-8" />}
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#F8FAFC]">{user.fullName}</h2>
            <p className="text-sm font-medium text-[#A5B4C8]">
              {user.username ? `@${user.username} • ` : ''}
              {user.email}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="sky">{formatRoleDisplayName(user.role)}</Badge>
              <Badge variant={getStatusVariant(user.status)}>{user.status}</Badge>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3.5 text-sm sm:grid-cols-2">
          <div className="rounded-xl neu-inset p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Full Name</p>
            <p className="mt-1 font-bold text-[#F8FAFC]">{user.fullName}</p>
          </div>
          <div className="rounded-xl neu-inset p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Username</p>
            <p className="mt-1 font-mono font-bold text-[#F8FAFC]">
              {user.username ? `@${user.username}` : '—'}
            </p>
          </div>
          <div className="rounded-xl neu-inset p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Email Address</p>
            <p className="mt-1 font-semibold text-[#F8FAFC]">{user.email}</p>
          </div>
          <div className="rounded-xl neu-inset p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Phone Number</p>
            <p className="mt-1 font-mono font-semibold text-[#F8FAFC]">{user.phone || '—'}</p>
          </div>
          <div className="rounded-xl neu-inset p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Assigned Role</p>
            <p className="mt-1 font-bold text-[#F8FAFC]">{formatRoleDisplayName(user.role)}</p>
          </div>
          {user.role === ROLES.BRANCH_ADMIN ? (
            <div className="rounded-xl neu-inset p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Assigned Branch</p>
              <p className="mt-1 font-bold text-[#F8FAFC]">
                {user.branchName || 'Assigned Branch'} {user.branchCode ? `(${user.branchCode})` : ''}
              </p>
            </div>
          ) : (
            <div className="rounded-xl neu-inset p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Organization</p>
              <p className="mt-1 font-bold text-[#F8FAFC]">{user.organizationName || 'Organization Owner'}</p>
            </div>
          )}
          <div className="rounded-xl neu-inset p-4 sm:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A5B4C8]">Last Login</p>
            <p className="mt-1 font-medium text-[#F8FAFC]">{formatDateTime(user.lastLoginAt)}</p>
          </div>
        </div>
      </Card>
    </div>
  );
};
