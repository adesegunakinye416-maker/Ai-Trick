import React from 'react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  composeEditorialStatements,
  tokenizeEditorialEmphasis,
  type CuratedBeatRule,
  type EditorialEmphasisKind,
  type EditorialEmphasisRule,
  type EditorialSegment,
  type EditorialStatement,
} from '../utils/editorialTypography';
import { EditableRichText } from './visual-editor/EditableRichText';

export type EditorialTheme = 'dark' | 'light';
export type EditorialScale = 'hero' | 'section' | 'compact';

export interface EditorialInlineTextProps {
  segments: EditorialSegment[];
  theme?: EditorialTheme;
}

function getEmphasisClassName(
  emphasis: EditorialEmphasisKind,
  theme: EditorialTheme
): string {
  if (theme === 'light') {
    switch (emphasis) {
      case 'accent':
        return 'text-[#101323] font-extrabold underline decoration-[#98C810] decoration-[2.5px] underline-offset-[5px]';
      case 'underline-accent':
        return 'text-[#101323] font-extrabold underline decoration-[#98C810] decoration-[2.5px] underline-offset-[5px]';
      case 'underline':
        return 'text-[#151515] font-bold underline decoration-[#151515]/75 decoration-[1.5px] underline-offset-[5px]';
      case 'uppercase-underline':
        return 'uppercase tracking-[0.04em] font-extrabold text-[#101323] underline decoration-[#98C810] decoration-[2.5px] underline-offset-[5px]';
      case 'uppercase':
        return 'uppercase tracking-[0.05em] font-extrabold text-[#101323]';
      case 'italic':
        return 'italic text-[#454854]';
      case 'bold':
        return 'font-bold text-[#151515]';
      default:
        return '';
    }
  }

  switch (emphasis) {
    case 'accent':
      return 'text-[#C8F542] font-bold';
    case 'underline-accent':
      return 'text-[#C8F542] font-bold underline decoration-[#C8F542] decoration-2 underline-offset-[5px]';
    case 'underline':
      return 'text-white font-semibold underline decoration-white/80 decoration-[1.5px] underline-offset-[5px]';
    case 'uppercase-underline':
      return 'uppercase tracking-[0.04em] font-extrabold text-white underline decoration-[#C8F542] decoration-2 underline-offset-[5px]';
    case 'uppercase':
      return 'uppercase tracking-[0.05em] font-extrabold text-white';
    case 'italic':
      return 'italic text-[#D0D6E8]';
    case 'bold':
      return 'font-bold text-[#F5F6F8]';
    default:
      return '';
  }
}

export const EditorialInlineText: React.FC<EditorialInlineTextProps> = ({
  segments,
  theme = 'dark',
}) => {
  return (
    <>
      {segments.map((segment, idx) => {
        if (segment.emphasis === 'normal') {
          return <React.Fragment key={idx}>{segment.text}</React.Fragment>;
        }
        const useAccentAttr =
          theme === 'dark' &&
          (segment.emphasis === 'accent' ||
            segment.emphasis === 'underline-accent');
        return (
          <span
            key={idx}
            data-palette-accent={useAccentAttr ? 'true' : undefined}
            className={getEmphasisClassName(segment.emphasis, theme)}
          >
            {segment.text}
          </span>
        );
      })}
    </>
  );
};

export interface EditorialHeadlineProps {
  text: string;
  emphasisRules?: EditorialEmphasisRule[];
  theme?: EditorialTheme;
  as?: 'h1' | 'h2' | 'h3';
  scale?: EditorialScale;
  align?: 'center' | 'left';
  className?: string;
}

export const EditorialHeadline: React.FC<EditorialHeadlineProps> = ({
  text,
  emphasisRules = [],
  theme = 'dark',
  as: Tag = 'h2',
  scale = 'section',
  align = 'center',
  className = '',
}) => {
  const segments = tokenizeEditorialEmphasis(text, emphasisRules);
  const scaleClass =
    scale === 'hero'
      ? 'text-[clamp(1.95rem,4.5vw,3.75rem)] leading-[1.08]'
      : scale === 'compact'
        ? 'text-[22px] sm:text-3xl leading-[1.18]'
        : 'text-[26px] sm:text-4xl lg:text-[42px] leading-[1.12]';
  const baseColor = theme === 'light' ? 'text-[#151515]' : 'text-[#F5F6F8]';
  const alignClass = align === 'center' ? 'text-center mx-auto' : 'text-left';

  return (
    <Tag
      className={`font-extrabold tracking-[-0.02em] text-balance ${scaleClass} ${baseColor} ${alignClass} ${className}`}
    >
      <EditorialInlineText segments={segments} theme={theme} />
    </Tag>
  );
};

export interface EditorialStatementStreamProps {
  statements: EditorialStatement[];
  theme?: EditorialTheme;
  size?: 'md' | 'lg';
  align?: 'center' | 'left';
  className?: string;
}

export const EditorialStatementStream: React.FC<
  EditorialStatementStreamProps
> = ({
  statements,
  theme = 'dark',
  size = 'md',
  align = 'center',
  className = '',
}) => {
  if (!statements || statements.length === 0) return null;

  const sizeClass =
    size === 'lg'
      ? 'text-[17px] sm:text-[19px] lg:text-[21px]'
      : 'text-[16px] sm:text-[18px]';
  const alignClass =
    align === 'center' ? 'text-center mx-auto max-w-xl sm:max-w-2xl' : 'text-left max-w-2xl';

  return (
    <div
      className={`space-y-3.5 sm:space-y-4 leading-[1.62] ${alignClass} ${className}`}
    >
      {statements.map((stmt) => {
        let variantClass =
          theme === 'light'
            ? 'text-[#3F434F] font-normal'
            : 'text-[#C8D0E4] font-normal';

        if (stmt.variant === 'lead') {
          variantClass =
            theme === 'light'
              ? 'text-[#151515] font-semibold'
              : 'text-[#F5F6F8] font-medium';
        } else if (stmt.variant === 'turn') {
          variantClass =
            theme === 'light'
              ? 'text-[#4A4E5A] italic'
              : 'text-[#B5BED6] italic';
        } else if (stmt.variant === 'question') {
          variantClass =
            theme === 'light'
              ? 'text-[#151515] font-bold text-[18px] sm:text-[20px] pt-1'
              : 'text-[#F5F6F8] font-bold text-[18px] sm:text-[20px] pt-1';
        } else if (stmt.variant === 'closing') {
          variantClass =
            theme === 'light'
              ? 'text-[#151515] font-bold pt-1'
              : 'text-[#F5F6F8] font-semibold pt-1';
        }

        return (
          <p
            key={stmt.id}
            data-palette-muted={
              stmt.variant === 'turn' && theme === 'dark' ? 'true' : undefined
            }
            className={`${sizeClass} ${variantClass} text-balance`}
          >
            <EditorialInlineText segments={stmt.segments} theme={theme} />
          </p>
        );
      })}
    </div>
  );
};

export interface EditorialSalesTextProps {
  kicker?: string;
  headline?: string;
  headlineAs?: 'h1' | 'h2' | 'h3';
  headlineEmphasis?: EditorialEmphasisRule[];
  paragraphs?: string | string[];
  emphasisRules?: EditorialEmphasisRule[];
  curatedOverrides?: CuratedBeatRule[];
  theme?: EditorialTheme;
  scale?: EditorialScale;
  statementSize?: 'md' | 'lg';
  align?: 'center' | 'left';
  idPrefix?: string;
  className?: string;
  editableFields?: {
    kickerKey?: string;
    headlineKey?: string;
    paragraphKeys?: string[];
    sectionId?: string;
  };
}

export const EditorialSalesText: React.FC<EditorialSalesTextProps> = ({
  kicker,
  headline,
  headlineAs = 'h2',
  headlineEmphasis = [],
  paragraphs,
  emphasisRules = [],
  curatedOverrides,
  theme = 'dark',
  scale = 'section',
  statementSize = 'md',
  align = 'center',
  idPrefix = 'editorial',
  className = '',
  editableFields,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);

  const paragraphList = Array.isArray(paragraphs)
    ? paragraphs
    : typeof paragraphs === 'string'
      ? [paragraphs]
      : [];

  const hasCustomRichFormattingOrStyle = Boolean(
    editableFields?.paragraphKeys?.some(
      (k, idx) =>
        Boolean(ve?.activeTextStyles[k]) ||
        /[*_={]/.test(paragraphList[idx] || '')
    )
  );

  const statements =
    paragraphs && !isActivelyEditing && !hasCustomRichFormattingOrStyle
      ? composeEditorialStatements(paragraphs, {
          idPrefix,
          emphasisRules,
          curatedOverrides,
        })
      : [];

  const showKicker =
    kicker !== undefined &&
    (Boolean(kicker.trim()) ||
      (isActivelyEditing && Boolean(editableFields?.kickerKey)));
  const showHeadline =
    headline !== undefined &&
    (Boolean(headline.trim()) ||
      (isActivelyEditing && Boolean(editableFields?.headlineKey)));
  const hasVisibleParagraphText = paragraphList.some(
    (p) => p.trim().length > 0
  );
  const showEditableParagraphs = Boolean(
    editableFields?.paragraphKeys &&
      (isActivelyEditing ||
        (hasCustomRichFormattingOrStyle && hasVisibleParagraphText))
  );

  if (
    !isActivelyEditing &&
    !showKicker &&
    !showHeadline &&
    !showEditableParagraphs &&
    statements.length === 0
  ) {
    return null;
  }

  const containerAlign =
    align === 'center' ? 'text-center mx-auto max-w-2xl' : 'text-left max-w-3xl';
  const headlineScaleClass =
    scale === 'hero'
      ? 'text-[clamp(1.95rem,4.5vw,3.75rem)] leading-[1.08]'
      : scale === 'compact'
        ? 'text-[22px] sm:text-3xl leading-[1.18]'
        : 'text-[26px] sm:text-4xl lg:text-[42px] leading-[1.12]';
  const baseHeadlineColor = theme === 'light' ? 'text-[#151515]' : 'text-[#F5F6F8]';
  const headlineAlignClass = align === 'center' ? 'text-center mx-auto' : 'text-left';

  const sizeClass =
    statementSize === 'lg'
      ? 'text-[17px] sm:text-[19px] lg:text-[21px]'
      : 'text-[16px] sm:text-[18px]';
  const paraAlignClass =
    align === 'center' ? 'text-center mx-auto max-w-xl sm:max-w-2xl' : 'text-left max-w-2xl';
  const paraBaseColor =
    theme === 'light' ? 'text-[#3F434F] font-normal' : 'text-[#C8D0E4] font-normal';

  return (
    <div className={`space-y-4 sm:space-y-5 ${containerAlign} ${className}`}>
      {showKicker && (
        <div
          className={`flex items-center gap-2.5 ${
            align === 'center' ? 'justify-center' : 'justify-start'
          }`}
        >
          {editableFields?.kickerKey ? (
            <EditableRichText
              fieldKey={editableFields.kickerKey}
              value={kicker || ''}
              as="p"
              label="Section Kicker"
              multiline={false}
              className={`text-xs font-mono-num font-bold uppercase tracking-[0.2em] ${
                theme === 'light' ? 'text-[#4A4E5A]' : 'text-[#C8F542]'
              }`}
            />
          ) : (
            <p
              data-palette-accent={theme === 'dark' ? 'true' : undefined}
              className={`text-xs font-mono-num font-bold uppercase tracking-[0.2em] ${
                theme === 'light' ? 'text-[#4A4E5A]' : 'text-[#C8F542]'
              }`}
            >
              {kicker}
            </p>
          )}
        </div>
      )}

      {showHeadline &&
        (editableFields?.headlineKey ? (
          <EditableRichText
            fieldKey={editableFields.headlineKey}
            value={headline || ''}
            as={headlineAs}
            label="Section Headline"
            mediaAnchorSectionId={editableFields.sectionId}
            mediaAnchorElementId={
              editableFields.sectionId ? `${editableFields.sectionId}-intro-end` : undefined
            }
            accentClassName={theme === 'light' ? 'text-[#101323] underline decoration-[#98C810]' : 'text-[#C8F542]'}
            className={`font-extrabold tracking-[-0.02em] text-balance ${headlineScaleClass} ${baseHeadlineColor} ${headlineAlignClass}`}
            renderReadContent={(txt, defaultNode) => {
              if (/[*_={]/.test(txt) || ve?.activeTextStyles[editableFields.headlineKey!]) {
                return defaultNode;
              }
              return (
                <EditorialInlineText
                  segments={tokenizeEditorialEmphasis(txt, headlineEmphasis)}
                  theme={theme}
                />
              );
            }}
          />
        ) : (
          <EditorialHeadline
            text={headline || ''}
            emphasisRules={headlineEmphasis}
            theme={theme}
            as={headlineAs}
            scale={scale}
            align={align}
          />
        ))}

      {showEditableParagraphs ? (
        <div
          className={`space-y-3.5 sm:space-y-4 leading-[1.62] ${paraAlignClass} pt-1 sm:pt-2`}
        >
          {paragraphList.map((pText, idx) => {
            const pKey = editableFields?.paragraphKeys?.[idx];
            if (!pKey) {
              return pText.trim().length > 0 ? (
                <p key={idx} className={`${sizeClass} ${paraBaseColor} text-balance`}>
                  {pText}
                </p>
              ) : null;
            }
            return (
              <EditableRichText
                key={pKey}
                fieldKey={pKey}
                value={pText}
                as="p"
                label={`Intro Paragraph ${idx + 1}`}
                mediaAnchorSectionId={editableFields?.sectionId}
                mediaAnchorElementId={
                  editableFields?.sectionId
                    ? `${editableFields.sectionId}-intro-end`
                    : undefined
                }
                accentClassName={theme === 'light' ? 'text-[#101323] font-bold underline decoration-[#98C810]' : 'text-[#C8F542] font-bold'}
                className={`${sizeClass} ${paraBaseColor} text-balance`}
                onAddParagraphAfter={
                  editableFields?.sectionId
                    ? () =>
                        ve?.addInlineParagraphBlock(
                          editableFields.sectionId!,
                          `${editableFields.sectionId}-intro-end`,
                          ''
                        )
                    : undefined
                }
              />
            );
          })}
        </div>
      ) : (
        statements.length > 0 && (
          <EditorialStatementStream
            statements={statements}
            theme={theme}
            size={statementSize}
            align={align}
            className="pt-1 sm:pt-2"
          />
        )
      )}
    </div>
  );
};
