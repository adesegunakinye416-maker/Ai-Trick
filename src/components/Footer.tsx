import React, { useEffect, useRef } from 'react';
import {
  formatNairaPrice,
  MEMBERSHIP_PRICE_NAIRA,
} from '../data/landingContent';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';

export interface FooterProps {
  onNavigateAdmin?: () => void;
  formattedActivePrice?: string;
  copy?: ResolvedLandingCopy['footer'];
  navLinks?: ResolvedLandingCopy['header']['navLinks'];
}

const DEFAULT_RESOLVED = resolveLandingCopy();
const ADMIN_TAP_THRESHOLD = 5;
const ADMIN_TAP_RESET_MS = 3000;

export const Footer: React.FC<FooterProps> = React.memo(({
  onNavigateAdmin,
  formattedActivePrice,
  copy = DEFAULT_RESOLVED.footer,
  navLinks = DEFAULT_RESOLVED.header.navLinks,
}) => {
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
    if (!onNavigateAdmin) return;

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
  const resolvedDescription = copy.descriptionTemplate.replace(
    /\{PRICE\}/g,
    formattedPrice
  );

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
              className="text-lg font-extrabold tracking-tight text-[#F5F6F8]"
            >
              {copy.brandName}
            </a>
            <p className="mt-1.5 text-xs sm:text-sm text-[#9BA3B8] max-w-md">
              {resolvedDescription}
            </p>
          </div>

          <nav
            aria-label="Footer Section Links"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-[#9BA3B8]"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="hover:text-[#F5F6F8] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9BA3B8]">
          <p
            onClick={handleCopyrightTap}
            className="select-none"
          >
            © {new Date().getFullYear()} {copy.copyrightText}
          </p>
          <div className="flex items-center gap-4">
            <span>{copy.tagline}</span>
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = 'Footer';
