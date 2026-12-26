/**
 * Single reusable WhatsApp CTA configuration for Weekly AI Tools.
 * Update the phone number or pre-filled message here to update every CTA
 * across the landing page and backend defaults in one place.
 */
export const WHATSAPP_CTA_CONFIG = {
  phoneNumber: '+2348057025578',
  cleanPhoneNumber: '2348057025578',
  defaultMessageTemplate:
    "Hello! I'm interested in getting access to Weekly AI Tools at the introductory price of {PRICE}. Please send me the payment and access details.",
  defaultMessage:
    "Hello! I'm interested in getting access to Weekly AI Tools at the introductory price of ₦2,000. Please send me the payment and access details.",
} as const;

/**
 * Per-link WhatsApp destination override.
 * A partner can share this same landing page with their own WhatsApp number
 * attached to the link, e.g. https://site/?wa=2348012345678
 * Every GET ACCESS button on that visit then opens the partner's WhatsApp
 * instead of the site owner's. Digits only, 7-15 characters; anything else
 * is ignored and the owner's number is used.
 */
function resolveLinkWhatsAppOverride(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = new URLSearchParams(window.location.search).get('wa') || '';
    const digits = raw.replace(/[^0-9]/g, '');
    return digits.length >= 7 && digits.length <= 15 ? digits : null;
  } catch {
    return null;
  }
}

export const LINK_WHATSAPP_OVERRIDE: string | null =
  resolveLinkWhatsAppOverride();

export const LEGACY_WHATSAPP_MESSAGE_TEMPLATE =
  'Hello, I want to join the Weekly AI Tools private Telegram membership ({PRICE} one-time payment). Please share the payment details and channel access instructions.';

/**
 * RFC 3986 URI component encoding so characters like "!" and "'" are consistently
 * percent-encoded across Android, iOS, and Desktop WhatsApp Web.
 */
export function encodeWhatsAppMessage(message: string): string {
  return encodeURIComponent(message.trim()).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/**
 * Builds the reusable WhatsApp direct chat URL (`https://wa.me/<digits>?text=...`).
 */
export function buildWhatsAppCtaUrl(
  phoneNumber: string = WHATSAPP_CTA_CONFIG.cleanPhoneNumber,
  message: string = WHATSAPP_CTA_CONFIG.defaultMessage
): string {
  const cleanPhone = (phoneNumber || '').replace(/[^0-9]/g, '');
  const fallbackPhone =
    cleanPhone.length >= 7 ? cleanPhone : WHATSAPP_CTA_CONFIG.cleanPhoneNumber;
  // A ?wa= override on the link always wins, for every CTA on the page.
  const targetPhone = LINK_WHATSAPP_OVERRIDE ?? fallbackPhone;
  const encodedText = encodeWhatsAppMessage(
    message || WHATSAPP_CTA_CONFIG.defaultMessage
  );
  return `https://wa.me/${targetPhone}?text=${encodedText}`;
}

export const WHATSAPP_CTA_URL = buildWhatsAppCtaUrl();
