import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { isMockDataMode } from '../../config/env';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';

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
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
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
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#050807] emerald-beam-bg">
      {/* Subtle diagonal emerald beam inspired by reference design */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-1/4 h-[620px] w-[420px] rotate-[34deg] rounded-full bg-gradient-to-b from-[#20E58B]/25 via-[#00C878]/15 to-transparent blur-3xl"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-12 lg:px-10">
        <div className="grid w-full items-center gap-12 lg:grid-cols-12">
          {/* Left Hero Typography */}
          <div className="lg:col-span-6">
            <Link to="/" className="inline-block">
              <BrandLogo />
            </Link>

            <h1 className="mt-10 font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-tight text-[#F5F8F6] sm:text-6xl lg:text-[4.5rem]">
              INTELLICALL
              <br />
              <span className="text-[#20E58B]">AI</span>
            </h1>

            <p className="mt-5 font-display text-lg font-semibold text-[#F5F8F6]">
              Every Conversation. One Intelligent Workspace.
            </p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#9BAAA2]">
              Connect with customers, manage leads and empower your teams through intelligent
              communication.
            </p>
          </div>

          {/* Right Frosted Glass Card */}
          <div className="lg:col-span-6 lg:flex lg:justify-end">
            <div className="glass-card w-full max-w-md rounded-3xl p-8 sm:p-10">
              {serverError && (
                <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
                <Input
                  variant="underline"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  error={errors.email?.message}
                  {...register('email')}
                />

                <Input
                  variant="underline"
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  error={errors.password?.message}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="rounded-md p-1 text-[#9BAAA2] hover:text-[#F5F8F6]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...register('password')}
                />

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[#9BAAA2]">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 rounded border-white/20 bg-[#0B100E] accent-[#00C878]"
                      {...register('rememberMe')}
                    />
                    Remember session
                  </label>
                  <Link
                    to="/forgot-password"
                    className="font-medium text-[#9BAAA2] transition hover:text-[#20E58B]"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" size="pill" className="w-full text-sm" loading={isSubmitting}>
                  Sign in
                </Button>
              </form>

              {isMockDataMode() && (
                <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                  <div className="mb-2 flex items-center gap-1.5 font-semibold text-amber-300">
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
                        className="rounded-lg border border-white/10 bg-[#0B100E]/70 px-2.5 py-1 text-[11px] text-[#F5F8F6] hover:border-[#20E58B]/50"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-6 text-center text-xs text-[#9BAAA2]">
                New team member?{' '}
                <Link to="/register" className="font-semibold text-[#20E58B] hover:underline">
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
