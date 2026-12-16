import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  HeroOfferConfig,
  OfferLifecycleState,
  isGenuineCountdownConfigured,
} from '../utils/heroOffer';
import type { AdminOfferSummaryResponse } from '../utils/visitorOfferServer';
import { formatNairaPrice } from '../data/landingContent';
import { Button } from './Button';

export interface AdminOfferManagementProps {
  heroOfferDraft: HeroOfferConfig;
  setHeroOfferDraft: React.Dispatch<React.SetStateAction<HeroOfferConfig>>;
  heroOfferErrors: string[];
  savingHeroOffer: boolean;
  onSaveHeroOfferConfig: (e: React.FormEvent) => void;
  getAuthHeaders: () => Promise<Record<string, string>>;
}

function formatStateBadge(state: OfferLifecycleState): {
  label: string;
  cls: string;
} {
  switch (state) {
    case 'INITIAL_OFFER_ACTIVE':
      return {
        label: 'Initial Active',
        cls: 'bg-[#C8F542]/15 text-[#C8F542] border-[#C8F542]/35',
      };
    case 'INITIAL_OFFER_EXPIRED':
      return {
        label: 'Initial Expired',
        cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      };
    case 'RECOVERY_OFFER_ACTIVE':
      return {
        label: 'Last-Chance Active',
        cls: 'bg-[#C8F542]/20 text-[#C8F542] border-[#C8F542]/45',
      };
    case 'RECOVERY_OFFER_EXPIRED':
      return {
        label: 'Recovery Expired',
        cls: 'bg-red-500/15 text-red-300 border-red-500/35',
      };
    case 'PURCHASED':
      return {
        label: 'Purchased',
        cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      };
    default:
      return {
        label: 'New Visitor',
        cls: 'bg-white/10 text-[#9BA3B8] border-white/15',
      };
  }
}

function formatShortTime(tsMs: number): string {
  if (!tsMs || tsMs <= 0) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(tsMs));
  } catch {
    return '—';
  }
}

export const AdminOfferManagement: React.FC<AdminOfferManagementProps> = ({
  heroOfferDraft,
  setHeroOfferDraft,
  heroOfferErrors,
  savingHeroOffer,
  onSaveHeroOfferConfig,
  getAuthHeaders,
}) => {
  const [summary, setSummary] = useState<AdminOfferSummaryResponse | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [confirmingRef, setConfirmingRef] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/offers-summary', {
        headers,
        cache: 'no-store',
      });
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(
          errPayload.error || `Could not load offer analytics (${res.status}).`
        );
      }
      const data = (await res.json()) as AdminOfferSummaryResponse;
      setSummary(data);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : 'Failed to load offer analytics.'
      );
    } finally {
      setLoadingSummary(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleConfirmPayment = async (
    checkoutRef: string,
    paidAmount: number
  ) => {
    setConfirmingRef(checkoutRef);
    setActionFeedback(null);
    try {
      const headers = await getAuthHeaders();
      headers['Content-Type'] = 'application/json';
      const res = await fetch('/api/checkout/confirm', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          checkoutRef,
          paidAmount,
          paymentReference: `WA-PAID-${checkoutRef}`,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.confirmed) {
        setActionFeedback({
          type: 'error',
          text:
            payload.error ||
            `Could not confirm payment for ${checkoutRef}.`,
        });
        return;
      }

      setActionFeedback({
        type: 'success',
        text: `Confirmed ${formatNairaPrice(paidAmount)} payment for ${checkoutRef}. Visitor offer is now marked PURCHASED.`,
      });
      await loadSummary();
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Network error while confirming checkout payment.',
      });
    } finally {
      setConfirmingRef(null);
    }
  };

  const metrics = summary?.metrics;

  return (
    <div className="space-y-6">
      {/* Live Evergreen Funnel Metrics */}
      <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F5F6F8]/10">
          <div>
            <p className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]">
              Evergreen Offer Funnel Analytics
            </p>
            <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[#F5F6F8]">
              Live Visitor Offer & Recovery Performance
            </h2>
          </div>

          <button
            type="button"
            onClick={loadSummary}
            disabled={loadingSummary}
            className="inline-flex items-center gap-2 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3.5 py-2 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#C8F542] ${
                loadingSummary ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            />
            <span>{loadingSummary ? 'Refreshing...' : 'Refresh Analytics'}</span>
          </button>
        </div>

        {summaryError && (
          <div className="mt-4 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {summaryError}
          </div>
        )}

        {actionFeedback && (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
              actionFeedback.type === 'success'
                ? 'border-[#C8F542]/45 bg-[#C8F542]/10 text-[#C8F542]'
                : 'border-red-400/40 bg-red-500/10 text-red-200'
            }`}
          >
            {actionFeedback.text}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {[
            {
              label: 'Active Introductory',
              value: metrics ? String(metrics.activeInitialCount) : '—',
              sub: '3h countdown running',
              icon: Clock,
            },
            {
              label: 'Expired Initial',
              value: metrics ? String(metrics.expiredInitialCount) : '—',
              sub: 'Eligible or missed recovery',
              icon: Activity,
            },
            {
              label: 'Active Recovery (15m)',
              value: metrics ? String(metrics.activeRecoveryCount) : '—',
              sub: `${metrics?.recoveryActivatedCount ?? 0} total recoveries claimed`,
              icon: TrendingUp,
            },
            {
              label: 'Expired Recovery',
              value: metrics ? String(metrics.expiredRecoveryCount) : '—',
              sub: 'Locked at regular price',
              icon: ShieldCheck,
            },
            {
              label: 'Completed Purchases',
              value: metrics ? String(metrics.purchasedCount) : '—',
              sub: 'Verified member entries',
              icon: CheckCircle2,
            },
            {
              label: 'Tracked Visitors',
              value: metrics ? String(metrics.totalVisitors) : '—',
              sub: 'Server offer records',
              icon: Users,
            },
            {
              label: 'Overall Conversion',
              value: metrics ? `${metrics.overallConversionRate}%` : '—',
              sub: 'Purchased / total visitors',
              icon: TrendingUp,
            },
            {
              label: 'Recovery Conversion',
              value: metrics ? `${metrics.recoveryConversionRate}%` : '—',
              sub: 'Purchased / recovery claimed',
              icon: Activity,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#9BA3B8]">
                    {item.label}
                  </span>
                  <Icon className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono-num text-2xl font-extrabold text-[#F5F6F8]">
                  {item.value}
                </p>
                <p className="mt-1 text-[11px] text-[#9BA3B8]">{item.sub}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Campaign Rules & Pricing Configuration */}
      <section
        id="admin-offer-management-controls"
        className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#F5F6F8]/10">
          <div>
            <p className="text-xs font-mono-num text-[#C8F542]">
              Campaign Rules & Future Visitor Defaults
            </p>
            <h3 className="mt-1 text-lg font-bold text-[#F5F6F8]">
              Introductory Duration, Recovery Window & Pricing Rules
            </h3>
            <p className="mt-1 text-xs text-[#9BA3B8]">
              Adjustments apply strictly to future new visitors so existing visitor deadlines and expired recovery offers remain immutable.
            </p>
          </div>
          <span
            className={`text-xs font-mono-num px-2.5 py-1 rounded-md border self-start sm:self-auto ${
              isGenuineCountdownConfigured(heroOfferDraft)
                ? 'border-[#C8F542]/40 text-[#C8F542] bg-[#C8F542]/10'
                : 'border-[#F5F6F8]/15 text-[#9BA3B8] bg-[#101323]'
            }`}
          >
            {heroOfferDraft.campaignEnabled && isGenuineCountdownConfigured(heroOfferDraft)
              ? `Active (${heroOfferDraft.initialDurationMinutes}m / ${heroOfferDraft.recoveryDurationMinutes}m)`
              : 'Campaign Paused'}
          </span>
        </div>

        {heroOfferErrors.length > 0 && (
          <div className="mt-4 rounded-xl border border-red-400/40 bg-red-500/10 p-3.5 text-xs text-red-200 space-y-1">
            {heroOfferErrors.map((errMsg, idx) => (
              <p key={idx}>{errMsg}</p>
            ))}
          </div>
        )}

        <form onSubmit={onSaveHeroOfferConfig} className="mt-5 space-y-5">
          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-start gap-3 rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4 cursor-pointer">
              <input
                id="offer-mgmt-campaign-enabled"
                type="checkbox"
                checked={heroOfferDraft.campaignEnabled}
                onChange={(e) =>
                  setHeroOfferDraft((prev) => ({
                    ...prev,
                    campaignEnabled: e.target.checked,
                  }))
                }
                className="mt-0.5 rounded border-[#F5F6F8]/30 bg-[#161A2E] text-[#C8F542]"
              />
              <div>
                <span className="block text-xs font-bold text-[#F5F6F8]">
                  Campaign Active for New Visitors
                </span>
                <span className="mt-1 block text-[11px] text-[#9BA3B8]">
                  When unchecked, new visitors see the regular membership price immediately without an introductory timer.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4 cursor-pointer">
              <input
                id="offer-mgmt-recovery-enabled"
                type="checkbox"
                checked={heroOfferDraft.recoveryEnabled}
                onChange={(e) =>
                  setHeroOfferDraft((prev) => ({
                    ...prev,
                    recoveryEnabled: e.target.checked,
                  }))
                }
                className="mt-0.5 rounded border-[#F5F6F8]/30 bg-[#161A2E] text-[#C8F542]"
              />
              <div>
                <span className="block text-xs font-bold text-[#F5F6F8]">
                  Enable One-Time Recovery Opportunity
                </span>
                <span className="mt-1 block text-[11px] text-[#9BA3B8]">
                  Allows eligible expired visitors to explicitly claim one last-chance introductory window.
                </span>
              </div>
            </label>
          </div>

          {/* Pricing & Durations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="offer-mgmt-intro-price"
                className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
              >
                Introductory Price (₦)
              </label>
              <input
                id="offer-mgmt-intro-price"
                type="number"
                min={100}
                step={100}
                value={heroOfferDraft.introductoryPrice}
                onChange={(e) =>
                  setHeroOfferDraft((prev) => ({
                    ...prev,
                    introductoryPrice: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
              />
            </div>

            <div>
              <label
                htmlFor="offer-mgmt-regular-price"
                className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
              >
                Regular Membership Price (₦)
              </label>
              <input
                id="offer-mgmt-regular-price"
                type="number"
                min={100}
                step={500}
                value={heroOfferDraft.nextPrice ?? heroOfferDraft.referencePrice}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setHeroOfferDraft((prev) => ({
                    ...prev,
                    nextPrice: val,
                    referencePrice: val,
                    referencePriceApproved: true,
                  }));
                }}
                className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
              />
            </div>

            <div>
              <label
                htmlFor="offer-mgmt-initial-minutes"
                className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
              >
                Initial Offer Duration (Minutes)
              </label>
              <input
                id="offer-mgmt-initial-minutes"
                type="number"
                min={1}
                max={43200}
                step={1}
                value={heroOfferDraft.initialDurationMinutes}
                onChange={(e) => {
                  const mins = Math.max(1, Number(e.target.value) || 180);
                  setHeroOfferDraft((prev) => ({
                    ...prev,
                    initialDurationMinutes: mins,
                    countdownDurationHours: Number((mins / 60).toFixed(4)),
                  }));
                }}
                className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
              />
              <p className="mt-1 text-[11px] text-[#9BA3B8]">
                Default 180 minutes (3 hours).
              </p>
            </div>

            <div>
              <label
                htmlFor="offer-mgmt-recovery-minutes"
                className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
              >
                Recovery Duration (Minutes)
              </label>
              <input
                id="offer-mgmt-recovery-minutes"
                type="number"
                min={1}
                max={1440}
                step={1}
                value={heroOfferDraft.recoveryDurationMinutes}
                onChange={(e) =>
                  setHeroOfferDraft((prev) => ({
                    ...prev,
                    recoveryDurationMinutes: Math.max(
                      1,
                      Number(e.target.value) || 15
                    ),
                  }))
                }
                className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
              />
              <p className="mt-1 text-[11px] text-[#9BA3B8]">
                Default 15 minutes one-time window.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F5F6F8]/10">
            <p className="text-xs text-[#9BA3B8]">
              Changes are saved to the server and applied to subsequent new visitor sessions.
            </p>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={savingHeroOffer}
            >
              {savingHeroOffer ? 'Saving Rules...' : 'Save Offer Campaign Rules'}
            </Button>
          </div>
        </form>
      </section>

      {/* Recent Checkout Intents & Payment Confirmations */}
      <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
        <h3 className="text-base sm:text-lg font-bold text-[#F5F6F8]">
          Recent Checkout References & Payment Confirmations
        </h3>
        <p className="mt-1 text-xs text-[#9BA3B8]">
          Confirm completed WhatsApp transfer payments below to mark the member as Purchased and permanently close future promotional resets.
        </p>

        {!summary || summary.recentCheckouts.length === 0 ? (
          <div className="mt-4 rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-5 text-xs text-[#9BA3B8]">
            No checkout references have been initiated yet.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F5F6F8]/10 text-[#9BA3B8] font-mono-num uppercase text-[11px]">
                  <th className="py-2.5 pr-4">Checkout Ref</th>
                  <th className="py-2.5 pr-4">Offer Stage</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Created</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F6F8]/10">
                {summary.recentCheckouts.map((checkout) => {
                  const badge = formatStateBadge(checkout.offerState);
                  return (
                    <tr key={checkout.checkoutRef}>
                      <td className="py-3 pr-4 font-mono-num font-bold text-[#F5F6F8]">
                        {checkout.checkoutRef}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono-num font-semibold text-[#C8F542]">
                        {checkout.formattedAuthorizedPrice}
                      </td>
                      <td className="py-3 pr-4 font-mono-num uppercase text-[11px]">
                        <span
                          className={
                            checkout.status === 'paid'
                              ? 'text-emerald-300 font-bold'
                              : checkout.status === 'expired'
                                ? 'text-red-300'
                                : 'text-[#9BA3B8]'
                          }
                        >
                          {checkout.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-[#9BA3B8]">
                        {formatShortTime(checkout.createdAtMs)}
                      </td>
                      <td className="py-3 text-right">
                        {checkout.status === 'pending' ? (
                          <button
                            type="button"
                            disabled={confirmingRef === checkout.checkoutRef}
                            onClick={() =>
                              handleConfirmPayment(
                                checkout.checkoutRef,
                                checkout.authorizedPrice
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-3 py-1.5 text-[11px] font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {confirmingRef === checkout.checkoutRef
                              ? 'Confirming...'
                              : 'Confirm Payment'}
                          </button>
                        ) : (
                          <span className="font-mono-num text-[11px] text-[#9BA3B8]">
                            {checkout.paymentReference || 'Settled'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Visitor Funnel Records */}
      <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
        <h3 className="text-base sm:text-lg font-bold text-[#F5F6F8]">
          Recent Visitor Offer Records
        </h3>
        {!summary || summary.recentVisitors.length === 0 ? (
          <div className="mt-4 rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-5 text-xs text-[#9BA3B8]">
            No visitor offer records recorded yet.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F5F6F8]/10 text-[#9BA3B8] font-mono-num uppercase text-[11px]">
                  <th className="py-2.5 pr-4">Offer Code</th>
                  <th className="py-2.5 pr-4">Current State</th>
                  <th className="py-2.5 pr-4">Snapshot Intro / Regular</th>
                  <th className="py-2.5 pr-4">Recovery Used</th>
                  <th className="py-2.5 pr-4">Identity</th>
                  <th className="py-2.5">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F6F8]/10">
                {summary.recentVisitors.map((visitor) => {
                  const badge = formatStateBadge(visitor.state);
                  return (
                    <tr key={visitor.visitorId}>
                      <td className="py-3 pr-4 font-mono-num font-bold text-[#F5F6F8]">
                        {visitor.offerCode}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono-num text-[#9BA3B8]">
                        {formatNairaPrice(visitor.introPrice)} /{' '}
                        {formatNairaPrice(visitor.regularPrice)}
                      </td>
                      <td className="py-3 pr-4 font-mono-num text-[#F5F6F8]">
                        {visitor.recoveryUsed ? 'Yes' : 'No'}
                      </td>
                      <td className="py-3 pr-4 font-mono-num text-[#9BA3B8]">
                        {visitor.accountId
                          ? `Account (${visitor.accountId.slice(0, 8)}...)`
                          : 'Cookie Visitor'}
                      </td>
                      <td className="py-3 text-[#9BA3B8]">
                        {formatShortTime(visitor.updatedAtMs)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
