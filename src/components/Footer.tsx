import React, { useEffect, useRef } from 'react';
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

export interface FooterProps {
  onNavigateAdmin?: () => void;
  formattedActivePrice?: string;
  copy?: ResolvedLandingCopy['footer'];
  navLinks?: ResolvedLandingCopy['header']['navLinks'];
}

const DEFAULT_RESOLVED = resolveLandingCopy();
const ADMIN_TAP_THRESHOLD = 5;
const ADMIN_TAP_RESET_MS = 3000;
const FOOTER_NAV_KEYS = [
  'header_nav_problem',
  'header_nav_solution',
  'header_nav_proof',
  'header_nav_offer',
  'header_nav_faq',
];

export const Footer: React.FC<FooterProps> = React.memo(({
  onNavigateAdmin,
  formattedActivePrice,
  copy = DEFAULT_RESOLVED.footer,
  navLinks = DEFAULT_RESOLVED.header.navLinks,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);

  const tapCountRef = useRef(0);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleCopyrightTap = () => {
    if (isActivelyEditing || !onNavigateAdmin) return;

    tapCountRef.current += 1;

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    if (tapCountRef.current >= ADMIN_TAP_THRESHOLD) {
      tapCountRef.current = 0;
      onNavigateAdmin();
      return;
    }

    resetTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
      resetTimerRef.current = null;
    }, ADMIN_TAP_RESET_MS);
  };

  const formattedPrice =
    formattedActivePrice || formatNairaPrice(MEMBERSHIP_PRICE_NAIRA);

  return (
    <footer
      id="footer"
      data-section-id="footer"
      className="bg-[#0C0E1B] border-t border-[#F5F6F8]/10 py-10 sm:py-12"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-[#F5F6F8]/10">
          <div>
            <a
              href="#hero"
              onClick={(e) => {
                if (isActivelyEditing) e.preventDefault();
              }}
              className="text-lg font-extrabold tracking-tight text-[#F5F6F8]"
            >
              <EditableRichText
                fieldKey="footer_brand_name"
                value={copy.brandName}
                as="span"
                label="Footer Brand Name"
                multiline={false}
                insideInteractive
              />
            </a>
            <EditableRichText
              fieldKey="footer_description"
              value={copy.descriptionTemplate}
              as="p"
              label="Footer Description"
              className="mt-1.5 text-xs sm:text-sm text-[#9BA3B8] max-w-md"
              renderReadContent={(txt, defaultNode) =>
                /[*_={]/.test(txt)
                  ? defaultNode
                  : txt.replace(/\{PRICE\}/g, formattedPrice)
              }
            />
          </div>

          <nav
            aria-label="Footer Section Links"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-[#9BA3B8]"
          >
            {navLinks.map((link, idx) =>
              !isActivelyEditing && !link.label.trim() ? null : (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    if (isActivelyEditing) e.preventDefault();
                  }}
                  className="hover:text-[#F5F6F8] transition-colors"
                >
                  <EditableRichText
                    fieldKey={FOOTER_NAV_KEYS[idx] || `header_nav_${idx}`}
                    value={link.label}
                    as="span"
                    label={`Footer Nav ${idx + 1}`}
                    multiline={false}
                    insideInteractive
                  />
                </a>
              )
            )}
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9BA3B8]">
          {(isActivelyEditing || copy.copyrightText.trim().length > 0) && (
            <p
              onClick={handleCopyrightTap}
              className="select-none flex items-center gap-1"
            >
              <span>© {new Date().getFullYear()}</span>
              <EditableRichText
                fieldKey="footer_copyright"
                value={copy.copyrightText}
                as="span"
                label="Copyright Notice"
                multiline={false}
              />
            </p>
          )}
          <div className="flex items-center gap-4">
            <EditableRichText
              fieldKey="footer_tagline"
              value={copy.tagline}
              as="span"
              label="Footer Tagline"
              multiline={false}
            />
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = 'Footer';
