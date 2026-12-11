import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Check, Copy, Eye, EyeOff, KeyRound, LogIn, ShieldCheck } from 'lucide-react';
import { appEnv, isMockDataMode } from '../../config/env';
import { ROLES } from '../../constants/enums';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatRoleDisplayName } from '../../utils/format';
import { normalizeApiError } from '../../services/api/error';
import { authService } from '../../services/auth/authService';

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Please enter your email or username'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [superAdminExists, setSuperAdminExists] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [quickLoadingEmail, setQuickLoadingEmail] = useState<string | null>(null);

  const isMock = isMockDataMode();
  const demoPassword = appEnv.demoPassword;
  const demoAccounts = isMock
    ? [
        { role: ROLES.SUPER_ADMIN, label: 'Super Admin', email: 'admin@intellicall.demo' },
        { role: ROLES.BRANCH_ADMIN, label: 'Branch Admin', email: 'branchadmin@intellicall.demo' },
        { role: ROLES.BRANCH_MANAGER, label: 'Branch Manager', email: 'manager@intellicall.demo' },
        { role: ROLES.TEAM_LEADER, label: 'Team Leader', email: 'lead@intellicall.demo' },
        { role: ROLES.TELECALLER, label: 'Telecaller', email: 'telecaller@intellicall.demo' },
        { role: ROLES.EMPLOYEE, label: 'Employee', email: 'employee@intellicall.demo' },
      ]
    : [
        { role: ROLES.SUPER_ADMIN, label: 'Super Admin', email: 'dev.superadmin@intellicall.local' },
        { role: ROLES.BRANCH_ADMIN, label: 'Branch Admin', email: 'dev.branchadmin@intellicall.local' },
        { role: ROLES.BRANCH_MANAGER, label: 'Branch Manager', email: 'dev.bm@intellicall.local' },
        { role: ROLES.TEAM_LEADER, label: 'Team Leader', email: 'dev.tl@intellicall.local' },
        { role: ROLES.TELECALLER, label: 'Telecaller', email: 'dev.tc1@intellicall.local' },
        { role: ROLES.EMPLOYEE, label: 'Employee', email: 'dev.emp@intellicall.local' },
      ];

  const handleCopy = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast({ title: `${label} copied`, variant: 'success' });
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      showToast({ title: 'Copy failed', description: 'Please copy manually.', variant: 'error' });
    }
  };

  const handleQuickDemoLogin = async (email: string) => {
    if (!demoPassword) {
      setServerError('Demo password is not configured for this environment. Enter credentials manually.');
      return;
    }
    setServerError(null);
    setQuickLoadingEmail(email);
    try {
      const loggedUser = await login({ identifier: email, password: demoPassword, rememberMe: true });
      showToast({
        title: `Welcome back, ${loggedUser.fullName}`,
        description: `Signed in as ${formatRoleDisplayName(loggedUser.role)}`,
        variant: 'success',
      });
      navigate(fromPath, { replace: true });
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
    } finally {
      setQuickLoadingEmail(null);
    }
  };

  useEffect(() => {
    authService
      .getSetupStatus()
      .then((res) => setSuperAdminExists(Boolean(res.superAdminExists)))
      .catch(() => setSuperAdminExists(true));
  }, []);

  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: (() => {
        try {
          return localStorage.getItem('intellicall_remember_identifier') || '';
        } catch {
          return '';
        }
      })(),
      password: '',
      rememberMe: true,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      if (values.rememberMe) {
        localStorage.setItem('intellicall_remember_identifier', values.identifier);
      } else {
        localStorage.removeItem('intellicall_remember_identifier');
      }
      const user = await login({
        identifier: values.identifier,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      showToast({
        title: `Welcome back, ${user.fullName}`,
        description: `Signed in as ${formatRoleDisplayName(user.role)}`,
        variant: 'success',
      });
      navigate(fromPath, { replace: true });
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#B1C2D2] emerald-beam-bg">
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-12 lg:px-10">
        <div className="grid w-full items-center gap-12 lg:grid-cols-12">
          {/* Left Hero Typography */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-6"
          >
            <Link to="/" className="inline-block">
              <BrandLogo tone="dark" />
            </Link>

            <h1 className="mt-8 font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-tight text-[#0F172A] sm:text-6xl lg:text-[4.5rem]">
              INTELLICALL
              <br />
              <span className="bg-gradient-to-r from-[#3B6FF5] via-[#0891B2] to-[#7C6FF6] bg-clip-text text-transparent">
                AI
              </span>
            </h1>

            <p className="mt-5 font-display text-xl font-bold text-[#0F172A]">
              Every Conversation. One Intelligent Workspace.
            </p>
            <p className="mt-2.5 max-w-md text-base leading-relaxed text-[#334155]">
              Sign in with your Super Admin or Branch Admin credentials to access your authorized
              organization or branch workspace.
            </p>

            <div className="mt-7 overflow-hidden rounded-3xl border border-white/60 shadow-xl">
              <img
                src="/assets/branch-network-3d.jpg"
                alt="IntelliCall Multi-Branch Network"
                className="h-44 w-full object-cover"
              />
            </div>
          </motion.div>

          {/* Right Sign-In Card */}
          <div className="lg:col-span-6 lg:flex lg:justify-end">
            <div className="neu-surface w-full max-w-md rounded-3xl p-8 sm:p-10">
              <div className="mb-6">
                <h2 className="font-display text-2xl font-extrabold text-[#0F172A]">Log In</h2>
                <p className="mt-1 text-sm font-medium text-[#334155]">
                  Enter your email or username and password.
                </p>
              </div>

              {serverError && (
                <div className="mb-5 rounded-2xl border border-rose-600/35 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-900">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                <Input
                  label="Email or Username"
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your email or username"
                  error={errors.identifier?.message}
                  {...register('identifier')}
                />

                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  error={errors.password?.message}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="rounded-md p-1 text-[#334155] hover:text-[#0F172A]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...register('password')}
                />

                <div className="flex items-center justify-between text-sm">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#334155]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded accent-[#3B6FF5]"
                      {...register('rememberMe')}
                    />
                    Remember me
                  </label>
                  <Link
                    to="/forgot-password"
                    className="font-semibold text-[#2563EB] transition hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" size="pill" className="w-full" loading={isSubmitting}>
                  Log In
                </Button>
              </form>

              {!superAdminExists ? (
                <p className="mt-5 text-center text-sm font-medium text-[#334155]">
                  New organization?{' '}
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
                  >
                    <ShieldCheck className="h-4 w-4" /> Sign Up (Super Admin)
                  </Link>
                </p>
              ) : (
                <p className="mt-5 text-center text-sm font-medium text-[#334155]">
                  Branch Admin accounts are created by your Super Admin.
                </p>
              )}

              {/* Demo Access Section for Evaluators */}
              <div className="neu-inset mt-6 rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#3B6FF5]" />
                    <h3 className="text-sm font-extrabold text-[#0F172A]">Demo Access</h3>
                  </div>
                  <span className="rounded-full bg-[#3B6FF5]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                    {isMock ? 'Demo Mode' : 'Seeded Sandbox'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#334155]">
                  Evaluation credentials are provided below for each enterprise role. Destructive actions are restricted in demo mode.
                </p>

                {demoPassword ? (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/60 bg-white/40 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#334155]">
                        Demo Password
                      </p>
                      <p className="truncate font-mono text-xs font-bold text-[#0F172A]">
                        {demoPassword}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('demo-pw', demoPassword, 'Demo password')}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1F2A37] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#283546]"
                    >
                      {copiedKey === 'demo-pw' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Password
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-900">
                    Set <code className="font-mono">VITE_DEMO_PASSWORD</code> in frontend env to enable one-click login against your seeded backend.
                  </p>
                )}

                <div className="mt-3 space-y-2 max-h-60 overflow-y-auto pr-1">
                  {demoAccounts.map((acc) => (
                    <div
                      key={acc.role}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/50 bg-white/30 px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A]">{acc.label}</p>
                        <p className="truncate font-mono text-[11px] text-[#334155]">{acc.email}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(acc.role, acc.email, `${acc.label} email`)}
                          className="rounded-lg border border-white/60 bg-white/50 px-2 py-1 text-[11px] font-semibold text-[#0F172A] transition hover:bg-white/80"
                          title={`Copy ${acc.email}`}
                        >
                          {copiedKey === acc.role ? 'Copied' : 'Copy Email'}
                        </button>
                        {demoPassword && (
                          <button
                            type="button"
                            disabled={quickLoadingEmail !== null}
                            onClick={() => handleQuickDemoLogin(acc.email)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#3B6FF5] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#2563EB] disabled:opacity-60"
                          >
                            <LogIn className="h-3 w-3" />
                            {quickLoadingEmail === acc.email ? '...' : 'Quick Login'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
