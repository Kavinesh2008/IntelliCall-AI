import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { authService } from '../../services/auth/authService';

const COMMON_WEAK_PASSWORDS = new Set([
  'password@123',
  'password@1234',
  'admin@123456',
  'qwerty@12345',
  'welcome@1234',
  '123456789012',
]);

const signUpSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name cannot exceed 120 characters'),
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(80, 'Full name cannot exceed 80 characters')
      .regex(/^[^\x00-\x1F\x7F]+$/, 'Full name contains invalid characters'),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username cannot exceed 30 characters')
      .regex(/^[a-z0-9_.]+$/, 'Username may only contain letters, numbers, underscore, and period'),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{7,18}$/, 'Please enter a valid phone number'),
    password: z
      .string()
      .min(12, 'Password must be at least 12 characters')
      .max(128, 'Password cannot exceed 128 characters')
      .regex(/[A-Z]/, 'Must include at least one uppercase letter')
      .regex(/[a-z]/, 'Must include at least one lowercase letter')
      .regex(/[0-9]/, 'Must include at least one number')
      .regex(/[^A-Za-z0-9]/, 'Must include at least one special character')
      .refine((v) => !COMMON_WEAK_PASSWORDS.has(v.toLowerCase()), {
        message: 'Password is too common. Choose a stronger password.',
      }),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'You must accept the Terms and Conditions to continue',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type SignUpFormValues = z.infer<typeof signUpSchema>;

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#3B6FF5]' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
}

export const SignUpPage: React.FC = () => {
  const { signupSuperAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [checkingStatus, setCheckingStatus] = useState(true);
  const [superAdminExists, setSuperAdminExists] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    authService
      .getSetupStatus()
      .then((res) => setSuperAdminExists(Boolean(res.superAdminExists)))
      .catch(() => setSuperAdminExists(false))
      .finally(() => setCheckingStatus(false));
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      organizationName: '',
      fullName: '',
      username: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const passwordVal = watch('password') || '';
  const strength = useMemo(() => getPasswordStrength(passwordVal), [passwordVal]);

  const onSubmit = async (values: SignUpFormValues) => {
    setServerError(null);
    try {
      const user = await signupSuperAdmin({
        organizationName: values.organizationName,
        fullName: values.fullName,
        username: values.username,
        email: values.email,
        phone: values.phone,
        password: values.password,
        acceptTerms: true,
      });
      showToast({
        title: 'Organization & Super Admin Created',
        description: `Welcome, ${user.fullName}. Redirecting to Organization Overview.`,
        variant: 'success',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#B1C2D2] px-4 py-10 emerald-beam-bg">
      <div className="relative z-10 grid w-full max-w-6xl gap-10 lg:grid-cols-12 lg:items-center">
        {/* Left Brand Story */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
          className="hidden lg:col-span-5 lg:block"
        >
          <Link to="/" className="inline-block">
            <BrandLogo tone="dark" />
          </Link>

          <div className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#3B6FF5]/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
            <ShieldCheck className="h-4 w-4" /> Initial Organization Bootstrap
          </div>

          <h1 className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-tight text-[#0F172A]">
            Register Your{' '}
            <span className="bg-gradient-to-r from-[#3B6FF5] to-[#0891B2] bg-clip-text text-transparent">
              Super Admin
            </span>{' '}
            Account.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#334155]">
            Create the initial Super Admin account for your organization. Once registered, public
            sign-up closes automatically and Branch Admins are created inside your dashboard.
          </p>

          <div className="mt-7 space-y-3">
            {[
              {
                icon: Building2,
                title: 'Organization & Root Owner',
                desc: 'Creates your organization workspace and assigns the SUPER_ADMIN role on the server.',
              },
              {
                icon: CheckCircle2,
                title: 'Strict Two-Role Security',
                desc: 'Only Super Admin and Branch Admin roles exist—no unauthorized public sign-ups.',
              },
            ].map((item) => (
              <div key={item.title} className="neu-surface flex items-start gap-3.5 rounded-2xl p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B6FF5] to-[#22D3EE] text-white shadow-sm">
                  <item.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">{item.title}</p>
                  <p className="mt-0.5 text-xs font-medium text-[#334155]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Sign-Up Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="neu-surface rounded-3xl p-7 sm:p-9 lg:col-span-7"
        >
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <Link to="/">
              <BrandLogo tone="dark" />
            </Link>
          </div>

          {checkingStatus ? (
            <div className="py-12 text-center">
              <p className="text-base font-semibold text-[#334155]">
                Verifying registration availability...
              </p>
            </div>
          ) : superAdminExists ? (
            <div className="space-y-5 py-4">
              <div className="flex items-start gap-3 rounded-2xl border border-amber-600/35 bg-amber-500/15 p-5">
                <Lock className="mt-0.5 h-6 w-6 shrink-0 text-amber-800" />
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#0F172A]">
                    Initial Super Admin Already Registered
                  </h2>
                  <p className="mt-1.5 text-sm font-medium text-[#334155]">
                    Public registration is permanently closed once the Super Admin account is
                    created. Please log in with your credentials.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link to="/login" className="flex-1">
                  <Button size="lg" className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Go to Log In
                  </Button>
                </Link>
                <Link to="/">
                  <Button variant="secondary" size="lg">
                    Back to Home
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h2 className="font-display text-2xl font-extrabold text-[#0F172A] sm:text-[28px]">
                  Super Admin Sign Up
                </h2>
                <p className="mt-1 text-sm font-medium text-[#334155]">
                  Create your organization owner credentials.
                </p>
              </div>

              {serverError && (
                <div className="mb-5 rounded-2xl border border-rose-600/35 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-900">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    placeholder="Organization Owner"
                    error={errors.fullName?.message}
                    {...register('fullName')}
                  />
                  <Input
                    label="Username"
                    placeholder="owner.admin"
                    error={errors.username?.message}
                    {...register('username')}
                  />
                </div>

                <Input
                  label="Organization Name"
                  placeholder="Acme Telecom Pvt Ltd"
                  error={errors.organizationName?.message}
                  {...register('organizationName')}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="owner@company.com"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                  <Input
                    label="Phone Number"
                    type="tel"
                    placeholder="+91 98765 43210"
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Input
                      label="Password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="12+ chars, upper, lower, digit, symbol"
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
                    {passwordVal.length > 0 && (
                      <div className="mt-2 space-y-1">
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((lvl) => (
                            <div
                              key={lvl}
                              className={`h-1.5 rounded-full transition ${
                                lvl <= strength.score ? strength.color : 'bg-[#334155]/20'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs font-semibold text-[#334155]">
                          Strength: <span className="text-[#0F172A]">{strength.label}</span>
                        </p>
                      </div>
                    )}
                  </div>

                  <Input
                    label="Confirm Password"
                    type={showConfirm ? 'text' : 'password'}
                    placeholder="Re-enter password"
                    error={errors.confirmPassword?.message}
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => setShowConfirm((s) => !s)}
                        className="rounded-md p-1 text-[#334155] hover:text-[#0F172A]"
                        aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    }
                    {...register('confirmPassword')}
                  />
                </div>

                <label className="neu-inset flex cursor-pointer items-start gap-2.5 rounded-2xl p-3.5 text-sm font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 rounded accent-[#3B6FF5]"
                    {...register('acceptTerms')}
                  />
                  <span>
                    I accept the IntelliCall AI{' '}
                    <strong className="text-[#0F172A]">Terms & Conditions</strong> and confirm I am
                    authorized to initialize this organization workspace.
                  </span>
                </label>
                {errors.acceptTerms?.message && (
                  <p className="text-xs font-semibold text-rose-700">{errors.acceptTerms.message}</p>
                )}

                <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                  Create Super Admin Account
                </Button>
              </form>

              <div className="neu-inset mt-5 rounded-2xl p-3.5 text-center text-xs font-medium text-[#334155]">
                Evaluating IntelliCall AI?{' '}
                <Link to="/login" className="font-bold text-[#2563EB] hover:underline">
                  Use our isolated Demo Accounts on the Log In page
                </Link>{' '}
                to explore all 6 enterprise roles without creating an organization.
              </div>

              <p className="mt-4 text-center text-sm font-medium text-[#334155]">
                Already have an account?{' '}
                <Link to="/login" className="font-bold text-[#2563EB] hover:underline">
                  Log In
                </Link>
              </p>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
};
