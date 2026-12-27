import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Eye, PenSquare, Settings } from 'lucide-react';
import { AlbumSection } from './components/AlbumSection';
import {
  CoupleOnboarding,
  PartnerProfilePicker,
  PrivateSignInGate,
  ProfileEditorModal,
} from './components/AuthGate';
import { BottomPillNav } from './components/BottomPillNav';
import { BucketListSection } from './components/BucketListSection';
import { CookbookSection } from './components/CookbookSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeFeedSection } from './components/HomeFeedSection';
import { KeepsakeSection } from './components/KeepsakeSection';
import { LettersSection } from './components/LettersSection';
import { FrameEditorModal, SpaceSettingsModal } from './components/Modals';
import { isChefEmail } from './data/starterIssue';
import { auth } from './lib/firebase';
import {
  addDishComment,
  addPostComment,
  createCoupleSpace,
  createPartnerInvite,
  deleteAlbumPhoto,
  deleteBucketItem,
  deleteCookbookDish,
  deleteDishComment,
  deleteFavoriteThing,
  deleteFeedPost,
  deleteLetter,
  deletePostComment,
  ensureStarterProfiles,
  joinJournalByInvite,
  loadUserJournalContext,
  saveAlbumPhoto,
  saveBucketItem,
  saveCookbookDish,
  saveFavoriteThing,
  saveFeedPost,
  saveFrame,
  saveLetter,
  savePartnerProfile,
  signInWithGoogle,
  signOutUser,
  subscribeToCoupleSpace,
  togglePostReaction,
  updateJournalMeta,
} from './lib/journalService';
import type {
  AlbumPhoto,
  AppTab,
  BucketItem,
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

  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState<PartnerProfile | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [viewMode, setViewMode] = useState<'admin' | 'viewer'>('admin');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingFrame, setEditingFrame] = useState<TriptychFrame | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const seededRef = useRef<string | null>(null);
  const showCookbook = isChefEmail(user?.email);
  const canEdit = viewMode === 'admin';

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  // Auth listener
  useEffect(() => {
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setActiveProfileId(null);

      if (!nextUser) {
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
        seededRef.current = null;
        return;
      }

      setLoadingSpace(true);
      try {
        const ctx = await loadUserJournalContext(nextUser);
        setJournal(ctx.journal);
        if (ctx.journal && seededRef.current !== ctx.journal.id) {
          seededRef.current = ctx.journal.id;
          await ensureStarterProfiles(ctx.journal.id, ctx.journal.ownerId, isChefEmail(nextUser.email));
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Could not load your couple space.');
      } finally {
        setLoadingSpace(false);
      }
    });
  }, []);

  // Real-time subscriptions when a journal is loaded
  useEffect(() => {
    if (!user || !journal?.id) return;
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
  }, [user, journal?.id, showCookbook]);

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

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was canceled.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActiveProfileId(null);
    setActiveTab('home');
  };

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
        onSignIn={handleSignIn}
      />
    );
  }

  /* ---------- SIGNED IN, NO SPACE YET: ONBOARDING ---------- */
  if (!journal) {
    return (
      <CoupleOnboarding
        isChef={showCookbook}
        userEmail={user.email}
        onCreateSpace={async (params) => {
          const created = await createCoupleSpace({ user, ...params });
          seededRef.current = created.id;
          setJournal(created);
          notify('Your private couple space is ready.');
        }}
        onJoinByInvite={async (code, nickname) => {
          const joined = await joinJournalByInvite(user, code, nickname);
          setJournal(joined);
          notify('Joined your partner space.');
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
            onSave={async (data) => {
              await savePartnerProfile(journal.id, journal.ownerId, data);
              notify('Profile saved.');
            }}
          />
        )}
      </>
    );
  }

  /* ---------- MAIN AUTHENTICATED APP ---------- */
  return (
    <div className="min-h-screen bg-[#FAF7F4] text-[#1A1516] pb-28">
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
              {activeProfile.avatarDataUrl ? (
                <img
                  src={activeProfile.avatarDataUrl}
                  alt={activeProfile.displayName}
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
                await saveFeedPost(journal.id, user.uid, data, existing);
                notify(existing ? 'Memory updated.' : 'Shared to your feed.');
              }}
              onDeletePost={async (postId) => {
                await deleteFeedPost(journal.id, postId);
                notify('Post removed.');
              }}
              onToggleReaction={async (post: FeedPost, key: ReactionKey) => {
                await togglePostReaction(journal.id, post, key, activeProfile.id);
              }}
              onAddComment={async (postId, text) => {
                await addPostComment(journal.id, postId, user.uid, activeProfile, text);
              }}
              onDeleteComment={async (postId, commentId) => {
                await deletePostComment(journal.id, postId, commentId);
              }}
              onSaveFavThing={async (data, existingId) => {
                await saveFavoriteThing(journal.id, user.uid, data, existingId);
                notify(existingId ? 'Card updated.' : 'Added to Favourite Things.');
              }}
              onDeleteFavThing={async (favId) => {
                await deleteFavoriteThing(journal.id, favId);
                notify('Card removed.');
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

        {activeTab === 'album' && (
          <AlbumSection
            photos={album}
            profiles={profiles}
            activeProfile={activeProfile}
            canEdit={canEdit}
            onSavePhoto={async (data, existingId) => {
              await saveAlbumPhoto(journal.id, user.uid, data, existingId);
              notify(existingId ? 'Photo updated.' : 'Added to your album.');
            }}
            onDeletePhoto={async (photoId) => {
              await deleteAlbumPhoto(journal.id, photoId);
              notify('Photo removed.');
            }}
          />
        )}

        {activeTab === 'bucket' && (
          <BucketListSection
            items={bucket}
            activeProfile={activeProfile}
            canEdit={canEdit}
            onSaveItem={async (data, existingId) => {
              await saveBucketItem(journal.id, user.uid, data, existingId);
              notify(existingId ? 'Bucket list updated.' : 'Added to bucket list.');
            }}
            onDeleteItem={async (itemId) => {
              await deleteBucketItem(journal.id, itemId);
              notify('Item removed.');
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
              await saveLetter(journal.id, user.uid, data, existingId);
              notify(existingId ? 'Letter updated.' : 'Letter saved.');
            }}
            onDeleteLetter={async (letterId) => {
              await deleteLetter(journal.id, letterId);
              notify('Letter removed.');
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
              await saveCookbookDish(journal.id, user.uid, data, existingId);
              notify(existingId ? 'Dish updated.' : 'Added to The Big Back Book.');
            }}
            onDeleteDish={async (dishId) => {
              await deleteCookbookDish(journal.id, dishId);
              notify('Dish removed.');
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
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Modals */}
      {editingFrame && (
        <FrameEditorModal
          frame={editingFrame}
          onClose={() => setEditingFrame(null)}
          onSave={async (updated) => {
            await saveFrame(journal.id, user.uid, updated);
            notify('Keepsake frame saved.');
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
            await updateJournalMeta(journal.id, meta);
            notify('Space settings saved.');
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
