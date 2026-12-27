import {
  signInWithPopup,
  signOut,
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
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || 'id';
}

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

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadUserJournalContext(user: User): Promise<{
  profile: UserProfile | null;
  journal: Journal | null;
}> {
  const uid = sanitizeId(user.uid);
  const userRef = doc(db, 'users', uid);

  let profile: UserProfile | null = null;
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
        return { profile, journal: jSnap.data() as Journal };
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
      return { profile, journal: firstJournal };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'journals');
  }

  return { profile, journal: null };
}

export async function seedChefStarterDataIfMissing(
  journalId: string,
  ownerUid: string,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanUid = sanitizeId(ownerUid);

  const checkProfile = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'profiles'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkProfile.empty) {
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
    await b.commit();
  }

  const checkFavs = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'favThings'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkFavs.empty) {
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
    await b.commit();
  }

  const checkPosts = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'posts'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkPosts.empty) {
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
    await b.commit();
  }

  const checkAlbum = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'album'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkAlbum.empty) {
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
    await b.commit();
  }

  const checkBucket = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'bucket'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkBucket.empty) {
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
    await b.commit();
  }

  const checkCookbook = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'cookbook'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkCookbook.empty) {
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
    await b.commit();
  }

  const checkLetters = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'letters'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkLetters.empty) {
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
    await b.commit();
  }

  const checkFrames = await getDocs(
    query(collection(db, 'journals', cleanJournalId, 'frames'), where('journalId', '==', cleanJournalId), limit(1)),
  );
  if (checkFrames.empty) {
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
    await b.commit();
  }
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
  const displayName = (params.user.displayName || params.partner1.displayName || 'Partner').trim().slice(0, 80);
  const coupleName = params.coupleName.trim().slice(0, 80) || `${params.partner1.displayName} & ${params.partner2.displayName}`;
  const tagline = params.tagline.trim().slice(0, 240) || 'A private space for our memories, letters, and adventures.';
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
      nickname: params.partner1.displayName.trim().slice(0, 40) || 'Partner 1',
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
        displayName: params.partner1.displayName.trim().slice(0, 50) || 'Partner 1',
        roleLabel: params.partner1.roleLabel.trim().slice(0, 40) || 'First',
        bio: '',
        favoriteNote: '',
        birthday: '',
        avatarColor: params.partner1.avatarColor || '#2B0810',
        avatarDataUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      b.set(doc(db, 'journals', journalId, 'profiles', 'profile_partner_2'), {
        id: 'profile_partner_2',
        journalId,
        ownerId: uid,
        displayName: params.partner2.displayName.trim().slice(0, 50) || 'Partner 2',
        roleLabel: params.partner2.roleLabel.trim().slice(0, 40) || 'Second',
        bio: '',
        favoriteNote: '',
        birthday: '',
        avatarColor: params.partner2.avatarColor || '#9E1B32',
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
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `journals/${journalId}/profiles`);
  }

  return {
    id: journalId,
    coupleName,
    issueTitle: 'Our Shared Path',
    tagline,
    startDate,
    ownerId: uid,
  };
}

export async function ensureStarterProfiles(
  journalId: string,
  ownerUid: string,
  isChef: boolean,
): Promise<void> {
  try {
    if (isChef) {
      await seedChefStarterDataIfMissing(journalId, ownerUid);
      return;
    }
    const cleanJournalId = sanitizeId(journalId);
    const cleanUid = sanitizeId(ownerUid);
    const existing = await getDocs(
      query(collection(db, 'journals', cleanJournalId, 'profiles'), where('journalId', '==', cleanJournalId), limit(1)),
    );
    if (!existing.empty) return;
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
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `journals/${journalId}/profiles`);
  }
}

export async function joinJournalByInvite(
  user: User,
  rawCode: string,
  nickname: string,
): Promise<Journal> {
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
  const displayName = (user.displayName || nickname || 'Partner').trim().slice(0, 80);
  const cleanNickname = nickname.trim().slice(0, 40) || 'Partner';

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
    return journalSnap.data() as Journal;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `journals/${journalId}`);
  }
}

export async function createPartnerInvite(
  journalId: string,
  ownerId: string,
  createdByName: string,
): Promise<JournalInvite> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanOwnerId = sanitizeId(ownerId);
  const randomSuffix = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const code = sanitizeId(`PAIR${randomSuffix}`).slice(0, 16);

  try {
    await setDoc(doc(db, 'invites', code), {
      code,
      journalId: cleanJournalId,
      ownerId: cleanOwnerId,
      createdByName: createdByName.trim().slice(0, 60) || 'Partner',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invites/${code}`);
  }

  return {
    code,
    journalId: cleanJournalId,
    ownerId: cleanOwnerId,
    createdByName: createdByName.trim().slice(0, 60) || 'Partner',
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
        if (snap.exists()) callbacks.onJournal(snap.data() as Journal);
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
        callbacks.onProfiles(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `journals/${cleanId}/profiles`),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'journals', cleanId, 'members'), where('journalId', '==', cleanId), limit(10)),
      (snap) => callbacks.onMembers(snap.docs.map((d) => d.data() as JournalMember)),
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

/* ---- PARTNER PROFILES ---- */
export async function savePartnerProfile(
  journalId: string,
  ownerUid: string,
  input: Omit<PartnerProfile, 'journalId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanOwnerId = sanitizeId(ownerUid);
  const profileId = sanitizeId(input.id || generateId('profile'));
  const ref = doc(db, 'journals', cleanJournalId, 'profiles', profileId);
  const fields = {
    displayName: input.displayName.trim().slice(0, 50) || 'Partner',
    roleLabel: input.roleLabel.trim().slice(0, 40) || 'Partner',
    bio: input.bio.trim().slice(0, 260),
    favoriteNote: input.favoriteNote.trim().slice(0, 160),
    birthday: input.birthday.trim().slice(0, 20),
    avatarColor: input.avatarColor.slice(0, 16) || '#9E1B32',
    avatarDataUrl: input.avatarDataUrl.slice(0, 260000),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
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
  const cleanJournalId = sanitizeId(journalId);
  const cleanUid = sanitizeId(authorUid);
  const postId = existingPost ? sanitizeId(existingPost.id) : generateId('post');
  const ref = doc(db, 'journals', cleanJournalId, 'posts', postId);

  try {
    if (existingPost) {
      await updateDoc(ref, {
        caption: input.caption.trim().slice(0, 2000),
        location: input.location.trim().slice(0, 80),
        memoryDate: sanitizeDate(input.memoryDate),
        mood: input.mood.trim().slice(0, 40),
        mediaDataUrl: input.mediaDataUrl.slice(0, 300000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: postId,
        journalId: cleanJournalId,
        authorId: cleanUid,
        profileId: sanitizeId(input.profileId),
        authorName: input.authorName.trim().slice(0, 50) || 'Partner',
        caption: input.caption.trim().slice(0, 2000),
        location: input.location.trim().slice(0, 80),
        memoryDate: sanitizeDate(input.memoryDate),
        mood: input.mood.trim().slice(0, 40),
        mediaDataUrl: input.mediaDataUrl.slice(0, 300000),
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
  const currentList = post.reactions?.[reactionKey] ?? [];
  const exists = currentList.includes(profileId);
  const nextList = exists
    ? currentList.filter((id) => id !== profileId)
    : [...currentList, profileId].slice(0, 10);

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
): Promise<void> {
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
      authorName: profile.displayName.trim().slice(0, 50) || 'Partner',
      text: text.trim().slice(0, 600),
      createdAt: serverTimestamp(),
    });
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
    authorName: input.authorName.trim().slice(0, 50) || 'Partner',
    aboutName: input.aboutName.trim().slice(0, 50) || 'Each Other',
    title: input.title.trim().slice(0, 100),
    note: input.note.trim().slice(0, 280),
    photoDataUrl: input.photoDataUrl.slice(0, 260000),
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
        title: input.title.trim().slice(0, 100) || 'Favorite Frame',
        caption: input.caption.trim().slice(0, 280),
        takenDate: sanitizeDate(input.takenDate),
        photoDataUrl: input.photoDataUrl.slice(0, 300000),
        isFavorite: Boolean(input.isFavorite),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: photoId,
        journalId: cleanJournalId,
        authorId: sanitizeId(authorUid),
        uploadedByName: input.uploadedByName.trim().slice(0, 50) || 'Partner',
        subject: input.subject,
        title: input.title.trim().slice(0, 100) || 'Favorite Frame',
        caption: input.caption.trim().slice(0, 280),
        takenDate: sanitizeDate(input.takenDate),
        photoDataUrl: input.photoDataUrl.slice(0, 300000),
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
        title: input.title.trim().slice(0, 140),
        emoji: input.emoji.trim().slice(0, 16),
        completed: Boolean(input.completed),
        completedDate: sanitizeOptionalDate(input.completedDate),
        thoughts: input.thoughts.trim().slice(0, 1500),
        photoDataUrl: input.photoDataUrl.slice(0, 260000),
        sortOrder: Math.max(0, Math.min(9999, Math.round(input.sortOrder || 0))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: itemId,
        journalId: cleanJournalId,
        authorId: sanitizeId(authorUid),
        title: input.title.trim().slice(0, 140),
        emoji: input.emoji.trim().slice(0, 16),
        completed: Boolean(input.completed),
        completedDate: sanitizeOptionalDate(input.completedDate),
        thoughts: input.thoughts.trim().slice(0, 1500),
        photoDataUrl: input.photoDataUrl.slice(0, 260000),
        addedByName: input.addedByName.trim().slice(0, 50) || 'Us',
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
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);

  const fields = {
    title: input.title.trim().slice(0, 120),
    ingredients: cleanIngredients,
    instructions: input.instructions.trim().slice(0, 4000),
    dateCooked: sanitizeOptionalDate(input.dateCooked),
    photoDataUrl: input.photoDataUrl.slice(0, 300000),
    partner1Rating: Math.max(0, Math.min(5, Number(input.partner1Rating) || 0)),
    partner2Rating: Math.max(0, Math.min(5, Number(input.partner2Rating) || 0)),
    status: input.status,
    notes: input.notes.trim().slice(0, 800),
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
  try {
    await deleteDoc(doc(db, 'journals', sanitizeId(journalId), 'cookbook', sanitizeId(dishId)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journals/${journalId}/cookbook/${dishId}`);
  }
}

export function subscribeToDishComments(
  journalId: string,
  dishId: string,
  onComments: (comments: DishComment[]) => void,
): () => void {
  const cleanJournalId = sanitizeId(journalId);
  const cleanDishId = sanitizeId(dishId);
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
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanDishId = sanitizeId(dishId);
  const commentId = generateId('dcmt');
  try {
    await setDoc(doc(db, 'journals', cleanJournalId, 'cookbook', cleanDishId, 'comments', commentId), {
      id: commentId,
      journalId: cleanJournalId,
      dishId: cleanDishId,
      authorId: sanitizeId(authorUid),
      authorName: authorName.trim().slice(0, 50) || 'Partner',
      text: text.trim().slice(0, 600),
      createdAt: serverTimestamp(),
    });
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
    fromName: input.fromName.trim().slice(0, 50) || 'Us',
    toName: input.toName.trim().slice(0, 50) || 'Us',
    title: input.title.trim().slice(0, 140),
    body: input.body.trim().slice(0, 8000),
    occasion: input.occasion.trim().slice(0, 80),
    writtenDate: sanitizeDate(input.writtenDate),
    mediaDataUrl: (input.mediaDataUrl || '').slice(0, 260000),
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

/* ---- KEEPSAKE FRAMES & JOURNAL META ---- */
export async function saveFrame(
  journalId: string,
  authorUid: string,
  frame: TriptychFrame,
): Promise<void> {
  const cleanJournalId = sanitizeId(journalId);
  const cleanUid = sanitizeId(authorUid);
  const frameId = sanitizeId(frame.id);
  const ref = doc(db, 'journals', cleanJournalId, 'frames', frameId);
  const commonFields = {
    section: frame.section,
    slotIndex: Math.max(0, Math.min(20, Math.round(frame.slotIndex))),
    title: frame.title.trim().slice(0, 100) || 'Untitled Plate',
    caption: frame.caption.trim().slice(0, 200),
    dateLabel: frame.dateLabel.trim().slice(0, 50),
    photoDataUrl: frame.photoDataUrl.slice(0, 260000),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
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
      coupleName: input.coupleName.trim().slice(0, 80) || 'Our Space',
      issueTitle: input.issueTitle.trim().slice(0, 120) || 'Our Shared Path',
      tagline: input.tagline.trim().slice(0, 240),
      startDate: sanitizeDate(input.startDate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `journals/${cleanJournalId}`);
  }
}
