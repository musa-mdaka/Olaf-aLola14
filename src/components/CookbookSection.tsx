import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ImagePlus,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { formatEditorialDate } from '../lib/dateUtils';
import { compressImageFile } from '../lib/imageUtils';
import { subscribeToDishComments } from '../lib/journalService';
import { sanitizeSafeImageUrl } from '../lib/security';
import type { CookbookDish, DishComment, DishStatus, PartnerProfile } from '../types/journal';

interface CookbookSectionProps {
  journalId: string;
  dishes: CookbookDish[];
  profiles: PartnerProfile[];
  activeProfile: PartnerProfile;
  canEdit: boolean;
  onSaveDish: (
    data: Omit<CookbookDish, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteDish: (dishId: string) => Promise<void>;
  onAddComment: (dishId: string, text: string) => Promise<void>;
  onDeleteComment: (dishId: string, commentId: string) => Promise<void>;
}

export function CookbookSection({
  journalId,
  dishes,
  profiles,
  activeProfile,
  canEdit,
  onSaveDish,
  onDeleteDish,
  onAddComment,
  onDeleteComment,
}: CookbookSectionProps) {
  const [filter, setFilter] = useState<'all' | DishStatus>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CookbookDish | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const p1Name = profiles[0]?.displayName || 'Olaf';
  const p2Name = profiles[1]?.displayName || 'Lola';

  const filtered = dishes.filter((dish) => {
    if (filter !== 'all' && dish.status !== filter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      dish.title.toLowerCase().includes(q) ||
      dish.ingredients.some((i) => i.toLowerCase().includes(q))
    );
  });

  const handleRate = async (dish: CookbookDish, slot: 1 | 2, score: number) => {
    await onSaveDish(
      {
        title: dish.title,
        ingredients: dish.ingredients,
        instructions: dish.instructions,
        dateCooked: dish.dateCooked,
        photoDataUrl: dish.photoDataUrl,
        partner1Rating: slot === 1 ? score : dish.partner1Rating,
        partner2Rating: slot === 2 ? score : dish.partner2Rating,
        status: dish.status,
        notes: dish.notes,
      },
      dish.id,
    );
  };

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E6DDD4] pb-6" data-gsap="hero">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#9E1B32]">
            Exclusive Cookbook · {dishes.length} {dishes.length === 1 ? 'Dish' : 'Dishes'}
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#1A1516]">
            The Big Back Book
          </h1>
          <p className="text-sm text-[#6B585B]">
            Every meal we cook together, our ingredients, optional instructions, individual star ratings, and honest kitchen reviews.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#1A1516] text-white text-xs font-medium hover:bg-[#9E1B32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Dish</span>
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${dishes.length})` },
              { id: 'cooked', label: 'Cooked' },
              { id: 'wishlist', label: 'To Try' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                filter === t.id
                  ? 'bg-[#1A1516] text-white'
                  : 'bg-white border border-[#E6DDD4] text-[#5C4A4E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#8C7A7E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dish or ingredient…"
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-[#E6DDD4] rounded-full"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6DDD4] rounded-3xl p-12 text-center space-y-3">
          <UtensilsCrossed className="w-8 h-8 text-[#9E1B32] mx-auto" />
          <p className="font-editorial text-3xl text-[#1A1516]">No dishes match</p>
          <p className="text-sm text-[#6B585B]">Add your next kitchen creation to The Big Back Book.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((dish, idx) => (
            <DishCard
              key={dish.id}
              journalId={journalId}
              dish={dish}
              index={idx + 1}
              p1Name={p1Name}
              p2Name={p2Name}
              activeProfile={activeProfile}
              canEdit={canEdit}
              onRate={(slot, score) => handleRate(dish, slot, score)}
              onEdit={() => {
                setEditing(dish);
                setModalOpen(true);
              }}
              onDelete={() => onDeleteDish(dish.id)}
              onAddComment={(text) => onAddComment(dish.id, text)}
              onDeleteComment={(commentId) => onDeleteComment(dish.id, commentId)}
            />
          ))}
        </div>
      )}

      {modalOpen && (
        <DishEditorModal
          initialDish={editing}
          p1Name={p1Name}
          p2Name={p2Name}
          onClose={() => setModalOpen(false)}
          onSave={onSaveDish}
        />
      )}
    </section>
  );
}

function DishCard({
  journalId,
  dish,
  index,
  p1Name,
  p2Name,
  activeProfile,
  canEdit,
  onRate,
  onEdit,
  onDelete,
  onAddComment,
  onDeleteComment,
}: {
  journalId: string;
  dish: CookbookDish;
  index: number;
  p1Name: string;
  p2Name: string;
  activeProfile: PartnerProfile;
  canEdit: boolean;
  onRate: (slot: 1 | 2, score: number) => Promise<void>;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onAddComment: (text: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}) {
  const [showComments, setShowComments] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [comments, setComments] = useState<DishComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState('');

  useEffect(() => {
    if (!showComments) return;
    return subscribeToDishComments(journalId, dish.id, setComments);
  }, [journalId, dish.id, showComments]);

  const ratings = [dish.partner1Rating, dish.partner2Rating].filter((n) => n > 0);
  const avg = ratings.length > 0 ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : null;
  const safeDishPhoto = sanitizeSafeImageUrl(dish.photoDataUrl);

  const handleComment = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    const tempId = `opt_${Date.now()}`;
    const optimisticComment: DishComment = {
      id: tempId,
      journalId,
      dishId: dish.id,
      authorId: activeProfile.ownerId,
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
    <article className="bg-white border border-[#E6DDD4] rounded-3xl overflow-hidden flex flex-col" data-gsap="reveal">
      {safeDishPhoto ? (
        <div className="aspect-[16/10] bg-[#F2ECE6] overflow-hidden">
          <img
            src={safeDishPhoto}
            alt={dish.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div className="h-36 bg-[#2B0810] text-[#FAF7F4] p-6 flex flex-col justify-between">
          <p className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#DFC8CC]">
            BBB · No. {String(index).padStart(2, '0')}
          </p>
          <p className="font-editorial italic text-2xl sm:text-3xl">{dish.title}</p>
        </div>
      )}

      <div className="p-6 flex-1 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9E1B32]">
              {dish.status === 'cooked' ? 'Cooked' : 'On Our Menu'}
              {dish.dateCooked ? ` · ${formatEditorialDate(dish.dateCooked)}` : ''}
            </p>
            <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#1A1516] leading-tight">
              {dish.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {avg && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-sm font-semibold text-[#1A1516]">
                <Star className="w-4 h-4 fill-[#9E1B32] text-[#9E1B32]" />
                {avg}
              </span>
            )}
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={onEdit}
                  aria-label="Edit dish"
                  className="p-2 rounded-full text-[#6B585B] hover:bg-[#F2ECE6] hover:text-[#1A1516] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void onDelete()}
                  aria-label="Delete dish"
                  className="p-2 rounded-full text-[#6B585B] hover:bg-[#9E1B32]/10 hover:text-[#9E1B32] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Ingredients */}
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#6B585B]">
            Ingredients ({dish.ingredients.length})
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#2C2325]">
            {dish.ingredients.map((ing, i) => (
              <li key={`${dish.id}-ing-${i}`} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9E1B32]/60 shrink-0" />
                <span>{ing}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Optional Instructions */}
        {dish.instructions && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowInstructions((s) => !s)}
              className="text-xs font-medium text-[#9E1B32] hover:underline cursor-pointer"
            >
              {showInstructions ? 'Hide Instructions' : 'View Cooking Instructions'}
            </button>
            {showInstructions && (
              <p className="text-xs text-[#4D3F42] leading-relaxed whitespace-pre-line bg-[#FAF7F4] p-4 rounded-xl border border-[#EFE7E0]">
                {dish.instructions}
              </p>
            )}
          </div>
        )}

        {dish.notes && (
          <p className="text-xs italic text-[#5C4A4E] border-l-2 border-[#9E1B32]/40 pl-3">
            {dish.notes}
          </p>
        )}

        {/* Dual Partner Star Ratings */}
        <div className="p-4 rounded-2xl bg-[#FAF7F4] border border-[#EFE7E0] grid grid-cols-2 gap-4">
          <StarRow
            label={p1Name}
            value={dish.partner1Rating}
            disabled={!canEdit}
            onChange={(score) => void onRate(1, score)}
          />
          <StarRow
            label={p2Name}
            value={dish.partner2Rating}
            disabled={!canEdit}
            onChange={(score) => void onRate(2, score)}
          />
        </div>

        {/* Comments Toggle & Thread */}
        <div className="pt-2 border-t border-[#EFE7E0] space-y-3">
          <button
            type="button"
            onClick={() => setShowComments((s) => !s)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C4A4E] hover:text-[#9E1B32] cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{showComments ? 'Hide Taste Notes' : 'Taste Notes & Comments'}</span>
          </button>

          {showComments && (
            <div className="space-y-3">
              {commentError && (
                <p className="text-[11px] text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-1.5 rounded-lg">{commentError}</p>
              )}
              {comments.length === 0 ? (
                <p className="text-xs text-[#6B585B]">No comments yet — rate or drop your verdict below.</p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto" data-lenis-prevent>
                  {comments.map((c) => (
                    <div key={c.id} className="flex items-start justify-between gap-2 text-xs">
                      <p className="text-[#241B1D]">
                        <span className="font-semibold text-[#1A1516] mr-1.5">{c.authorName}</span>
                        {c.text}
                      </p>
                      {canEdit && !c.id.startsWith('opt_') && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCommentOptimistic(c.id)}
                          aria-label="Delete comment"
                          className="text-[#8C7A7E] hover:text-[#9E1B32] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleComment} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={600}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={`Leave a note as ${activeProfile.displayName}…`}
                  className="flex-1 px-3.5 py-2 text-xs bg-white border border-[#D8CDC3] rounded-full"
                />
                <button
                  type="submit"
                  disabled={sending || !commentText.trim()}
                  aria-label="Post note"
                  className="w-9 h-9 rounded-full bg-[#1A1516] text-white flex items-center justify-center hover:bg-[#9E1B32] disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function StarRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (score: number) => void;
}) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-medium text-[#5C4A4E] truncate">{label}&apos;s Rating</p>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange(n === value ? 0 : n)}
            aria-label={`${label} rate ${n} stars`}
            className={disabled ? 'cursor-default' : 'cursor-pointer p-0.5'}
          >
            <Star
              className={`w-4 h-4 transition-colors ${
                n <= value ? 'fill-[#9E1B32] text-[#9E1B32]' : 'text-[#C9BCB0]'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

function DishEditorModal({
  initialDish,
  p1Name,
  p2Name,
  onClose,
  onSave,
}: {
  initialDish: CookbookDish | null;
  p1Name: string;
  p2Name: string;
  onClose: () => void;
  onSave: (
    data: Omit<CookbookDish, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialDish?.title || '');
  const [ingredientsText, setIngredientsText] = useState((initialDish?.ingredients || []).join('\n'));
  const [instructions, setInstructions] = useState(initialDish?.instructions || '');
  const [dateCooked, setDateCooked] = useState(initialDish?.dateCooked || '');
  const [status, setStatus] = useState<DishStatus>(initialDish?.status || 'cooked');
  const [partner1Rating, setPartner1Rating] = useState(initialDish?.partner1Rating ?? 0);
  const [partner2Rating, setPartner2Rating] = useState(initialDish?.partner2Rating ?? 0);
  const [notes, setNotes] = useState(initialDish?.notes || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(initialDish?.photoDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const compressed = await compressImageFile(file, 1080, 280000);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a dish name.');
      return;
    }
    const ingredients = ingredientsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          title,
          ingredients,
          instructions,
          dateCooked,
          photoDataUrl,
          partner1Rating,
          partner2Rating,
          status,
          notes,
        },
        initialDish?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save dish.');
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
        className="bg-[#FAF7F4] border border-[#E6DDD4] rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#E6DDD4] pb-3">
          <h2 className="font-editorial text-2xl font-semibold text-[#1A1516]">
            {initialDish ? 'Edit Dish' : 'Add to The Big Back Book'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-[#D8CDC3] bg-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">{error}</p>}

        {sanitizeSafeImageUrl(photoDataUrl) && (
          <img
            src={sanitizeSafeImageUrl(photoDataUrl)}
            alt="Dish preview"
            loading="lazy"
            decoding="async"
            className="w-full max-h-48 object-cover rounded-2xl"
          />
        )}

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium cursor-pointer">
            <ImagePlus className="w-4 h-4" />
            <span>{photoDataUrl ? 'Change Dish Photo' : 'Upload Dish Photo'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleUpload} className="sr-only" />
          </label>
          {photoDataUrl && (
            <button type="button" onClick={() => setPhotoDataUrl('')} className="text-xs text-[#9E1B32] cursor-pointer">
              Remove
            </button>
          )}
        </div>

        <input
          type="text"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Dish name"
          className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          required
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as DishStatus)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
            >
              <option value="cooked">Cooked</option>
              <option value="wishlist">Want to Try</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Date Cooked (Optional)</label>
            <input
              type="date"
              value={dateCooked}
              onChange={(e) => setDateCooked(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-[#6B585B] mb-1">Ingredients (one per line)</label>
          <textarea
            rows={5}
            value={ingredientsText}
            onChange={(e) => setIngredientsText(e.target.value)}
            placeholder={'Pork rashers\nGreen beans\nPotatoes\n...'}
            className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg leading-relaxed"
          />
        </div>

        <div>
          <label className="block text-[11px] text-[#6B585B] mb-1">Instructions (Optional)</label>
          <textarea
            rows={3}
            maxLength={4000}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Steps, timing, or secret tips…"
            className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 p-3.5 bg-white border border-[#E6DDD4] rounded-xl">
          <StarRow label={p1Name} value={partner1Rating} disabled={false} onChange={setPartner1Rating} />
          <StarRow label={p2Name} value={partner2Rating} disabled={false} onChange={setPartner2Rating} />
        </div>

        <div>
          <label className="block text-[11px] text-[#6B585B] mb-1">Quick Note / Review</label>
          <input
            type="text"
            maxLength={800}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Would we cook this again?"
            className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
          />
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
            {saving ? 'Saving…' : 'Save Dish'}
          </button>
        </div>
      </form>
    </div>
  );
}
