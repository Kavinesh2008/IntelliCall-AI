import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { isMockDataMode } from '../../config/env';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { authService } from '../../services/auth/authService';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid work email'),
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
      email: (() => {
        try {
          return localStorage.getItem('intellicall_remember_email') || '';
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
        localStorage.setItem('intellicall_remember_email', values.email);
      } else {
        localStorage.removeItem('intellicall_remember_email');
      }
      const user = await login(values);
      showToast({
        title: `Welcome back, ${user.fullName}`,
        description: `Signed in as ${user.role.replace('_', ' ')}`,
        variant: 'success',
      });
      navigate(fromPath, { replace: true });
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#0B1220] emerald-beam-bg">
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
              <BrandLogo />
            </Link>

            <h1 className="mt-10 font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-tight text-[#F4F7FC] sm:text-6xl lg:text-[4.75rem]">
              INTELLICALL
              <br />
              <span className="bg-gradient-to-r from-[#9275F5] via-[#38BDF8] to-[#23C6B7] bg-clip-text text-transparent">AI</span>
            </h1>

            <p className="mt-6 font-display text-xl font-bold text-[#F4F7FC]">
              Every Conversation. One Intelligent Workspace.
            </p>
            <p className="mt-2.5 max-w-md text-base leading-relaxed text-[#A9B7CA]">
              Connect with customers, manage leads and empower your teams through one unified
              enterprise telecalling workspace.
            </p>
          </motion.div>

          {/* Right Frosted Dark Glass Card */}
          <div className="lg:col-span-6 lg:flex lg:justify-end">
            <div className="glass-card w-full max-w-md rounded-3xl p-8 sm:p-10">
              {serverError && (
                <div className="mb-5 rounded-2xl border border-[#F16D7A]/45 bg-[#F16D7A]/15 px-4 py-3 text-sm font-medium text-[#F99AA3]">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
                <Input
                  label="Email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  error={errors.email?.message}
                  {...register('email')}
                />

                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  error={errors.password?.message}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="rounded-md p-1 text-[#A9B7CA] hover:text-[#F4F7FC]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...register('password')}
                />

                <div className="flex items-center justify-between text-sm">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#A9B7CA]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded accent-[#38BDF8]"
                      {...register('rememberMe')}
                    />
                    Remember session
                  </label>
                  <Link
                    to="/forgot-password"
                    className="font-semibold text-[#38BDF8] transition hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" size="pill" className="w-full" loading={isSubmitting}>
                  Sign in
                </Button>
              </form>

              {isMockDataMode() && (
                <div className="mt-6 rounded-2xl border border-[#F5B94C]/35 bg-[#F5B94C]/12 p-3.5 text-xs">
                  <div className="mb-2 flex items-center gap-1.5 font-bold text-[#FCD37D]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Demo Quick-Fill (VITE_DATA_MODE=mock)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Super Admin', email: 'admin@intellicall.demo' },
                      { label: 'Branch Mgr', email: 'manager@intellicall.demo' },
                      { label: 'Team Lead', email: 'lead@intellicall.demo' },
                      { label: 'Telecaller', email: 'telecaller@intellicall.demo' },
                    ].map((preset) => (
                      <button
                        key={preset.email}
                        type="button"
                        onClick={() => {
                          setValue('email', preset.email);
                          setValue('password', 'DemoPass123');
                        }}
                        className="neu-elevated rounded-xl px-2.5 py-1 text-[11px] font-semibold text-[#F4F7FC]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!superAdminExists ? (
                <p className="mt-6 text-center text-sm text-[#A9B7CA]">
                  First-time deployment?{' '}
                  <Link
                    to="/setup"
                    className="inline-flex items-center gap-1 font-bold text-[#38BDF8] hover:underline"
                  >
                    <ShieldCheck className="h-4 w-4" /> Initial Super Admin Setup
                  </Link>
                </p>
              ) : (
                <p className="mt-6 text-center text-sm text-[#A9B7CA]">
                  Accounts are provisioned by your organization administrator.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
