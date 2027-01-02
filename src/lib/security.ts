/**
 * Client-side security, normalization, validation, and rate-limiting helpers.
 * These complement (never replace) server-side Firestore Security Rules.
 */

const ZERO_WIDTH_AND_BIDI = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const SAFE_RELATIVE_ASSET_RE = /^\/(?:assets|src\/assets)\/[a-zA-Z0-9_./\-()%]+$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const SAFE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(ZERO_WIDTH_AND_BIDI, '').trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return email.length >= 5 && email.length <= 254 && SAFE_EMAIL_RE.test(email);
}

/**
 * Strips invisible control/bidi-spoofing characters and clamps string length.
 */
export function sanitizeText(raw: string | null | undefined, maxLength: number): string {
  if (!raw) return '';
  return String(raw).replace(ZERO_WIDTH_AND_BIDI, '').trim().slice(0, maxLength);
}

/**
 * Preserves newlines while stripping dangerous control/bidi characters.
 */
export function sanitizeMultilineText(raw: string | null | undefined, maxLength: number): string {
  if (!raw) return '';
  return String(raw)
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Rejects directory traversal (".."), slashes, backslashes, and invalid characters in IDs.
 */
export function isValidPathId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && !id.includes('..') && SAFE_ID_RE.test(id);
}

export function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 120);
  return cleaned || 'id';
}

export function sanitizeHexColor(raw: string | null | undefined, fallback = '#9E1B32'): string {
  const trimmed = String(raw || '').trim();
  return SAFE_HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

/**
 * Validates image/media URLs to prevent javascript:, data:text/html,
 * data:image/svg+xml, protocol-relative spoofing (//evil.com), and path traversal (../).
 */
export function sanitizeSafeImageUrl(raw: string | null | undefined, maxLength = 300000): string {
  if (!raw) return '';
  const cleaned = String(raw).replace(ZERO_WIDTH_AND_BIDI, '').trim();
  if (!cleaned || cleaned.length > maxLength) return '';

  // Reject any traversal, backslashes, or protocol-relative redirects
  if (cleaned.includes('..') || cleaned.includes('\\') || cleaned.startsWith('//')) {
    return '';
  }

  if (SAFE_RELATIVE_ASSET_RE.test(cleaned)) {
    return cleaned;
  }

  if (SAFE_DATA_IMAGE_RE.test(cleaned)) {
    return cleaned;
  }

  return '';
}

/**
 * Password strength check for email/password sign-up.
 */
export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'Use at least one uppercase letter, one lowercase letter, and one number.';
  }
  return null;
}

/**
 * Friendly, enumeration-safe error text for Firebase Auth errors.
 */
export function getSafeAuthErrorMessage(err: unknown, context: 'signin' | 'signup' | 'reset'): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user') return 'Sign-in window was closed before completing.';
  if (code === 'auth/popup-blocked') return 'Please allow pop-ups in your browser to continue with Google.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a minute and try again.';
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized yet in Firebase Console. Add it under Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/configuration-not-found') {
    return 'Firebase Authentication is not enabled yet. Open Firebase Console → Authentication and click Get started.';
  }
  if (code === 'auth/invalid-api-key') {
    return 'Invalid Firebase API key. Double-check your web app config in Firebase Console.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting Firebase. Check your connection and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in provider is not yet enabled in Firebase Console. Enable Google and Email/Password under Authentication → Sign-in method.';
  }
  if (code === 'auth/email-already-in-use') return 'An account with that email already exists. Try signing in or resetting your password.';
  if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
  if (code === 'auth/weak-password') return 'Choose a stronger password (8+ chars, upper/lowercase, and a number).';
  if (context === 'reset') {
    return 'If an account matches that email, a password reset link has been sent.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Double-check your details or reset your password.';
  }
  return 'Could not complete authentication. Please try again.';
}

/**
 * Lightweight in-memory client rate limiter to throttle burst spam / double-submits.
 */
const rateBuckets = new Map<string, number[]>();

export function checkClientRateLimit(
  bucketKey: string,
  maxAttempts: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = rateBuckets.get(bucketKey) ?? [];
  const active = prev.filter((ts) => now - ts < windowMs);

  if (active.length >= maxAttempts) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets.set(bucketKey, active);
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  rateBuckets.set(bucketKey, active);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Sanitizes navigation path checks against spoofing (e.g. //, .., encoded slashes).
 */
export function normalizeAppPath(pathname: string): string {
  const decoded = (() => {
    try {
      return decodeURIComponent(pathname);
    } catch {
      return '/';
    }
  })();
  if (
    decoded.includes('..') ||
    decoded.includes('\\') ||
    decoded.includes('\0') ||
    decoded.startsWith('//')
  ) {
    return '/';
  }
  return decoded.replace(/\/{2,}/g, '/');
}
