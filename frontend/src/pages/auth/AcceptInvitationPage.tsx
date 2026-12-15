import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useToast } from '../../contexts/ToastContext';
import { tokenStorage } from '../../services/api/client';
import { normalizeApiError } from '../../services/api/error';
import { authService } from '../../services/auth/authService';
import type { AuthUser } from '../../types/api';
import { formatRoleDisplayName } from '../../utils/format';

const acceptSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password cannot exceed 128 characters')
      .regex(/[A-Za-z]/, 'Must include at least one letter')
      .regex(/[A-Z]/, 'Must include at least one uppercase letter')
      .regex(/[a-z]/, 'Must include at least one lowercase letter')
      .regex(/[0-9]/, 'Must include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type AcceptFormValues = z.infer<typeof acceptSchema>;

export const AcceptInvitationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const token = searchParams.get('token') || '';

  const [checking, setChecking] = useState(true);
  const [invitedUser, setInvitedUser] = useState<AuthUser | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      setTokenError('Invitation token is missing from the link.');
      setChecking(false);
      return;
    }

    authService
      .verifyInvitation(token)
      .then((res) => {
        if (active) setInvitedUser(res.user);
      })
      .catch((err) => {
        if (active) setTokenError(normalizeApiError(err).message);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptFormValues>({
    resolver: zodResolver(acceptSchema),
  });

  const onSubmit = async (values: AcceptFormValues) => {
    try {
      await authService.acceptInvitation({ token, password: values.password });
      tokenStorage.clear();
      setActivated(true);
      showToast({
        title: 'Account Activated',
        description: 'Your password has been set. Please log in with your email and new password.',
        variant: 'success',
      });
      setTimeout(() => {
        navigate('/login', { replace: true });
      }, 2200);
    } catch (err) {
      setTokenError(normalizeApiError(err).message);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#B1C2D2] emerald-beam-bg px-4 py-12">
      <div className="neu-surface w-full max-w-md rounded-3xl p-8">
        <Link to="/" className="inline-block">
          <BrandLogo tone="dark" />
        </Link>

        <h1 className="mt-6 font-display text-2xl font-extrabold text-[#0F172A]">
          Accept Account Invitation
        </h1>
        <p className="mt-1 text-sm text-[#334155]">
          Set your personal password to activate your IntelliCall AI account.
        </p>

        {checking ? (
          <p className="mt-6 text-sm font-medium text-[#334155]">Validating invitation link...</p>
        ) : activated ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-emerald-600/35 bg-emerald-500/15 p-4 text-sm font-semibold text-emerald-900">
              Your account is now active! Redirecting you to the Log In page...
            </div>
            <Link to="/login">
              <Button size="pill" className="w-full">
                Continue to Log In
              </Button>
            </Link>
          </div>
        ) : tokenError ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-rose-600/35 bg-rose-500/15 p-4 text-sm font-semibold text-rose-900">
              {tokenError}
            </div>
            <Link to="/login">
              <Button size="pill" className="w-full">
                Return to Log In
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
            {invitedUser && (
              <div className="neu-inset rounded-2xl p-3.5 text-xs space-y-1">
                <p className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                  <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                  {invitedUser.fullName} ({formatRoleDisplayName(invitedUser.role)})
                </p>
                <p className="text-[#334155]">{invitedUser.email}</p>
                {invitedUser.organizationName && (
                  <p className="text-[#334155]">Organization: {invitedUser.organizationName}</p>
                )}
              </div>
            )}

            <Input
              label="New Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min 8 chars, upper, lower, number"
              error={errors.password?.message}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="rounded-md p-1 text-[#334155] hover:text-[#0F172A]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register('password')}
            />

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
                  aria-label="Toggle confirm password visibility"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register('confirmPassword')}
            />

            <Button type="submit" size="pill" className="w-full" loading={isSubmitting}>
              <CheckCircle2 className="h-4 w-4" /> Activate Account &amp; Continue
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
