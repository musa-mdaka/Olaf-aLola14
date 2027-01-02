import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Heart, ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatEditorialDate } from '../lib/dateUtils';
import { compressImageFile } from '../lib/imageUtils';
import { sanitizeSafeImageUrl } from '../lib/security';
import type { AlbumPhoto, AlbumSubject, PartnerProfile } from '../types/journal';

type AlbumFilter = 'all' | 'favorites' | AlbumSubject;

interface AlbumSectionProps {
  photos: AlbumPhoto[];
  profiles: PartnerProfile[];
  activeProfile: PartnerProfile;
  canEdit: boolean;
  onSavePhoto: (
    data: Omit<AlbumPhoto, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
  onDeletePhoto: (photoId: string) => Promise<void>;
}

export function AlbumSection({
  photos,
  profiles,
  activeProfile,
  canEdit,
  onSavePhoto,
  onDeletePhoto,
}: AlbumSectionProps) {
  const [filter, setFilter] = useState<AlbumFilter>('all');
  const [lightbox, setLightbox] = useState<AlbumPhoto | null>(null);
  const [editing, setEditing] = useState<AlbumPhoto | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const p1Name = profiles[0]?.displayName || 'Partner 1';
  const p2Name = profiles[1]?.displayName || 'Partner 2';

  const filtered = photos.filter((p) => {
    if (filter === 'all') return true;
    if (filter === 'favorites') return p.isFavorite;
    return p.subject === filter;
  });

  const subjectLabel = (subject: AlbumSubject) =>
    subject === 'partner1' ? p1Name : subject === 'partner2' ? p2Name : 'Together';

  const handleToggleFavorite = async (photo: AlbumPhoto) => {
    await onSavePhoto(
      {
        uploadedByName: photo.uploadedByName,
        subject: photo.subject,
        title: photo.title,
        caption: photo.caption,
        takenDate: photo.takenDate,
        photoDataUrl: photo.photoDataUrl,
        isFavorite: !photo.isFavorite,
      },
      photo.id,
    );
  };

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 pt-8 md:pt-12 pb-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E6DDD4] pb-6" data-gsap="hero">
        <div>
          <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#9E1B32]">
            Digital Photo Album
          </p>
          <h1 className="mt-1 font-editorial text-4xl sm:text-5xl font-semibold text-[#1A1516]">
            Our Favourite Pictures
          </h1>
          <p className="mt-2 text-sm text-[#6B585B] max-w-xl">
            Every portrait of each other, every candid frame, and the snapshots we never want to lose in a camera roll.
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
            <span>Add Photo</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All (${photos.length})` },
            { id: 'together', label: 'Together' },
            { id: 'partner1', label: p1Name },
            { id: 'partner2', label: p2Name },
            { id: 'favorites', label: 'Favourites' },
          ] as Array<{ id: AlbumFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              filter === tab.id
                ? 'bg-[#1A1516] text-[#FAF7F4]'
                : 'bg-white border border-[#E6DDD4] text-[#5C4A4E] hover:border-[#9E1B32]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6DDD4] rounded-3xl p-12 text-center space-y-3">
          <p className="font-editorial text-3xl text-[#1A1516]">No photos here yet</p>
          <p className="text-sm text-[#6B585B]">Upload your favorite pictures of each other to fill this album.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((photo) => (
            <article
              key={photo.id}
              data-gsap="reveal"
              className="group bg-white border border-[#E6DDD4] rounded-2xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setLightbox(photo)}
                className="relative aspect-[4/5] bg-[#F2ECE6] overflow-hidden cursor-pointer text-left"
              >
                {sanitizeSafeImageUrl(photo.photoDataUrl) ? (
                  <img
                    src={sanitizeSafeImageUrl(photo.photoDataUrl)}
                    alt={photo.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#6B585B] text-xs">
                    No image
                  </div>
                )}
                {photo.isFavorite && (
                  <span className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#FAF7F4]/90 flex items-center justify-center shadow-xs">
                    <Heart className="w-4 h-4 fill-[#9E1B32] text-[#9E1B32]" />
                  </span>
                )}
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9E1B32]">
                    {subjectLabel(photo.subject)} · {formatEditorialDate(photo.takenDate)}
                  </p>
                  <h3 className="mt-0.5 font-editorial text-xl font-semibold text-[#1A1516]">
                    {photo.title}
                  </h3>
                  {photo.caption && (
                    <p className="mt-1 text-xs text-[#5C4A4E] line-clamp-2">{photo.caption}</p>
                  )}
                </div>

                {canEdit && (
                  <div className="flex items-center justify-between pt-2 border-t border-[#F0E8E0] text-xs text-[#6B585B]">
                    <button
                      type="button"
                      onClick={() => void handleToggleFavorite(photo)}
                      className={`inline-flex items-center gap-1 cursor-pointer ${
                        photo.isFavorite ? 'text-[#9E1B32] font-medium' : 'hover:text-[#9E1B32]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${photo.isFavorite ? 'fill-[#9E1B32]' : ''}`} />
                      <span>{photo.isFavorite ? 'Favourite' : 'Star'}</span>
                    </button>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(photo);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 hover:text-[#1A1516] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeletePhoto(photo.id)}
                        className="inline-flex items-center gap-1 hover:text-[#9E1B32] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1516]/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <div
            data-lenis-prevent
            className="max-w-3xl w-full bg-[#FAF7F4] rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-[#1A1516] flex items-center justify-center max-h-[70vh]">
              <img
                src={sanitizeSafeImageUrl(lightbox.photoDataUrl)}
                alt={lightbox.title}
                loading="lazy"
                decoding="async"
                className="max-h-[70vh] w-auto object-contain"
              />
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close lightbox"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#FAF7F4]/90 text-[#1A1516] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-1">
              <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9E1B32]">
                {subjectLabel(lightbox.subject)} · {formatEditorialDate(lightbox.takenDate)} · Uploaded by {lightbox.uploadedByName}
              </p>
              <h3 className="font-editorial text-2xl font-semibold text-[#1A1516]">{lightbox.title}</h3>
              {lightbox.caption && <p className="text-sm text-[#5C4A4E]">{lightbox.caption}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Editor Modal */}
      {modalOpen && (
        <AlbumPhotoModal
          initialPhoto={editing}
          p1Name={p1Name}
          p2Name={p2Name}
          activeProfile={activeProfile}
          onClose={() => setModalOpen(false)}
          onSave={onSavePhoto}
        />
      )}
    </section>
  );
}

function AlbumPhotoModal({
  initialPhoto,
  p1Name,
  p2Name,
  activeProfile,
  onClose,
  onSave,
}: {
  initialPhoto: AlbumPhoto | null;
  p1Name: string;
  p2Name: string;
  activeProfile: PartnerProfile;
  onClose: () => void;
  onSave: (
    data: Omit<AlbumPhoto, 'id' | 'journalId' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialPhoto?.title || '');
  const [caption, setCaption] = useState(initialPhoto?.caption || '');
  const [subject, setSubject] = useState<AlbumSubject>(initialPhoto?.subject || 'together');
  const [takenDate, setTakenDate] = useState(initialPhoto?.takenDate || new Date().toISOString().slice(0, 10));
  const [isFavorite, setIsFavorite] = useState(initialPhoto?.isFavorite ?? false);
  const [photoDataUrl, setPhotoDataUrl] = useState(initialPhoto?.photoDataUrl || '');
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
    if (!title.trim() || !photoDataUrl) {
      setError('Please upload a photo and add a title.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          uploadedByName: activeProfile.displayName,
          subject,
          title,
          caption,
          takenDate,
          photoDataUrl,
          isFavorite,
        },
        initialPhoto?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save photo.');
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
            {initialPhoto ? 'Edit Album Photo' : 'Add to Digital Album'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-[#D8CDC3] bg-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">{error}</p>}

        {sanitizeSafeImageUrl(photoDataUrl) && (
          <img
            src={sanitizeSafeImageUrl(photoDataUrl)}
            alt="Preview"
            loading="lazy"
            decoding="async"
            className="w-full max-h-56 object-cover rounded-2xl"
          />
        )}

        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium hover:border-[#9E1B32] cursor-pointer">
          <ImagePlus className="w-4 h-4" />
          <span>{photoDataUrl ? 'Change Photo' : 'Choose Photo'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleUpload} className="sr-only" />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Who is in this photo?</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value as AlbumSubject)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
            >
              <option value="together">Together</option>
              <option value="partner1">{p1Name}</option>
              <option value="partner2">{p2Name}</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Date Taken</label>
            <input
              type="date"
              value={takenDate}
              onChange={(e) => setTakenDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
        </div>

        <input
          type="text"
          maxLength={100}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (e.g. Golden Hour)"
          className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          required
        />

        <textarea
          rows={2}
          maxLength={280}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Short caption or memory…"
          className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
        />

        <label className="flex items-center gap-2 text-xs text-[#5C4A4E] cursor-pointer">
          <input
            type="checkbox"
            checked={isFavorite}
            onChange={(e) => setIsFavorite(e.target.checked)}
            className="accent-[#9E1B32]"
          />
          <span>Mark as a favourite picture</span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs rounded-full border border-[#D8CDC3] bg-white cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-medium rounded-full bg-[#9E1B32] text-white hover:bg-[#821528] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Photo'}
          </button>
        </div>
      </form>
    </div>
  );
}
