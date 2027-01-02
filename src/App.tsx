import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, reload, type User } from 'firebase/auth';
import { Eye, PenSquare, Settings } from 'lucide-react';
import { AlbumSection } from './components/AlbumSection';
import {
  CoupleOnboarding,
  EmailVerificationGate,
  PartnerProfilePicker,
  PrivateSignInGate,
  ProfileEditorModal,
} from './components/AuthGate';
import { BottomPillNav } from './components/BottomPillNav';
import { BucketListSection } from './components/BucketListSection';
import { ChatRoomSection } from './components/ChatRoomSection';
import { CookbookSection } from './components/CookbookSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeFeedSection } from './components/HomeFeedSection';
import { KeepsakeSection } from './components/KeepsakeSection';
import { LettersSection } from './components/LettersSection';
import { FrameEditorModal, SpaceSettingsModal } from './components/Modals';
import { isChefEmail } from './data/starterIssue';
import { auth, isFirebaseConfigured } from './lib/firebase';
import {
  addDishComment,
  addPostComment,
  createCoupleSpace,
  createPartnerInvite,
  deleteAlbumPhoto,
  deleteBucketItem,
  deleteChatMessage,
  deleteCookbookDish,
  deleteDishComment,
  deleteFavoriteThing,
  deleteFeedPost,
  deleteLetter,
  deletePostComment,
  ensureStarterProfiles,
  getCachedSpaceBootstrap,
  joinJournalByInvite,
  loadUserJournalContext,
  requestPasswordReset,
  resendVerificationEmail,
  saveAlbumPhoto,
  saveBucketItem,
  saveCookbookDish,
  saveFavoriteThing,
  saveFeedPost,
  saveFrame,
  saveLetter,
  savePartnerProfile,
  sendChatMessage,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  subscribeToChatMessages,
  subscribeToCoupleSpace,
  togglePostReaction,
  updateJournalMeta,
} from './lib/journalService';
import { sanitizeSafeImageUrl } from './lib/security';
import { useLenisScroll, useSectionMotion } from './lib/useMotion';
import type {
  AlbumPhoto,
  AppTab,
  BucketItem,
  ChatMessage,
  CookbookDish,
  FavoriteThing,
  FeedPost,
  Journal,
  JournalMember,
  LoveLetter,
  PartnerProfile,
  ReactionKey,
  TriptychFrame,
} from './types/journal';

function AppInner() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');

  const [loadingSpace, setLoadingSpace] = useState(false);
  const [journal, setJournal] = useState<Journal | null>(null);
  const [profiles, setProfiles] = useState<PartnerProfile[]>([]);
  const [members, setMembers] = useState<JournalMember[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [favThings, setFavThings] = useState<FavoriteThing[]>([]);
  const [album, setAlbum] = useState<AlbumPhoto[]>([]);
  const [bucket, setBucket] = useState<BucketItem[]>([]);
  const [letters, setLetters] = useState<LoveLetter[]>([]);
  const [frames, setFrames] = useState<TriptychFrame[]>([]);
  const [cookbook, setCookbook] = useState<CookbookDish[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState<PartnerProfile | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [viewMode, setViewMode] = useState<'admin' | 'viewer'>('admin');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingFrame, setEditingFrame] = useState<TriptychFrame | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const seededRef = useRef<string | null>(null);
  const [verifiedTick, setVerifiedTick] = useState(0);
  const isVerifiedUser = Boolean(user?.emailVerified || verifiedTick > 0);
  const showCookbook = isChefEmail(user?.email);
  const canEdit = viewMode === 'admin';

  // Smooth scrolling (Lenis) + GSAP scroll-triggered editorial motion
  const mainAppVisible = Boolean(user && isVerifiedUser && journal && activeProfileId);
  const lenisRef = useLenisScroll(mainAppVisible);
  const motionContainerRef = useSectionMotion(`${activeTab}-${mainAppVisible}`);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const resetSpaceState = () => {
    setJournal(null);
    setProfiles([]);
    setMembers([]);
    setPosts([]);
    setFavThings([]);
    setAlbum([]);
    setBucket([]);
    setLetters([]);
    setFrames([]);
    setCookbook([]);
    setMessages([]);
    seededRef.current = null;
  };

  const hydrateUserSpace = async (nextUser: User) => {
    setLoadingSpace(true);
    try {
      const ctx = await loadUserJournalContext(nextUser);
      setJournal(ctx.journal);

      if (ctx.journal) {
        // Hydrate cached settings, profiles, members, and frames immediately
        const cached = getCachedSpaceBootstrap(ctx.journal.id);
        if (cached.profiles.length > 0) setProfiles(cached.profiles);
        if (cached.members.length > 0) setMembers(cached.members);
        if (cached.frames.length > 0) setFrames(cached.frames);

        if (seededRef.current !== ctx.journal.id) {
          seededRef.current = ctx.journal.id;
          await ensureStarterProfiles(ctx.journal.id, ctx.journal.ownerId, isChefEmail(nextUser.email));
        }
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not load your couple space.');
    } finally {
      setLoadingSpace(false);
    }
  };

  // Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setActiveProfileId(null);

      if (!nextUser) {
        resetSpaceState();
        return;
      }

      if (!nextUser.emailVerified) {
        resetSpaceState();
        setLoadingSpace(false);
        return;
      }

      await hydrateUserSpace(nextUser);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time subscriptions when a verified user has a journal
  useEffect(() => {
    if (!user || !isVerifiedUser || !journal?.id) return;
    return subscribeToCoupleSpace(journal.id, showCookbook, {
      onJournal: setJournal,
      onProfiles: setProfiles,
      onMembers: setMembers,
      onPosts: setPosts,
      onFavThings: setFavThings,
      onAlbum: setAlbum,
      onBucket: setBucket,
      onLetters: setLetters,
      onFrames: setFrames,
      onCookbook: showCookbook ? setCookbook : undefined,
    });
  }, [user, isVerifiedUser, journal?.id, showCookbook]);

  // Real-time private couple circle chat room subscription
  useEffect(() => {
    if (!user || !isVerifiedUser || !journal?.id) return;
    return subscribeToChatMessages(journal.id, setMessages);
  }, [user, isVerifiedUser, journal?.id]);

  // If a non-chef user somehow lands on BBB tab, bounce back to Home
  useEffect(() => {
    if (activeTab === 'bbb' && !showCookbook) {
      setActiveTab('home');
    }
  }, [activeTab, showCookbook]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || null,
    [profiles, activeProfileId],
  );

  const keepsakeFrames = useMemo(
    () => frames.filter((f) => f.section === 'keepsake').sort((a, b) => a.slotIndex - b.slotIndex),
    [frames],
  );

  const bucketDoneCount = useMemo(
    () => bucket.filter((b) => b.completed).length,
    [bucket],
  );

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was canceled.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignIn = async (
    email: string,
    password: string,
    firstName?: string,
    surname?: string,
  ) => {
    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const signedIn = await signInWithEmail(email, password, firstName, surname);
      const combined = [firstName?.trim(), surname?.trim()].filter(Boolean).join(' ');
      if (combined || signedIn.displayName) {
        setAuthDisplayName(combined || signedIn.displayName || '');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignUp = async (
    email: string,
    password: string,
    firstName: string,
    surname: string,
  ) => {
    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const created = await signUpWithEmail(email, password, firstName, surname);
      setAuthDisplayName([firstName.trim(), surname.trim()].filter(Boolean).join(' ') || created.displayName || '');
      setAuthNotice('Account created. Check your inbox to verify your email.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (email: string) => {
    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await requestPasswordReset(email);
      setAuthNotice('If an account exists for that email, a password reset link is on its way.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await resendVerificationEmail(user);
      setAuthNotice('Verification link sent. Check your inbox and spam folder.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not resend verification email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await reload(user);
      const current = auth.currentUser;
      if (current?.emailVerified) {
        // Force-refresh JWT so Firestore rules receive email_verified: true immediately
        await current.getIdToken(true);
        setUser(current);
        setVerifiedTick((t) => t + 1);
        await hydrateUserSpace(current);
      } else {
        setAuthError('Email is not verified yet. Please open the link in your inbox first.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not check verification status.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    setAuthNotice('');
    setVerifiedTick(0);
    await signOutUser();
    setActiveProfileId(null);
    setActiveTab('home');
  };

  /* ---------- MISSING ENV VAR CONFIG ---------- */
  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-[#FAF7F4] text-[#1A1516] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E6DDD4] rounded-3xl p-8 text-center space-y-3">
          <p className="font-editorial text-3xl text-[#1A1516]">
            Olaf&apos;aLola<span className="text-[#9E1B32]">14</span>
          </p>
          <p className="text-sm font-medium text-[#1A1516]">Configuration needed</p>
          <p className="text-xs text-[#6B585B] leading-relaxed">
            Set <span className="font-mono-tabular">VITE_FIREBASE_API_KEY</span> in your environment variables and redeploy to connect this app to Firebase.
          </p>
        </div>
      </div>
    );
  }

  /* ---------- LOADING STATE ---------- */
  if (!authReady || loadingSpace) {
    return (
      <div className="min-h-screen bg-[#FAF7F4] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-editorial text-3xl text-[#1A1516]">
            Olaf&apos;aLola<span className="text-[#9E1B32]">14</span>
          </p>
          <p className="text-xs text-[#6B585B]">Opening your private space…</p>
        </div>
      </div>
    );
  }

  /* ---------- SIGNED OUT: PRIVATE GATE ---------- */
  if (!user) {
    return (
      <PrivateSignInGate
        busy={authBusy}
        error={authError}
        notice={authNotice}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onPasswordReset={handlePasswordReset}
      />
    );
  }

  /* ---------- UNVERIFIED EMAIL GATE ---------- */
  if (!isVerifiedUser) {
    return (
      <EmailVerificationGate
        email={user.email || ''}
        busy={authBusy}
        notice={authNotice}
        error={authError}
        onResend={handleResendVerification}
        onRefresh={handleRefreshVerification}
        onSignOut={handleSignOut}
      />
    );
  }

  /* ---------- SIGNED IN, NO SPACE YET: ONBOARDING ---------- */
  if (!journal) {
    return (
      <CoupleOnboarding
        isChef={showCookbook}
        userEmail={user.email}
        defaultDisplayName={authDisplayName || user.displayName || ''}
        onCreateSpace={async (params) => {
          const created = await createCoupleSpace({ user, ...params });
          seededRef.current = created.id;
          setJournal(created);
          notify('Your private couple circle is ready.');
        }}
        onJoinByInvite={async (code, nickname) => {
          const joined = await joinJournalByInvite(user, code, nickname);
          setJournal(joined);
          notify('Joined your partner circle.');
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  /* ---------- NETFLIX-STYLE PARTNER PICKER ---------- */
  if (!activeProfile) {
    return (
      <>
        <PartnerProfilePicker
          coupleName={journal.coupleName}
          journalId={journal.id}
          memberCount={members.length}
          profiles={profiles}
          onSelect={(p) => {
            setActiveProfileId(p.id);
            notify(`Welcome back, ${p.displayName}.`);
          }}
          onEditProfile={(p) => {
            setEditingProfile(p);
            setProfileModalOpen(true);
          }}
          onAddProfile={() => {
            setEditingProfile(null);
            setProfileModalOpen(true);
          }}
          onSignOut={handleSignOut}
        />

        {profileModalOpen && (
          <ProfileEditorModal
            profile={editingProfile}
            onClose={() => setProfileModalOpen(false)}
            onSave={async (data, isExisting) => {
              await savePartnerProfile(journal.id, journal.ownerId, data, isExisting);
              notify('Profile saved.');
            }}
          />
        )}
      </>
    );
  }

  const safeActiveAvatar = sanitizeSafeImageUrl(activeProfile.avatarDataUrl);

  /* ---------- MAIN AUTHENTICATED APP ---------- */
  return (
    <div ref={motionContainerRef} className="min-h-screen bg-[#FAF7F4] text-[#1A1516] pb-28">
      {/* Compact 3-Zone Top Header */}
      <header className="sticky top-0 z-30 h-16 bg-[#FAF7F4]/90 backdrop-blur-md border-b border-[#E6DDD4]">
        <div className="max-w-6xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1516] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {journal.coupleName}
          </button>

          <button
            type="button"
            onClick={() => setActiveProfileId(null)}
            className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white border border-[#E6DDD4] hover:border-[#9E1B32] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Switch partner profile"
          >
            <span
              className="w-6 h-6 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-semibold text-white shrink-0"
              style={{ backgroundColor: activeProfile.avatarColor || '#9E1B32' }}
            >
              {safeActiveAvatar ? (
                <img
                  src={safeActiveAvatar}
                  alt={activeProfile.displayName}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              ) : (
                activeProfile.displayName[0]?.toUpperCase() || '?'
              )}
            </span>
            <span className="text-xs font-medium text-[#1A1516]">
              {activeProfile.displayName}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'admin' ? 'viewer' : 'admin'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'admin'
                  ? 'bg-[#9E1B32] border-[#9E1B32] text-white'
                  : 'bg-white border-[#D8CDC3] text-[#1A1516]'
              }`}
            >
              {viewMode === 'admin' ? <PenSquare className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{viewMode === 'admin' ? 'Edit Mode' : 'View Mode'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Space settings"
              className="w-9 h-9 rounded-full bg-white border border-[#E6DDD4] flex items-center justify-center text-[#1A1516] hover:border-[#9E1B32] cursor-pointer shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content by Active Tab */}
      <main>
        {activeTab === 'home' && (
          <>
            <HomeFeedSection
              journal={journal}
              journalId={journal.id}
              activeProfile={activeProfile}
              profiles={profiles}
              posts={posts}
              favThings={favThings}
              albumCount={album.length}
              bucketDoneCount={bucketDoneCount}
              bucketTotalCount={bucket.length}
              lettersCount={letters.length}
              canEdit={canEdit}
              onSavePost={async (data, existing) => {
                const previous = posts;
                if (existing) {
                  setPosts((prev) =>
                    prev.map((p) => (p.id === existing.id ? { ...p, ...data, updatedAt: Date.now() } : p)),
                  );
                }
                try {
                  await saveFeedPost(journal.id, user.uid, data, existing);
                  notify(existing ? 'Memory updated.' : 'Shared to your feed.');
                } catch (err) {
                  if (existing) setPosts(previous);
                  throw err;
                }
              }}
              onDeletePost={async (postId) => {
                const previous = posts;
                setPosts((prev) => prev.filter((p) => p.id !== postId));
                try {
                  await deleteFeedPost(journal.id, postId);
                  notify('Post removed.');
                } catch (err) {
                  setPosts(previous);
                  notify(err instanceof Error ? err.message : 'Could not delete post.');
                }
              }}
              onToggleReaction={async (post: FeedPost, key: ReactionKey) => {
                const previous = posts;
                const currentList = post.reactions?.[key] ?? [];
                const nextList = currentList.includes(activeProfile.id)
                  ? currentList.filter((id) => id !== activeProfile.id)
                  : [...currentList, activeProfile.id];
                setPosts((prev) =>
                  prev.map((p) =>
                    p.id === post.id
                      ? { ...p, reactions: { ...p.reactions, [key]: nextList } }
                      : p,
                  ),
                );
                try {
                  await togglePostReaction(journal.id, post, key, activeProfile.id);
                } catch (err) {
                  setPosts(previous);
                  notify(err instanceof Error ? err.message : 'Could not update reaction.');
                }
              }}
              onAddComment={async (postId, text) => {
                await addPostComment(journal.id, postId, user.uid, activeProfile, text);
              }}
              onDeleteComment={async (postId, commentId) => {
                await deletePostComment(journal.id, postId, commentId);
              }}
              onSaveFavThing={async (data, existingId) => {
                const previous = favThings;
                if (existingId) {
                  setFavThings((prev) =>
                    prev.map((f) => (f.id === existingId ? { ...f, ...data, updatedAt: Date.now() } : f)),
                  );
                }
                try {
                  await saveFavoriteThing(journal.id, user.uid, data, existingId);
                  notify(existingId ? 'Card updated.' : 'Added to Favourite Things.');
                } catch (err) {
                  if (existingId) setFavThings(previous);
                  throw err;
                }
              }}
              onDeleteFavThing={async (favId) => {
                const previous = favThings;
                setFavThings((prev) => prev.filter((f) => f.id !== favId));
                try {
                  await deleteFavoriteThing(journal.id, favId);
                  notify('Card removed.');
                } catch (err) {
                  setFavThings(previous);
                  notify(err instanceof Error ? err.message : 'Could not remove card.');
                }
              }}
            />

            <KeepsakeSection
              coupleName={journal.coupleName}
              keepsakeFrames={keepsakeFrames}
              canEdit={canEdit}
              onEditFrame={(frame) => setEditingFrame(frame)}
            />
          </>
        )}

        {activeTab === 'chat' && (
          <ChatRoomSection
            journal={journal}
            members={members}
            activeProfile={activeProfile}
            currentUserId={user.uid}
            messages={messages}
            isOwner={journal.ownerId === user.uid}
            onSendMessage={async (text) => {
              const tempId = `temp_${Date.now().toString(36)}`;
              const optimistic: ChatMessage = {
                id: tempId,
                journalId: journal.id,
                authorId: user.uid,
                profileId: activeProfile.id,
                authorName: activeProfile.displayName,
                text,
              };
              setMessages((prev) => [...prev, optimistic]);
              try {
                await sendChatMessage(journal.id, user.uid, activeProfile, text);
                setMessages((prev) => prev.filter((m) => m.id !== tempId));
              } catch (err) {
                setMessages((prev) => prev.filter((m) => m.id !== tempId));
                throw err;
              }
            }}
            onDeleteMessage={async (messageId) => {
              const previous = messages;
              setMessages((prev) => prev.filter((m) => m.id !== messageId));
              try {
                await deleteChatMessage(journal.id, messageId);
              } catch (err) {
                setMessages(previous);
                notify(err instanceof Error ? err.message : 'Could not delete message.');
              }
            }}
            onGenerateInvite={async () => {
              const invite = await createPartnerInvite(journal.id, user.uid, activeProfile.displayName);
              return invite.code;
            }}
          />
        )}

        {activeTab === 'album' && (
          <AlbumSection
            photos={album}
            profiles={profiles}
            activeProfile={activeProfile}
            canEdit={canEdit}
            onSavePhoto={async (data, existingId) => {
              const previous = album;
              if (existingId) {
                setAlbum((prev) =>
                  prev.map((p) => (p.id === existingId ? { ...p, ...data, updatedAt: Date.now() } : p)),
                );
              }
              try {
                await saveAlbumPhoto(journal.id, user.uid, data, existingId);
                notify(existingId ? 'Photo updated.' : 'Added to your album.');
              } catch (err) {
                if (existingId) setAlbum(previous);
                notify(err instanceof Error ? err.message : 'Could not save photo.');
                throw err;
              }
            }}
            onDeletePhoto={async (photoId) => {
              const previous = album;
              setAlbum((prev) => prev.filter((p) => p.id !== photoId));
              try {
                await deleteAlbumPhoto(journal.id, photoId);
                notify('Photo removed.');
              } catch (err) {
                setAlbum(previous);
                notify(err instanceof Error ? err.message : 'Could not remove photo.');
              }
            }}
          />
        )}

        {activeTab === 'bucket' && (
          <BucketListSection
            items={bucket}
            activeProfile={activeProfile}
            canEdit={canEdit}
            onSaveItem={async (data, existingId) => {
              const previous = bucket;
              if (existingId) {
                setBucket((prev) =>
                  prev.map((b) => (b.id === existingId ? { ...b, ...data, updatedAt: Date.now() } : b)),
                );
              }
              try {
                await saveBucketItem(journal.id, user.uid, data, existingId);
                notify(existingId ? 'Bucket list updated.' : 'Added to bucket list.');
              } catch (err) {
                if (existingId) setBucket(previous);
                notify(err instanceof Error ? err.message : 'Could not save bucket item.');
                throw err;
              }
            }}
            onDeleteItem={async (itemId) => {
              const previous = bucket;
              setBucket((prev) => prev.filter((b) => b.id !== itemId));
              try {
                await deleteBucketItem(journal.id, itemId);
                notify('Item removed.');
              } catch (err) {
                setBucket(previous);
                notify(err instanceof Error ? err.message : 'Could not remove item.');
              }
            }}
          />
        )}

        {activeTab === 'letters' && (
          <LettersSection
            coupleName={journal.coupleName}
            letters={letters}
            profiles={profiles}
            activeProfile={activeProfile}
            canEdit={canEdit}
            onSaveLetter={async (data, existingId) => {
              const previous = letters;
              if (existingId) {
                setLetters((prev) =>
                  prev.map((l) => (l.id === existingId ? { ...l, ...data, updatedAt: Date.now() } : l)),
                );
              }
              try {
                await saveLetter(journal.id, user.uid, data, existingId);
                notify(existingId ? 'Letter updated.' : 'Letter saved.');
              } catch (err) {
                if (existingId) setLetters(previous);
                notify(err instanceof Error ? err.message : 'Could not save letter.');
                throw err;
              }
            }}
            onDeleteLetter={async (letterId) => {
              const previous = letters;
              setLetters((prev) => prev.filter((l) => l.id !== letterId));
              try {
                await deleteLetter(journal.id, letterId);
                notify('Letter removed.');
              } catch (err) {
                setLetters(previous);
                notify(err instanceof Error ? err.message : 'Could not remove letter.');
              }
            }}
          />
        )}

        {activeTab === 'bbb' && showCookbook && (
          <CookbookSection
            journalId={journal.id}
            dishes={cookbook}
            profiles={profiles}
            activeProfile={activeProfile}
            canEdit={canEdit}
            onSaveDish={async (data, existingId) => {
              const previous = cookbook;
              if (existingId) {
                setCookbook((prev) =>
                  prev.map((d) => (d.id === existingId ? { ...d, ...data, updatedAt: Date.now() } : d)),
                );
              }
              try {
                await saveCookbookDish(journal.id, user.uid, data, existingId);
                notify(existingId ? 'Dish updated.' : 'Added to The Big Back Book.');
              } catch (err) {
                if (existingId) setCookbook(previous);
                notify(err instanceof Error ? err.message : 'Could not save dish.');
                throw err;
              }
            }}
            onDeleteDish={async (dishId) => {
              const previous = cookbook;
              setCookbook((prev) => prev.filter((d) => d.id !== dishId));
              try {
                await deleteCookbookDish(journal.id, dishId);
                notify('Dish removed.');
              } catch (err) {
                setCookbook(previous);
                notify(err instanceof Error ? err.message : 'Could not remove dish.');
              }
            }}
            onAddComment={async (dishId, text) => {
              await addDishComment(journal.id, dishId, user.uid, activeProfile.displayName, text);
            }}
            onDeleteComment={async (dishId, commentId) => {
              await deleteDishComment(journal.id, dishId, commentId);
            }}
          />
        )}
      </main>

      {/* Apple-style Floating Bottom Pill Bar */}
      <BottomPillNav
        activeTab={activeTab}
        showCookbook={showCookbook}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (lenisRef.current) {
            lenisRef.current.scrollTo(0, { immediate: false });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />

      {/* Modals */}
      {editingFrame && (
        <FrameEditorModal
          frame={editingFrame}
          onClose={() => setEditingFrame(null)}
          onSave={async (updated) => {
            const previous = frames;
            setFrames((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
            try {
              await saveFrame(journal.id, user.uid, updated, true);
              notify('Keepsake frame saved.');
            } catch (err) {
              setFrames(previous);
              throw err;
            }
          }}
        />
      )}

      {settingsOpen && (
        <SpaceSettingsModal
          journal={journal}
          isOwner={journal.ownerId === user.uid}
          members={members}
          currentUserId={user.uid}
          userEmail={user.email}
          onClose={() => setSettingsOpen(false)}
          onUpdateMeta={async (meta) => {
            const previous = journal;
            setJournal({ ...journal, ...meta });
            try {
              await updateJournalMeta(journal.id, meta);
              notify('Space settings saved.');
            } catch (err) {
              setJournal(previous);
              throw err;
            }
          }}
          onGenerateInvite={async () => {
            const invite = await createPartnerInvite(journal.id, user.uid, activeProfile.displayName);
            return invite.code;
          }}
          onSwitchPartner={() => setActiveProfileId(null)}
          onSignOut={handleSignOut}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1A1516] text-[#FAF7F4] text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
