import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../contexts/AuthContext';
import { formatRoleDisplayName } from '../../utils/format';

export const ForbiddenPage: React.FC<{ requiredLabel?: string }> = ({ requiredLabel }) => {
  const { user } = useAuth();

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center py-16 text-center">
      <div className="neu-surface w-full rounded-3xl p-8 sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-rose-600">
          403 • Access Restricted
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0F172A]">
          You do not have permission to view this page
        </h1>
        <p className="mt-2 text-sm text-[#334155]">
          Your current role{' '}
          <strong className="text-[#0F172A]">{formatRoleDisplayName(user?.role)}</strong> does not
          include access to {requiredLabel || 'this workspace module'}.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/dashboard">
            <Button size="pill">
              <ArrowLeft className="h-4 w-4" /> Return to My Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
