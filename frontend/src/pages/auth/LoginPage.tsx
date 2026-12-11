import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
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
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#080D18] emerald-beam-bg">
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
              <BrandLogo tone="light" />
            </Link>

            <h1 className="mt-8 font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-tight text-[#F8FAFC] sm:text-6xl lg:text-[4.5rem]">
              INTELLICALL
              <br />
              <span className="bg-gradient-to-r from-[#3B6FF5] via-[#0891B2] to-[#7C6FF6] bg-clip-text text-transparent">
                AI
              </span>
            </h1>

            <p className="mt-5 font-display text-xl font-bold text-[#F8FAFC]">
              Every Conversation. One Intelligent Workspace.
            </p>
            <p className="mt-2.5 max-w-md text-base leading-relaxed text-[#A5B4C8]">
              Sign in with your Super Admin or Branch Admin credentials to access your authorized
              organization or branch workspace.
            </p>

            <div className="mt-7 overflow-hidden rounded-3xl border border-slate-700/60 shadow-xl">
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
                <h2 className="font-display text-2xl font-extrabold text-[#F8FAFC]">Log In</h2>
                <p className="mt-1 text-sm font-medium text-[#A5B4C8]">
                  Enter your email or username and password.
                </p>
              </div>

              {serverError && (
                <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200">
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
                      className="rounded-md p-1 text-[#A5B4C8] hover:text-[#F8FAFC]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...register('password')}
                />

                <div className="flex items-center justify-between text-sm">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#A5B4C8]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded accent-[#3B6FF5]"
                      {...register('rememberMe')}
                    />
                    Remember me
                  </label>
                  <Link
                    to="/forgot-password"
                    className="font-semibold text-[#38BDF8] transition hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" size="pill" className="w-full" loading={isSubmitting}>
                  Log In
                </Button>
              </form>

              {!superAdminExists ? (
                <p className="mt-6 text-center text-sm font-medium text-[#A5B4C8]">
                  New organization?{' '}
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-1 font-bold text-[#38BDF8] hover:underline"
                  >
                    <ShieldCheck className="h-4 w-4" /> Sign Up (Super Admin)
                  </Link>
                </p>
              ) : (
                <p className="mt-6 text-center text-sm font-medium text-[#A5B4C8]">
                  Branch Admin accounts are created by your Super Admin.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
