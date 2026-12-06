export function normalizePhoneClient(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return { valid: false, normalized: null, error: 'Phone number is required.' };
  }
  const stripped = raw.trim().replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(stripped)) {
    return {
      valid: false,
      normalized: null,
      error: 'Phone number can only contain digits, spaces, dashes, and optional +.',
    };
  }
  let digits = stripped.startsWith('+') ? stripped.slice(1) : stripped;
  if (digits.startsWith('00') && digits.length > 5) {
    digits = digits.slice(2);
  }
  if (/^07\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+250${digits.slice(1)}` };
  }
  if (/^7\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+250${digits}` };
  }
  if (/^2507\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+${digits}` };
  }
  if (/^25007\d{8}$/.test(digits)) {
    return { valid: true, normalized: `+250${digits.slice(4)}` };
  }
  if (digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0')) {
    return { valid: true, normalized: `+${digits}` };
  }
  return {
    valid: false,
    normalized: null,
    error: 'Use a valid Rwanda format such as +250 788 123 456 or 0788 123 456.',
  };
}

export function formatPhoneDisplay(raw: string | null | undefined): string {
  const res = normalizePhoneClient(raw);
  if (!res.valid || !res.normalized) return raw || '';
  const n = res.normalized;
  if (n.startsWith('+250') && n.length === 13) {
    return `+250 ${n.slice(4, 7)} ${n.slice(7, 10)} ${n.slice(10)}`;
  }
  return n;
}
