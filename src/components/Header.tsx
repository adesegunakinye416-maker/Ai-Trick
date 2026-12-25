import React, { useState } from 'react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  formatNairaPrice,
  MEMBERSHIP_PRICE_NAIRA,
} from '../data/landingContent';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import { EditableRichText } from './visual-editor/EditableRichText';

export interface HeaderProps {
  whatsAppUrl: string;
  formattedActivePrice?: string;
  onInitiateCheckout?: (source: string) => void;
  copy?: ResolvedLandingCopy['header'];
}

const DEFAULT_HEADER_COPY = resolveLandingCopy().header;
const HEADER_NAV_COPY_KEYS = [
  'header_nav_problem',
  'header_nav_solution',
  'header_nav_proof',
  'header_nav_offer',
  'header_nav_faq',
];

export const Header: React.FC<HeaderProps> = React.memo(({
  whatsAppUrl,
  formattedActivePrice,
  onInitiateCheckout,
  copy = DEFAULT_HEADER_COPY,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  const isWritingFocused = Boolean(ve?.isWritingFocused);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (isWritingFocused) {
    return null;
  }

  const formattedPrice =
    formattedActivePrice || formatNairaPrice(MEMBERSHIP_PRICE_NAIRA);
  const ctaLabel = copy.ctaTemplate.replace(/\{PRICE\}/g, formattedPrice);

  const handleCtaClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isActivelyEditing) {
      e.preventDefault();
      return;
    }
    if (onInitiateCheckout) {
      e.preventDefault();
      onInitiateCheckout('header');
    }
  };

  return (
    <header
      id="header-navigation"
      data-section-id="header-navigation"
      className={`sticky ${
        isActivelyEditing ? 'top-[68px] sm:top-12' : 'top-0'
      } z-40 h-16 bg-[#101323]/95 backdrop-blur-md border-b border-[#F5F6F8]/10`}
    >
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 sm:gap-6 px-3 sm:px-8 lg:px-10">
        {/* Wordmark */}
        <a
          href="#hero"
          onClick={(e) => {
            if (isActivelyEditing) e.preventDefault();
          }}
          className="text-sm sm:text-lg font-extrabold tracking-tight text-[#F5F6F8] whitespace-nowrap min-w-0 truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] rounded"
        >
          <EditableRichText
            fieldKey="header_brand_name"
            value={copy.brandName}
            as="span"
            label="Brand Wordmark"
            multiline={false}
            insideInteractive
          />
        </a>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-[#9BA3B8]"
        >
          {copy.navLinks
            .map((link, idx) => ({ link, idx }))
            .filter(({ link }) => isActivelyEditing || link.label.trim().length > 0)
            .map(({ link, idx }) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  if (isActivelyEditing) e.preventDefault();
                }}
                className="hover:text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0"
              >
                <EditableRichText
                  fieldKey={HEADER_NAV_COPY_KEYS[idx] || `header_nav_${idx}`}
                  value={link.label}
                  as="span"
                  label={`Nav Link ${idx + 1}`}
                  multiline={false}
                  insideInteractive
                />
              </a>
            ))}
        </nav>

        {/* Primary Conversion CTA + Mobile Menu Toggle */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {(isActivelyEditing || ctaLabel.trim().length > 0) && (
            <a
              id="header-whatsapp-cta"
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleCtaClick}
              className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-sm font-extrabold tracking-wide text-[#101323] bg-[#C8F542] rounded-xl hover:bg-[#d4f862] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              <EditableRichText
                fieldKey="header_cta_template"
                value={copy.ctaTemplate}
                as="span"
                label="Header Button Label"
                multiline={false}
                insideInteractive
                renderReadContent={(txt, defaultNode) =>
                  /[*_={]/.test(txt)
                    ? defaultNode
                    : txt.replace(/\{PRICE\}/g, formattedPrice)
                }
              />
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          )}

          <button
            type="button"
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex md:hidden h-10 w-10 items-center justify-center rounded-lg border border-[#F5F6F8]/15 text-[#F5F6F8] hover:bg-[#161A2E] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden bg-[#101323] border-b border-[#F5F6F8]/15 px-5 py-4 space-y-2"
        >
          {copy.navLinks
            .filter((link) => link.label.trim().length > 0)
            .map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#F5F6F8] hover:bg-[#161A2E]"
              >
                {link.label}
              </a>
            ))}
        </nav>
      )}
    </header>
  );
});

Header.displayName = 'Header';
