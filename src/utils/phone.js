/**
 * Normalizes a phone number into digits (preserving a single leading + if present)
 * for consistent duplicate detection and indexing.
 */
export const normalizePhone = (rawPhone) => {
  if (!rawPhone) {
    return null;
  }
  const trimmed = String(rawPhone).trim();
  const hasPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (!digitsOnly) {
    return null;
  }
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
};

/**
 * Extracts the trailing 10 digits when available for loose duplicate hints.
 */
export const getPhoneMatchTail = (normalized) => {
  if (!normalized) {
    return null;
  }
  const digits = normalized.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
};
