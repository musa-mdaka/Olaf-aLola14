import { useState } from 'react';
import { Camera } from 'lucide-react';

import { sanitizeSafeImageUrl } from '../lib/security';

interface EditorialPlateProps {
  photoDataUrl?: string;
  title: string;
  dateLabel?: string;
  variant?: 'cover' | 'light' | 'warm';
  aspectClass?: string;
  canEdit?: boolean;
  onEditPhoto?: () => void;
}

export function EditorialPlate({
  photoDataUrl,
  title,
  dateLabel,
  variant = 'warm',
  aspectClass = 'aspect-[3/4]',
  canEdit = false,
  onEditPhoto,
}: EditorialPlateProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeSrc = sanitizeSafeImageUrl(photoDataUrl, 300000);
  const showImage = Boolean(safeSrc && !imgFailed);

  const surfaceClasses =
    variant === 'cover'
      ? 'bg-gradient-to-br from-[#340A13] via-[#511120] to-[#23060D] text-[#FAF7F4]'
      : variant === 'light'
        ? 'bg-gradient-to-br from-[#F7F1EC] to-[#EFE6DF] text-[#1A1516]'
        : 'bg-gradient-to-br from-[#F9F3EE] via-[#F2E7E4] to-[#EADAD8] text-[#1A1516]';

  return (
    <div
      className={`group relative w-full overflow-hidden rounded-xl border border-[#E6DDD4] ${aspectClass} ${surfaceClasses}`}
    >
      {showImage ? (
        <img
          src={safeSrc}
          alt={title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="w-full h-full p-6 flex flex-col justify-between relative">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular tracking-widest uppercase opacity-75">
            <span>{dateLabel || '14.02.2026'}</span>
            <span>Olaf’aLola14</span>
          </div>

          <div className="my-auto flex flex-col items-center text-center px-3">
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className={`w-20 h-20 mb-4 ${
                variant === 'cover' ? 'text-[#F4C7CF]/80' : 'text-[#9E1B32]/70'
              }`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
            >
              <circle cx="60" cy="60" r="46" strokeDasharray="3 4" />
              <circle cx="60" cy="60" r="34" />
              <path d="M60 76 C60 76 41 63 41 49.5 C41 43.2 46 38.5 51.8 38.5 C55.6 38.5 58.6 40.5 60 43.3 C61.4 40.5 64.4 38.5 68.2 38.5 C74 38.5 79 43.2 79 49.5 C79 63 60 76 60 76 Z" />
            </svg>
            <p className="font-editorial text-xl md:text-2xl font-medium italic leading-snug text-balance">
              {title}
            </p>
          </div>

          <div className="border-t border-current/15 pt-3 flex items-center justify-between text-[11px] opacity-70">
            <span>Archival Plate</span>
            <span>Feb 14 Edition</span>
          </div>
        </div>
      )}

      {canEdit && onEditPhoto && (
        <button
          type="button"
          onClick={onEditPhoto}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1516]/80 text-white text-xs font-medium backdrop-blur-sm opacity-90 hover:opacity-100 hover:bg-[#9E1B32] transition-all cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{showImage ? 'Replace Photo' : 'Add Photo'}</span>
        </button>
      )}
    </div>
  );
}
