import { format, formatDistanceToNow, isValid } from 'date-fns';

export const getId = (entity: unknown): string => {
  if (!entity) return '';
  if (typeof entity === 'string') return entity;
  if (typeof entity === 'object') {
    const rec = entity as { id?: string; _id?: string };
    return rec.id || rec._id || '';
  }
  return '';
};

export const formatDate = (
  value?: string | Date | null,
  pattern = 'MMM d, yyyy'
): string => {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  return isValid(date) ? format(date, pattern) : '—';
};

export const formatDateTime = (value?: string | Date | null): string =>
  formatDate(value, 'MMM d, yyyy • hh:mm a');

export const formatRelative = (value?: string | Date | null): string => {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  return isValid(date) ? formatDistanceToNow(date, { addSuffix: true }) : '—';
};

export const formatDuration = (seconds = 0): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const formatCurrencyINR = (amount?: number | null): string => {
  if (amount === undefined || amount === null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

const ROLE_DISPLAY_NAMES: Record<string, string> = {
  SUPER_ADMIN: 'Organization Owner',
  BRANCH_ADMIN: 'Branch Head',
  BRANCH_MANAGER: 'Branch Manager',
  TEAM_LEADER: 'Team Lead',
  TELECALLER: 'Customer Advisor',
  EMPLOYEE: 'Operations Associate',
};

export const formatRoleDisplayName = (role?: string | null): string => {
  if (!role) return '';
  if (ROLE_DISPLAY_NAMES[role]) return ROLE_DISPLAY_NAMES[role];
  return role
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

export const downloadCsvBlob = (csvText: string, filename: string) => {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const downloadBinaryBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
