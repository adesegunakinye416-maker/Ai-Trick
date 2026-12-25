import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import {
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  resolveCroppedMediaFrame,
} from '../../utils/mediaLibrary';
import {
  TEXT_SIZE_OPTIONS,
  TextStyleOverride,
  getFocalPositionStyle,
  getReadableHighlightTextColor,
  getTextStyleSizeClass,
  isInlineMediaRenderable,
  parseRichInlineTokens,
  resolveRichTextSegmentText,
} from '../../utils/visualEditor';

const InlineMediaEmbed: React.FC<{
  mediaKey: string;
  onFailureChange?: (mediaKey: string, failed: boolean) => void;
}> = ({ mediaKey, onFailureChange }) => {
  const ve = useOptionalVisualEditor();
  const mediaMeta = ve?.activeMediaSettings[mediaKey];
  const isEditing = Boolean(ve?.isActivelyEditing);
  const rawUrl = mediaMeta?.inlineMediaUrl || '';
  const [failed, setFailed] = useState(false);

  const isVideo = mediaMeta?.inlineResourceType === 'video';
  const optimizedUrl = rawUrl
    ? getOptimizedCloudinaryUrl(rawUrl, {
        width: isVideo ? 960 : 960,
      }) || rawUrl
    : '';
  const responsiveImage =
    !isVideo && rawUrl
      ? getCloudinaryResponsiveImageAttrs(rawUrl, {
          widths: [420, 680, 960],
          sizes: '(max-width: 768px) 92vw, 768px',
        })
      : null;

  useEffect(() => {
    setFailed(false);
    onFailureChange?.(mediaKey, false);
  }, [optimizedUrl, mediaKey, onFailureChange]);

  const markFailed = () => {
    setFailed(true);
    onFailureChange?.(mediaKey, true);
  };

  if (!isEditing && (!rawUrl || mediaMeta?.hidden || failed)) {
    return null;
  }

  const posterUrl =
    mediaMeta?.posterUrl ||
    (isVideo && rawUrl ? getCloudinaryVideoPosterUrl(rawUrl, { width: 960 }) : '');

  const frame = resolveCroppedMediaFrame({
    url: rawUrl,
    explicitAspectRatio: mediaMeta?.aspectRatio,
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo ? '16:9' : 'auto',
    explicitObjectFit: mediaMeta?.objectFit,
    fallbackObjectFit: isVideo ? 'cover' : 'contain',
  });

  const widthClass =
    mediaMeta?.maxWidth === 'medium'
      ? 'max-w-lg'
      : mediaMeta?.maxWidth === 'large'
        ? 'max-w-3xl'
        : 'w-full';

  const focalPos = getFocalPositionStyle(mediaMeta?.focalPosition);

  const openInspector = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!ve) return;
    const aspect = mediaMeta?.aspectRatio;
    ve.openMediaInspector({
      kind: 'inline-text-media',
      mediaKey,
      title: mediaMeta?.inlineTitle || 'Write-Up Image or Video',
      defaultAspect:
        aspect === '16:9' ||
        aspect === '4:3' ||
        aspect === '1:1' ||
        aspect === '9:16' ||
        aspect === 'auto'
          ? aspect
          : isVideo
            ? '16:9'
            : 'auto',
      expectedType: 'any',
    });
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    ve?.removeInlineMedia(mediaKey);
  };

  if (!optimizedUrl || failed) {
    return (
      <span
        data-inline-media-key={mediaKey}
        data-testid={`inline-media-${mediaKey}`}
        onClick={openInspector}
        className={`relative block my-3 mx-auto ${widthClass} rounded-xl border border-dashed border-[#C8F542]/70 bg-[#101323]/85 px-4 py-6 text-center text-[#F5F6F8] cursor-pointer hover:border-[#C8F542]`}
      >
        <button
          type="button"
          onClick={handleRemove}
          aria-label="Remove media placeholder"
          className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md border border-red-400/40 bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-200 hover:bg-red-500/30 cursor-pointer"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          <span>Remove</span>
        </button>
        <span className="flex flex-col items-center justify-center gap-1.5">
          <ImageIcon className="h-5 w-5 text-[#C8F542]" aria-hidden="true" />
          <span className="text-xs font-bold">
            {mediaMeta?.inlineTitle || 'Inline Write-Up Media'}
          </span>
          <span className="text-[11px] text-[#9BA3B8]">
            {failed
              ? 'Media preview unavailable — click to upload or pick another Cloudinary asset'
              : 'Click to upload or select image / video from Cloudinary'}
          </span>
        </span>
      </span>
    );
  }

  return (
    <span
      data-inline-media-key={mediaKey}
      data-testid={`inline-media-${mediaKey}`}
      className={`block my-3 mx-auto ${widthClass}`}
    >
      <span
        style={frame.cssAspectRatio ? { aspectRatio: frame.cssAspectRatio } : undefined}
        className={`relative block overflow-hidden rounded-xl border border-current/15 shadow-md ${
          !isVideo && !frame.cssAspectRatio ? 'bg-transparent' : 'bg-black/90'
        } ${
          isEditing ? 'ring-1 ring-[#C8F542]/70' : ''
        }`}
      >
        {isEditing && (
          <span className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
            <button
              type="button"
              onClick={openInspector}
              className="inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-lg cursor-pointer"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Edit Media</span>
            </button>
            <button
              type="button"
              onClick={handleRemove}
              aria-label="Remove inline media"
              className="inline-flex items-center gap-1 rounded-lg border border-red-400/50 bg-[#101323]/92 px-2 py-1 text-[11px] font-bold text-red-200 shadow-lg hover:bg-red-500/30 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </span>
        )}

        {isVideo ? (
          <video
            key={optimizedUrl}
            src={optimizedUrl}
            poster={posterUrl || undefined}
            controls={mediaMeta?.controls ?? true}
            autoPlay={mediaMeta?.autoPlay ?? true}
            muted={mediaMeta?.muted ?? true}
            loop={mediaMeta?.loop ?? true}
            playsInline
            preload="metadata"
            onError={markFailed}
            onClick={(e) => {
              if (isEditing) openInspector(e);
            }}
            className={`block w-full ${frame.cssAspectRatio ? 'h-full' : 'max-h-[460px]'}`}
            style={{
              objectFit: frame.effectiveObjectFit,
              objectPosition: focalPos,
            }}
          />
        ) : (
          <img
            src={responsiveImage?.src || optimizedUrl}
            srcSet={responsiveImage?.srcSet}
            sizes={responsiveImage?.sizes}
            alt={mediaMeta?.inlineCaption || mediaMeta?.inlineTitle || 'Inline visual'}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={markFailed}
            onClick={(e) => {
              if (isEditing) openInspector(e);
            }}
            className={`block w-full ${frame.cssAspectRatio ? 'h-full' : 'h-auto'}`}
            style={{
              objectFit: frame.effectiveObjectFit,
              objectPosition: focalPos,
            }}
          />
        )}
      </span>
      {mediaMeta?.inlineCaption && (
        <span className="mt-1.5 block text-center text-xs opacity-75">
          {mediaMeta.inlineCaption}
        </span>
      )}
    </span>
  );
};

export interface RichTextRendererProps {
  text: string;
  textStyle?: TextStyleOverride;
  accentClassName?: string;
}

export const RichTextRenderer: React.FC<RichTextRendererProps> = ({
  text,
  textStyle,
  accentClassName = 'text-[#C8F542]',
}) => {
  const ve = useOptionalVisualEditor();
  const isEditing = Boolean(ve?.isActivelyEditing);
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});

  const handleFailureChange = React.useCallback((mediaKey: string, failed: boolean) => {
    setFailedKeys((prev) => {
      if (Boolean(prev[mediaKey]) === failed) return prev;
      if (!failed) {
        const next = { ...prev };
        delete next[mediaKey];
        return next;
      }
      return { ...prev, [mediaKey]: true };
    });
  }, []);

  const tokens = parseRichInlineTokens(text || '');
  if (tokens.length === 0) {
    return null;
  }

  const isMediaVisible = (mediaKey: string) =>
    isInlineMediaRenderable(ve?.activeMediaSettings[mediaKey], isEditing) &&
    (isEditing || !failedKeys[mediaKey]);

  let hasNewlines = false;

  const rendered = tokens.map((token, idx) => {
    if (token.mediaKey) {
      return (
        <InlineMediaEmbed
          key={`media-${token.mediaKey}-${idx}`}
          mediaKey={token.mediaKey}
          onFailureChange={handleFailureChange}
        />
      );
    }

    const displayText = resolveRichTextSegmentText(tokens, idx, isMediaVisible);
    if (!displayText) {
      return null;
    }
    if (displayText.includes('\n')) {
      hasNewlines = true;
    }

    let content: React.ReactNode = displayText;

    if (token.accent) {
      content = (
        <span className={`font-semibold ${accentClassName}`}>
          {content}
        </span>
      );
    }
    if (token.bold) {
      content = <strong className="font-bold">{content}</strong>;
    }
    if (token.italic) {
      content = <em className="italic">{content}</em>;
    }
    if (token.underline) {
      content = (
        <u className="underline decoration-[#C8F542] decoration-2 underline-offset-4">
          {content}
        </u>
      );
    }

    const tokenStyle: React.CSSProperties = {};
    if (token.fontSizePx) {
      tokenStyle.fontSize = `${token.fontSizePx}px`;
      tokenStyle.lineHeight = token.fontSizePx >= 28 ? 1.2 : 1.38;
    }

    if (token.highlight) {
      tokenStyle.backgroundColor = token.highlight;
      tokenStyle.color = token.color || getReadableHighlightTextColor(token.highlight);
      return (
        <mark
          key={idx}
          style={tokenStyle}
          className="inline rounded-[5px] px-1.5 py-0.5 font-semibold box-decoration-clone"
        >
          {content}
        </mark>
      );
    }

    if (token.color) {
      tokenStyle.color = token.color;
    }

    if (Object.keys(tokenStyle).length > 0) {
      return (
        <span
          key={idx}
          style={tokenStyle}
          data-inline-color={token.color ? token.color.toUpperCase() : undefined}
        >
          {content}
        </span>
      );
    }
    return <React.Fragment key={idx}>{content}</React.Fragment>;
  });

  if (hasNewlines) {
    return <span className="whitespace-pre-line">{rendered}</span>;
  }

  return <>{rendered}</>;
};

export function buildTextStyleProps(textStyle?: TextStyleOverride): {
  className: string;
  style?: React.CSSProperties;
} {
  if (!textStyle) {
    return { className: '' };
  }
  const parts: string[] = [];
  if (textStyle.bold) parts.push('!font-bold');
  if (textStyle.italic) parts.push('!italic');
  if (textStyle.underline) parts.push('underline underline-offset-4');
  if (textStyle.align === 'left') parts.push('!text-left');
  if (textStyle.align === 'center') parts.push('!text-center');
  if (textStyle.align === 'right') parts.push('!text-right');
  if (textStyle.fontSize && !textStyle.fontSizePx) {
    const sizeCls = getTextStyleSizeClass(textStyle.fontSize);
    if (sizeCls) parts.push(sizeCls);
  }

  const style: React.CSSProperties = {};
  if (textStyle.color) {
    style.color = textStyle.color;
  }

  // Always apply inline px fontSize when numeric or preset size is set so Tailwind text-* specificity never blocks resizing
  const presetPx = textStyle.fontSize
    ? TEXT_SIZE_OPTIONS.find((opt) => opt.id === textStyle.fontSize)?.px
    : undefined;
  const resolvedFontSizePx = textStyle.fontSizePx ?? presetPx;
  if (resolvedFontSizePx) {
    style.fontSize = `${resolvedFontSizePx}px`;
    if (resolvedFontSizePx >= 30) {
      style.lineHeight = 1.18;
    } else if (resolvedFontSizePx >= 22) {
      style.lineHeight = 1.35;
    }
  }

  return {
    className: parts.join(' '),
    style: Object.keys(style).length > 0 ? style : undefined,
  };
}
