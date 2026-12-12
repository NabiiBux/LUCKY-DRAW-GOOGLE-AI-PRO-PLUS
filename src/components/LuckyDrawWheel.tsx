import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Volume2, VolumeX } from 'lucide-react';
import { LuckyDrawEntry } from '../types/luckyDraw';

interface LuckyDrawWheelProps {
  pool: LuckyDrawEntry[];
  winnerCount: number;
  isSpinning: boolean;
  onSpinComplete: (winners: LuckyDrawEntry[]) => void;
  onStartSpin: () => void;
  disabled: boolean;
}

const SLICE_PALETTE = [
  '#0F172A',
  '#B45309',
  '#1E293B',
  '#D97706',
  '#334155',
  '#92400E',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

function secureShuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    let rand = 0;
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      rand = buf[0] / (0xffffffff + 1);
    } else {
      rand = Math.random();
    }
    const j = Math.floor(rand * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const LuckyDrawWheel: React.FC<LuckyDrawWheelProps> = ({
  pool,
  winnerCount,
  isSpinning,
  onSpinComplete,
  onStartSpin,
  disabled,
}) => {
  const [rotation, setRotation] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [drumDisplayName, setDrumDisplayName] = useState<string>('Ready to Spin');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const drumIntervalRef = useRef<number | null>(null);

  const displayedSlices = useMemo(() => {
    if (pool.length === 0) return [];
    if (pool.length <= 24) return pool;
    return pool.slice(0, 24);
  }, [pool]);

  const sliceCount = Math.max(displayedSlices.length, 6);
  const sliceAngle = 360 / sliceCount;

  const playTick = () => {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // ignore audio errors
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (drumIntervalRef.current) window.clearInterval(drumIntervalRef.current);
    };
  }, []);

  const triggerSpin = () => {
    if (disabled || isSpinning || pool.length === 0) return;
    onStartSpin();

    const safeCount = Math.min(Math.max(1, winnerCount), pool.length);
    const chosenWinners = secureShuffle(pool).slice(0, safeCount);
    const leadWinner = chosenWinners[0];

    const leadIdx = displayedSlices.findIndex((p) => p.id === leadWinner.id);
    const targetSliceIdx = leadIdx >= 0 ? leadIdx : 0;
    const centerAngleOfSlice = targetSliceIdx * sliceAngle + sliceAngle / 2;
    const extraTurns = 360 * 6;
    const targetMod = (360 - centerAngleOfSlice + 360) % 360;
    const currentMod = rotation % 360;
    const delta = extraTurns + ((targetMod - currentMod + 360) % 360);

    setRotation((prev) => prev + delta);

    let tickStep = 0;
    if (drumIntervalRef.current) window.clearInterval(drumIntervalRef.current);
    drumIntervalRef.current = window.setInterval(() => {
      tickStep += 1;
      const sample = pool[tickStep % pool.length];
      setDrumDisplayName(`${sample.firstName} ${sample.lastName}`);
      if (tickStep % 2 === 0 && tickStep < 32) {
        playTick();
      }
    }, 95);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const durationMs = reducedMotion ? 300 : 4200;

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (drumIntervalRef.current) {
        window.clearInterval(drumIntervalRef.current);
        drumIntervalRef.current = null;
      }
      setDrumDisplayName(
        chosenWinners.length === 1
          ? `${leadWinner.firstName} ${leadWinner.lastName}`
          : `${chosenWinners.length} Winners Picked`
      );

      if (!reducedMotion) {
        try {
          void confetti({
            particleCount: 85,
            spread: 72,
            origin: { y: 0.58 },
            colors: ['#F59E0B', '#10B981', '#0F172A', '#FBBF24'],
          });
        } catch {
          // ignore confetti errors
        }
      }

      onSpinComplete(chosenWinners);
    }, durationMs);
  };

  return (
    <div className="flex flex-col items-center">
      <div className="w-full flex items-center justify-between gap-4 mb-4">
        <span className="text-xs font-mono tabular-nums text-slate-600">
          Users in Draw: {pool.length}
          {pool.length > 24 ? ' (All included in random draw)' : ''}
        </span>
        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          aria-label={soundEnabled ? 'Mute wheel sound' : 'Unmute wheel sound'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          {soundEnabled ? 'Sound On' : 'Muted'}
        </button>
      </div>

      <div className="relative w-full max-w-[360px] aspect-square flex items-center justify-center my-2">
        {/* Top Pointer */}
        <div
          className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-amber-500"
          aria-hidden="true"
        />

        <div className="w-full h-full rounded-full p-2.5 bg-slate-100 border border-slate-300 shadow-inner">
          <div
            className="w-full h-full rounded-full overflow-hidden"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: isSpinning
                ? 'transform 4.2s cubic-bezier(0.12, 0.85, 0.18, 1)'
                : 'transform 0.3s ease-out',
            }}
          >
            <svg viewBox="0 0 400 400" className="w-full h-full">
              {Array.from({ length: sliceCount }).map((_, idx) => {
                const start = idx * sliceAngle;
                const end = start + sliceAngle;
                const participant = displayedSlices[idx];
                const label = participant
                  ? `${participant.firstName} ${participant.lastName.slice(0, 1)}.`
                  : `Slot ${idx + 1}`;
                const midAngle = start + sliceAngle / 2;
                const fill = SLICE_PALETTE[idx % SLICE_PALETTE.length];

                return (
                  <g key={participant ? participant.id : `empty-${idx}`}>
                    <path
                      d={describeSlice(200, 200, 198, start, end)}
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <g transform={`rotate(${midAngle} 200 200)`}>
                      <text
                        x="200"
                        y="46"
                        textAnchor="middle"
                        fill={participant ? '#FFFFFF' : '#94A3B8'}
                        fontSize={sliceCount > 16 ? '9.5' : '11.5'}
                        fontFamily="DM Sans, sans-serif"
                        fontWeight="600"
                        transform="rotate(90 200 46)"
                      >
                        {label.length > 13 ? `${label.slice(0, 12)}…` : label}
                      </text>
                    </g>
                  </g>
                );
              })}
              <circle
                cx="200"
                cy="200"
                r="62"
                fill="#FFFFFF"
                stroke="#F59E0B"
                strokeWidth="3.5"
              />
            </svg>
          </div>
        </div>

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[112px] h-[112px] rounded-full flex flex-col items-center justify-center text-center px-2">
            <span className="text-[10px] font-mono font-semibold text-amber-600 uppercase tracking-wider">
              {isSpinning ? 'Spinning' : 'GNB Draw'}
            </span>
            <span className="text-xs font-bold text-slate-900 mt-1 line-clamp-2 leading-tight">
              {drumDisplayName}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={triggerSpin}
        disabled={disabled || isSpinning || pool.length === 0}
        className={`mt-6 w-full max-w-[360px] py-3.5 px-6 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
          disabled || isSpinning || pool.length === 0
            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
            : 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer shadow-xs'
        }`}
      >
        <Sparkles className="w-4 h-4" />
        {isSpinning
          ? 'Spinning Wheel...'
          : pool.length === 0
          ? 'No Users Available Yet'
          : `Spin Lucky Draw (${Math.min(winnerCount, pool.length)} ${
              Math.min(winnerCount, pool.length) === 1 ? 'Winner' : 'Winners'
            })`}
      </button>
    </div>
  );
};
