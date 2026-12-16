import React, { useEffect } from 'react';
import { AlertCircle, ArrowRight, Clock, Loader2, X } from 'lucide-react';
import { OFFER_POPUP_COPY } from '../utils/heroOffer';

export interface ExpiryRecoveryModalProps {
  isOpen: boolean;
  formattedRegularPrice: string;
  formattedIntroPrice: string;
  recoveryMinutes: number;
  isClaiming: boolean;
  errorMessage: string | null;
  onClaimRecovery: () => void;
  onClose: () => void;
}

export const ExpiryRecoveryModal: React.FC<ExpiryRecoveryModalProps> = ({
  isOpen,
  formattedRegularPrice,
  formattedIntroPrice,
  recoveryMinutes,
  isClaiming,
  errorMessage,
  onClaimRecovery,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isClaiming) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isClaiming, onClose]);

  if (!isOpen) return null;

  return (
    <div
      id="offer-expiry-recovery-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-expiry-modal-heading"
      onClick={() => {
        if (!isClaiming) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg overflow-hidden rounded-[22px] bg-[#101114] border border-red-500/45 text-white shadow-[0_28px_80px_rgba(0,0,0,0.78)]"
      >
        {/* Subtle crimson top accent bar */}
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-red-500/80 via-red-400 to-[#C8F542]"
        />

        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="offer-expired-pulse inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-950/55 border border-red-500/45 text-red-400">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-mono-num font-bold uppercase tracking-[0.18em] text-red-400">
                  OOPS! YOUR TIME IS UP.
                </p>
                <h2
                  id="offer-expiry-modal-heading"
                  className="mt-0.5 text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight"
                >
                  {OFFER_POPUP_COPY.heading}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isClaiming}
              aria-label="Close introductory offer expired dialog"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#202127] text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-4 text-sm text-[#A5A5A5] leading-relaxed">
            {OFFER_POPUP_COPY.expiredBody}
          </p>

          {/* Regular price display */}
          <div className="mt-4 rounded-xl bg-[#202127] border border-white/10 px-4 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs font-medium uppercase tracking-wider text-[#A5A5A5]">
              Regular Membership Price
            </span>
            <span
              id="expiry-modal-regular-price"
              className="font-mono-num text-2xl sm:text-3xl font-extrabold tracking-tight text-white"
            >
              {formattedRegularPrice}
            </span>
          </div>

          {/* One-Time Recovery Offer Section */}
          <div className="mt-5 rounded-2xl bg-[#202127] border border-[#C8F542]/45 p-5 sm:p-6">
            <p className="text-xs font-mono-num font-bold uppercase tracking-[0.18em] text-[#C8F542]">
              ONE-TIME RECOVERY ({recoveryMinutes} MINUTES · {formattedIntroPrice})
            </p>
            <h3 className="mt-2 text-lg sm:text-xl font-extrabold tracking-tight text-white">
              {OFFER_POPUP_COPY.recoveryHeading}
            </h3>
            <p className="mt-2 text-sm text-[#A5A5A5] leading-relaxed">
              {OFFER_POPUP_COPY.recoveryBody}
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              id="claim-last-chance-btn"
              type="button"
              disabled={isClaiming}
              onClick={onClaimRecovery}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 min-h-[54px] rounded-xl bg-[#C8F542] px-6 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              {isClaiming ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>ACTIVATING LAST CHANCE...</span>
                </>
              ) : (
                <>
                  <span>{OFFER_POPUP_COPY.primaryButton}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </>
              )}
            </button>

            <p className="mt-3 text-center text-xs text-[#A5A5A5] leading-relaxed">
              {OFFER_POPUP_COPY.supportingNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
