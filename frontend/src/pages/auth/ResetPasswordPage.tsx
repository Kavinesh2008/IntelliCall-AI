import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/auth/authService';
import { normalizeApiError } from '../../services/api/error';

const schema = z.object({
  token: z.string().trim().min(10, 'Enter a valid password reset token'),
  newPassword: z
    .string()
    .min(8, 'Minimum 8 characters')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[a-z]/, 'Include a lowercase letter')
    .regex(/[0-9]/, 'Include a digit'),
});

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ token: string; newPassword: string }>({
    resolver: zodResolver(schema),
    defaultValues: { token: searchParams.get('token') || '', newPassword: '' },
  });

  const onSubmit = async (values: { token: string; newPassword: string }) => {
    setServerError(null);
    try {
      await authService.resetPassword(values);
      showToast({
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
        variant: 'success',
      });
      navigate('/login');
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050807] px-4 py-12 emerald-beam-bg">
      <div className="glass-card w-full max-w-md rounded-3xl p-8 sm:p-10">
        <BrandLogo />
        <h1 className="mt-6 font-display text-2xl font-bold text-[#F8FAFC]">Reset password</h1>
        <p className="mt-1 text-xs text-[#A5B4C8]">
          Enter your reset token and choose a strong new password.
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-800">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            label="Reset Token"
            placeholder="Paste token issued by administrator or email"
            error={errors.token?.message}
            {...register('token')}
          />
          <Input
            label="New Password"
            type="password"
            placeholder="Min 8 chars, upper, lower & digit"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <Button type="submit" size="pill" className="mt-2 w-full" loading={isSubmitting}>
            Reset Password
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#A5B4C8]">
          Return to{' '}
          <Link to="/login" className="font-semibold text-[#38BDF8] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
