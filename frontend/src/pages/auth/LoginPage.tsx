import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  Briefcase,
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  Headphones,
  ShieldCheck,
  UserCheck,
  UserCircle,
  UsersRound,
} from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { appEnv } from '../../config/env';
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

const SHOW_DEMO_PANEL =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_CREDENTIALS === 'true';

const DEV_DEMO_ACCOUNTS = SHOW_DEMO_PANEL
  ? [
      {
        role: 'Super Admin',
        email: 'superadmin.demo@intellicall.local',
        password: 'Super@123',
        icon: ShieldCheck,
      },
      {
        role: 'Branch Admin',
        email: 'branchadmin.demo@intellicall.local',
        password: 'Branch@123',
        icon: Building2,
      },
      {
        role: 'Branch Manager',
        email: 'manager.demo@intellicall.local',
        password: 'Manager@123',
        icon: Briefcase,
      },
      {
        role: 'Team Leader',
        email: 'teamleader.demo@intellicall.local',
        password: 'Leader@123',
        icon: UsersRound,
      },
      {
        role: 'Telecaller',
        email: 'telecaller.demo@intellicall.local',
        password: 'Caller@123',
        icon: Headphones,
      },
      {
        role: 'Employee',
        email: 'employee.demo@intellicall.local',
        password: 'Employee@123',
        icon: UserCircle,
      },
    ]
  : [];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [superAdminExists, setSuperAdminExists] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
    setValue,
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

  const handleCopy = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast({ title: `${label} copied`, variant: 'success' });
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      showToast({ title: 'Copy failed', description: 'Please copy manually.', variant: 'error' });
    }
  };

  const handleUseDemoAccount = (email: string, password: string, roleLabel: string) => {
    setServerError(null);
    setValue('identifier', email, { shouldValidate: true, shouldDirty: true });
    setValue('password', password, { shouldValidate: true, shouldDirty: true });
    showToast({
      title: `${roleLabel} credentials filled`,
      description: 'Click Log In to sign in.',
      variant: 'info',
    });
  };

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
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-12 lg:px-10">
        <div className="grid w-full items-center gap-12 lg:grid-cols-12">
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
              Sign in with your registered email and password to access your authorized
              organization, branch, or team workspace.
            </p>

            <div className="mt-7 overflow-hidden rounded-3xl border border-white/60 shadow-xl">
              <img
                src="/assets/branch-network-3d.jpg"
                alt="IntelliCall Multi-Branch Network"
                className="h-44 w-full object-cover"
              />
            </div>
          </motion.div>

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
                <p className="mt-6 text-center text-sm font-medium text-[#334155]">
                  New organization?{' '}
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
                  >
                    <ShieldCheck className="h-4 w-4" /> Register Organization
                  </Link>
                </p>
              ) : (
                <p className="mt-6 text-center text-sm font-medium text-[#334155]">
                  Accounts are provisioned by invitation from your administrator.
                </p>
              )}
            </div>
          </div>
        </div>

        {SHOW_DEMO_PANEL && DEV_DEMO_ACCOUNTS.length > 0 && (
          <section className="neu-surface mt-10 rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-extrabold text-[#0F172A]">
                  Explore IntelliCall Demo Accounts
                </h3>
                <p className="mt-1 text-sm text-[#334155]">
                  Use the following credentials to explore each role-specific workspace.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3B6FF5]/15 px-3 py-1 text-xs font-bold text-[#2563EB]">
                <UserCheck className="h-3.5 w-3.5" /> Development Demo Mode
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {DEV_DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <div
                    key={acc.role}
                    className="neu-elevated flex flex-col justify-between rounded-2xl p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B6FF5] to-[#0891B2] text-white">
                          <Icon className="h-4 w-4" />
                        </div>
                        <p className="font-display text-base font-extrabold text-[#0F172A]">
                          {acc.role}
                        </p>
                      </div>

                      <div className="mt-3 space-y-2 text-xs">
                        <div className="neu-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2">
                          <span className="truncate font-mono text-[#0F172A]">{acc.email}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(`${acc.role}-email`, acc.email, `${acc.role} email`)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/70 px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-white"
                            title="Copy email"
                          >
                            {copiedKey === `${acc.role}-email` ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </button>
                        </div>

                        <div className="neu-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2">
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {acc.password}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(`${acc.role}-pw`, acc.password, `${acc.role} password`)
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/70 px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-white"
                            title="Copy password"
                          >
                            {copiedKey === `${acc.role}-pw` ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </button>
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => handleUseDemoAccount(acc.email, acc.password, acc.role)}
                    >
                      Use Demo Account
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
