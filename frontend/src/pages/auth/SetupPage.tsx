import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { authService } from '../../services/auth/authService';

export const SetupPage: React.FC = () => {
  const { bootstrapSuperAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [alreadyInitialized, setAlreadyInitialized] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    organizationName: '',
    organizationCode: '',
    bootstrapKey: '',
  });

  useEffect(() => {
    let active = true;
    authService
      .getSetupStatus()
      .then((res) => {
        if (active) setAlreadyInitialized(Boolean(res.superAdminExists));
      })
      .catch(() => {
        if (active) setAlreadyInitialized(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await bootstrapSuperAdmin(form);
      showToast({
        title: 'Super Admin initialized',
        description: 'Initial setup is now permanently locked. Welcome to IntelliCall AI.',
        variant: 'success',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(normalizeApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#0D1424] px-6 py-12 emerald-beam-bg">
      <div className="neu-surface w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/">
            <BrandLogo tone="dark" />
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#3B6FF5]/12 px-3 py-1 text-xs font-bold text-[#3B6FF5]">
            <ShieldCheck className="h-3.5 w-3.5" /> Initial Setup
          </span>
        </div>

        {checking ? (
          <p className="text-sm text-[#A5B4C8]">Checking organization initialization status...</p>
        ) : alreadyInitialized ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/12 p-4 text-sm font-medium text-amber-800">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                Super Admin initial setup has already been completed and is permanently disabled. Please sign in with credentials issued by your administrator.
              </span>
            </div>
            <Link to="/login" className="block">
              <Button className="w-full">Go to Sign In</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#F8FAFC]">
                Initialize Root Super Admin
              </h1>
              <p className="mt-1 text-sm text-[#A5B4C8]">
                One-time setup protected by the server-side bootstrap secret. Public registration is disabled.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-xs text-rose-700">
                {errorMsg}
              </div>
            )}

            <Input
              label="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm((s) => ({ ...s, fullName: e.target.value }))}
            />
            <Input
              label="Administrator Email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
            />
            <Input
              label="Password"
              type="password"
              required
              placeholder="Min 8 chars, upper, lower, digit"
              value={form.password}
              onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
            />
            <Input
              label="Phone (Optional)"
              value={form.phone}
              onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Organization Name"
                required
                placeholder="Acme Telecom Pvt Ltd"
                value={form.organizationName}
                onChange={(e) => setForm((s) => ({ ...s, organizationName: e.target.value }))}
              />
              <Input
                label="Org Code"
                required
                placeholder="ACME"
                value={form.organizationCode}
                onChange={(e) => setForm((s) => ({ ...s, organizationCode: e.target.value.toUpperCase() }))}
              />
            </div>
            <Input
              label="Server Bootstrap Secret"
              type="password"
              required
              placeholder="BOOTSTRAP_ADMIN_KEY from backend .env"
              value={form.bootstrapKey}
              onChange={(e) => setForm((s) => ({ ...s, bootstrapKey: e.target.value }))}
            />

            <Button type="submit" className="w-full" loading={submitting}>
              Complete Super Admin Setup
            </Button>

            <p className="text-center text-xs text-[#A5B4C8]">
              Already initialized?{' '}
              <Link to="/login" className="font-semibold text-[#3B6FF5] hover:underline">
                Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
