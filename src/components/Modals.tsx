import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Copy, ImagePlus, Users, X } from 'lucide-react';
import { compressImageFile } from '../lib/imageUtils';
import type { Journal, JournalMember, TriptychFrame } from '../types/journal';
import { EditorialPlate } from './EditorialPlate';

export function FrameEditorModal({
  frame,
  onClose,
  onSave,
}: {
  frame: TriptychFrame;
  onClose: () => void;
  onSave: (updated: TriptychFrame) => Promise<void>;
}) {
  const [title, setTitle] = useState(frame.title);
  const [caption, setCaption] = useState(frame.caption);
  const [dateLabel, setDateLabel] = useState(frame.dateLabel);
  const [photoDataUrl, setPhotoDataUrl] = useState(frame.photoDataUrl);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setErrorMsg('');
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process photo.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...frame,
        title,
        caption,
        dateLabel,
        photoDataUrl,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update frame.');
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
        className="bg-[#FAF7F4] border border-[#E6DDD4] rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#E6DDD4] pb-4">
          <h2 className="font-editorial text-2xl font-semibold text-[#1A1516]">
            Customize Keepsake Frame
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg border border-[#D8CDC3] bg-white text-[#1A1516] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">
            {errorMsg}
          </p>
        )}

        <div className="space-y-3">
          <EditorialPlate
            photoDataUrl={photoDataUrl}
            title={title}
            dateLabel={dateLabel}
            aspectClass="aspect-[4/3]"
          />
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D8CDC3] bg-white text-xs font-medium hover:border-[#9E1B32] cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{photoDataUrl ? 'Choose Another Photo' : 'Upload Photo'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handlePhotoUpload}
              className="sr-only"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-[#6B585B] mb-1">Title</label>
            <input
              type="text"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B585B] mb-1">Label</label>
            <input
              type="text"
              maxLength={50}
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6B585B] mb-1">Caption</label>
          <input
            type="text"
            maxLength={200}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs rounded-full border border-[#D8CDC3] bg-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-medium rounded-full bg-[#9E1B32] text-white hover:bg-[#821528] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Frame'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function SpaceSettingsModal({
  journal,
  isOwner,
  members,
  currentUserId,
  userEmail,
  onClose,
  onUpdateMeta,
  onGenerateInvite,
  onSwitchPartner,
  onSignOut,
}: {
  journal: Journal;
  isOwner: boolean;
  members: JournalMember[];
  currentUserId: string;
  userEmail?: string | null;
  onClose: () => void;
  onUpdateMeta: (meta: Pick<Journal, 'coupleName' | 'issueTitle' | 'tagline' | 'startDate'>) => Promise<void>;
  onGenerateInvite: () => Promise<string>;
  onSwitchPartner: () => void;
  onSignOut: () => Promise<void>;
}) {
  const [coupleName, setCoupleName] = useState(journal.coupleName);
  const [issueTitle, setIssueTitle] = useState(journal.issueTitle);
  const [tagline, setTagline] = useState(journal.tagline);
  const [startDate, setStartDate] = useState(journal.startDate);
  const [generatedCode, setGeneratedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedCircleId, setCopiedCircleId] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      await onUpdateMeta({ coupleName, issueTitle, tagline, startDate });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const code = await onGenerateInvite();
      setGeneratedCode(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate invite.');
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    if (!generatedCode) return;
    await navigator.clipboard.writeText(generatedCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const copyCircleId = async () => {
    await navigator.clipboard.writeText(journal.id);
    setCopiedCircleId(true);
    window.setTimeout(() => setCopiedCircleId(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1516]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        data-lenis-prevent
        className="bg-[#FAF7F4] border border-[#E6DDD4] rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 space-y-6"
      >
        <div className="flex items-center justify-between border-b border-[#E6DDD4] pb-4">
          <div>
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#9E1B32]">
              Couple Space Settings
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1A1516]">
              {journal.coupleName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg border border-[#D8CDC3] bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <p className="text-xs text-[#9E1B32] bg-[#9E1B32]/10 px-3 py-2 rounded-lg">{errorMsg}</p>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#6B585B] mb-1">Couple Name</label>
              <input
                type="text"
                maxLength={80}
                value={coupleName}
                onChange={(e) => setCoupleName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B585B] mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Home Headline</label>
            <input
              type="text"
              maxLength={120}
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#6B585B] mb-1">Tagline</label>
            <textarea
              rows={2}
              maxLength={240}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D8CDC3] rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 text-xs font-medium rounded-full bg-[#1A1516] text-white hover:bg-[#9E1B32] disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Saving…' : 'Save Space Details'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E6DDD4] space-y-3">
          <div className="flex items-center justify-between gap-2 p-3 bg-white border border-[#E6DDD4] rounded-xl text-xs">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-[#6B585B]">Private Circle ID</p>
              <p className="font-mono-tabular text-[#1A1516] truncate">{journal.id}</p>
            </div>
            <button
              type="button"
              onClick={() => void copyCircleId()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2ECE6] text-[11px] font-medium cursor-pointer shrink-0"
            >
              {copiedCircleId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedCircleId ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1A1516]">
              <Users className="w-4 h-4 text-[#9E1B32]" />
              Circle Members ({members.length})
            </span>
            {isOwner && (
              <button
                type="button"
                onClick={() => void handleInvite()}
                disabled={busy}
                className="px-3 py-1.5 text-xs font-medium rounded-full border border-[#D8CDC3] bg-white hover:border-[#9E1B32] cursor-pointer"
              >
                Create Invite Code
              </button>
            )}
          </div>
          {members.map((m) => (
            <div
              key={m.uid}
              className="flex items-center justify-between px-3 py-2 bg-white border border-[#E6DDD4] rounded-xl text-xs"
            >
              <span>
                {m.nickname} {m.uid === currentUserId ? '(You)' : ''}
              </span>
              <span className="text-[#6B585B] capitalize">{m.role}</span>
            </div>
          ))}
          {generatedCode && (
            <div className="p-3 bg-white border border-[#9E1B32]/40 rounded-xl flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-[#6B585B]">Share with your partner so they can join with their own account:</p>
                <p className="font-mono-tabular text-base font-semibold text-[#9E1B32]">{generatedCode}</p>
              </div>
              <button
                type="button"
                onClick={() => void copyCode()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F2ECE6] text-xs font-medium cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-[#E6DDD4] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#6B585B]">
            <p>{userEmail || 'Signed in'}</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchPartner();
              }}
              className="mt-1 text-xs font-medium text-[#1A1516] hover:text-[#9E1B32] cursor-pointer"
            >
              Switch Partner Profile
            </button>
          </div>
          <button
            type="button"
            onClick={async () => {
              await onSignOut();
              onClose();
            }}
            className="text-xs font-medium text-[#9E1B32] hover:underline cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
