import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  buildNeutralStarterFrames,
  isChefEmail,
  OLAF_LOLA_ALBUM,
  OLAF_LOLA_BUCKET_ITEMS,
  OLAF_LOLA_COOKBOOK_DISHES,
  OLAF_LOLA_FAV_THINGS,
  OLAF_LOLA_KEEPSAKE_FRAMES,
  OLAF_LOLA_LETTERS,
  OLAF_LOLA_POSTS,
  OLAF_LOLA_PROFILES,
} from '../data/starterIssue';
import type {
  AlbumPhoto,
  BucketItem,
  ChatMessage,
  CookbookDish,
  DishComment,
  FavoriteThing,
  FeedComment,
  FeedPost,
  Journal,
  JournalInvite,
  JournalMember,
  LoveLetter,
  PartnerProfile,
  ReactionKey,
  TriptychFrame,
  UserProfile,
} from '../types/journal';
import {
  CACHE_TTL,
  clearAllAppCache,
  getCached,
  invalidateCache,
  isSeedDone,
  markSeedDone,
  setCached,
} from './cache';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  checkClientRateLimit,
  getSafeAuthErrorMessage,
  isValidEmail,
  normalizeEmail,
  sanitizeHexColor,
  sanitizeId,
  sanitizeMultilineText,
  sanitizeSafeImageUrl,
  sanitizeText,
  validatePasswordStrength,
} from './security';

function sanitizeDate(raw: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : new Date().toISOString().slice(0, 10);
}

function sanitizeOptionalDate(raw: string): string {
  if (!raw) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now().toString(36)}_${rand}`);
}

/* ---------- AUTHENTICATION (NORMALIZED & RATE-LIMITED) ---------- */
export async function signInWithGoogle(): Promise<User> {
  const gate = checkClientRateLimit('auth_google', 6, 60_000);
  if (!gate.allowed) {
    throw new Error(`Too many sign-in attempts. Wait ${gate.retryAfterSec}s and try again.`);
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    throw new Error(getSafeAuthErrorMessage(err, 'signin'));
  }
}

function buildFullName(firstName?: string, surname?: string): string {
  const first = sanitizeText(firstName || '', 40);
  const last = sanitizeText(surname || '', 40);
  return sanitizeText([first, last].filter(Boolean).join(' '), 80);
}

export async function signInWithEmail(
  rawEmail: string,
  password: string,
  firstName?: string,
  surname?: string,
): Promise<User> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password) {
    throw new Error('Please enter your password.');
  }
  const gate = checkClientRateLimit(`auth_signin_${email}`, 6, 60_000);
  if (!gate.allowed) {
    throw new Error(`Too many attempts. Please wait ${gate.retryAfterSec}s before trying again.`);
  }
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    const fullName = buildFullName(firstName, surname);
    if (fullName && fullName !== result.user.displayName) {
      await updateProfile(result.user, { displayName: fullName }).catch(() => {
        // Non-blocking profile display name sync on sign-in
      });
    }
    return result.user;
  } catch (err) {
    throw new Error(getSafeAuthErrorMessage(err, 'signin'));
  }
}

export async function signUpWithEmail(
  rawEmail: string,
  password: string,
  firstName?: string,
  surname?: string,
): Promise<User> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  const cleanFirst = sanitizeText(firstName || '', 40);
  const cleanSurname = sanitizeText(surname || '', 40);
  if (!cleanFirst || !cleanSurname) {
    throw new Error('Please enter both your username (first name) and surname.');
  }
  const pwError = validatePasswordStrength(password);
  if (pwError) {
    throw new Error(pwError);
  }
  const gate = checkClientRateLimit('auth_signup', 4, 120_000);
  if (!gate.allowed) {
    throw new Error(`Too many signup attempts. Please wait ${gate.retryAfterSec}s.`);
  }
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    const fullName = buildFullName(cleanFirst, cleanSurname);
    if (fullName) {
      await updateProfile(result.user, { displayName: fullName });
    }
    await sendEmailVerification(result.user);
    return result.user;
  } catch (err) {
    throw new Error(getSafeAuthErrorMessage(err, 'signup'));
  }
}

export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  const gate = checkClientRateLimit(`auth_reset_${email}`, 2, 60_000);
  if (!gate.allowed) {
    throw new Error(`Please wait ${gate.retryAfterSec}s before requesting another reset link.`);
  }
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    // Keep anti-enumeration behavior for user-not-found
    if (code === 'auth/user-not-found') return;
    throw new Error(getSafeAuthErrorMessage(err, 'reset'));
  }
}

export async function resendVerificationEmail(user: User): Promise<void> {
  const gate = checkClientRateLimit('auth_verify_email', 2, 60_000);
  if (!gate.allowed) {
    throw new Error(`Please wait ${gate.retryAfterSec}s before resending.`);
  }
  await sendEmailVerification(user);
}

export async function signOutUser(): Promise<void> {
  clearAllAppCache();
  await signOut(auth);
}

/* ---------- CACHED BOOTSTRAP (INSTANT RELOADS) ---------- */
export function getCachedSpaceBootstrap(journalId: string): {
  journal: Journal | null;
  profiles: PartnerProfile[];
  members: JournalMember[];
  frames: TriptychFrame[];
} {
  const cleanId = sanitizeId(journalId);
  return {
    journal: getCached<Journal>(`journal_${cleanId}`),
    profiles: getCached<PartnerProfile[]>(`profiles_${cleanId}`) ?? [],
    members: getCached<JournalMember[]>(`members_${cleanId}`) ?? [],
    frames: getCached<TriptychFrame[]>(`frames_${cleanId}`) ?? [],
  };
}

export async function loadUserJournalContext(user: User): Promise<{
  profile: UserProfile | null;
  journal: Journal | null;
}> {
  const uid = sanitizeId(user.uid);
  const userRef = doc(db, 'users', uid);

  // Fast path: check cached journalId to avoid sequential lookup chains
  const cachedCtx = getCached<{ profile: UserProfile | null; journal: Journal | null }>(`ctx_${uid}`);

  let profile: UserProfile | null = cachedCtx?.profile ?? null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (profile?.activeJournalId) {
    const journalId = sanitizeId(profile.activeJournalId);
    try {
      const jSnap = await getDoc(doc(db, 'journals', journalId));
      if (jSnap.exists()) {
        const journal = jSnap.data() as Journal;
        setCached(`ctx_${uid}`, { profile, journal }, CACHE_TTL.journalCtx);
        setCached(`journal_${journal.id}`, journal, CACHE_TTL.settings);
        return { profile, journal };
      }
    } catch (error) {
      console.warn('Could not load activeJournalId:', error);
    }
  }

  try {
    const ownedQ = query(
      collection(db, 'journals'),
      where('ownerId', '==', uid),
      limit(5),
    );
    const ownedSnap = await getDocs(ownedQ);
    if (!ownedSnap.empty) {
      const firstJournal = ownedSnap.docs[0].data() as Journal;
      if (profile) {
        await updateDoc(userRef, {
          activeJournalId: firstJournal.id,
          updatedAt: serverTimestamp(),
        });
      }
      setCached(`ctx_${uid}`, { profile, journal: firstJournal }, CACHE_TTL.journalCtx);
      setCached(`journal_${firstJournal.id}`, firstJournal, CACHE_TTL.settings);
      return { profile, journal: firstJournal };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'journals');
  }

  return { profile, journal: null };
}

/* ---------- PARALLELIZED, SENTINEL-GUARDED SEEDING (FIXES N+1) ---------- */
export async function seedChefStarterDataIfMissing(
  journalId: string,
  ownerUid: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanUid = sanitizeId(ownerUid);
  if (isSeedDone(cleanJournalId)) return;

  const checkCollection = (sub: string) =>
    getDocs(
      query(
        collection(db, 'journals', cleanJournalId, sub),
        where('journalId', '==', cleanJournalId),
        limit(1),
      ),
    );

  // Run all 8 checks in parallel instead of sequentially
  const [
    profilesSnap,
    favsSnap,
    postsSnap,
    albumSnap,
    bucketSnap,
    cookbookSnap,
    lettersSnap,
    framesSnap,
  ] = await Promise.all([
    checkCollection('profiles'),
    checkCollection('favThings'),
    checkCollection('posts'),
    checkCollection('album'),
    checkCollection('bucket'),
    checkCollection('cookbook'),
    checkCollection('letters'),
    checkCollection('frames'),
  ]);

  const commits: Array<Promise<void>> = [];

  if (profilesSnap.empty) {
    const b = writeBatch(db);
    for (const p of OLAF_LOLA_PROFILES) {
      const id = sanitizeId(p.id);
      b.set(doc(db, 'journals', cleanJournalId, 'profiles', id), {
        ...p,
        id,
        journalId: cleanJournalId,
        ownerId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (favsSnap.empty) {
    const b = writeBatch(db);
    for (const item of OLAF_LOLA_FAV_THINGS) {
      const id = sanitizeId(item.id);
      b.set(doc(db, 'journals', cleanJournalId, 'favThings', id), {
        ...item,
        id,
        journalId: cleanJournalId,
        authorId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (postsSnap.empty) {
    const b = writeBatch(db);
    for (const post of OLAF_LOLA_POSTS) {
      const id = sanitizeId(post.id);
      b.set(doc(db, 'journals', cleanJournalId, 'posts', id), {
        ...post,
        id,
        journalId: cleanJournalId,
        authorId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (albumSnap.empty) {
    const b = writeBatch(db);
    for (const photo of OLAF_LOLA_ALBUM) {
      const id = sanitizeId(photo.id);
      b.set(doc(db, 'journals', cleanJournalId, 'album', id), {
        ...photo,
        id,
        journalId: cleanJournalId,
        authorId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (bucketSnap.empty) {
    const b = writeBatch(db);
    for (const item of OLAF_LOLA_BUCKET_ITEMS) {
      const id = sanitizeId(item.id);
      b.set(doc(db, 'journals', cleanJournalId, 'bucket', id), {
        ...item,
        id,
        journalId: cleanJournalId,
        authorId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (cookbookSnap.empty) {
    const b = writeBatch(db);
    for (const dish of OLAF_LOLA_COOKBOOK_DISHES) {
      const id = sanitizeId(dish.id);
      b.set(doc(db, 'journals', cleanJournalId, 'cookbook', id), {
        ...dish,
        id,
        journalId: cleanJournalId,
        authorId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (lettersSnap.empty) {
    const b = writeBatch(db);
    for (const letter of OLAF_LOLA_LETTERS) {
      const id = sanitizeId(letter.id);
      b.set(doc(db, 'journals', cleanJournalId, 'letters', id), {
        ...letter,
        id,
        journalId: cleanJournalId,
        authorId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (framesSnap.empty) {
    const b = writeBatch(db);
    for (const frame of OLAF_LOLA_KEEPSAKE_FRAMES) {
      const id = sanitizeId(frame.id);
      b.set(doc(db, 'journals', cleanJournalId, 'frames', id), {
        ...frame,
        id,
        journalId: cleanJournalId,
        authorId: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    commits.push(b.commit());
  }

  if (commits.length > 0) {
    await Promise.all(commits);
  }
  markSeedDone(cleanJournalId);
}

export async function createCoupleSpace(params: {
  user: User;
  coupleName: string;
  tagline: string;
  startDate: string;
  partner1: { displayName: string; roleLabel: string; avatarColor: string };
  partner2: { displayName: string; roleLabel: string; avatarColor: string };
}): Promise<Journal> {
  const uid = sanitizeId(params.user.uid);
  const journalId = generateId('couple');
  const displayName = sanitizeText(params.user.displayName || params.partner1.displayName || 'Partner', 80);
  const coupleName = sanitizeText(
    params.coupleName || `${params.partner1.displayName} & ${params.partner2.displayName}`,
    80,
  );
  const tagline = sanitizeText(
    params.tagline || 'A private space for our memories, letters, and adventures.',
    240,
  );
  const startDate = sanitizeDate(params.startDate);
  const chef = isChefEmail(params.user.email);

  try {
    const userRef = doc(db, 'users', uid);
    const existingProfile = await getDoc(userRef);

    const batch = writeBatch(db);
    batch.set(doc(db, 'journals', journalId), {
      id: journalId,
      coupleName,
      issueTitle: 'Our Shared Path',
      tagline,
      startDate,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'journals', journalId, 'members', uid), {
      uid,
      journalId,
      role: 'owner',
      nickname: sanitizeText(params.partner1.displayName, 40) || 'Partner 1',
      inviteCode: '',
      joinedAt: serverTimestamp(),
    });
    if (existingProfile.exists()) {
      batch.update(userRef, {
        displayName,
        activeJournalId: journalId,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        uid,
        displayName,
        activeJournalId: journalId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `journals/${journalId}`);
  }

  try {
    if (chef) {
      await seedChefStarterDataIfMissing(journalId, uid);
    } else {
      const b = writeBatch(db);
      b.set(doc(db, 'journals', journalId, 'profiles', 'profile_partner_1'), {
        id: 'profile_partner_1',
        journalId,
        ownerId: uid,
        displayName: sanitizeText(params.partner1.displayName, 50) || 'Partner 1',
        roleLabel: sanitizeText(params.partner1.roleLabel, 40) || 'First',
        bio: '',
        favoriteNote: '',
        birthday: '',
        avatarColor: sanitizeHexColor(params.partner1.avatarColor, '#2B0810'),
        avatarDataUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      b.set(doc(db, 'journals', journalId, 'profiles', 'profile_partner_2'), {
        id: 'profile_partner_2',
        journalId,
        ownerId: uid,
        displayName: sanitizeText(params.partner2.displayName, 50) || 'Partner 2',
        roleLabel: sanitizeText(params.partner2.roleLabel, 40) || 'Second',
        bio: '',
        favoriteNote: '',
        birthday: '',
        avatarColor: sanitizeHexColor(params.partner2.avatarColor, '#9E1B32'),
        avatarDataUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const frame of buildNeutralStarterFrames()) {
        const frameId = sanitizeId(frame.id);
        b.set(doc(db, 'journals', journalId, 'frames', frameId), {
          ...frame,
          id: frameId,
          journalId,
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await b.commit();
      markSeedDone(journalId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `journals/${journalId}/profiles`);
  }

  const created: Journal = {
    id: journalId,
    coupleName,
    issueTitle: 'Our Shared Path',
    tagline,
    startDate,
    ownerId: uid,
  };
  setCached(`journal_${journalId}`, created, CACHE_TTL.settings);
  invalidateCache(`ctx_${uid}`);
  return created;
}

export async function ensureStarterProfiles(
  journalId: string,
  ownerUid: string,
  isChef: boolean,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  if (isSeedDone(cleanJournalId)) return;

  try {
    if (isChef) {
      await seedChefStarterDataIfMissing(cleanJournalId, ownerUid);
      return;
    }
    const cleanUid = sanitizeId(ownerUid);
    const existing = await getDocs(
      query(collection(db, 'journals', cleanJournalId, 'profiles'), where('journalId', '==', cleanJournalId), limit(1)),
    );
    if (!existing.empty) {
      markSeedDone(cleanJournalId);
      return;
    }
    const b = writeBatch(db);
    b.set(doc(db, 'journals', cleanJournalId, 'profiles', 'profile_partner_1'), {
      id: 'profile_partner_1',
      journalId: cleanJournalId,
      ownerId: cleanUid,
      displayName: 'Partner 1',
      roleLabel: 'First',
      bio: '',
      favoriteNote: '',
      birthday: '',
      avatarColor: '#2B0810',
      avatarDataUrl: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    b.set(doc(db, 'journals', cleanJournalId, 'profiles', 'profile_partner_2'), {
      id: 'profile_partner_2',
      journalId: cleanJournalId,
      ownerId: cleanUid,
      displayName: 'Partner 2',
      roleLabel: 'Second',
      bio: '',
      favoriteNote: '',
      birthday: '',
      avatarColor: '#9E1B32',
      avatarDataUrl: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await b.commit();
    markSeedDone(cleanJournalId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `journals/${cleanJournalId}/profiles`);
  }
}

export async function joinJournalByInvite(
  user: User,
  rawCode: string,
  nickname: string,
): Promise<Journal> {
  const gate = checkClientRateLimit('join_invite', 5, 60_000);
  if (!gate.allowed) {
    throw new Error(`Too many attempts. Please wait ${gate.retryAfterSec}s.`);
  }
  const uid = sanitizeId(user.uid);
  const code = sanitizeId(rawCode.trim().toUpperCase());
  if (code.length < 6) {
    throw new Error('Please enter a valid invite code (at least 6 characters).');
  }

  let inviteData: JournalInvite | null = null;
  try {
    const inviteSnap = await getDoc(doc(db, 'invites', code));
    if (!inviteSnap.exists()) {
      throw new Error('Invite code not found. Double-check the code from your partner.');
    }
    inviteData = inviteSnap.data() as JournalInvite;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Invite code not found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `invites/${code}`);
  }

  const journalId = sanitizeId(inviteData.journalId);
  const displayName = sanitizeText(user.displayName || nickname || 'Partner', 80);
  const cleanNickname = sanitizeText(nickname, 40) || 'Partner';

  try {
    const userRef = doc(db, 'users', uid);
    const existingProfile = await getDoc(userRef);

    const batch = writeBatch(db);
    batch.set(doc(db, 'journals', journalId, 'members', uid), {
      uid,
      journalId,
      role: 'partner',
      nickname: cleanNickname,
      inviteCode: code,
      joinedAt: serverTimestamp(),
    });
    if (existingProfile.exists()) {
      batch.update(userRef, {
        displayName,
        activeJournalId: journalId,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        uid,
        displayName,
        activeJournalId: journalId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `journals/${journalId}/members/${uid}`);
  }

  try {
    const journalSnap = await getDoc(doc(db, 'journals', journalId));
    if (!journalSnap.exists()) {
      throw new Error('Space no longer exists.');
    }
    const joined = journalSnap.data() as Journal;
    invalidateCache(`ctx_${uid}`);
    setCached(`journal_${joined.id}`, joined, CACHE_TTL.settings);
    return joined;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `journals/${journalId}`);
  }
}

export async function createPartnerInvite(
  journalId: string,
  ownerId: string,
  createdByName: string,
): Promise<JournalInvite> {
  const gate = checkClientRateLimit('create_invite', 3, 60_000);
  if (!gate.allowed) {
    throw new Error(`Please wait ${gate.retryAfterSec}s before creating another invite code.`);
  }
  const cleanJournalId = sanitizeId(journalId);
  const cleanOwnerId = sanitizeId(ownerId);
  const randomSuffix = Array.from(crypto.getRandomValues(new Uint8Array(6)))
    .map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32])
    .join('');
  const code = sanitizeId(`PAIR${randomSuffix}`).slice(0, 16);
  const cleanName = sanitizeText(createdByName, 60) || 'Partner';

  try {
    await setDoc(doc(db, 'invites', code), {
      code,
      journalId: cleanJournalId,
      ownerId: cleanOwnerId,
      createdByName: cleanName,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invites/${code}`);
  }

  return {
    code,
    journalId: cleanJournalId,
    ownerId: cleanOwnerId,
    createdByName: cleanName,
  };
}

export function subscribeToCoupleSpace(
  journalId: string,
  includeCookbook: boolean,
  callbacks: {
    onJournal: (journal: Journal) => void;
    onProfiles: (profiles: PartnerProfile[]) => void;
    onMembers: (members: JournalMember[]) => void;
    onPosts: (posts: FeedPost[]) => void;
    onFavThings: (items: FavoriteThing[]) => void;
    onAlbum: (photos: AlbumPhoto[]) => void;
    onBucket: (items: BucketItem[]) => void;
    onLetters: (letters: LoveLetter[]) => void;
    onFrames: (frames: TriptychFrame[]) => void;
    onCookbook?: (dishes: CookbookDish[]) => void;
  },
): () => void {
  const cleanId = sanitizeId(journalId);
  const unsubs: Array<() => void> = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'journals', cleanId),
      (snap) => {
        if (snap.exists()) {
          const j = snap.data() as Journal;
          setCached(`journal_${cleanId}`, j, CACHE_TTL.settings);
          callbacks.onJournal(j);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `journals/${cleanId}`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'profiles'), where('journalId', '==', cleanId), limit(10)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PartnerProfile);
        list.sort((a, b) => a.id.localeCompare(b.id));
        setCached(`profiles_${cleanId}`, list, CACHE_TTL.profiles, false);
        callbacks.onProfiles(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/profiles`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'members'), where('journalId', '==', cleanId), limit(10)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as JournalMember);
        setCached(`members_${cleanId}`, list, CACHE_TTL.settings);
        callbacks.onMembers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/members`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'posts'), where('journalId', '==', cleanId), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as FeedPost);
        list.sort((a, b) => b.memoryDate.localeCompare(a.memoryDate) || b.id.localeCompare(a.id));
        callbacks.onPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/posts`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'favThings'), where('journalId', '==', cleanId), limit(40)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as FavoriteThing);
        list.sort((a, b) => a.sortOrder - b.sortOrder);
        callbacks.onFavThings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/favThings`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'album'), where('journalId', '==', cleanId), limit(120)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as AlbumPhoto);
        list.sort((a, b) => b.takenDate.localeCompare(a.takenDate));
        callbacks.onAlbum(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/album`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'bucket'), where('journalId', '==', cleanId), limit(120)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as BucketItem);
        list.sort((a, b) => a.sortOrder - b.sortOrder);
        callbacks.onBucket(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/bucket`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'letters'), where('journalId', '==', cleanId), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as LoveLetter);
        list.sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.writtenDate.localeCompare(a.writtenDate);
        });
        callbacks.onLetters(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/letters`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'frames'), where('journalId', '==', cleanId), limit(30)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as TriptychFrame);
        list.sort((a, b) => a.slotIndex - b.slotIndex);
        setCached(`frames_${cleanId}`, list, CACHE_TTL.frames, false);
        callbacks.onFrames(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/frames`),
    ),
  );

  if (includeCookbook && callbacks.onCookbook) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'journals', cleanId, 'cookbook'), where('journalId', '==', cleanId), limit(100)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as CookbookDish);
          list.sort((a, b) => (b.dateCooked || '').localeCompare(a.dateCooked || '') || a.id.localeCompare(b.id));
          callbacks.onCookbook?.(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/cookbook`),
      ),
    );
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

/* ---- PARTNER PROFILES (NO REDUNDANT GET READ) ---- */
export async function savePartnerProfile(
  journalId: string,
  ownerUid: string,
  input: Omit<PartnerProfile, 'journalId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  isExisting = false,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanOwnerId = sanitizeId(ownerUid);
  const profileId = sanitizeId(input.id || generateId('profile'));
  const ref = doc(db, 'journals', cleanJournalId, 'profiles', profileId);
  const fields = {
    displayName: sanitizeText(input.displayName, 50) || 'Partner',
    roleLabel: sanitizeText(input.roleLabel, 40) || 'Partner',
    bio: sanitizeText(input.bio, 260),
    favoriteNote: sanitizeText(input.favoriteNote, 160),
    birthday: sanitizeText(input.birthday, 20),
    avatarColor: sanitizeHexColor(input.avatarColor, '#9E1B32'),
    avatarDataUrl: sanitizeSafeImageUrl(input.avatarDataUrl, 260000),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isExisting) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        id: profileId,
        journalId: cleanJournalId,
        ownerId: cleanOwnerId,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
    invalidateCache(`profiles_${cleanJournalId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `journals/${cleanJournalId}/profiles/${profileId}`);
  }
}

/* ---- FEED POSTS, REACTIONS & COMMENTS ---- */
export async function saveFeedPost(
  journalId: string,
  authorUid: string,
  input: Omit<FeedPost, 'id' | 'journalId' | 'authorId' | 'reactions' | 'createdAt' | 'updatedAt'>,
  existingPost?: FeedPost | null,
): Promise<void> {
  const gate = checkClientRateLimit('save_post', 10, 60_000);
  if (!gate.allowed) throw new Error(`Please wait ${gate.retryAfterSec}s before posting again.`);

  const cleanJournalId = sanitizeId(journalId);
  const cleanUid = sanitizeId(authorUid);
  const postId = existingPost ? sanitizeId(existingPost.id) : generateId('post');
  const ref = doc(db, 'journals', cleanJournalId, 'posts', postId);

  try {
    if (existingPost) {
      await updateDoc(ref, {
        caption: sanitizeMultilineText(input.caption, 2000),
        location: sanitizeText(input.location, 80),
        memoryDate: sanitizeDate(input.memoryDate),
        mood: sanitizeText(input.mood, 40),
        mediaDataUrl: sanitizeSafeImageUrl(input.mediaDataUrl, 300000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: postId,
        journalId: cleanJournalId,
        authorId: cleanUid,
        profileId: sanitizeId(input.profileId),
        authorName: sanitizeText(input.authorName, 50) || 'Partner',
        caption: sanitizeMultilineText(input.caption, 2000),
        location: sanitizeText(input.location, 80),
        memoryDate: sanitizeDate(input.memoryDate),
        mood: sanitizeText(input.mood, 40),
        mediaDataUrl: sanitizeSafeImageUrl(input.mediaDataUrl, 300000),
        reactions: { heart: [], laugh: [], fire: [], soft: [] },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, existingPost ? OperationType.UPDATE : OperationType.CREATE, `journals/${cleanJournalId}/posts/${postId}`);
  }
}

export async function togglePostReaction(
  journalId: string,
  post: FeedPost,
  reactionKey: ReactionKey,
  profileId: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanPostId = sanitizeId(post.id);
  const cleanProfileId = sanitizeId(profileId);
  const currentList = post.reactions?.[reactionKey] ?? [];
  const exists = currentList.includes(cleanProfileId);
  const nextList = exists
    ? currentList.filter((id) => id !== cleanProfileId)
    : [...currentList, cleanProfileId].slice(0, 10);

  const nextReactions = {
    heart: post.reactions?.heart ?? [],
    laugh: post.reactions?.laugh ?? [],
    fire: post.reactions?.fire ?? [],
    soft: post.reactions?.soft ?? [],
    [reactionKey]: nextList,
  };

  try {
    await updateDoc(doc(db, 'journals', cleanJournalId, 'posts', cleanPostId), {
      reactions: nextReactions,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `journals/${cleanJournalId}/posts/${cleanPostId}`);
  }
}

export async function deleteFeedPost(journalId: string, postId: string): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanPostId = sanitizeId(postId);
  try {
    await deleteDoc(doc(db, 'journals', cleanJournalId, 'posts', cleanPostId));
    invalidateCache(`pcmt_${cleanJournalId}_${cleanPostId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${cleanJournalId}/posts/${cleanPostId}`);
  }
}

export function subscribeToPostComments(
  journalId: string,
  postId: string,
  onComments: (comments: FeedComment[]) => void,
): () => void {
  const cleanJournalId = sanitizeId(journalId);
  const cleanPostId = sanitizeId(postId);
  const cacheKey = `pcmt_${cleanJournalId}_${cleanPostId}`;
  const cached = getCached<FeedComment[]>(cacheKey);
  if (cached) onComments(cached);

  const q = query(
    collection(db, 'journals', cleanJournalId, 'posts', cleanPostId, 'comments'),
    where('journalId', '==', cleanJournalId),
    where('postId', '==', cleanPostId),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as FeedComment);
      list.sort((a, b) => a.id.localeCompare(b.id));
      setCached(cacheKey, list, CACHE_TTL.comments, false);
      onComments(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanJournalId}/posts/${cleanPostId}/comments`),
  );
}

export async function addPostComment(
  journalId: string,
  postId: string,
  authorUid: string,
  profile: PartnerProfile,
  text: string,
): Promise<string> {
  const gate = checkClientRateLimit('add_comment', 15, 60_000);
  if (!gate.allowed) throw new Error(`Please wait ${gate.retryAfterSec}s before commenting again.`);

  const cleanJournalId = sanitizeId(journalId);
  const cleanPostId = sanitizeId(postId);
  const commentId = generateId('cmt');
  try {
    await setDoc(doc(db, 'journals', cleanJournalId, 'posts', cleanPostId, 'comments', commentId), {
      id: commentId,
      journalId: cleanJournalId,
      postId: cleanPostId,
      authorId: sanitizeId(authorUid),
      profileId: sanitizeId(profile.id),
      authorName: sanitizeText(profile.displayName, 50) || 'Partner',
      text: sanitizeText(text, 600),
      createdAt: serverTimestamp(),
    });
    return commentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `journals/${cleanJournalId}/posts/${cleanPostId}/comments/${commentId}`);
  }
}

export async function deletePostComment(
  journalId: string,
  postId: string,
  commentId: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanPostId = sanitizeId(postId);
  const cleanCommentId = sanitizeId(commentId);
  try {
    await deleteDoc(doc(db, 'journals', cleanJournalId, 'posts', cleanPostId, 'comments', cleanCommentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${cleanJournalId}/posts/${cleanPostId}/comments/${cleanCommentId}`);
  }
}

/* ---- FAVORITE THINGS CAROUSEL ---- */
export async function saveFavoriteThing(
  journalId: string,
  authorUid: string,
  input: Omit<FavoriteThing, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const favId = existingId ? sanitizeId(existingId) : generateId('fav');
  const ref = doc(db, 'journals', cleanJournalId, 'favThings', favId);
  const fields = {
    authorName: sanitizeText(input.authorName, 50) || 'Partner',
    aboutName: sanitizeText(input.aboutName, 50) || 'Each Other',
    title: sanitizeText(input.title, 100),
    note: sanitizeText(input.note, 280),
    photoDataUrl: sanitizeSafeImageUrl(input.photoDataUrl, 260000),
    sortOrder: Math.max(0, Math.min(9999, Math.round(input.sortOrder || 0))),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        id: favId,
        journalId: cleanJournalId,
        authorId: sanitizeId(authorUid),
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `journals/${cleanJournalId}/favThings/${favId}`);
  }
}

export async function deleteFavoriteThing(journalId: string, favId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'journals', sanitizeId(journalId), 'favThings', sanitizeId(favId)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${journalId}/favThings/${favId}`);
  }
}

/* ---- DIGITAL PHOTO ALBUM ---- */
export async function saveAlbumPhoto(
  journalId: string,
  authorUid: string,
  input: Omit<AlbumPhoto, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const photoId = existingId ? sanitizeId(existingId) : generateId('photo');
  const ref = doc(db, 'journals', cleanJournalId, 'album', photoId);

  try {
    if (existingId) {
      await updateDoc(ref, {
        subject: input.subject,
        title: sanitizeText(input.title, 100) || 'Favorite Frame',
        caption: sanitizeText(input.caption, 280),
        takenDate: sanitizeDate(input.takenDate),
        photoDataUrl: sanitizeSafeImageUrl(input.photoDataUrl, 300000),
        isFavorite: Boolean(input.isFavorite),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: photoId,
        journalId: cleanJournalId,
        authorId: sanitizeId(authorUid),
        uploadedByName: sanitizeText(input.uploadedByName, 50) || 'Partner',
        subject: input.subject,
        title: sanitizeText(input.title, 100) || 'Favorite Frame',
        caption: sanitizeText(input.caption, 280),
        takenDate: sanitizeDate(input.takenDate),
        photoDataUrl: sanitizeSafeImageUrl(input.photoDataUrl, 300000),
        isFavorite: Boolean(input.isFavorite),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `journals/${cleanJournalId}/album/${photoId}`);
  }
}

export async function deleteAlbumPhoto(journalId: string, photoId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'journals', sanitizeId(journalId), 'album', sanitizeId(photoId)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${journalId}/album/${photoId}`);
  }
}

/* ---- BUCKET LIST ---- */
export async function saveBucketItem(
  journalId: string,
  authorUid: string,
  input: Omit<BucketItem, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const itemId = existingId ? sanitizeId(existingId) : generateId('bucket');
  const ref = doc(db, 'journals', cleanJournalId, 'bucket', itemId);

  try {
    if (existingId) {
      await updateDoc(ref, {
        title: sanitizeText(input.title, 140),
        emoji: sanitizeText(input.emoji, 16),
        completed: Boolean(input.completed),
        completedDate: sanitizeOptionalDate(input.completedDate),
        thoughts: sanitizeMultilineText(input.thoughts, 1500),
        photoDataUrl: sanitizeSafeImageUrl(input.photoDataUrl, 260000),
        sortOrder: Math.max(0, Math.min(9999, Math.round(input.sortOrder || 0))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: itemId,
        journalId: cleanJournalId,
        authorId: sanitizeId(authorUid),
        title: sanitizeText(input.title, 140),
        emoji: sanitizeText(input.emoji, 16),
        completed: Boolean(input.completed),
        completedDate: sanitizeOptionalDate(input.completedDate),
        thoughts: sanitizeMultilineText(input.thoughts, 1500),
        photoDataUrl: sanitizeSafeImageUrl(input.photoDataUrl, 260000),
        addedByName: sanitizeText(input.addedByName, 50) || 'Us',
        sortOrder: Math.max(0, Math.min(9999, Math.round(input.sortOrder || 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `journals/${cleanJournalId}/bucket/${itemId}`);
  }
}

export async function deleteBucketItem(journalId: string, itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'journals', sanitizeId(journalId), 'bucket', sanitizeId(itemId)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${journalId}/bucket/${itemId}`);
  }
}

/* ---- THE BIG BACK BOOK (COOKBOOK — EXCLUSIVE TO CHEF ACCOUNT) ---- */
export async function saveCookbookDish(
  journalId: string,
  authorUid: string,
  input: Omit<CookbookDish, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const dishId = existingId ? sanitizeId(existingId) : generateId('dish');
  const ref = doc(db, 'journals', cleanJournalId, 'cookbook', dishId);
  const cleanIngredients = input.ingredients
    .map((s) => sanitizeText(s, 120))
    .filter(Boolean)
    .slice(0, 50);

  const fields = {
    title: sanitizeText(input.title, 120),
    ingredients: cleanIngredients,
    instructions: sanitizeMultilineText(input.instructions, 4000),
    dateCooked: sanitizeOptionalDate(input.dateCooked),
    photoDataUrl: sanitizeSafeImageUrl(input.photoDataUrl, 300000),
    partner1Rating: Math.max(0, Math.min(5, Number(input.partner1Rating) || 0)),
    partner2Rating: Math.max(0, Math.min(5, Number(input.partner2Rating) || 0)),
    status: input.status,
    notes: sanitizeText(input.notes, 800),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        id: dishId,
        journalId: cleanJournalId,
        authorId: sanitizeId(authorUid),
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `journals/${cleanJournalId}/cookbook/${dishId}`);
  }
}

export async function deleteCookbookDish(journalId: string, dishId: string): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanDishId = sanitizeId(dishId);
  try {
    await deleteDoc(doc(db, 'journals', cleanJournalId, 'cookbook', cleanDishId));
    invalidateCache(`dcmt_${cleanJournalId}_${cleanDishId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${cleanJournalId}/cookbook/${cleanDishId}`);
  }
}

export function subscribeToDishComments(
  journalId: string,
  dishId: string,
  onComments: (comments: DishComment[]) => void,
): () => void {
  const cleanJournalId = sanitizeId(journalId);
  const cleanDishId = sanitizeId(dishId);
  const cacheKey = `dcmt_${cleanJournalId}_${cleanDishId}`;
  const cached = getCached<DishComment[]>(cacheKey);
  if (cached) onComments(cached);

  const q = query(
    collection(db, 'journals', cleanJournalId, 'cookbook', cleanDishId, 'comments'),
    where('journalId', '==', cleanJournalId),
    where('dishId', '==', cleanDishId),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as DishComment);
      list.sort((a, b) => a.id.localeCompare(b.id));
      setCached(cacheKey, list, CACHE_TTL.comments, false);
      onComments(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanJournalId}/cookbook/${cleanDishId}/comments`),
  );
}

export async function addDishComment(
  journalId: string,
  dishId: string,
  authorUid: string,
  authorName: string,
  text: string,
): Promise<string> {
  const gate = checkClientRateLimit('add_dish_comment', 15, 60_000);
  if (!gate.allowed) throw new Error(`Please wait ${gate.retryAfterSec}s before commenting again.`);

  const cleanJournalId = sanitizeId(journalId);
  const cleanDishId = sanitizeId(dishId);
  const commentId = generateId('dcmt');
  try {
    await setDoc(doc(db, 'journals', cleanJournalId, 'cookbook', cleanDishId, 'comments', commentId), {
      id: commentId,
      journalId: cleanJournalId,
      dishId: cleanDishId,
      authorId: sanitizeId(authorUid),
      authorName: sanitizeText(authorName, 50) || 'Partner',
      text: sanitizeText(text, 600),
      createdAt: serverTimestamp(),
    });
    return commentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `journals/${cleanJournalId}/cookbook/${cleanDishId}/comments/${commentId}`);
  }
}

export async function deleteDishComment(
  journalId: string,
  dishId: string,
  commentId: string,
): Promise<void> {
  try {
    await deleteDoc(
      doc(db, 'journals', sanitizeId(journalId), 'cookbook', sanitizeId(dishId), 'comments', sanitizeId(commentId)),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${journalId}/cookbook/${dishId}/comments/${commentId}`);
  }
}

/* ---- LETTERS ---- */
export async function saveLetter(
  journalId: string,
  authorUid: string,
  input: Omit<LoveLetter, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanUid = sanitizeId(authorUid);
  const letterId = existingId ? sanitizeId(existingId) : generateId('letter');
  const path = `journals/${cleanJournalId}/letters/${letterId}`;

  const commonFields = {
    fromName: sanitizeText(input.fromName, 50) || 'Us',
    toName: sanitizeText(input.toName, 50) || 'Us',
    title: sanitizeText(input.title, 140),
    body: sanitizeMultilineText(input.body, 8000),
    occasion: sanitizeText(input.occasion, 80),
    writtenDate: sanitizeDate(input.writtenDate),
    mediaDataUrl: sanitizeSafeImageUrl(input.mediaDataUrl || '', 260000),
    isPinned: Boolean(input.isPinned),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'journals', cleanJournalId, 'letters', letterId), commonFields);
    } else {
      await setDoc(doc(db, 'journals', cleanJournalId, 'letters', letterId), {
        id: letterId,
        journalId: cleanJournalId,
        authorId: cleanUid,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteLetter(journalId: string, letterId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'journals', sanitizeId(journalId), 'letters', sanitizeId(letterId)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `journals/${journalId}/letters/${letterId}`);
  }
}

/* ---- KEEPSAKE FRAMES & JOURNAL META (NO REDUNDANT GET READ) ---- */
export async function saveFrame(
  journalId: string,
  authorUid: string,
  frame: TriptychFrame,
  isExisting = true,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanUid = sanitizeId(authorUid);
  const frameId = sanitizeId(frame.id);
  const ref = doc(db, 'journals', cleanJournalId, 'frames', frameId);
  const commonFields = {
    section: frame.section,
    slotIndex: Math.max(0, Math.min(20, Math.round(frame.slotIndex))),
    title: sanitizeText(frame.title, 100) || 'Untitled Plate',
    caption: sanitizeText(frame.caption, 200),
    dateLabel: sanitizeText(frame.dateLabel, 50),
    photoDataUrl: sanitizeSafeImageUrl(frame.photoDataUrl, 260000),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isExisting) {
      await updateDoc(ref, commonFields);
    } else {
      await setDoc(ref, {
        id: frameId,
        journalId: cleanJournalId,
        authorId: cleanUid,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    }
    invalidateCache(`frames_${cleanJournalId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `journals/${cleanJournalId}/frames/${frameId}`);
  }
}

export async function updateJournalMeta(
  journalId: string,
  input: Pick<Journal, 'coupleName' | 'issueTitle' | 'tagline' | 'startDate'>,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  try {
    await updateDoc(doc(db, 'journals', cleanJournalId), {
      coupleName: sanitizeText(input.coupleName, 80) || 'Our Space',
      issueTitle: sanitizeText(input.issueTitle, 120) || 'Our Shared Path',
      tagline: sanitizeText(input.tagline, 240),
      startDate: sanitizeDate(input.startDate),
      updatedAt: serverTimestamp(),
    });
    invalidateCache(`journal_${cleanJournalId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `journals/${cleanJournalId}`);
  }
}

/* ---- PRIVATE COUPLE CIRCLE CHAT ROOM ---- */
function toEpochMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'object' && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export function subscribeToChatMessages(
  journalId: string,
  onMessages: (messages: ChatMessage[]) => void,
): () => void {
  const cleanJournalId = sanitizeId(journalId);
  const cacheKey = `chat_${cleanJournalId}`;
  const cached = getCached<ChatMessage[]>(cacheKey);
  if (cached) onMessages(cached);

  const q = query(
    collection(db, 'journals', cleanJournalId, 'messages'),
    where('journalId', '==', cleanJournalId),
    limit(150),
  );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as ChatMessage);
      list.sort((a, b) => {
        const diff = toEpochMillis(a.createdAt) - toEpochMillis(b.createdAt);
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
      });
      setCached(cacheKey, list, CACHE_TTL.comments, false);
      onMessages(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanJournalId}/messages`),
  );
}

export async function sendChatMessage(
  journalId: string,
  authorUid: string,
  profile: PartnerProfile,
  text: string,
): Promise<string> {
  const cleanText = sanitizeMultilineText(text, 2000);
  if (!cleanText) {
    throw new Error('Please write a message first.');
  }
  const gate = checkClientRateLimit('send_chat_message', 30, 60_000);
  if (!gate.allowed) {
    throw new Error(`Sending too fast. Wait ${gate.retryAfterSec}s and try again.`);
  }

  const cleanJournalId = sanitizeId(journalId);
  const messageId = generateId('msg');
  try {
    await setDoc(doc(db, 'journals', cleanJournalId, 'messages', messageId), {
      id: messageId,
      journalId: cleanJournalId,
      authorId: sanitizeId(authorUid),
      profileId: sanitizeId(profile.id),
      authorName: sanitizeText(profile.displayName, 50) || 'Partner',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    return messageId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `journals/${cleanJournalId}/messages/${messageId}`);
  }
}

export async function deleteChatMessage(journalId: string, messageId: string): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanMessageId = sanitizeId(messageId);
  try {
    await deleteDoc(doc(db, 'journals', cleanJournalId, 'messages', cleanMessageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${cleanJournalId}/messages/${cleanMessageId}`);
  }
}
