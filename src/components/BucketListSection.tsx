import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatEditorialDate } from '../lib/dateUtils';
import { compressImageFile } from '../lib/imageUtils';
import { sanitizeSafeImageUrl } from '../lib/security';
import type { BucketItem, PartnerProfile } from '../types/journal';

interface BucketListSectionProps {
  items: BucketItem[];
  activeProfile: PartnerProfile;
  canEdit: boolean;
  onSaveItem: (
    data: Omit<BucketItem, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function BucketListSection({
  items,
  activeProfile,
  canEdit,
  onSaveItem,
  onDeleteItem,
}: BucketListSectionProps) {
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [editing, setEditing] = useState<BucketItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const doneCount = items.filter((i) => i.completed).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  const filtered = items.filter((item) => {
    if (filter === 'todo') return !item.completed;
    if (filter === 'done') return item.completed;
    return true;
  });

  const handleToggle = async (item: BucketItem) => {
    if (!canEdit) return;
    await onSaveItem(
      {
        title: item.title,
        emoji: item.emoji,
        completed: !item.completed,
        completedDate: !item.completed ? item.completedDate || new Date().toISOString().slice(0, 10) : '',
        thoughts: item.thoughts,
        photoDataUrl: item.photoDataUrl,
        addedByName: item.addedByName,
        sortOrder: item.sortOrder,
      },
      item.id,
    );
  };

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E6DDD4] pb-6" data-gsap="hero">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#9E1B32]">
            Shared Bucket List · {doneCount} of {items.length} Done
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#1A1516]">
            Things To Do Together
          </h1>
          <p className="text-sm text-[#6B585B]">
            Dates we&apos;ve ticked off and the adventures still waiting. Open any item to attach photos and capture how it felt.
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
            <span>Add Bucket Item</span>
          </button>
        )}
      </div>

      {/* Progress Bar + Filters */}
      <div className="bg-white border border-[#E6DDD4] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#1A1516]">Progress Together</span>
            <span className="font-mono-tabular font-semibold text-[#9E1B32]">{pct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#F2ECE6] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#9E1B32] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(
            [
              { id: 'all', label: `All (${items.length})` },
              { id: 'done', label: `Done (${doneCount})` },
              { id: 'todo', label: `To Do (${items.length - doneCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#1A1516] text-white'
                  : 'bg-[#FAF7F4] text-[#5C4A4E] hover:text-[#1A1516]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6DDD4] rounded-3xl p-12 text-center space-y-2">
          <p className="font-editorial text-2xl text-[#1A1516]">Nothing in this view yet</p>
          <p className="text-xs text-[#6B585B]">Add a date idea or switch filters above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              data-gsap="reveal"
              className={`bg-white border rounded-2xl overflow-hidden transition-colors flex flex-col ${
                item.completed ? 'border-[#9E1B32]/30' : 'border-[#E6DDD4]'
              }`}
            >
              {sanitizeSafeImageUrl(item.photoDataUrl) && (
                <div className="h-44 bg-[#F2ECE6] overflow-hidden">
                  <img
                    src={sanitizeSafeImageUrl(item.photoDataUrl)}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-4 sm:p-5 flex items-start gap-3.5 flex-1">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => void handleToggle(item)}
                  aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                  className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                    canEdit ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    item.completed
                      ? 'bg-[#9E1B32] border-[#9E1B32] text-white'
                      : 'border-[#C9BCB0] bg-white hover:border-[#9E1B32]'
                  }`}
                >
                  {item.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </button>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`text-sm sm:text-base font-medium leading-snug ${
                        item.completed ? 'text-[#1A1516]' : 'text-[#2C2325]'
                      }`}
                    >
                      {item.emoji && <span className="mr-1.5">{item.emoji}</span>}
                      {item.title}
                    </h3>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setModalOpen(true);
                          }}
                          aria-label="Edit bucket item"
                          className="p-1.5 rounded-lg text-[#6B585B] hover:text-[#1A1516] hover:bg-[#F2ECE6] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteItem(item.id)}
                          aria-label="Delete bucket item"
                          className="p-1.5 rounded-lg text-[#6B585B] hover:text-[#9E1B32] hover:bg-[#9E1B32]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {item.completedDate && (
                    <p className="text-[11px] font-mono-tabular text-[#9E1B32]">
                      Done · {formatEditorialDate(item.completedDate)}
                    </p>
                  )}

                  {item.thoughts && (
                    <p className="text-xs text-[#5C4A4E] leading-relaxed whitespace-pre-line">
                      {item.thoughts}
                    </p>
                  )}

                  {!item.thoughts && !item.photoDataUrl && canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item);
                        setModalOpen(true);
                      }}
                      className="text-[11px] text-[#8C7A7E] hover:text-[#9E1B32] cursor-pointer"
                    >
                      + Add details, thoughts, or a photo
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <BucketItemModal
          initialItem={editing}
          activeProfile={activeProfile}
          nextOrder={items.length + 1}
          onClose={() => setModalOpen(false)}
          onSave={onSaveItem}
        />
      )}
    </section>
  );
}

function BucketItemModal({
  initialItem,
  activeProfile,
  nextOrder,
  onClose,
  onSave,
}: {
  initialItem: BucketItem | null;
  activeProfile: PartnerProfile;
  nextOrder: number;
  onClose: () => void;
  onSave: (
    data: Omit<BucketItem, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
}) {
  const [emoji, setEmoji] = useState(initialItem?.emoji || '✨');
  const [title, setTitle] = useState(initialItem?.title || '');
  const [completed, setCompleted] = useState(initialItem?.completed ?? false);
  const [completedDate, setCompletedDate] = useState(initialItem?.completedDate || '');
  const [thoughts, setThoughts] = useState(initialItem?.thoughts || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(initialItem?.photoDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const compressed = await compressImageFile(file, 960, 240000);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a title.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          emoji,
          title,
          completed,
          completedDate: completed ? completedDate : '',
          thoughts,
          photoDataUrl,
          addedByName: initialItem?.addedByName || activeProfile.displayName,
          sortOrder: initialItem?.sortOrder ?? nextOrder,
        },
        initialItem?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save bucket item.');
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
            {initialItem ? 'Edit Bucket List Memory' : 'New Bucket List Item'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-[#D8CDC3] bg-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">{error}</p>}

        <div className="grid grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Emoji</label>
            <input
              type="text"
              maxLength={8}
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              className="w-full px-3 py-2 text-center text-base bg-white border border-[#D8CDC3] rounded-lg"
            />
          </div>
          <div className="col-span-3">
            <label className="block text-[11px] text-[#6B585B] mb-1">Idea / Date</label>
            <input
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sunset picnic"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-white border border-[#E6DDD4] rounded-xl">
          <label className="flex items-center gap-2 text-xs font-medium text-[#1A1516] cursor-pointer">
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => setCompleted(e.target.checked)}
              className="accent-[#9E1B32] w-4 h-4"
            />
            <span>Checked off together</span>
          </label>
          {completed && (
            <input
              type="date"
              value={completedDate}
              onChange={(e) => setCompletedDate(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#FAF7F4] border border-[#D8CDC3] rounded-lg"
            />
          )}
        </div>

        <div>
          <label className="block text-[11px] text-[#6B585B] mb-1">Details & Our Thoughts</label>
          <textarea
            rows={4}
            maxLength={1500}
            value={thoughts}
            onChange={(e) => setThoughts(e.target.value)}
            placeholder="Write what happened, how it felt, or any fun details from the day…"
            className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg leading-relaxed"
          />
        </div>

        <div className="space-y-2">
          {sanitizeSafeImageUrl(photoDataUrl) && (
            <img
              src={sanitizeSafeImageUrl(photoDataUrl)}
              alt="Preview"
              loading="lazy"
              decoding="async"
              className="w-full max-h-48 object-cover rounded-xl"
            />
          )}
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              <span>{photoDataUrl ? 'Change Photo' : 'Attach Photo'}</span>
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
            {saving ? 'Saving…' : 'Save Item'}
          </button>
        </div>
      </form>
    </div>
  );
}
