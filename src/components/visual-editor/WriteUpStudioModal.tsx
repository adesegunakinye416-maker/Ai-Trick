import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Columns2,
  Eraser,
  Eye,
  Highlighter,
  ImagePlus,
  Italic,
  Palette,
  PenLine,
  Redo2,
  Type,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import {
  countRichDocMedia,
  countRichDocWords,
  createSafeInlineMediaKey,
} from '../../utils/richDocEditor';
import {
  HIGHLIGHT_COLOR_SWATCHES,
  InlineTokenKind,
  MAX_TEXT_FONT_SIZE_PX,
  MIN_TEXT_FONT_SIZE_PX,
  TEXT_COLOR_SWATCHES,
  TEXT_SIZE_OPTIONS,
  TextStyleAlign,
  TextStyleOverride,
} from '../../utils/visualEditor';
import { RichTextRenderer, buildTextStyleProps } from './RichTextRenderer';
import {
  VisualSelectionStats,
  VisualWriteUpEditor,
  VisualWriteUpEditorHandle,
} from './VisualWriteUpEditor';

const QUICK_PX_SIZES = [14, 16, 18, 20, 22, 26, 30, 36, 44];

export interface WriteUpStudioModalProps {
  isOpen: boolean;
  label: string;
  value: string;
  textStyle?: TextStyleOverride;
  accentClassName?: string;
  onChange: (nextMarkup: string) => void;
  onUpdateStyle?: (patch: Partial<TextStyleOverride>) => void;
  onClose: () => void;
}

type StudioViewMode = 'write' | 'split' | 'preview';

export const WriteUpStudioModal: React.FC<WriteUpStudioModalProps> = ({
  isOpen,
  label,
  value,
  textStyle,
  accentClassName = 'text-[#C8F542]',
  onChange,
  onUpdateStyle,
  onClose,
}) => {
  const ve = useOptionalVisualEditor();
  const editorRef = useRef<VisualWriteUpEditorHandle | null>(null);
  const [viewMode, setViewMode] = useState<StudioViewMode>('split');
  const [openMenu, setOpenMenu] = useState<'size' | 'color' | 'highlight' | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [stats, setStats] = useState<VisualSelectionStats>({
    selectedCharCount: 0,
    selectedInlineFontSizePx: null,
    selectedInlineHighlightHex: '',
  });

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (stats.selectedCharCount > 0 && hint) {
      setHint(null);
    }
  }, [stats.selectedCharCount, hint]);

  if (!isOpen || !ve) return null;

  const hasSelection = stats.selectedCharCount > 0;
  const activeBlockSizePx =
    textStyle?.fontSizePx ??
    (textStyle?.fontSize
      ? TEXT_SIZE_OPTIONS.find((opt) => opt.id === textStyle.fontSize)?.px
      : undefined) ??
    18;
  const effectiveSizeReadout = hasSelection
    ? stats.selectedInlineFontSizePx ?? activeBlockSizePx
    : activeBlockSizePx;

  const styleProps = buildTextStyleProps(textStyle);
  const wordCount = countRichDocWords(value);
  const mediaCount = countRichDocMedia(value);

  const keepSelection = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const applyFormat = (kind: InlineTokenKind, optionArg?: string | number) => {
    if (!hasSelection && (kind === 'bold' || kind === 'italic' || kind === 'underline')) {
      if (onUpdateStyle) {
        onUpdateStyle({ [kind]: !textStyle?.[kind] });
        return;
      }
    }
    if (!hasSelection && kind === 'fontSize') {
      const px =
        typeof optionArg === 'number'
          ? optionArg
          : optionArg === '' || optionArg === 'reset'
            ? undefined
            : Number(optionArg);
      onUpdateStyle?.({ fontSizePx: px, fontSize: undefined });
      return;
    }
    if (!hasSelection && kind === 'color') {
      const hex = String(optionArg ?? '');
      onUpdateStyle?.({ color: hex || undefined });
      return;
    }
    if (!hasSelection) {
      setHint('Highlight the exact words you want to format first.');
      return;
    }
    setHint(null);
    editorRef.current?.applyFormat(kind, optionArg);
  };

  const handleStepSize = (delta: number) => {
    const base = effectiveSizeReadout || 18;
    const nextPx = Math.max(
      MIN_TEXT_FONT_SIZE_PX,
      Math.min(MAX_TEXT_FONT_SIZE_PX, Math.round(base + delta))
    );
    applyFormat('fontSize', nextPx);
  };

  const handleAlign = (align: TextStyleAlign) => {
    onUpdateStyle?.({ align: textStyle?.align === align ? undefined : align });
  };

  const openMediaPickerForKey = (mediaKey: string) => {
    const meta = ve.activeMediaSettings[mediaKey];
    ve.openMediaInspector({
      kind: 'inline-text-media',
      mediaKey,
      title: meta?.inlineTitle || `Media in ${label || 'Write-Up'}`,
      defaultAspect: 'auto',
      expectedType: 'any',
    });
  };

  const handleInsertMedia = () => {
    const mediaKey = createSafeInlineMediaKey();
    ve.updateMediaSettings(mediaKey, {
      aspectRatio: 'auto',
      objectFit: 'contain',
      maxWidth: 'full',
      autoPlay: true,
      muted: true,
      loop: true,
      controls: true,
      inlineTitle: `Media in ${label || 'Write-Up'}`,
    });
    if (viewMode === 'preview') {
      setViewMode('write');
      requestAnimationFrame(() => {
        editorRef.current?.insertMediaCardAtCursor(mediaKey);
      });
    } else {
      editorRef.current?.insertMediaCardAtCursor(mediaKey);
    }
    ve.refreshMediaLibrary();
    openMediaPickerForKey(mediaKey);
  };

  const handleClearFormatting = () => {
    editorRef.current?.clearAllFormatting();
    onUpdateStyle?.({
      bold: undefined,
      italic: undefined,
      underline: undefined,
      color: undefined,
      fontSize: undefined,
      fontSizePx: undefined,
    });
    setHint('Cleared all formatting. Text and images were kept intact.');
  };

  const modalNode = (
    <div
      data-testid="writeup-studio-modal"
      className="fixed inset-0 z-[90] flex flex-col bg-[#0B0D18]/96 text-[#F5F6F8] backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Write-Up Studio: ${label || 'Write-Up'}`}
    >
      {/* Clean Single-Row Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#101323] px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 className="truncate text-sm sm:text-base font-bold text-[#F5F6F8]">
            {label || 'Write-Up Studio'}
          </h2>
          <p className="hidden sm:block text-xs text-[#9BA3B8]">
            Visual write-up editor — format text and drop images without any code tags.
          </p>
        </div>

        {/* View Mode Segmented Switch */}
        <div className="flex items-center gap-1 rounded-lg bg-[#0B0D18] p-1 border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('write')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'write'
                ? 'bg-[#1D223A] text-[#C8F542]'
                : 'text-[#9BA3B8] hover:text-[#F5F6F8]'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Write</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`hidden md:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'split'
                ? 'bg-[#1D223A] text-[#C8F542]'
                : 'text-[#9BA3B8] hover:text-[#F5F6F8]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('preview')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'preview'
                ? 'bg-[#1D223A] text-[#C8F542]'
                : 'text-[#9BA3B8] hover:text-[#F5F6F8]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C8F542] px-3.5 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer whitespace-nowrap"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Done</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Write-Up Studio"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#161A2E] text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Calm Formatting Bar */}
      {viewMode !== 'preview' && (
        <div
          onMouseDown={keepSelection}
          className="border-b border-white/10 bg-[#13172B] px-4 py-2 sm:px-6"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-[#9BA3B8] whitespace-nowrap">
              {hasSelection ? `${stats.selectedCharCount} chars selected` : 'Whole block'}
            </span>

            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => applyFormat('bold')}
              aria-label="Bold"
              title="Bold (Ctrl+B)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => applyFormat('italic')}
              aria-label="Italic"
              title="Italic (Ctrl+I)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => applyFormat('underline')}
              aria-label="Underline"
              title="Underline (Ctrl+U)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
            >
              <Underline className="h-4 w-4" />
            </button>

            <span className="mx-1 h-5 w-px bg-white/10" />

            <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#101323]">
              <button
                type="button"
                onMouseDown={keepSelection}
                onClick={() => handleStepSize(-2)}
                aria-label="Decrease text size"
                className="h-8 px-2 text-xs font-bold text-[#F5F6F8] hover:bg-white/10 rounded-l-lg cursor-pointer"
              >
                A-
              </button>
              <button
                type="button"
                onMouseDown={keepSelection}
                onClick={() => setOpenMenu(openMenu === 'size' ? null : 'size')}
                className="inline-flex h-8 items-center gap-1 border-x border-white/10 px-2.5 text-xs font-mono tabular-nums font-semibold text-[#C8F542] hover:bg-white/10 cursor-pointer"
              >
                <Type className="h-3.5 w-3.5" />
                <span>{effectiveSizeReadout}px</span>
              </button>
              <button
                type="button"
                onMouseDown={keepSelection}
                onClick={() => handleStepSize(2)}
                aria-label="Increase text size"
                className="h-8 px-2 text-xs font-bold text-[#C8F542] hover:bg-white/10 rounded-r-lg cursor-pointer"
              >
                A+
              </button>
            </div>

            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => setOpenMenu(openMenu === 'color' ? null : 'color')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                openMenu === 'color'
                  ? 'bg-[#C8F542]/20 text-[#C8F542]'
                  : 'text-[#F5F6F8] hover:bg-white/10'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Color</span>
            </button>

            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => setOpenMenu(openMenu === 'highlight' ? null : 'highlight')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                openMenu === 'highlight'
                  ? 'bg-[#C8F542]/20 text-[#C8F542]'
                  : 'text-[#F5F6F8] hover:bg-white/10'
              }`}
            >
              <Highlighter className="h-3.5 w-3.5" />
              <span>Highlight</span>
            </button>

            {onUpdateStyle && (
              <>
                <span className="mx-1 h-5 w-px bg-white/10" />
                <button
                  type="button"
                  onMouseDown={keepSelection}
                  onClick={() => handleAlign('left')}
                  aria-label="Align left"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
                    textStyle?.align === 'left'
                      ? 'bg-[#C8F542] text-[#101323]'
                      : 'text-[#F5F6F8] hover:bg-white/10'
                  }`}
                >
                  <AlignLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={keepSelection}
                  onClick={() => handleAlign('center')}
                  aria-label="Align center"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
                    textStyle?.align === 'center'
                      ? 'bg-[#C8F542] text-[#101323]'
                      : 'text-[#F5F6F8] hover:bg-white/10'
                  }`}
                >
                  <AlignCenter className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={keepSelection}
                  onClick={() => handleAlign('right')}
                  aria-label="Align right"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
                    textStyle?.align === 'right'
                      ? 'bg-[#C8F542] text-[#101323]'
                      : 'text-[#F5F6F8] hover:bg-white/10'
                  }`}
                >
                  <AlignRight className="h-4 w-4" />
                </button>
              </>
            )}

            <span className="mx-1 h-5 w-px bg-white/10" />

            <button
              type="button"
              data-testid="studio-insert-media-btn"
              onMouseDown={keepSelection}
              onClick={handleInsertMedia}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#C8F542]/45 bg-[#C8F542]/12 px-3 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/20 cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Upload Media</span>
            </button>

            <button
              type="button"
              data-testid="studio-clear-format-btn"
              onMouseDown={keepSelection}
              onClick={handleClearFormatting}
              title="Strip all messy formatting while keeping text and images"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#9BA3B8] hover:bg-white/10 hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap"
            >
              <Eraser className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear Format</span>
            </button>

            <div className="ml-auto flex items-center gap-0.5">
              <button
                type="button"
                disabled={!ve.canUndo}
                onMouseDown={keepSelection}
                onClick={ve.undo}
                aria-label="Undo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={!ve.canRedo}
                onMouseDown={keepSelection}
                onClick={ve.redo}
                aria-label="Redo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Expandable Option Rows */}
          {openMenu === 'size' && (
            <div className="mx-auto mt-2 flex max-w-6xl flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
              <button
                type="button"
                onMouseDown={keepSelection}
                onClick={() => {
                  applyFormat('fontSize', '');
                  setOpenMenu(null);
                }}
                className="rounded-md border border-white/15 bg-[#101323] px-2.5 py-1 text-xs text-[#F5F6F8] hover:border-[#C8F542] cursor-pointer"
              >
                Default
              </button>
              {QUICK_PX_SIZES.map((px) => (
                <button
                  key={px}
                  type="button"
                  onMouseDown={keepSelection}
                  onClick={() => {
                    applyFormat('fontSize', px);
                    setOpenMenu(null);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-xs font-mono tabular-nums font-semibold cursor-pointer ${
                    effectiveSizeReadout === px
                      ? 'border-[#C8F542] bg-[#C8F542] text-[#101323]'
                      : 'border-white/15 bg-[#101323] text-[#F5F6F8] hover:border-white/40'
                  }`}
                >
                  {px}px
                </button>
              ))}
            </div>
          )}

          {openMenu === 'color' && (
            <div className="mx-auto mt-2 flex max-w-6xl flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
              {TEXT_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.label}
                  type="button"
                  onMouseDown={keepSelection}
                  onClick={() => {
                    applyFormat('color', swatch.hex);
                    setOpenMenu(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#101323] px-2.5 py-1 text-xs text-[#F5F6F8] hover:border-[#C8F542] cursor-pointer"
                >
                  {swatch.hex ? (
                    <span
                      className="h-3 w-3 rounded-full border border-white/30"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ) : (
                    <span className="text-[10px]">Auto</span>
                  )}
                  <span>{swatch.label}</span>
                </button>
              ))}
            </div>
          )}

          {openMenu === 'highlight' && (
            <div className="mx-auto mt-2 flex max-w-6xl flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
              {HIGHLIGHT_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.label}
                  type="button"
                  onMouseDown={keepSelection}
                  onClick={() => {
                    applyFormat('highlight', swatch.hex);
                    setOpenMenu(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#101323] px-2.5 py-1 text-xs text-[#F5F6F8] hover:border-[#C8F542] cursor-pointer"
                >
                  {swatch.hex ? (
                    <span
                      className="h-3 w-3 rounded-sm border border-black/20"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ) : (
                    <span className="text-[10px]">Clear</span>
                  )}
                  <span>{swatch.label}</span>
                </button>
              ))}
            </div>
          )}

          {hint && (
            <p className="mx-auto mt-2 max-w-6xl text-xs text-[#C8F542]">{hint}</p>
          )}
        </div>
      )}

      {/* Main Writing & Live Preview Workspace */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
        <div
          className={`mx-auto grid gap-6 ${
            viewMode === 'split'
              ? 'max-w-6xl md:grid-cols-2 items-start'
              : 'max-w-3xl'
          }`}
        >
          {viewMode !== 'preview' && (
            <div className="rounded-2xl border border-white/10 bg-[#14182B] p-5 sm:p-8 shadow-xl">
              <p className="mb-4 text-xs font-medium text-[#9BA3B8]">
                Write naturally — press Enter for a new line or click Upload Media to drop images or videos right where your cursor is.
              </p>
              <VisualWriteUpEditor
                ref={editorRef}
                value={value}
                onChange={onChange}
                mediaSettings={ve.activeMediaSettings}
                accentClassName={accentClassName}
                testId="studio-visual-editor"
                placeholder="Start typing your write-up here..."
                minHeightPx={360}
                autoFocus={isOpen}
                style={{
                  fontSize: styleProps.style?.fontSize || '17px',
                  lineHeight: styleProps.style?.lineHeight || 1.75,
                  color: styleProps.style?.color || '#F5F6F8',
                  textAlign: textStyle?.align || 'left',
                  fontWeight: textStyle?.bold ? 700 : 400,
                  fontStyle: textStyle?.italic ? 'italic' : 'normal',
                  textDecoration: textStyle?.underline ? 'underline' : 'none',
                }}
                onSelectionStatsChange={setStats}
                onEditMedia={openMediaPickerForKey}
                onRemoveMedia={(key) => ve.removeInlineMedia(key)}
                onRequestDone={onClose}
              />
            </div>
          )}

          {(viewMode === 'preview' || viewMode === 'split') && (
            <div
              data-testid="studio-live-preview"
              className="rounded-2xl border border-white/10 bg-[#101323] p-5 sm:p-8"
            >
              <p className="mb-4 text-xs font-medium text-[#9BA3B8]">
                Live page preview
              </p>
              <div
                className={`text-[17px] leading-relaxed text-[#F5F6F8] ${styleProps.className}`}
                style={styleProps.style}
              >
                {value.trim().length > 0 ? (
                  <RichTextRenderer
                    text={value}
                    textStyle={textStyle}
                    accentClassName={accentClassName}
                  />
                ) : (
                  <span className="italic opacity-45">
                    Your live formatted preview will appear here as you type.
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quiet Footer Metadata Bar (zero pills) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#101323] px-4 py-2.5 text-xs text-[#9BA3B8] sm:px-6">
        <div className="flex items-center gap-2 tabular-nums">
          <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {mediaCount} {mediaCount === 1 ? 'image/video' : 'images/videos'}
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              ve.autoPublishState === 'error'
                ? 'text-red-300'
                : ve.autoPublishState === 'saving' || ve.isPublishing || ve.hasUnsavedChanges
                  ? 'text-amber-200'
                  : 'text-[#C8F542]'
            }
          >
            {ve.autoPublishState === 'error'
              ? 'Auto-publish failed — check connection'
              : ve.autoPublishState === 'saving' || ve.isPublishing
                ? 'Publishing live…'
                : ve.hasUnsavedChanges
                  ? 'Saving live…'
                  : 'Published live automatically'}
          </span>
        </div>
        <div className="hidden sm:block">
          Ctrl+B bold · Ctrl+I italic · Ctrl+U underline · Esc done
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
