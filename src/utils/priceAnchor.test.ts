import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  resolveHeroOfferPresentation,
} from './heroOffer.ts';
import { resolvePriceAnchorMetrics } from './priceAnchor.ts';

test('resolvePriceAnchorMetrics anchors active ₦2,000 price against ₦10,000 regular price with 80% savings', () => {
  const now = Date.now();
  const offer = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    now,
    now + 2 * 60 * 60 * 1000
  );

  const metrics = resolvePriceAnchorMetrics(offer);

  assert.equal(metrics.showComparison, true);
  assert.equal(metrics.formattedActivePrice, '₦2,000');
  assert.equal(metrics.formattedRegularPrice, '₦10,000');
  assert.equal(metrics.formattedSavingsAmount, '₦8,000');
  assert.equal(metrics.savingsPercent, 80);
  assert.match(metrics.headline, /₦10,000/);
  assert.match(metrics.headline, /₦2,000/);
  assert.match(metrics.subline, /₦8,000/);
  assert.match(metrics.subline, /80%/);
  assert.equal(metrics.rows.length, 3);
});

test('resolvePriceAnchorMetrics hides strikethrough comparison when offer is expired', () => {
  const now = Date.now();
  const offer = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    now,
    now - 10 * 60 * 1000
  );

  const metrics = resolvePriceAnchorMetrics(offer);

  assert.equal(metrics.showComparison, false);
  assert.equal(metrics.savingsAmount, 0);
  assert.equal(metrics.savingsPercent, null);
  assert.equal(metrics.formattedSavingsAmount, null);
  assert.equal(metrics.formattedActivePrice, '₦10,000');
  assert.equal(metrics.rows.length, 3);
});

test('resolvePriceAnchorMetrics returns confirmed membership copy when purchased', () => {
  const now = Date.now();
  const offer = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    now,
    null,
    {
      state: 'PURCHASED',
      purchased: true,
      paidAmount: 2000,
    }
  );

  const metrics = resolvePriceAnchorMetrics(offer);

  assert.equal(metrics.showComparison, false);
  assert.equal(metrics.eyebrow, 'MEMBERSHIP CONFIRMED');
  assert.match(metrics.headline, /₦2,000/);
});
