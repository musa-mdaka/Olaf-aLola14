import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Heart, ImagePlus, Lock, MailCheck, Pencil, Plus, ShieldCheck, X } from 'lucide-react';
import { DEFAULT_AVATAR_COLORS } from '../data/starterIssue';
import { compressImageFile } from '../lib/imageUtils';
import { normalizeEmail, sanitizeSafeImageUrl } from '../lib/security';
import type { PartnerProfile } from '../types/journal';

/* ---------- 1. PRIVATE SIGN-IN GATE (GOOGLE + EMAIL + PASSWORD RESET) ---------- */
export function PrivateSignInGate({
  busy,
  error,
  notice,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
}: {
  busy: boolean;
  error: string;
  notice?: string;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
}) {
  const [authMode, setAuthMode] = useState<'google' | 'signin' | 'signup' | 'reset'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hadUppercase, setHadUppercase] = useState(false);

  const handleEmailChange = (raw: string) => {
    setHadUppercase(/[A-Z]/.test(raw));
    setEmail(raw.toLowerCase());
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = normalizeEmail(email);
    setEmail(cleanEmail);
    setHadUppercase(false);
    if (authMode === 'signin') {
      await onEmailSignIn(cleanEmail, password);
    } else if (authMode === 'signup') {
      await onEmailSignUp(cleanEmail, password);
    } else if (authMode === 'reset') {
      await onPasswordReset(cleanEmail);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F4] text-[#1A1516] flex flex-col justify-between px-6 py-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <span className="font-editorial text-2xl font-semibold tracking-tight text-[#1A1516]">
          Olaf&apos;aLola<span className="text-[#9E1B32]">14</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-[#6B585B]">
          <Lock className="w-3.5 h-3.5 text-[#9E1B32]" />
          <span>Private for Couples</span>
        </span>
      </header>

      <main className="max-w-2xl w-full mx-auto py-12 text-center space-y-7">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#2B0810] text-[#FAF7F4] mx-auto">
          <Heart className="w-7 h-7 fill-[#9E1B32] text-[#9E1B32]" />
        </div>

        <div className="space-y-3">
          <p className="text-xs font-mono-tabular uppercase tracking-[0.22em] text-[#9E1B32]">
            Shared Account · Two Profiles · Completely Private
          </p>
          <h1 className="font-editorial text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.06] text-balance">
            A private home for just the two of you.
          </h1>
          <p className="text-sm sm:text-base text-[#6B585B] max-w-lg mx-auto leading-relaxed">
            Sign in with your shared account, pick which partner is stepping in, and keep your memory feed, photo album, bucket list, and love letters locked away from the public web.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-[#9E1B32] bg-[#9E1B32]/10 border border-[#9E1B32]/20 rounded-xl px-4 py-3 max-w-md mx-auto"
          >
            {error}
          </p>
        )}

        {notice && (
          <p
            role="status"
            className="text-xs font-medium text-[#2F5241] bg-[#2F5241]/10 border border-[#2F5241]/20 rounded-xl px-4 py-3 max-w-md mx-auto"
          >
            {notice}
          </p>
        )}

        {authMode === 'google' ? (
          <div className="flex flex-col items-center gap-4 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onGoogleSignIn()}
              className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-full bg-[#1A1516] text-[#FAF7F4] text-sm font-medium hover:bg-[#9E1B32] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <span>{busy ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#6B585B]">
              <button
                type="button"
                onClick={() => setAuthMode('signin')}
                className="hover:text-[#1A1516] underline underline-offset-4 cursor-pointer"
              >
                Use email &amp; password
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setAuthMode('reset')}
                className="hover:text-[#9E1B32] cursor-pointer"
              >
                Reset password
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleEmailSubmit}
            className="max-w-sm w-full mx-auto bg-white border border-[#E6DDD4] rounded-3xl p-6 text-left space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-semibold text-[#1A1516]">
                {authMode === 'signin'
                  ? 'Sign In'
                  : authMode === 'signup'
                    ? 'Create Account'
                    : 'Reset Password'}
              </h2>
              <button
                type="button"
                onClick={() => setAuthMode('google')}
                className="text-xs text-[#6B585B] hover:text-[#1A1516] cursor-pointer"
              >
                Back
              </button>
            </div>

            <div className="space-y-1">
              <label htmlFor="auth-email" className="block text-[11px] font-medium text-[#6B585B]">
                Email (automatically lowercased)
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                onBlur={() => setEmail((v) => normalizeEmail(v))}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F4] border border-[#D8CDC3] rounded-xl"
                required
              />
              {hadUppercase && (
                <p className="text-[11px] text-[#6B585B]">
                  Adjusted to lowercase automatically.
                </p>
              )}
            </div>

            {authMode !== 'reset' && (
              <div className="space-y-1">
                <label htmlFor="auth-password" className="block text-[11px] font-medium text-[#6B585B]">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === 'signup' ? '8+ chars, A-Z, a-z, 0-9' : 'Your password'}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F4] border border-[#D8CDC3] rounded-xl"
                  required
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-[#1A1516] text-[#FAF7F4] text-xs font-medium hover:bg-[#9E1B32] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy
                ? 'Please wait…'
                : authMode === 'signin'
                  ? 'Sign In'
                  : authMode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B585B] pt-1">
              {authMode === 'signin' && (
                <>
                  <button type="button" onClick={() => setAuthMode('signup')} className="hover:text-[#1A1516] cursor-pointer">
                    Create account
                  </button>
                  <button type="button" onClick={() => setAuthMode('reset')} className="hover:text-[#9E1B32] cursor-pointer">
                    Forgot password?
                  </button>
                </>
              )}
              {authMode === 'signup' && (
                <button type="button" onClick={() => setAuthMode('signin')} className="hover:text-[#1A1516] cursor-pointer">
                  Already have an account? Sign in
                </button>
              )}
              {authMode === 'reset' && (
                <button type="button" onClick={() => setAuthMode('signin')} className="hover:text-[#1A1516] cursor-pointer">
                  Return to sign in
                </button>
              )}
            </div>
          </form>
        )}

        <p className="inline-flex items-center gap-1.5 text-xs text-[#6B585B]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#9E1B32]" />
          <span>Nothing inside a couple&apos;s space is ever visible without signing in.</span>
        </p>
      </main>

      <footer className="max-w-5xl w-full mx-auto pt-8 border-t border-[#E6DDD4] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B585B]">
        <span>Built for couples worldwide</span>
        <span className="font-mono-tabular">Feeds · Albums · Bucket Lists · Letters</span>
      </footer>
    </div>
  );
}

/* ---------- 1b. EMAIL VERIFICATION GATE ---------- */
export function EmailVerificationGate({
  email,
  busy,
  notice,
  error,
  onResend,
  onRefresh,
  onSignOut,
}: {
  email: string;
  busy: boolean;
  notice?: string;
  error?: string;
  onResend: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  return (
    <div className="min-h-screen bg-[#FAF7F4] text-[#1A1516] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#E6DDD4] rounded-3xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#9E1B32]/10 text-[#9E1B32] flex items-center justify-center mx-auto">
          <MailCheck className="w-6 h-6" />
        </div>
        <h1 className="font-editorial text-3xl font-semibold">Verify your email</h1>
        <p className="text-sm text-[#6B585B] leading-relaxed">
          We sent a verification link to <span className="font-medium text-[#1A1516]">{normalizeEmail(email)}</span>. Confirm it before accessing or saving private couple data.
        </p>
        {notice && <p className="text-xs text-[#2F5241] bg-[#2F5241]/10 rounded-xl px-3 py-2">{notice}</p>}
        {error && <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 rounded-xl px-3 py-2">{error}</p>}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onRefresh()}
            className="w-full py-2.5 rounded-full bg-[#1A1516] text-white text-xs font-medium hover:bg-[#9E1B32] cursor-pointer"
          >
            I&apos;ve Verified — Continue
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onResend()}
            className="w-full py-2.5 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium cursor-pointer"
          >
            Resend Verification Email
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="text-xs text-[#6B585B] hover:text-[#9E1B32] cursor-pointer pt-1"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. COUPLE SPACE ONBOARDING ---------- */
export function CoupleOnboarding({
  isChef,
  userEmail,
  onCreateSpace,
  onJoinByInvite,
  onSignOut,
}: {
  isChef: boolean;
  userEmail?: string | null;
  onCreateSpace: (params: {
    coupleName: string;
    tagline: string;
    startDate: string;
    partner1: { displayName: string; roleLabel: string; avatarColor: string };
    partner2: { displayName: string; roleLabel: string; avatarColor: string };
  }) => Promise<void>;
  onJoinByInvite: (code: string, nickname: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [coupleName, setCoupleName] = useState(isChef ? "Olaf'aLola14" : '');
  const [tagline, setTagline] = useState(
    isChef
      ? 'From a Valentine question to our living path.'
      : 'Our private archive of favorite moments, dates, and letters.',
  );
  const [startDate, setStartDate] = useState(isChef ? '2026-02-14' : new Date().toISOString().slice(0, 10));
  const [p1Name, setP1Name] = useState(isChef ? 'Olaf' : '');
  const [p1Role, setP1Role] = useState(isChef ? 'Boyfriend' : 'First');
  const [p2Name, setP2Name] = useState(isChef ? 'Lola' : '');
  const [p2Role, setP2Role] = useState(isChef ? 'Girlfriend' : 'Second');
  const [inviteCode, setInviteCode] = useState('');
  const [joinNickname, setJoinNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!coupleName.trim() || !p1Name.trim() || !p2Name.trim()) {
      setError('Please enter your couple name and both partner names.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onCreateSpace({
        coupleName: coupleName.trim(),
        tagline: tagline.trim(),
        startDate,
        partner1: { displayName: p1Name.trim(), roleLabel: p1Role.trim() || 'First', avatarColor: '#2B0810' },
        partner2: { displayName: p2Name.trim(), roleLabel: p2Role.trim() || 'Second', avatarColor: '#9E1B32' },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your space.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onJoinByInvite(inviteCode, joinNickname || 'Partner');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join space.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F4] text-[#1A1516] px-5 py-10 flex items-center justify-center">
      <div className="max-w-xl w-full bg-white border border-[#E6DDD4] rounded-3xl p-7 sm:p-10 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#E6DDD4] pb-5">
          <div>
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#9E1B32]">
              Welcome · Set Up Your Space
            </p>
            <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold">
              {isChef ? "Launch Olaf'aLola14" : 'Create Your Couple Space'}
            </h1>
            {userEmail && <p className="mt-1 text-xs text-[#6B585B]">{normalizeEmail(userEmail)}</p>}
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="text-xs text-[#6B585B] hover:text-[#9E1B32] cursor-pointer whitespace-nowrap"
          >
            Sign Out
          </button>
        </div>

        <div className="flex gap-1 p-1 bg-[#F2ECE6] rounded-xl">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              mode === 'create' ? 'bg-white text-[#1A1516] shadow-xs' : 'text-[#6B585B]'
            }`}
          >
            Start New Space
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              mode === 'join' ? 'bg-white text-[#1A1516] shadow-xs' : 'text-[#6B585B]'
            }`}
          >
            Join with Invite Code
          </button>
        </div>

        {error && (
          <p className="text-xs font-medium text-[#9E1B32] bg-[#9E1B32]/10 rounded-xl px-4 py-2.5">
            {error}
          </p>
        )}

        {mode === 'create' ? (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6B585B] mb-1">Couple Name</label>
                <input
                  type="text"
                  maxLength={80}
                  value={coupleName}
                  onChange={(e) => setCoupleName(e.target.value)}
                  placeholder="e.g. Maya & Liam"
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF7F4] border border-[#D8CDC3] rounded-xl"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6B585B] mb-1">Anniversary Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF7F4] border border-[#D8CDC3] rounded-xl"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6B585B] mb-1">Short Tagline</label>
              <input
                type="text"
                maxLength={240}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FAF7F4] border border-[#D8CDC3] rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl border border-[#E6DDD4] bg-[#FAF7F4] space-y-2.5">
                <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9E1B32]">
                  Profile 1
                </p>
                <input
                  type="text"
                  maxLength={50}
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  placeholder="Name"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
                  required
                />
                <input
                  type="text"
                  maxLength={40}
                  value={p1Role}
                  onChange={(e) => setP1Role(e.target.value)}
                  placeholder="Label (e.g. Boyfriend, First)"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
                />
              </div>

              <div className="p-4 rounded-2xl border border-[#E6DDD4] bg-[#FAF7F4] space-y-2.5">
                <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9E1B32]">
                  Profile 2
                </p>
                <input
                  type="text"
                  maxLength={50}
                  value={p2Name}
                  onChange={(e) => setP2Name(e.target.value)}
                  placeholder="Name"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
                  required
                />
                <input
                  type="text"
                  maxLength={40}
                  value={p2Role}
                  onChange={(e) => setP2Role(e.target.value)}
                  placeholder="Label (e.g. Girlfriend, Second)"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-[#1A1516] text-white text-sm font-medium hover:bg-[#9E1B32] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Creating your private space…' : 'Create Our Private Space'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#6B585B] mb-1">Your Name</label>
              <input
                type="text"
                maxLength={40}
                value={joinNickname}
                onChange={(e) => setJoinNickname(e.target.value)}
                placeholder="Your nickname"
                className="w-full px-3 py-2.5 text-sm bg-[#FAF7F4] border border-[#D8CDC3] rounded-xl"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#6B585B] mb-1">Invite Code</label>
              <input
                type="text"
                maxLength={32}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="e.g. PAIRAB3C9D"
                className="w-full px-3 py-2.5 text-sm font-mono-tabular bg-[#FAF7F4] border border-[#D8CDC3] rounded-xl"
                required
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-[#1A1516] text-white text-sm font-medium hover:bg-[#9E1B32] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Joining…' : 'Join Partner Space'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------- 3. NETFLIX-STYLE PARTNER PROFILE PICKER ---------- */
export function PartnerProfilePicker({
  coupleName,
  profiles,
  onSelect,
  onEditProfile,
  onAddProfile,
  onSignOut,
}: {
  coupleName: string;
  profiles: PartnerProfile[];
  onSelect: (profile: PartnerProfile) => void;
  onEditProfile: (profile: PartnerProfile) => void;
  onAddProfile: () => void;
  onSignOut: () => Promise<void>;
}) {
  const [manageMode, setManageMode] = useState(false);

  return (
    <div className="min-h-screen bg-[#1A1516] text-[#FAF7F4] flex flex-col justify-between px-6 py-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <span className="font-editorial text-2xl font-semibold tracking-tight text-[#FAF7F4]">
          {coupleName}
        </span>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="text-xs text-[#DFC8CC] hover:text-white cursor-pointer"
        >
          Sign Out
        </button>
      </header>

      <main className="max-w-4xl w-full mx-auto py-12 text-center space-y-10">
        <div className="space-y-2">
          <p className="text-xs font-mono-tabular uppercase tracking-[0.22em] text-[#DFC8CC]">
            Private Couple Account
          </p>
          <h1 className="font-editorial text-4xl sm:text-6xl font-medium tracking-tight">
            {manageMode ? 'Manage Profiles' : "Who's stepping in?"}
          </h1>
        </div>

        <div className="flex flex-wrap items-start justify-center gap-8 sm:gap-12">
          {profiles.map((profile) => {
            const safeAvatar = sanitizeSafeImageUrl(profile.avatarDataUrl, 260000);
            const initials = profile.displayName
              .split(/\s+/)
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <div key={profile.id} className="group flex flex-col items-center gap-3 w-36 sm:w-44">
                <button
                  type="button"
                  onClick={() => (manageMode ? onEditProfile(profile) : onSelect(profile))}
                  className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-3xl overflow-hidden border-2 border-white/15 group-hover:border-[#FAF7F4] group-hover:scale-[1.03] transition-all cursor-pointer shadow-2xl"
                  style={{ backgroundColor: profile.avatarColor || '#9E1B32' }}
                >
                  {safeAvatar ? (
                    <img
                      src={safeAvatar}
                      alt={profile.displayName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-editorial text-5xl font-medium text-white">
                      {initials || '?'}
                    </span>
                  )}
                  {manageMode && (
                    <div className="absolute inset-0 bg-[#1A1516]/60 flex items-center justify-center">
                      <Pencil className="w-7 h-7 text-white" />
                    </div>
                  )}
                </button>
                <div className="space-y-0.5 text-center">
                  <p className="font-editorial text-2xl font-medium text-[#FAF7F4]">
                    {profile.displayName}
                  </p>
                  <p className="text-xs text-[#DFC8CC]">{profile.roleLabel}</p>
                  {profile.favoriteNote && !manageMode && (
                    <p className="text-[11px] text-[#B89FA3] line-clamp-2 max-w-[10rem] mx-auto pt-1">
                      {profile.favoriteNote}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {profiles.length < 2 && (
            <div className="flex flex-col items-center gap-3 w-36 sm:w-44">
              <button
                type="button"
                onClick={onAddProfile}
                className="w-32 h-32 sm:w-40 sm:h-40 rounded-3xl border-2 border-dashed border-white/25 hover:border-[#FAF7F4] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="w-8 h-8 text-[#DFC8CC]" />
              </button>
              <p className="text-sm text-[#DFC8CC]">Add Partner</p>
            </div>
          )}
        </div>

        <div className="pt-4">
          <button
            type="button"
            onClick={() => setManageMode((m) => !m)}
            className="px-6 py-2.5 rounded-full border border-white/25 text-xs font-medium tracking-wide text-[#FAF7F4] hover:border-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {manageMode ? 'Done' : 'Manage Profiles'}
          </button>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-[#B89FA3]">
        Posts, reactions, and comments will be attributed to the profile you choose.
      </footer>
    </div>
  );
}

/* ---------- 4. PARTNER PROFILE EDITOR MODAL ---------- */
export function ProfileEditorModal({
  profile,
  onClose,
  onSave,
}: {
  profile: PartnerProfile | null;
  onClose: () => void;
  onSave: (
    data: Omit<PartnerProfile, 'journalId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    isExisting: boolean,
  ) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [roleLabel, setRoleLabel] = useState(profile?.roleLabel || 'Partner');
  const [bio, setBio] = useState(profile?.bio || '');
  const [favoriteNote, setFavoriteNote] = useState(profile?.favoriteNote || '');
  const [birthday, setBirthday] = useState(profile?.birthday || '');
  const [avatarColor, setAvatarColor] = useState(profile?.avatarColor || '#9E1B32');
  const [avatarDataUrl, setAvatarDataUrl] = useState(profile?.avatarDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handlePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const compressed = await compressImageFile(file, 640, 220000);
      setAvatarDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process avatar.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          id: profile?.id || `profile_partner_${Date.now().toString(36)}`,
          displayName,
          roleLabel,
          bio,
          favoriteNote,
          birthday,
          avatarColor,
          avatarDataUrl,
        },
        Boolean(profile),
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const safeAvatar = sanitizeSafeImageUrl(avatarDataUrl, 260000);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1516]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      data-lenis-prevent
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[#FAF7F4] text-[#1A1516] border border-[#E6DDD4] rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#E6DDD4] pb-4">
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold">
            {profile ? `Edit ${profile.displayName}` : 'Add Partner Profile'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg border border-[#D8CDC3] bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">{error}</p>
        )}

        <div className="flex items-center gap-4">
          <div
            className="w-20 h-20 rounded-2xl overflow-hidden flex items-center justify-center text-white font-editorial text-3xl shrink-0"
            style={{ backgroundColor: avatarColor }}
          >
            {safeAvatar ? (
              <img
                src={safeAvatar}
                alt={displayName}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              (displayName[0] || '?').toUpperCase()
            )}
          </div>
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8CDC3] bg-white text-xs font-medium hover:border-[#9E1B32] cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Upload Photo</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handlePhoto} className="sr-only" />
              </label>
              {avatarDataUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarDataUrl('')}
                  className="text-xs text-[#9E1B32] hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {DEFAULT_AVATAR_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select color ${hex}`}
                  onClick={() => setAvatarColor(hex)}
                  className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                    avatarColor === hex ? 'border-[#1A1516] scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#6B585B] mb-1">Display Name</label>
            <input
              type="text"
              maxLength={50}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B585B] mb-1">Label (Boy/Girl/First)</label>
            <input
              type="text"
              maxLength={40}
              value={roleLabel}
              onChange={(e) => setRoleLabel(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6B585B] mb-1">Birthday (Optional)</label>
          <input
            type="text"
            maxLength={20}
            value={birthday}
            onChange={(e) => setBirthday(e.target.value)}
            placeholder="e.g. July 12"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6B585B] mb-1">Short Bio</label>
          <textarea
            rows={2}
            maxLength={260}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A line about you..."
            className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6B585B] mb-1">Favorite Note About Us</label>
          <input
            type="text"
            maxLength={160}
            value={favoriteNote}
            onChange={(e) => setFavoriteNote(e.target.value)}
            placeholder="e.g. Late-night drives and iced coffee"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-[#D8CDC3] bg-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium rounded-full bg-[#9E1B32] text-white hover:bg-[#821528] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
