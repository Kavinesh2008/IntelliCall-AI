import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { authService } from '../../services/auth/authService';
import { normalizeApiError } from '../../services/api/error';

const schema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export const ForgotPasswordPage: React.FC = () => {
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: { email: string }) => {
    setServerError(null);
    try {
      const res = await authService.forgotPassword(values.email);
      setSubmittedMsg(
        res.message ||
          'Reset request processed. Note: outbound SMTP email delivery must be configured on the backend to receive reset emails automatically.'
      );
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050807] px-4 py-12 emerald-beam-bg">
      <div className="glass-card w-full max-w-md rounded-3xl p-8 sm:p-10">
        <BrandLogo />
        <h1 className="mt-6 font-display text-2xl font-bold text-[#F5F8F6]">Forgot password</h1>
        <p className="mt-1 text-xs text-[#9BAAA2]">
          Request a password reset token for your registered IntelliCall AI account.
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {serverError}
          </div>
        )}

        {submittedMsg ? (
          <div className="mt-6 space-y-4 rounded-2xl border border-[#00C878]/30 bg-[#00C878]/10 p-4 text-xs text-[#F5F8F6]">
            <div className="flex items-center gap-2 font-semibold text-[#20E58B]">
              <MailCheck className="h-4 w-4" />
              Request Acknowledged
            </div>
            <p className="leading-relaxed text-[#9BAAA2]">{submittedMsg}</p>
            <Link to="/reset-password" className="block">
              <Button variant="secondary" className="w-full">
                Proceed to Reset Password
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
            <Input
              label="Registered Email"
              type="email"
              placeholder="you@company.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Button type="submit" size="pill" className="w-full" loading={isSubmitting}>
              Request Reset Token
            </Button>
          </form>
        )}

        <Link
          to="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-xs text-[#9BAAA2] hover:text-[#20E58B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
};
