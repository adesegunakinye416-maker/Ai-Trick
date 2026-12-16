import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { VisitorOfferStatus } from '../utils/visitorOfferServer';

export type CheckoutModalState =
  | { status: 'closed' }
  | { status: 'loading'; source: string }
  | {
      status: 'verified';
      source: string;
      authorizedPrice: number;
      formattedAuthorizedPrice: string;
      offerStatus: VisitorOfferStatus;
      checkoutRef: string;
      lockExpiresAtMs?: number;
      whatsAppUrl: string;
    }
  | {
      status: 'expired_blocked';
      source: string;
      message: string;
      requestedPrice: number;
      authorizedPrice: number;
      formattedAuthorizedPrice: string;
      canClaimRecovery?: boolean;
    }
  | {
      status: 'already_purchased';
      source: string;
      message: string;
      formattedAuthorizedPrice: string;
      whatsAppUrl: string;
    }
  | {
      status: 'error';
      source: string;
      message: string;
    };

export interface CheckoutVerificationModalProps {
  state: CheckoutModalState;
  onClose: () => void;
  onConfirmStandardCheckout: (authorizedPrice: number, source: string) => void;
  onClaimRecoveryFromBlocked?: () => void;
  onRetry: (source: string) => void;
}

export const CheckoutVerificationModal: React.FC<
  CheckoutVerificationModalProps
> = ({
  state,
  onClose,
  onConfirmStandardCheckout,
  onClaimRecoveryFromBlocked,
  onRetry,
}) => {
  useEffect(() => {
    if (state.status === 'closed') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.status, onClose]);

  if (state.status === 'closed') return null;

  const lockMinutes =
    state.status === 'verified' && state.lockExpiresAtMs
      ? Math.max(1, Math.round((state.lockExpiresAtMs - Date.now()) / 60000))
      : null;

  return (
    <div
      id="checkout-verification-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-[22px] bg-[#202127] border border-[#C8F542]/35 text-white shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
      >
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#C8F542] to-transparent"
        />

        <div className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#101114] border border-white/10 text-[#C8F542]">
                {state.status === 'loading' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : state.status === 'expired_blocked' ||
                  state.status === 'error' ? (
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
              <div>
                <p className="text-[11px] font-mono-num font-bold uppercase tracking-[0.18em] text-[#C8F542]">
                  {state.status === 'expired_blocked'
                    ? 'OFFER STATUS UPDATED'
                    : state.status === 'already_purchased'
                      ? 'MEMBERSHIP CONFIRMED'
                      : state.status === 'error'
                        ? 'VERIFICATION NOTICE'
                        : 'VERIFIED MEMBERSHIP RATE'}
                </p>
                <h3
                  id="checkout-modal-title"
                  className="text-lg font-extrabold tracking-tight text-white"
                >
                  {state.status === 'loading' &&
                    'Confirming Your Current Rate...'}
                  {state.status === 'verified' &&
                    (state.offerStatus === 'recovery_active'
                      ? 'Last-Chance Introductory Rate Confirmed'
                      : state.offerStatus === 'early_access_active'
                        ? 'Introductory Rate Confirmed'
                        : 'Regular Membership Rate Confirmed')}
                  {state.status === 'expired_blocked' &&
                    'Introductory Window Has Ended'}
                  {state.status === 'already_purchased' &&
                    'Membership Already Confirmed'}
                  {state.status === 'error' &&
                    'Unable to Confirm Pricing Right Now'}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout verification modal"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {state.status === 'loading' && (
            <div className="mt-6 rounded-xl bg-[#101114] border border-white/10 p-5 text-sm text-[#A5A5A5]">
              Verifying your persistent visitor session and authoritative rate...
            </div>
          )}

          {state.status === 'verified' && (
            <div className="mt-6 space-y-5">
              <div className="rounded-xl bg-[#101114] border border-white/10 p-4 sm:p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-[#A5A5A5]">
                    Verified Amount
                  </span>
                  <span
                    id="verified-checkout-amount"
                    className="text-3xl font-extrabold tracking-tight tabular-nums text-[#C8F542]"
                  >
                    {state.formattedAuthorizedPrice}
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#A5A5A5]">Checkout Reference</span>
                  <span
                    id="verified-checkout-ref"
                    className="font-mono-num font-bold tracking-wider text-white"
                  >
                    {state.checkoutRef}
                  </span>
                </div>

                {lockMinutes !== null && (
                  <div className="mt-2.5 flex items-center gap-2 text-xs text-[#A5A5A5]">
                    <Clock
                      className="w-3.5 h-3.5 text-[#C8F542] shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Rate locked for {lockMinutes} minutes during WhatsApp checkout.
                    </span>
                  </div>
                )}

                <div className="mt-2.5 flex items-center gap-2 text-xs text-[#A5A5A5]">
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-[#C8F542] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    One-time payment · Private Telegram access after confirmation.
                  </span>
                </div>
              </div>

              <a
                id="verified-checkout-whatsapp-link"
                href={state.whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="inline-flex w-full items-center justify-center gap-2 min-h-[52px] rounded-xl bg-[#C8F542] px-6 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] cursor-pointer whitespace-nowrap"
              >
                <span>
                  Continue to WhatsApp ({state.formattedAuthorizedPrice})
                </span>
                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <p className="text-center text-xs text-[#A5A5A5] leading-relaxed">
                Send the prefilled WhatsApp message with your reference code to
                complete payment and receive private Telegram channel access.
              </p>
            </div>
          )}

          {state.status === 'expired_blocked' && (
            <div className="mt-6 space-y-4">
              <div
                id="checkout-expired-block-notice"
                className="rounded-xl bg-[#101114] border border-red-500/35 p-4 sm:p-5 space-y-2.5"
              >
                <p className="text-sm text-white font-semibold leading-relaxed">
                  {state.message}
                </p>
                <div className="pt-2.5 border-t border-white/10 flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-[#A5A5A5]">
                    Regular Membership Price
                  </span>
                  <span className="text-2xl font-extrabold tracking-tight tabular-nums text-[#C8F542]">
                    {state.formattedAuthorizedPrice}
                  </span>
                </div>
              </div>

              {state.canClaimRecovery && onClaimRecoveryFromBlocked && (
                <button
                  type="button"
                  onClick={onClaimRecoveryFromBlocked}
                  className="inline-flex w-full items-center justify-center gap-2 min-h-[50px] rounded-xl border border-[#C8F542]/50 bg-[#C8F542]/10 px-6 py-3 text-sm font-extrabold tracking-wide text-[#C8F542] hover:bg-[#C8F542]/20 transition-colors cursor-pointer"
                >
                  <span>VIEW ONE-TIME LAST CHANCE OFFER</span>
                </button>
              )}

              <button
                type="button"
                id="checkout-proceed-standard-btn"
                onClick={() =>
                  onConfirmStandardCheckout(state.authorizedPrice, state.source)
                }
                className="inline-flex w-full items-center justify-center gap-2 min-h-[52px] rounded-xl bg-[#C8F542] px-6 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] whitespace-nowrap"
              >
                <span>
                  GET ACCESS FOR {state.formattedAuthorizedPrice}
                </span>
                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}

          {state.status === 'already_purchased' && (
            <div className="mt-6 space-y-5">
              <div className="rounded-xl bg-[#101114] border border-[#C8F542]/35 p-4 sm:p-5 space-y-2">
                <p className="text-sm text-white font-semibold leading-relaxed">
                  {state.message}
                </p>
                <p className="text-xs text-[#A5A5A5]">
                  Need your private Telegram invite resent? Reach our support desk directly on WhatsApp.
                </p>
              </div>
              <a
                href={state.whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="inline-flex w-full items-center justify-center gap-2 min-h-[50px] rounded-xl bg-[#C8F542] px-6 py-3.5 text-sm font-extrabold text-[#101114] hover:bg-[#d4f862] transition-colors cursor-pointer"
              >
                <span>OPEN WHATSAPP ACCESS SUPPORT</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          )}

          {state.status === 'error' && (
            <div className="mt-6 space-y-4">
              <p className="rounded-xl bg-[#101114] border border-white/15 p-4 text-sm text-[#A5A5A5] leading-relaxed">
                {state.message}
              </p>
              <button
                type="button"
                onClick={() => onRetry(state.source)}
                className="inline-flex w-full items-center justify-center min-h-[48px] rounded-xl bg-[#C8F542] px-6 py-3 text-sm font-extrabold text-[#101114] hover:bg-[#d4f862] transition-colors cursor-pointer"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
