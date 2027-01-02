import { useRef, useState } from 'react';
import { Heart, RotateCcw } from 'lucide-react';
import type { TriptychFrame } from '../types/journal';
import { EditorialPlate } from './EditorialPlate';

interface KeepsakeSectionProps {
  coupleName?: string;
  keepsakeFrames: TriptychFrame[];
  canEdit: boolean;
  onEditFrame: (frame: TriptychFrame) => void;
}

interface Petal {
  id: number;
  left: string;
  duration: string;
  delay: string;
  size: number;
}

export function KeepsakeSection({
  coupleName = "Olaf'aLola14",
  keepsakeFrames,
  canEdit,
  onEditFrame,
}: KeepsakeSectionProps) {
  const [accepted, setAccepted] = useState(false);
  const [classicMode, setClassicMode] = useState(false);
  const [noPos, setNoPos] = useState<{ x: number; y: number } | null>(null);
  const [petals, setPetals] = useState<Petal[]>([]);
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const noBtnRef = useRef<HTMLButtonElement | null>(null);

  const dodgeNoButton = () => {
    const arena = arenaRef.current;
    const btn = noBtnRef.current;
    if (!arena || !btn) return;
    const maxX = Math.max(20, arena.clientWidth - btn.offsetWidth - 16);
    const maxY = Math.max(12, arena.clientHeight - btn.offsetHeight - 16);
    const nextX = Math.floor(Math.random() * maxX);
    const nextY = Math.floor(Math.random() * maxY);
    setNoPos({ x: nextX, y: nextY });
  };

  const handleCelebrate = () => {
    setAccepted(true);
    const generated: Petal[] = Array.from({ length: 36 }, (_, idx) => ({
      id: Date.now() + idx,
      left: `${Math.round(Math.random() * 96)}%`,
      duration: `${(Math.random() * 2 + 2.8).toFixed(2)}s`,
      delay: `${(idx * 0.06).toFixed(2)}s`,
      size: Math.round(Math.random() * 12 + 16),
    }));
    setPetals(generated);
    window.setTimeout(() => {
      setPetals([]);
    }, 5600);
  };

  const handleReset = () => {
    setAccepted(false);
    setNoPos(null);
  };

  return (
    <section id="keepsake" className="py-12 border-t border-[#E6DDD4]">
      {/* Gentle Celebration Rain */}
      {petals.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" aria-hidden="true">
          {petals.map((petal) => (
            <span
              key={petal.id}
              className="absolute -top-8 text-[#9E1B32] animate-petal-fall select-none"
              style={{
                left: petal.left,
                animationDuration: petal.duration,
                animationDelay: petal.delay,
                fontSize: `${petal.size}px`,
              }}
            >
              ♥
            </span>
          ))}
        </div>
      )}

      <div className="max-w-6xl mx-auto px-5 md:px-8 space-y-10">
        {/* Part 1: Preserved "I ♥ U" + 3 Keepsake Frames */}
        <div
          data-gsap="reveal"
          className="bg-white border border-[#E6DDD4] rounded-3xl p-8 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center"
        >
          <div className="lg:col-span-5 flex flex-col items-center text-center space-y-5">
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#9E1B32]">
              Valentine Archive · Feb 14, 2026
            </p>
            <div className="flex items-center justify-center gap-6 select-none py-2">
              <span className="font-editorial text-7xl md:text-8xl font-light text-[#1A1516]">
                I
              </span>
              <div className="animate-heartbeat text-[#9E1B32]">
                <Heart className="w-16 h-16 md:w-20 md:h-20 fill-[#9E1B32]" />
              </div>
              <span className="font-editorial text-7xl md:text-8xl font-light text-[#1A1516]">
                U
              </span>
            </div>
            <p className="text-sm text-[#6B585B] max-w-sm leading-relaxed">
              The beating heart from our very first webpage, preserved beside three keepsake plates from our journey.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {keepsakeFrames.map((frame, i) => (
              <div key={frame.id} className="space-y-2">
                <EditorialPlate
                  photoDataUrl={frame.photoDataUrl}
                  title={frame.title}
                  dateLabel={frame.dateLabel || `0${i + 1}`}
                  variant="warm"
                  aspectClass="aspect-[3/4]"
                  canEdit={canEdit}
                  onEditPhoto={() => onEditFrame(frame)}
                />
                <p className="font-editorial text-lg font-medium text-[#1A1516]">
                  {frame.title}
                </p>
                <p className="text-xs text-[#6B585B]">{frame.caption}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Part 2: The Original Question Revisited */}
        <div
          data-gsap="reveal"
          className="bg-[#2B0810] text-[#FAF7F4] rounded-3xl p-8 md:p-14 text-center space-y-6"
        >
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setClassicMode(false);
                handleReset();
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                !classicMode
                  ? 'bg-[#FAF7F4] text-[#2B0810]'
                  : 'text-[#E9D7DA] hover:text-white'
              }`}
            >
              Anniversary Edition
            </button>
            <button
              type="button"
              onClick={() => {
                setClassicMode(true);
                handleReset();
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                classicMode
                  ? 'bg-[#FAF7F4] text-[#2B0810]'
                  : 'text-[#E9D7DA] hover:text-white'
              }`}
            >
              Original Feb 14, 2026
            </button>
          </div>

          <h2 className="font-editorial text-3xl sm:text-5xl font-semibold tracking-tight text-balance max-w-3xl mx-auto">
            {accepted
              ? `Yay! Always ${coupleName}.`
              : classicMode
                ? 'Will you be my Valentine?'
                : 'Will you still choose this path with me every 14th?'}
          </h2>

          <p className="text-sm text-[#DFC8CC] max-w-lg mx-auto">
            {accepted
              ? 'Another yes on the record. Here is to every anniversary ahead.'
              : 'Just like the original page—try clicking “No” if you dare.'}
          </p>

          {accepted ? (
            <div className="pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-white/25 text-xs font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Moment</span>
              </button>
            </div>
          ) : (
            <div
              ref={arenaRef}
              className="relative mx-auto max-w-md h-32 flex items-center justify-center gap-6"
            >
              <button
                type="button"
                onClick={handleCelebrate}
                className="px-8 py-3.5 rounded-lg bg-[#9E1B32] hover:bg-[#B8203B] text-white text-sm font-semibold transition-colors cursor-pointer z-10 whitespace-nowrap shrink-0"
              >
                Yes, Always
              </button>

              <button
                ref={noBtnRef}
                type="button"
                onMouseEnter={dodgeNoButton}
                onTouchStart={(e) => {
                  e.preventDefault();
                  dodgeNoButton();
                }}
                onClick={dodgeNoButton}
                style={
                  noPos
                    ? { position: 'absolute', left: `${noPos.x}px`, top: `${noPos.y}px` }
                    : undefined
                }
                className="px-8 py-3.5 rounded-lg bg-white/15 hover:bg-white/20 text-[#FAF7F4] text-sm font-medium transition-transform duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                No
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
