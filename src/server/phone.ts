/**
 * Canonical phone number normalization for Rwanda (+250 7XXXXXXXX) and international numbers.
 */
export interface NormalizedPhoneResult {
  valid: boolean;
  normalized: string | null;
  error?: string;
}

export function normalizePhoneNumber(raw: string | null | undefined): NormalizedPhoneResult {
  if (!raw || typeof raw !== 'string') {
    return { valid: false, normalized: null, error: 'Phone number is required.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: null, error: 'Phone number is required.' };
  }

  // Strip spaces, dashes, parentheses, dots
  const stripped = trimmed.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(stripped)) {
    return {
      valid: false,
      normalized: null,
      error: 'Phone number can only contain digits, spaces, dashes, and an optional leading +.',
    };
  }

  let digits = stripped.startsWith('+') ? stripped.slice(1) : stripped;

  // Handle 00 prefix (e.g., 00250788...)
  if (digits.startsWith('00') && digits.length > 5) {
    digits = digits.slice(2);
  }

  // Rwanda patterns:
  // 07XXXXXXXX (10 digits) -> +2507XXXXXXXX
  if (/^07\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+250${digits.slice(1)}` };
  }
  // 7XXXXXXXX (9 digits) -> +2507XXXXXXXX
  if (/^7\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+250${digits}` };
  }
  // 2507XXXXXXXX (12 digits) -> +2507XXXXXXXX
  if (/^2507\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+${digits}` };
  }
  // 25007XXXXXXXX (common typo: +250 078...) -> +2507XXXXXXXX
  if (/^25007\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+250${digits.slice(4)}` };
  }

  // International E.164 (8 to 15 digits)
  if (digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0')) {
    return { valid: true, normalized: `+${digits}` };
  }

  return {
    valid: false,
    normalized: null,
    error: 'Enter a valid Rwanda phone number (e.g. +250 788 123 456 or 0788 123 456).',
  };
}

export function normalizePhoneLoose(raw: string | null | undefined): string | null {
  const res = normalizePhoneNumber(raw);
  return res.valid ? res.normalized : null;
}
