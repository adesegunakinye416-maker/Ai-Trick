import React from 'react';

export interface SectionContainerProps {
  id: string;
  sectionNumber?: string;
  kicker?: string;
  title?: string;
  subtitle?: string;
  align?: 'left' | 'center';
  surface?: 'midnight' | 'elevated' | 'light';
  hasTopBorder?: boolean;
  children: React.ReactNode;
}

export const SectionContainer: React.FC<SectionContainerProps> = ({
  id,
  sectionNumber,
  kicker,
  title,
  subtitle,
  align = 'left',
  surface = 'midnight',
  hasTopBorder = true,
  children,
}) => {
  const isLight = surface === 'light';

  const surfaceBg =
    surface === 'light'
      ? 'bg-[#F5F6F8] text-[#101323]'
      : surface === 'elevated'
      ? 'bg-[#13172B] text-[#F5F6F8]'
      : 'bg-[#101323] text-[#F5F6F8]';

  const borderClass = hasTopBorder
    ? isLight
      ? 'border-t border-[#101323]/10'
      : 'border-t border-[#F5F6F8]/10'
    : '';

  const headerAlignment =
    align === 'center'
      ? 'mx-auto text-left sm:text-center max-w-3xl'
      : 'max-w-3xl';

  return (
    <section
      id={id}
      data-section-id={id}
      data-surface={surface}
      className={`relative py-16 sm:py-24 lg:py-28 ${surfaceBg} ${borderClass}`}
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
        {(kicker || title || subtitle) && (
          <div className={`mb-10 sm:mb-14 ${headerAlignment}`}>
            {(sectionNumber || kicker) && (
              <div
                className={`mb-3 flex items-center gap-2 text-xs font-semibold ${
                  isLight ? 'text-[#4A5268]' : 'text-[#9BA3B8]'
                } ${align === 'center' ? 'sm:justify-center' : ''}`}
              >
                {sectionNumber && (
                  <span
                    className={`font-mono-num ${
                      isLight ? 'text-[#6D28D9]' : 'text-[#C8F542]'
                    }`}
                  >
                    {sectionNumber}
                  </span>
                )}
                {sectionNumber && kicker && <span aria-hidden="true">·</span>}
                {kicker && <span>{kicker}</span>}
              </div>
            )}
            {title && (
              <h2
                className={`text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-[1.15] ${
                  isLight ? 'text-[#101323]' : 'text-[#F5F6F8]'
                }`}
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p
                className={`mt-4 text-base sm:text-lg leading-relaxed ${
                  isLight ? 'text-[#4A5268]' : 'text-[#9BA3B8]'
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>
        )}
        {children}
      </div>
    </section>
  );
};
