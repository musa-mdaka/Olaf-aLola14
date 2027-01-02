import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Copy, KeyRound, Lock, Send, Trash2, Users } from 'lucide-react';
import type { ChatMessage, Journal, JournalMember, PartnerProfile } from '../types/journal';

interface ChatRoomSectionProps {
  journal: Journal;
  members: JournalMember[];
  activeProfile: PartnerProfile;
  currentUserId: string;
  messages: ChatMessage[];
  isOwner: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onGenerateInvite: () => Promise<string>;
}

function formatMessageTime(value: unknown): string {
  if (!value) return 'Sending…';
  let ms = 0;
  if (typeof value === 'number') {
    ms = value;
  } else if (
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    ms = (value as { toMillis: () => number }).toMillis();
  } else if (
    typeof value === 'object' &&
    'seconds' in value &&
    typeof (value as { seconds: number }).seconds === 'number'
  ) {
    ms = (value as { seconds: number }).seconds * 1000;
  }
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatRoomSection({
  journal,
  members,
  activeProfile,
  currentUserId,
  messages,
  isOwner,
  onSendMessage,
  onDeleteMessage,
  onGenerateInvite,
}: ChatRoomSectionProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleCopyCircleId = async () => {
    try {
      await navigator.clipboard.writeText(journal.id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      setError('Could not copy Circle ID.');
    }
  };

  const handleCreateInvite = async () => {
    setInviteBusy(true);
    setError('');
    try {
      const code = await onGenerateInvite();
      setInviteCode(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invite code.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setError('Could not copy invite code.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError('');
    setDraft('');
    try {
      await onSendMessage(trimmed);
    } catch (err) {
      setDraft(trimmed);
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="max-w-4xl mx-auto px-4 md:px-8 pt-8 pb-12 space-y-5">
      {/* Circle Header & Private ID Card */}
      <div className="bg-white border border-[#E6DDD4] rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#9E1B32]">
              <Lock className="w-3.5 h-3.5" />
              <span>Private Couple Circle</span>
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1A1516] leading-tight">
              {journal.coupleName} Chat Room
            </h1>
            <p className="text-xs text-[#6B585B]">
              Each partner signs in with their own email and password to enter this private joint room.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#1A1516] bg-[#FAF7F4] border border-[#E6DDD4] rounded-2xl px-3.5 py-2.5 shrink-0">
            <Users className="w-4 h-4 text-[#9E1B32]" />
            <div>
              <p className="font-medium leading-none">
                {members.length}/2 {members.length === 1 ? 'partner' : 'partners'} joined
              </p>
              <p className="text-[11px] text-[#6B585B] mt-1">
                {members.map((m) => m.nickname).join(' & ') || activeProfile.displayName}
              </p>
            </div>
          </div>
        </div>

        {/* Circle ID + Invite Controls */}
        <div className="pt-3 border-t border-[#E6DDD4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] text-[#6B585B] shrink-0">Circle ID:</span>
            <code className="text-[11px] font-mono-tabular text-[#1A1516] bg-[#F2ECE6] px-2.5 py-1 rounded-lg truncate">
              {journal.id}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyCircleId()}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9E1B32] hover:underline cursor-pointer shrink-0"
            >
              {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {isOwner && !inviteCode && (
            <button
              type="button"
              disabled={inviteBusy}
              onClick={() => void handleCreateInvite()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full border border-[#D8CDC3] bg-[#FAF7F4] hover:border-[#9E1B32] text-xs font-medium text-[#1A1516] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#9E1B32]" />
              <span>{inviteBusy ? 'Generating…' : 'Invite Partner'}</span>
            </button>
          )}

          {inviteCode && (
            <div className="inline-flex items-center gap-2 bg-[#9E1B32]/8 border border-[#9E1B32]/25 rounded-full px-3.5 py-1.5">
              <span className="text-[11px] text-[#6B585B]">Invite code:</span>
              <span className="font-mono-tabular text-xs font-semibold text-[#9E1B32]">{inviteCode}</span>
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1A1516] hover:text-[#9E1B32] cursor-pointer"
              >
                {copiedInvite ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedInvite ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Chat Transcript Card */}
      <div className="bg-white border border-[#E6DDD4] rounded-3xl overflow-hidden flex flex-col h-[58vh] min-h-[380px] max-h-[640px]">
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3 bg-[#FAF7F4]/55"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#9E1B32]/10 text-[#9E1B32] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <p className="font-editorial text-2xl text-[#1A1516]">Your circle is ready</p>
              <p className="text-xs text-[#6B585B] max-w-xs leading-relaxed">
                {members.length < 2
                  ? 'Generate an invite code above so your partner can join with their own account. Say hello first!'
                  : 'Messages here are completely private to just the two of you.'}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.authorId === currentUserId;
              const timeLabel = formatMessageTime(msg.createdAt);
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 mb-1 px-1">
                    <span className="text-[11px] font-medium text-[#6B585B]">
                      {isMine ? 'You' : msg.authorName}
                    </span>
                    {timeLabel && (
                      <span className="text-[10px] font-mono-tabular text-[#8C7A7D]">
                        {timeLabel}
                      </span>
                    )}
                  </div>
                  <div className={`group flex items-end gap-1.5 max-w-[82%] sm:max-w-[70%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div
                      className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                        isMine
                          ? 'bg-[#9E1B32] text-[#FAF7F4] rounded-br-sm'
                          : 'bg-white border border-[#E6DDD4] text-[#1A1516] rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {isMine && !msg.id.startsWith('temp_') && (
                      <button
                        type="button"
                        onClick={() => void onDeleteMessage(msg.id)}
                        aria-label="Delete message"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 text-[#8C7A7D] hover:text-[#9E1B32] transition-opacity cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <p role="alert" className="px-5 py-2 text-xs font-medium text-[#9E1B32] bg-[#9E1B32]/10 border-t border-[#9E1B32]/20">
            {error}
          </p>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 bg-white border-t border-[#E6DDD4] flex items-center gap-2.5"
        >
          <input
            type="text"
            maxLength={2000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Write to your circle as ${activeProfile.displayName}…`}
            className="flex-1 min-w-0 px-4 py-2.5 text-sm bg-[#FAF7F4] border border-[#D8CDC3] rounded-full focus:outline-none focus:border-[#9E1B32]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="w-10 h-10 rounded-full bg-[#1A1516] text-[#FAF7F4] flex items-center justify-center hover:bg-[#9E1B32] transition-colors disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
