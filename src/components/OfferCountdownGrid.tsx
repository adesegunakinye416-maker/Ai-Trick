import React, { useEffect, useState } from 'react';
import type { CountdownDisplay } from '../utils/heroOffer';

interface CountdownTiles {
  hours: string;
  minutes: string;
  seconds: string;
}

function formatTiles(remainingMs: number): CountdownTiles {
  const safe = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export interface OfferCountdownGridProps {
  id: string;
  deadlineMs: number | null;
  serverClockOffsetMs: number;
  initialCountdown: CountdownDisplay;
  variant: 'hero' | 'pricing';
}

/**
 * Isolated 1-second countdown grid so ticking seconds only re-render these 3
 * numeric tiles rather than triggering root App or PricingSection reconciliations.
 */
export const OfferCountdownGrid: React.FC<OfferCountdownGridProps> = React.memo(
  ({ id, deadlineMs, serverClockOffsetMs, initialCountdown, variant }) => {
    const [countdown, setCountdown] = useState<CountdownTiles>(() => {
      if (typeof deadlineMs === 'number' && Number.isFinite(deadlineMs)) {
        return formatTiles(
          Math.max(0, deadlineMs - (Date.now() + serverClockOffsetMs))
        );
      }
      return {
        hours: initialCountdown.hours,
        minutes: initialCountdown.minutes,
        seconds: initialCountdown.seconds,
      };
    });

    useEffect(() => {
      if (typeof deadlineMs !== 'number' || !Number.isFinite(deadlineMs)) {
        setCountdown({
          hours: initialCountdown.hours,
          minutes: initialCountdown.minutes,
          seconds: initialCountdown.seconds,
        });
        return;
      }

      const update = () => {
        const remaining = Math.max(
          0,
          deadlineMs - (Date.now() + serverClockOffsetMs)
        );
        setCountdown(formatTiles(remaining));
        return remaining;
      };

      const initialRemaining = update();
      if (initialRemaining <= 0) return;

      const timer = window.setInterval(() => {
        if (update() <= 0) {
          window.clearInterval(timer);
        }
      }, 1000);

      return () => window.clearInterval(timer);
    }, [deadlineMs, serverClockOffsetMs, initialCountdown]);

    const units = [
      { label: 'Hours', value: countdown.hours },
      { label: 'Minutes', value: countdown.minutes },
      { label: 'Seconds', value: countdown.seconds },
    ];

    if (variant === 'hero') {
      return (
        <div
          id={id}
          aria-live="polite"
          className="grid grid-cols-3 gap-2 max-w-[270px]"
        >
          {units.map((unit) => (
            <div
              key={unit.label}
              className="rounded-xl bg-[#101114] border border-white/10 px-2.5 py-2.5 text-center"
            >
              <span className="block font-mono-num text-xl sm:text-2xl font-extrabold tracking-wider text-[#C8F542]">
                {unit.value}
              </span>
              <span className="mt-0.5 block text-[10px] font-mono-num uppercase tracking-wider text-[#A5A5A5]">
                {unit.label}
              </span>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div id={id} aria-live="polite" className="mt-3.5 grid grid-cols-3 gap-2.5">
        {units.map((unit) => (
          <div
            key={unit.label}
            className="rounded-xl bg-[#101114] border border-white/10 py-3 px-2 text-center"
          >
            <span className="block font-mono-num text-2xl sm:text-[28px] font-extrabold tracking-wider text-[#C8F542]">
              {unit.value}
            </span>
            <span className="mt-1 block text-[10px] font-mono-num uppercase tracking-wider text-[#A5A5A5]">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    );
  }
);

OfferCountdownGrid.displayName = 'OfferCountdownGrid';
