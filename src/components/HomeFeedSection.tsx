import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { computeAnniversaryMetrics, formatEditorialDate, formatTabularDate } from '../lib/dateUtils';
import { compressImageFile } from '../lib/imageUtils';
import { subscribeToPostComments } from '../lib/journalService';
import { sanitizeSafeImageUrl } from '../lib/security';
import type {
  FavoriteThing,
  FeedComment,
  FeedPost,
  Journal,
  PartnerProfile,
  ReactionKey,
} from '../types/journal';

const REACTIONS: Array<{ key: ReactionKey; emoji: string; label: string }> = [
  { key: 'heart', emoji: '❤️', label: 'Love' },
  { key: 'laugh', emoji: '😂', label: 'Laugh' },
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'soft', emoji: '🥹', label: 'Soft' },
];

interface HomeFeedSectionProps {
  journal: Journal;
  journalId: string;
  activeProfile: PartnerProfile;
  profiles: PartnerProfile[];
  posts: FeedPost[];
  favThings: FavoriteThing[];
  albumCount: number;
  bucketDoneCount: number;
  bucketTotalCount: number;
  lettersCount: number;
  canEdit: boolean;
  onSavePost: (
    data: Omit<FeedPost, 'id' | 'journalId' | 'authorId' | 'reactions' | 'createdAt' | 'updatedAt'>,
    existing?: FeedPost | null,
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onToggleReaction: (post: FeedPost, key: ReactionKey) => Promise<void>;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onDeleteComment: (postId: string, commentId: string) => Promise<void>;
  onSaveFavThing: (
    data: Omit<FavoriteThing, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteFavThing: (favId: string) => Promise<void>;
}

export function HomeFeedSection({
  journal,
  journalId,
  activeProfile,
  profiles,
  posts,
  favThings,
  albumCount,
  bucketDoneCount,
  bucketTotalCount,
  lettersCount,
  canEdit,
  onSavePost,
  onDeletePost,
  onToggleReaction,
  onAddComment,
  onDeleteComment,
  onSaveFavThing,
  onDeleteFavThing,
}: HomeFeedSectionProps) {
  const metrics = computeAnniversaryMetrics(journal.startDate);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<FeedPost | null>(null);
  const [favModalOpen, setFavModalOpen] = useState(false);
  const [editingFav, setEditingFav] = useState<FavoriteThing | null>(null);
  const [feedLayout, setFeedLayout] = useState<'feed' | 'collage'>('feed');

  const scrollCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <div className="space-y-16 pb-10">
      {/* 1. PATH OVERVIEW + COUNTS & DATES */}
      <section className="pt-8 md:pt-12 border-b border-[#E6DDD4] pb-12">
        <div className="max-w-6xl mx-auto px-5 md:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6" data-gsap="hero">
            <div className="space-y-3 max-w-2xl">
              <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#9E1B32]">
                Est. {formatEditorialDate(journal.startDate)} · Signed in as {activeProfile.displayName}
              </p>
              <h1 className="font-editorial text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.06] text-[#1A1516] text-balance">
                {journal.issueTitle || 'Our Living Path'}
              </h1>
              <p className="text-sm sm:text-base text-[#6B585B] leading-relaxed">
                {journal.tagline}
              </p>
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditingPost(null);
                  setPostModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#1A1516] text-[#FAF7F4] text-xs font-medium hover:bg-[#9E1B32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Share Memory</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-4 border-t border-[#E6DDD4]">
            <div className="bg-white border border-[#E6DDD4] rounded-2xl p-5" data-gsap="reveal">
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#6B585B]">
                Days Together
              </p>
              <p
                className="mt-1 font-editorial text-4xl sm:text-5xl font-semibold text-[#1A1516] font-mono-tabular"
                data-gsap-count={metrics.daysTogether}
              >
                {metrics.daysTogether}
              </p>
              <p className="mt-1 text-xs text-[#6B585B]">
                Since {formatTabularDate(journal.startDate)}
              </p>
            </div>

            <div className="bg-white border border-[#E6DDD4] rounded-2xl p-5" data-gsap="reveal">
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#6B585B]">
                Months Together
              </p>
              <p
                className="mt-1 font-editorial text-4xl sm:text-5xl font-semibold text-[#1A1516] font-mono-tabular"
                data-gsap-count={metrics.monthsTogether}
              >
                {metrics.monthsTogether}
              </p>
              <p className="mt-1 text-xs text-[#6B585B]">
                {metrics.isFourteenthOfMonth ? 'Happy monthly checkpoint' : 'Every month on the calendar'}
              </p>
            </div>

            <div className="bg-white border border-[#E6DDD4] rounded-2xl p-5" data-gsap="reveal">
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#6B585B]">
                Next Anniversary
              </p>
              <p
                className="mt-1 font-editorial text-4xl sm:text-5xl font-semibold text-[#9E1B32] font-mono-tabular"
                data-gsap-count={metrics.isAnniversaryDay ? undefined : metrics.daysUntilNextAnniversary}
                data-gsap-suffix={metrics.isAnniversaryDay ? undefined : 'd'}
              >
                {metrics.isAnniversaryDay ? 'Today' : `${metrics.daysUntilNextAnniversary}d`}
              </p>
              <p className="mt-1 text-xs text-[#6B585B]">
                {metrics.upcomingAnniversaryOrdinal} · {metrics.nextAnniversaryDateLabel}
              </p>
            </div>

            <div className="bg-white border border-[#E6DDD4] rounded-2xl p-5" data-gsap="reveal">
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#6B585B]">
                Shared Archive
              </p>
              <p
                className="mt-1 font-editorial text-4xl sm:text-5xl font-semibold text-[#1A1516] font-mono-tabular"
                data-gsap-count={posts.length + albumCount}
              >
                {posts.length + albumCount}
              </p>
              <p className="mt-1 text-xs text-[#6B585B]">
                {bucketDoneCount}/{bucketTotalCount} bucket · {lettersCount} letters
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HORIZONTAL CAROUSEL: FAVOURITE THINGS ABOUT EACH OTHER */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#9E1B32]">
              In Our Own Words
            </p>
            <h2 className="mt-1 font-editorial text-3xl md:text-4xl font-semibold text-[#1A1516]">
              Favourite Things About Each Other
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditingFav(null);
                  setFavModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium hover:border-[#9E1B32] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add Card</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Scroll left"
              className="w-9 h-9 rounded-full border border-[#D8CDC3] bg-white flex items-center justify-center hover:border-[#9E1B32] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Scroll right"
              className="w-9 h-9 rounded-full border border-[#D8CDC3] bg-white flex items-center justify-center hover:border-[#9E1B32] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {favThings.length === 0 ? (
          <div className="bg-white border border-[#E6DDD4] rounded-2xl p-10 text-center space-y-3">
            <p className="font-editorial text-2xl text-[#1A1516]">
              Start your first carousel card
            </p>
            <p className="text-xs text-[#6B585B]">
              Add the little habits, smiles, and inside jokes you adore about each other.
            </p>
          </div>
        ) : (
          <div
            ref={carouselRef}
            className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-3 -mx-1 px-1 scrollbar-none"
          >
            {favThings.map((item) => (
              <article
                key={item.id}
                className="snap-start shrink-0 w-[280px] sm:w-[320px] bg-white border border-[#E6DDD4] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#F2ECE6] overflow-hidden relative">
                  {sanitizeSafeImageUrl(item.photoDataUrl) ? (
                    <img
                      src={sanitizeSafeImageUrl(item.photoDataUrl)}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 text-center bg-[#2B0810] text-[#FAF7F4]">
                      <p className="font-editorial italic text-2xl">{item.title}</p>
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9E1B32]">
                      {item.authorName} about {item.aboutName}
                    </p>
                    <h3 className="font-editorial text-2xl font-semibold text-[#1A1516] leading-snug">
                      {item.title}
                    </h3>
                    {item.note && (
                      <p className="text-xs text-[#5C4A4E] leading-relaxed">{item.note}</p>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-3 pt-2 border-t border-[#F0E8E0] text-xs text-[#6B585B]">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFav(item);
                          setFavModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 hover:text-[#1A1516] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteFavThing(item.id)}
                        className="inline-flex items-center gap-1 hover:text-[#9E1B32] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 3. INSTAGRAM-LIKE MEMORY FEED & COLLAGE */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD4] pb-5">
          <div>
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#9E1B32]">
              Memory Feed
            </p>
            <h2 className="mt-1 font-editorial text-3xl md:text-4xl font-semibold text-[#1A1516]">
              Our Moments & Collage
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 bg-[#F2ECE6] rounded-full text-xs">
              <button
                type="button"
                onClick={() => setFeedLayout('feed')}
                className={`px-3.5 py-1.5 rounded-full font-medium cursor-pointer transition-colors ${
                  feedLayout === 'feed' ? 'bg-white text-[#1A1516] shadow-xs' : 'text-[#6B585B]'
                }`}
              >
                Feed
              </button>
              <button
                type="button"
                onClick={() => setFeedLayout('collage')}
                className={`px-3.5 py-1.5 rounded-full font-medium cursor-pointer transition-colors ${
                  feedLayout === 'collage' ? 'bg-white text-[#1A1516] shadow-xs' : 'text-[#6B585B]'
                }`}
              >
                Collage
              </button>
            </div>
          </div>
        </div>

        {posts.length === 0 ? (
          <div className="bg-white border border-[#E6DDD4] rounded-2xl p-12 text-center space-y-4">
            <p className="font-editorial text-3xl text-[#1A1516]">No memories posted yet</p>
            <p className="text-sm text-[#6B585B] max-w-md mx-auto">
              Upload a snapshot, add a caption, react to each other&apos;s posts, and leave comments right here.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditingPost(null);
                  setPostModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1A1516] text-white text-xs font-medium hover:bg-[#9E1B32] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Post First Memory</span>
              </button>
            )}
          </div>
        ) : feedLayout === 'collage' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {posts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setFeedLayout('feed')}
                className="group relative aspect-square bg-[#F2ECE6] rounded-2xl overflow-hidden text-left cursor-pointer"
              >
                {sanitizeSafeImageUrl(post.mediaDataUrl) ? (
                  <img
                    src={sanitizeSafeImageUrl(post.mediaDataUrl)}
                    alt={post.caption || post.authorName}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full p-5 flex items-center justify-center bg-[#2B0810] text-[#FAF7F4]">
                    <p className="font-editorial italic text-xl line-clamp-4 text-center">
                      {post.caption}
                    </p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#1A1516]/80 to-transparent text-white">
                  <p className="text-[11px] font-medium truncate">{post.caption || post.location}</p>
                  <p className="text-[10px] font-mono-tabular text-white/80">
                    {post.authorName} · {formatTabularDate(post.memoryDate)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-8">
            {posts.map((post) => (
              <FeedPostCard
                key={post.id}
                journalId={journalId}
                post={post}
                activeProfile={activeProfile}
                profiles={profiles}
                canEdit={canEdit}
                onToggleReaction={(key) => onToggleReaction(post, key)}
                onAddComment={(text) => onAddComment(post.id, text)}
                onDeleteComment={(commentId) => onDeleteComment(post.id, commentId)}
                onEdit={() => {
                  setEditingPost(post);
                  setPostModalOpen(true);
                }}
                onDelete={() => onDeletePost(post.id)}
              />
            ))}
          </div>
        )}
      </section>

      {postModalOpen && (
        <FeedPostModal
          initialPost={editingPost}
          activeProfile={activeProfile}
          onClose={() => setPostModalOpen(false)}
          onSave={onSavePost}
        />
      )}

      {favModalOpen && (
        <FavThingModal
          initialFav={editingFav}
          activeProfile={activeProfile}
          profiles={profiles}
          nextOrder={favThings.length + 1}
          onClose={() => setFavModalOpen(false)}
          onSave={onSaveFavThing}
        />
      )}
    </div>
  );
}

/* ---------- FEED POST CARD WITH REACTIONS & COMMENTS ---------- */
function FeedPostCard({
  journalId,
  post,
  activeProfile,
  profiles,
  canEdit,
  onToggleReaction,
  onAddComment,
  onDeleteComment,
  onEdit,
  onDelete,
}: {
  journalId: string;
  post: FeedPost;
  activeProfile: PartnerProfile;
  profiles: PartnerProfile[];
  canEdit: boolean;
  onToggleReaction: (key: ReactionKey) => Promise<void>;
  onAddComment: (text: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState('');

  useEffect(() => {
    if (!showComments) return;
    return subscribeToPostComments(journalId, post.id, setComments);
  }, [journalId, post.id, showComments]);

  const authorProfile = profiles.find((p) => p.id === post.profileId);
  const safeAvatarUrl = sanitizeSafeImageUrl(authorProfile?.avatarDataUrl);
  const safeMediaUrl = sanitizeSafeImageUrl(post.mediaDataUrl);

  const handleComment = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    const tempId = `opt_${Date.now()}`;
    const optimisticComment: FeedComment = {
      id: tempId,
      journalId,
      postId: post.id,
      authorId: activeProfile.ownerId,
      profileId: activeProfile.id,
      authorName: activeProfile.displayName,
      text: trimmed,
      createdAt: Date.now(),
    };
    setCommentError('');
    setComments((prev) => [...prev, optimisticComment]);
    setCommentText('');
    setSending(true);
    try {
      await onAddComment(trimmed);
    } catch (err) {
      setComments((prev) => prev.filter((c) => c.id !== tempId));
      setCommentText(trimmed);
      setCommentError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteCommentOptimistic = async (commentId: string) => {
    const previous = comments;
    setCommentError('');
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    try {
      await onDeleteComment(commentId);
    } catch (err) {
      setComments(previous);
      setCommentError(err instanceof Error ? err.message : 'Could not remove comment.');
    }
  };

  return (
    <article className="bg-white border border-[#E6DDD4] rounded-3xl overflow-hidden" data-gsap="reveal">
      {/* Header */}
      <div className="px-5 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-white text-sm font-semibold shrink-0"
            style={{ backgroundColor: authorProfile?.avatarColor || '#9E1B32' }}
          >
            {safeAvatarUrl ? (
              <img
                src={safeAvatarUrl}
                alt={post.authorName}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              post.authorName[0]?.toUpperCase() || '?'
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#1A1516] truncate">{post.authorName}</p>
            <p className="text-[11px] text-[#6B585B] flex items-center gap-1.5 truncate">
              <span className="font-mono-tabular">{formatEditorialDate(post.memoryDate)}</span>
              {post.location && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {post.location}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {canEdit && (
          <div className="flex items-center gap-2 text-[#6B585B] shrink-0">
            <button
              type="button"
              onClick={onEdit}
              aria-label="Edit post"
              className="p-2 rounded-full hover:bg-[#F2ECE6] hover:text-[#1A1516] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void onDelete()}
              aria-label="Delete post"
              className="p-2 rounded-full hover:bg-[#9E1B32]/10 hover:text-[#9E1B32] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Media */}
      {safeMediaUrl && (
        <div className="bg-[#F2ECE6] max-h-[560px] overflow-hidden">
          <img
            src={safeMediaUrl}
            alt={post.caption || post.authorName}
            loading="lazy"
            decoding="async"
            className="w-full max-h-[560px] object-cover"
          />
        </div>
      )}

      {/* Body & Actions */}
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {REACTIONS.map((r) => {
              const list = post.reactions?.[r.key] ?? [];
              const active = list.includes(activeProfile.id);
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => void onToggleReaction(r.key)}
                  aria-label={r.label}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#9E1B32]/10 border-[#9E1B32]/40 text-[#9E1B32] font-semibold'
                      : 'bg-[#FAF7F4] border-[#E6DDD4] text-[#5C4A4E] hover:border-[#9E1B32]/40'
                  }`}
                >
                  <span>{r.emoji}</span>
                  {list.length > 0 && <span className="font-mono-tabular">{list.length}</span>}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowComments((s) => !s)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C4A4E] hover:text-[#9E1B32] cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{showComments ? 'Hide Comments' : 'Comments'}</span>
          </button>
        </div>

        {post.caption && (
          <p className="text-sm text-[#241B1D] leading-relaxed">
            <span className="font-semibold text-[#1A1516] mr-1.5">{post.authorName}</span>
            {post.caption}
          </p>
        )}

        {post.mood && (
          <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#8C7A7E]">
            Mood · {post.mood}
          </p>
        )}

        {showComments && (
          <div className="pt-3 border-t border-[#EFE7E0] space-y-3">
            {commentError && (
              <p className="text-[11px] text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-1.5 rounded-lg">{commentError}</p>
            )}
            {comments.length === 0 ? (
              <p className="text-xs text-[#6B585B]">No comments yet — leave a note below.</p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto" data-lenis-prevent>
                {comments.map((c) => (
                  <div key={c.id} className="flex items-start justify-between gap-2 text-xs">
                    <p className="text-[#241B1D] leading-relaxed">
                      <span className="font-semibold text-[#1A1516] mr-1.5">{c.authorName}</span>
                      {c.text}
                    </p>
                    {canEdit && !c.id.startsWith('opt_') && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCommentOptimistic(c.id)}
                        aria-label="Delete comment"
                        className="text-[#9E8B8F] hover:text-[#9E1B32] shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleComment} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={600}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={`Comment as ${activeProfile.displayName}…`}
                className="flex-1 px-3.5 py-2 text-xs bg-[#FAF7F4] border border-[#D8CDC3] rounded-full"
              />
              <button
                type="submit"
                disabled={sending || !commentText.trim()}
                aria-label="Send comment"
                className="w-9 h-9 rounded-full bg-[#1A1516] text-white flex items-center justify-center hover:bg-[#9E1B32] disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}

/* ---------- FEED POST COMPOSER MODAL ---------- */
function FeedPostModal({
  initialPost,
  activeProfile,
  onClose,
  onSave,
}: {
  initialPost: FeedPost | null;
  activeProfile: PartnerProfile;
  onClose: () => void;
  onSave: (
    data: Omit<FeedPost, 'id' | 'journalId' | 'authorId' | 'reactions' | 'createdAt' | 'updatedAt'>,
    existing?: FeedPost | null,
  ) => Promise<void>;
}) {
  const [caption, setCaption] = useState(initialPost?.caption || '');
  const [location, setLocation] = useState(initialPost?.location || '');
  const [memoryDate, setMemoryDate] = useState(
    initialPost?.memoryDate || new Date().toISOString().slice(0, 10),
  );
  const [mood, setMood] = useState(initialPost?.mood || 'Grateful');
  const [mediaDataUrl, setMediaDataUrl] = useState(initialPost?.mediaDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const compressed = await compressImageFile(file, 1080, 280000);
      setMediaDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !mediaDataUrl) {
      setError('Add a photo or write a caption for this memory.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          profileId: activeProfile.id,
          authorName: activeProfile.displayName,
          caption,
          location,
          memoryDate,
          mood,
          mediaDataUrl,
        },
        initialPost,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save post.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1516]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        data-lenis-prevent
        className="bg-[#FAF7F4] border border-[#E6DDD4] rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#E6DDD4] pb-3">
          <h2 className="font-editorial text-2xl font-semibold text-[#1A1516]">
            {initialPost ? 'Edit Memory' : 'Post a Memory'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-[#D8CDC3] bg-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">{error}</p>}

        <div className="space-y-2">
          {sanitizeSafeImageUrl(mediaDataUrl) && (
            <img
              src={sanitizeSafeImageUrl(mediaDataUrl)}
              alt="Preview"
              loading="lazy"
              decoding="async"
              className="w-full max-h-60 object-cover rounded-2xl"
            />
          )}
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium hover:border-[#9E1B32] cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              <span>{mediaDataUrl ? 'Change Photo' : 'Upload Photo'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleUpload} className="sr-only" />
            </label>
            {mediaDataUrl && (
              <button
                type="button"
                onClick={() => setMediaDataUrl('')}
                className="text-xs text-[#9E1B32] hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <textarea
          rows={3}
          maxLength={2000}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={`Write a caption as ${activeProfile.displayName}…`}
          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8CDC3] rounded-xl"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="date"
            value={memoryDate}
            onChange={(e) => setMemoryDate(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
            required
          />
          <input
            type="text"
            maxLength={80}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
            className="px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
          />
          <input
            type="text"
            maxLength={40}
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            placeholder="Mood"
            className="px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs rounded-full border border-[#D8CDC3] bg-white cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 text-xs font-medium rounded-full bg-[#9E1B32] text-white hover:bg-[#821528] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Posting…' : initialPost ? 'Save Changes' : 'Share to Feed'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ---------- FAVOURITE THING CAROUSEL MODAL ---------- */
function FavThingModal({
  initialFav,
  activeProfile,
  profiles,
  nextOrder,
  onClose,
  onSave,
}: {
  initialFav: FavoriteThing | null;
  activeProfile: PartnerProfile;
  profiles: PartnerProfile[];
  nextOrder: number;
  onClose: () => void;
  onSave: (
    data: Omit<FavoriteThing, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
}) {
  const otherPartner = profiles.find((p) => p.id !== activeProfile.id)?.displayName || 'Each Other';
  const [authorName, setAuthorName] = useState(initialFav?.authorName || activeProfile.displayName);
  const [aboutName, setAboutName] = useState(initialFav?.aboutName || otherPartner);
  const [title, setTitle] = useState(initialFav?.title || '');
  const [note, setNote] = useState(initialFav?.note || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(initialFav?.photoDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const compressed = await compressImageFile(file, 880, 240000);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a short headline.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          authorName,
          aboutName,
          title,
          note,
          photoDataUrl,
          sortOrder: initialFav?.sortOrder ?? nextOrder,
        },
        initialFav?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save card.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1516]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        data-lenis-prevent
        className="bg-[#FAF7F4] border border-[#E6DDD4] rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#E6DDD4] pb-3">
          <h2 className="font-editorial text-2xl font-semibold text-[#1A1516]">
            {initialFav ? 'Edit Favourite Thing' : 'Add Favourite Thing'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-[#D8CDC3] bg-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">{error}</p>}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">From</label>
            <input
              type="text"
              maxLength={50}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">About</label>
            <input
              type="text"
              maxLength={50}
              value={aboutName}
              onChange={(e) => setAboutName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-[#6B585B] mb-1">Title</label>
          <input
            type="text"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. The way you laugh"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
            required
          />
        </div>

        <div>
          <label className="block text-[11px] text-[#6B585B] mb-1">Note</label>
          <textarea
            rows={3}
            maxLength={280}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why you love this…"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          />
        </div>

        <div className="space-y-2">
          {sanitizeSafeImageUrl(photoDataUrl) && (
            <img
              src={sanitizeSafeImageUrl(photoDataUrl)}
              alt="Preview"
              loading="lazy"
              decoding="async"
              className="w-full h-36 object-cover rounded-xl"
            />
          )}
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{photoDataUrl ? 'Change Photo' : 'Add Photo'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleUpload} className="sr-only" />
            </label>
            {photoDataUrl && (
              <button
                type="button"
                onClick={() => setPhotoDataUrl('')}
                className="text-xs text-[#9E1B32] cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs rounded-full border border-[#D8CDC3] bg-white cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-medium rounded-full bg-[#9E1B32] text-white hover:bg-[#821528] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Card'}
          </button>
        </div>
      </form>
    </div>
  );
}
