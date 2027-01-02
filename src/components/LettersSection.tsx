import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Bookmark, ImagePlus, MailOpen, PenLine, Trash2, X } from 'lucide-react';
import { formatEditorialDate } from '../lib/dateUtils';
import { compressImageFile } from '../lib/imageUtils';
import { sanitizeSafeImageUrl } from '../lib/security';
import type { LoveLetter, PartnerProfile } from '../types/journal';

interface LettersSectionProps {
  coupleName: string;
  letters: LoveLetter[];
  profiles: PartnerProfile[];
  activeProfile: PartnerProfile;
  canEdit: boolean;
  onSaveLetter: (
    data: Omit<LoveLetter, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteLetter: (letterId: string) => Promise<void>;
}

export function LettersSection({
  coupleName,
  letters,
  profiles,
  activeProfile,
  canEdit,
  onSaveLetter,
  onDeleteLetter,
}: LettersSectionProps) {
  const [openLetter, setOpenLetter] = useState<LoveLetter | null>(null);
  const [editing, setEditing] = useState<LoveLetter | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const handleTogglePin = async (letter: LoveLetter) => {
    await onSaveLetter(
      {
        fromName: letter.fromName,
        toName: letter.toName,
        title: letter.title,
        body: letter.body,
        occasion: letter.occasion,
        writtenDate: letter.writtenDate,
        mediaDataUrl: letter.mediaDataUrl || '',
        isPinned: !letter.isPinned,
      },
      letter.id,
    );
  };

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E6DDD4] pb-6" data-gsap="hero">
        <div>
          <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#9E1B32]">
            Correspondence · {coupleName}
          </p>
          <h1 className="mt-1 font-editorial text-4xl sm:text-5xl font-semibold text-[#1A1516]">
            Love Letters
          </h1>
          <p className="mt-2 text-sm text-[#6B585B] max-w-xl">
            Letters from one partner to the other, or from Us to Us — with room for a photo keepsake inside each envelope.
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
            <PenLine className="w-4 h-4" />
            <span>Write a Letter</span>
          </button>
        )}
      </div>

      {letters.length === 0 ? (
        <div className="bg-white border border-[#E6DDD4] rounded-3xl p-12 text-center space-y-3">
          <p className="font-editorial text-3xl text-[#1A1516]">No letters written yet</p>
          <p className="text-sm text-[#6B585B]">Seal your first letter — to each other, or from Us to Us.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {letters.map((letter) => (
            <article
              key={letter.id}
              data-gsap="reveal"
              className="bg-white border border-[#E6DDD4] rounded-3xl overflow-hidden flex flex-col justify-between"
            >
              {sanitizeSafeImageUrl(letter.mediaDataUrl) && (
                <div className="h-44 bg-[#F2ECE6] overflow-hidden">
                  <img
                    src={sanitizeSafeImageUrl(letter.mediaDataUrl)}
                    alt={letter.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-7 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B585B]">
                    <span>
                      From {letter.fromName} to {letter.toName}
                      {letter.occasion ? ` · ${letter.occasion}` : ''}
                    </span>
                    <span className="font-mono-tabular shrink-0">
                      {formatEditorialDate(letter.writtenDate)}
                    </span>
                  </div>

                  <h2 className="font-editorial text-2xl md:text-3xl font-semibold text-[#1A1516] text-balance">
                    {letter.title}
                  </h2>

                  <p className="text-sm text-[#4D3F42] leading-relaxed line-clamp-4 whitespace-pre-line">
                    {letter.body}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#EFE7E0] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setOpenLetter(letter)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E1B32] hover:text-[#1A1516] cursor-pointer"
                  >
                    <MailOpen className="w-3.5 h-3.5" />
                    <span>Open Letter</span>
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-4 text-xs text-[#6B585B]">
                      <button
                        type="button"
                        onClick={() => void handleTogglePin(letter)}
                        className={`inline-flex items-center gap-1 hover:text-[#9E1B32] cursor-pointer ${
                          letter.isPinned ? 'text-[#9E1B32] font-medium' : ''
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>{letter.isPinned ? 'Pinned' : 'Pin'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(letter);
                          setModalOpen(true);
                        }}
                        className="hover:text-[#1A1516] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteLetter(letter.id)}
                        className="inline-flex items-center gap-1 hover:text-[#9E1B32] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Full Reader Modal */}
      {openLetter && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1516]/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            data-lenis-prevent
            className="bg-[#FAF7F4] border border-[#E6DDD4] rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-7 md:p-12 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E6DDD4] pb-5">
              <div>
                <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#9E1B32]">
                  {openLetter.occasion || 'Personal Letter'} · {formatEditorialDate(openLetter.writtenDate)}
                </p>
                <h3 className="mt-2 font-editorial text-3xl md:text-4xl font-semibold text-[#1A1516]">
                  {openLetter.title}
                </h3>
                <p className="mt-1 text-xs text-[#6B585B]">
                  From {openLetter.fromName} to {openLetter.toName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenLetter(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-full border border-[#D8CDC3] bg-white text-[#1A1516] hover:border-[#9E1B32] cursor-pointer"
              >
                Close
              </button>
            </div>

            {sanitizeSafeImageUrl(openLetter.mediaDataUrl) && (
              <img
                src={sanitizeSafeImageUrl(openLetter.mediaDataUrl)}
                alt={openLetter.title}
                loading="lazy"
                decoding="async"
                className="w-full max-h-80 object-cover rounded-2xl"
              />
            )}

            <div className="space-y-4 font-editorial text-xl md:text-[22px] leading-[1.7] text-[#261D20] whitespace-pre-line">
              {openLetter.body}
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <LetterComposerModal
          initialLetter={editing}
          profiles={profiles}
          activeProfile={activeProfile}
          onClose={() => setModalOpen(false)}
          onSave={onSaveLetter}
        />
      )}
    </section>
  );
}

function LetterComposerModal({
  initialLetter,
  profiles,
  activeProfile,
  onClose,
  onSave,
}: {
  initialLetter: LoveLetter | null;
  profiles: PartnerProfile[];
  activeProfile: PartnerProfile;
  onClose: () => void;
  onSave: (
    data: Omit<LoveLetter, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
}) {
  const otherPartner = profiles.find((p) => p.id !== activeProfile.id)?.displayName || 'Us';
  const nameOptions = [...profiles.map((p) => p.displayName), 'Us'];

  const [fromName, setFromName] = useState(initialLetter?.fromName || activeProfile.displayName);
  const [toName, setToName] = useState(initialLetter?.toName || otherPartner);
  const [title, setTitle] = useState(initialLetter?.title || '');
  const [occasion, setOccasion] = useState(initialLetter?.occasion || '');
  const [writtenDate, setWrittenDate] = useState(
    initialLetter?.writtenDate || new Date().toISOString().slice(0, 10),
  );
  const [body, setBody] = useState(initialLetter?.body || '');
  const [mediaDataUrl, setMediaDataUrl] = useState(initialLetter?.mediaDataUrl || '');
  const [isPinned, setIsPinned] = useState(initialLetter?.isPinned ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const compressed = await compressImageFile(file, 960, 240000);
      setMediaDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError('Please enter a title and letter body.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        { fromName, toName, title, body, occasion, writtenDate, mediaDataUrl, isPinned },
        initialLetter?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save letter.');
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
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1A1516]">
            {initialLetter ? 'Edit Love Letter' : 'Write a Love Letter'}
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
              list="letter-senders"
              maxLength={50}
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">To</label>
            <input
              list="letter-senders"
              maxLength={50}
              value={toName}
              onChange={(e) => setToName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
          <datalist id="letter-senders">
            {nameOptions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>

        <button
          type="button"
          onClick={() => {
            setFromName('Us');
            setToName('Us');
          }}
          className="text-xs font-medium text-[#9E1B32] hover:underline cursor-pointer"
        >
          Set as &ldquo;From Us to Us&rdquo;
        </button>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Date Written</label>
            <input
              type="date"
              value={writtenDate}
              onChange={(e) => setWrittenDate(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Occasion (Optional)</label>
            <input
              type="text"
              maxLength={80}
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              placeholder="e.g. Monthly 14th"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
            />
          </div>
        </div>

        <input
          type="text"
          maxLength={140}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Letter title"
          className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          required
        />

        <textarea
          rows={7}
          maxLength={8000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write your letter here…"
          className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg leading-relaxed"
          required
        />

        <div className="space-y-2">
          {sanitizeSafeImageUrl(mediaDataUrl) && (
            <img
              src={sanitizeSafeImageUrl(mediaDataUrl)}
              alt="Letter keepsake"
              loading="lazy"
              decoding="async"
              className="w-full max-h-44 object-cover rounded-xl"
            />
          )}
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              <span>{mediaDataUrl ? 'Change Photo' : 'Attach Photo / Media'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleUpload} className="sr-only" />
            </label>
            {mediaDataUrl && (
              <button type="button" onClick={() => setMediaDataUrl('')} className="text-xs text-[#9E1B32] cursor-pointer">
                Remove
              </button>
            )}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#5C4A4E] cursor-pointer">
          <input
            type="checkbox"
            checked={isPinned}
            onChange={(e) => setIsPinned(e.target.checked)}
            className="accent-[#9E1B32]"
          />
          <span>Pin this letter to the top</span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs rounded-full border border-[#D8CDC3] bg-white cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 text-xs font-medium rounded-full bg-[#9E1B32] text-white hover:bg-[#821528] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Letter'}
          </button>
        </div>
      </form>
    </div>
  );
}
