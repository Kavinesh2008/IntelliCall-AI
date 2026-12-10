import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { ROLES } from '../../constants/enums';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please enter a valid work email'),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || v.length >= 7, 'Phone number must be at least 7 digits'),
  role: z.enum([ROLES.EMPLOYEE, ROLES.TELECALLER]),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[a-z]/, 'Include at least one lowercase letter')
    .regex(/[0-9]/, 'Include at least one number'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { register: registerAccount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', role: ROLES.TELECALLER, password: '' },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const payload = {
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        role: values.role,
        ...(values.phone ? { phone: values.phone } : {}),
      };
      const user = await registerAccount(payload);
      showToast({
        title: 'Account created',
        description: `Registered ${user.fullName} as ${user.role}`,
        variant: 'success',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050807] px-4 py-12 emerald-beam-bg">
      <div className="glass-card w-full max-w-lg rounded-3xl p-8 sm:p-10">
        <Link to="/" className="inline-block">
          <BrandLogo />
        </Link>

        <h1 className="mt-6 font-display text-2xl font-bold text-[#F5F8F6]">
          Create your IntelliCall account
        </h1>
        <p className="mt-1 text-xs text-[#9BAAA2]">
          Public self-registration supports standard Telecaller and Employee roles.
        </p>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#0B100E]/80 p-3 text-xs text-[#9BAAA2]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#20E58B]" />
          <span>
            Privileged accounts (Super Admin, Branch Manager, Team Leader) are provisioned only
            through authorized organization administration.
          </span>
        </div>

        {serverError && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Input
            label="Full Name"
            placeholder="Priya Nair"
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Input
            label="Work Email"
            type="email"
            placeholder="priya@company.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Phone (Optional)"
              placeholder="+919876543210"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Select
              label="Account Role"
              error={errors.role?.message}
              options={[
                { label: 'Telecaller', value: ROLES.TELECALLER },
                { label: 'Employee', value: ROLES.EMPLOYEE },
              ]}
              {...register('role')}
            />
          </div>

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Min 8 chars, upper, lower & digit"
            error={errors.password?.message}
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="rounded-md p-1 text-[#9BAAA2] hover:text-[#F5F8F6]"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            {...register('password')}
          />

          <Button type="submit" size="pill" className="mt-2 w-full" loading={isSubmitting}>
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#9BAAA2]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#20E58B] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
