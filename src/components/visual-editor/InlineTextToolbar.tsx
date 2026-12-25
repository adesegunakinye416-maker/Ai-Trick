import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Eraser,
  Highlighter,
  ImagePlus,
  Italic,
  Maximize2,
  MoveVertical,
  Palette,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Type,
  Underline,
  Undo2,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import type { BlockSpaceAfter } from '../../utils/pageBuilder';
import {
  HIGHLIGHT_COLOR_SWATCHES,
  InlineTokenKind,
  MAX_TEXT_FONT_SIZE_PX,
  MIN_TEXT_FONT_SIZE_PX,
  TEXT_COLOR_SWATCHES,
  TEXT_SIZE_OPTIONS,
  TextStyleAlign,
  TextStyleOverride,
  TextStyleSize,
} from '../../utils/visualEditor';

const QUICK_PX_SIZES = [14, 16, 18, 22, 26, 32, 40, 48, 56];

const SPACE_OPTIONS: Array<{ id: BlockSpaceAfter; label: string }> = [
  { id: 'tight', label: 'Tight' },
  { id: 'normal', label: 'Normal' },
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'spacious', label: 'Spacious' },
];

export interface InlineTextToolbarProps {
  label?: string;
  textStyle?: TextStyleOverride;
  selectedCharCount?: number;
  selectedInlineFontSizePx?: number | null;
  selectedInlineHighlightHex?: string;
  currentComputedFontSizePx?: number;
  allowFontSize?: boolean;
  supportsSplit?: boolean;
  canAddParagraph?: boolean;
  canAddMedia?: boolean;
  spaceAfter?: BlockSpaceAfter;
  canAddSpaceBlock?: boolean;
  canDelete?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onFormatToken: (kind: InlineTokenKind, optionArg?: string | number) => boolean | void;
  onUpdateStyle: (patch: Partial<TextStyleOverride>) => void;
  onSplitParagraph?: () => void;
  onAddParagraphAfter?: () => void;
  onAddMedia?: () => void;
  onChangeSpaceAfter?: (spaceAfter: BlockSpaceAfter) => void;
  onAddSpaceBlock?: () => void;
  onClearFormatting?: () => void;
  onOpenStudio?: () => void;
  onDelete?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onDone: () => void;
}

export const InlineTextToolbar: React.FC<InlineTextToolbarProps> = ({
  label,
  textStyle,
  selectedCharCount = 0,
  selectedInlineFontSizePx = null,
  selectedInlineHighlightHex = '',
  currentComputedFontSizePx = 18,
  allowFontSize = true,
  supportsSplit = false,
  canAddParagraph = false,
  canAddMedia = false,
  spaceAfter,
  canAddSpaceBlock = false,
  canDelete = false,
  canUndo,
  canRedo,
  onFormatToken,
  onUpdateStyle,
  onSplitParagraph,
  onAddParagraphAfter,
  onAddMedia,
  onChangeSpaceAfter,
  onAddSpaceBlock,
  onClearFormatting,
  onOpenStudio,
  onDelete,
  onUndo,
  onRedo,
  onDone,
}) => {
  const ve = useOptionalVisualEditor();
  const [openMenu, setOpenMenu] = useState<'color' | 'highlight' | 'size' | 'space' | null>(null);
  const [selectionHint, setSelectionHint] = useState<string | null>(null);

  const hasSelection = selectedCharCount > 0;

  useEffect(() => {
    if (hasSelection && selectionHint) {
      setSelectionHint(null);
    }
  }, [hasSelection, selectionHint]);

  const keepSelection = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const setAlign = (align: TextStyleAlign) => {
    onUpdateStyle({ align: textStyle?.align === align ? undefined : align });
  };

  const activeBlockSizePx =
    textStyle?.fontSizePx ??
    (textStyle?.fontSize
      ? TEXT_SIZE_OPTIONS.find((opt) => opt.id === textStyle.fontSize)?.px
      : undefined) ??
    currentComputedFontSizePx;

  const effectiveSizeReadout = hasSelection
    ? selectedInlineFontSizePx ?? activeBlockSizePx
    : activeBlockSizePx;

  const handleStepFontSize = (delta: number) => {
    const base = effectiveSizeReadout || 18;
    const step = base >= 30 ? delta * 2 : delta;
    const nextPx = Math.max(
      MIN_TEXT_FONT_SIZE_PX,
      Math.min(MAX_TEXT_FONT_SIZE_PX, Math.round(base + step))
    );
    if (hasSelection) {
      setSelectionHint(null);
      onFormatToken('fontSize', nextPx);
    } else {
      onUpdateStyle({ fontSizePx: nextPx, fontSize: undefined });
    }
  };

  const handleApplySpecificPx = (px?: number) => {
    if (hasSelection) {
      onFormatToken('fontSize', px ?? '');
    } else {
      onUpdateStyle({ fontSizePx: px, fontSize: undefined });
    }
  };

  const handleApplyPresetSize = (fontSize?: TextStyleSize) => {
    if (hasSelection) {
      const opt = TEXT_SIZE_OPTIONS.find((o) => o.id === fontSize);
      onFormatToken('fontSize', opt ? opt.px : '');
    } else {
      onUpdateStyle({ fontSize, fontSizePx: undefined });
    }
    setOpenMenu(null);
  };

  const handlePickHighlight = (hex: string) => {
    if (!hasSelection) {
      setSelectionHint(
        'Select or highlight only the exact words inside the text box first so unselected text stays untouched.'
      );
      return;
    }
    setSelectionHint(null);
    onFormatToken('highlight', hex);
    setOpenMenu(null);
  };

  const handlePickTextColor = (hex: string) => {
    setSelectionHint(null);
    if (hasSelection) {
      onFormatToken('color', hex);
    } else {
      onUpdateStyle({ color: hex || undefined });
    }
    setOpenMenu(null);
  };

  const toolbarNode = (
    <div
      data-testid="inline-text-toolbar"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={keepSelection}
      style={{
        letterSpacing: 'normal',
        textTransform: 'none',
        fontStyle: 'normal',
        fontWeight: 400,
      }}
      className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-[80] flex w-[min(97vw,920px)] flex-col gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#101323]/98 px-2 py-1.5 font-sans font-normal not-italic tracking-normal normal-case leading-normal text-left text-[#F5F6F8] shadow-2xl backdrop-blur-md"
    >
      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar">
        {label && (
          <span className="hidden lg:inline-block mr-0.5 max-w-[120px] shrink-0 truncate rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono-num uppercase tracking-wider text-[#C8F542]">
            {label}
          </span>
        )}

        {/* Quiet Auto-Publish Status */}
        {ve && (
          <span
            data-testid="toolbar-autopublish-status"
            className={`shrink-0 text-[10px] font-medium whitespace-nowrap mr-0.5 ${
              ve.autoPublishState === 'error'
                ? 'text-red-300'
                : ve.autoPublishState === 'saving' || ve.isPublishing || ve.hasUnsavedChanges
                  ? 'text-amber-200'
                  : 'text-[#C8F542]/90'
            }`}
          >
            {ve.autoPublishState === 'error'
              ? 'Retry'
              : ve.autoPublishState === 'saving' || ve.isPublishing
                ? 'Publishing…'
                : ve.hasUnsavedChanges
                  ? 'Saving…'
                  : 'Live'}
          </span>
        )}

        {/* Selection Scope Indicator */}
        <span
          data-testid="toolbar-selection-scope"
          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-mono-num font-semibold whitespace-nowrap ${
            hasSelection
              ? 'bg-[#C8F542] text-[#101323]'
              : 'bg-white/10 text-[#9BA3B8]'
          }`}
        >
          {hasSelection ? `${selectedCharCount}ch` : 'Block'}
        </span>

        {/* Bold / Italic / Underline */}
        <button
          type="button"
          title={hasSelection ? 'Bold selected words' : 'Toggle bold on block'}
          aria-label="Bold"
          onMouseDown={keepSelection}
          onClick={() => onFormatToken('bold')}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
            textStyle?.bold
              ? 'bg-[#C8F542] text-[#101323]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={hasSelection ? 'Italicize selected words' : 'Toggle italic on block'}
          aria-label="Italic"
          onMouseDown={keepSelection}
          onClick={() => onFormatToken('italic')}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
            textStyle?.italic
              ? 'bg-[#C8F542] text-[#101323]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={hasSelection ? 'Underline selected words' : 'Toggle underline on block'}
          aria-label="Underline"
          onMouseDown={keepSelection}
          onClick={() => onFormatToken('underline')}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
            textStyle?.underline
              ? 'bg-[#C8F542] text-[#101323]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <Underline className="h-3.5 w-3.5" />
        </button>

        {/* Highlight ONLY selected words */}
        <button
          type="button"
          title="Highlight only selected text"
          aria-label="Highlight selected text"
          data-testid="toolbar-highlight-btn"
          onMouseDown={keepSelection}
          onClick={() => {
            if (!hasSelection) {
              setSelectionHint(
                'Select or drag across the specific words inside the text first to highlight only those words.'
              );
              setOpenMenu('highlight');
            } else {
              setSelectionHint(null);
              setOpenMenu(openMenu === 'highlight' ? null : 'highlight');
            }
          }}
          className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
            openMenu === 'highlight' || selectedInlineHighlightHex
              ? 'bg-[#C8F542] text-[#101323]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <Highlighter className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Highlight</span>
        </button>

        <span className="mx-0.5 h-5 w-px bg-white/15" />

        {/* Alignment */}
        <button
          type="button"
          title="Align left"
          aria-label="Align left"
          onMouseDown={keepSelection}
          onClick={() => setAlign('left')}
          className={`inline-flex h-8 w-7 items-center justify-center rounded-lg text-xs cursor-pointer ${
            textStyle?.align === 'left'
              ? 'bg-[#C8F542] text-[#101323]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <AlignLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Align center"
          aria-label="Align center"
          onMouseDown={keepSelection}
          onClick={() => setAlign('center')}
          className={`inline-flex h-8 w-7 items-center justify-center rounded-lg text-xs cursor-pointer ${
            textStyle?.align === 'center'
              ? 'bg-[#C8F542] text-[#101323]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Align right"
          aria-label="Align right"
          onMouseDown={keepSelection}
          onClick={() => setAlign('right')}
          className={`inline-flex h-8 w-7 items-center justify-center rounded-lg text-xs cursor-pointer ${
            textStyle?.align === 'right'
              ? 'bg-[#C8F542] text-[#101323]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <AlignRight className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-5 w-px bg-white/15" />

        {/* Granular Text Size (A- / px / A+ & Presets) */}
        {allowFontSize && (
          <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#161A2E]">
            <button
              type="button"
              title="Decrease text size"
              aria-label="Decrease text size"
              data-testid="toolbar-size-decrease"
              onMouseDown={keepSelection}
              onClick={() => handleStepFontSize(-2)}
              className="inline-flex h-8 items-center justify-center px-2 text-xs font-bold text-[#F5F6F8] hover:bg-white/10 rounded-l-lg cursor-pointer"
            >
              A-
            </button>
            <button
              type="button"
              title="Font size presets"
              aria-label="Font size presets"
              data-testid="toolbar-size-menu-btn"
              onMouseDown={keepSelection}
              onClick={() => {
                setSelectionHint(null);
                setOpenMenu(openMenu === 'size' ? null : 'size');
              }}
              className={`inline-flex h-8 items-center gap-1 px-2 text-xs font-mono-num font-semibold border-x border-white/10 cursor-pointer whitespace-nowrap ${
                openMenu === 'size' || textStyle?.fontSizePx || textStyle?.fontSize || selectedInlineFontSizePx
                  ? 'bg-[#C8F542]/20 text-[#C8F542]'
                  : 'hover:bg-white/10 text-[#F5F6F8]'
              }`}
            >
              <Type className="h-3 w-3" />
              <span>{effectiveSizeReadout}px</span>
            </button>
            <button
              type="button"
              title="Increase text size"
              aria-label="Increase text size"
              data-testid="toolbar-size-increase"
              onMouseDown={keepSelection}
              onClick={() => handleStepFontSize(2)}
              className="inline-flex h-8 items-center justify-center px-2 text-xs font-bold text-[#C8F542] hover:bg-white/10 rounded-r-lg cursor-pointer"
            >
              A+
            </button>
          </div>
        )}

        {/* Text Color */}
        <button
          type="button"
          title={hasSelection ? 'Color selected text' : 'Text color'}
          aria-label="Text color"
          onMouseDown={keepSelection}
          onClick={() => {
            setSelectionHint(null);
            setOpenMenu(openMenu === 'color' ? null : 'color');
          }}
          className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
            openMenu === 'color' || textStyle?.color
              ? 'bg-[#C8F542]/20 text-[#C8F542]'
              : 'hover:bg-white/10 text-[#F5F6F8]'
          }`}
        >
          <Palette className="h-3.5 w-3.5" />
          <span
            className="h-3 w-3 rounded-full border border-white/40"
            style={{ backgroundColor: textStyle?.color || 'transparent' }}
          />
        </button>

        <span className="mx-0.5 h-5 w-px bg-white/15" />

        {/* Add Image or Video directly to this text */}
        {canAddMedia && onAddMedia && (
          <button
            type="button"
            title="Attach or insert an image or video with this text"
            aria-label="Add image or video"
            data-testid="toolbar-add-media-btn"
            onMouseDown={keepSelection}
            onClick={onAddMedia}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#C8F542]/45 bg-[#C8F542]/15 px-2.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/25 cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>+ Media</span>
          </button>
        )}

        {/* Spacing control */}
        {(onChangeSpaceAfter || (canAddSpaceBlock && onAddSpaceBlock)) && (
          <button
            type="button"
            title="Adjust or add vertical spacing"
            aria-label="Adjust spacing"
            data-testid="toolbar-space-btn"
            onMouseDown={keepSelection}
            onClick={() => {
              setSelectionHint(null);
              setOpenMenu(openMenu === 'space' ? null : 'space');
            }}
            className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              openMenu === 'space' || (spaceAfter && spaceAfter !== 'normal')
                ? 'bg-[#C8F542]/20 text-[#C8F542]'
                : 'hover:bg-white/10 text-[#F5F6F8]'
            }`}
          >
            <MoveVertical className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Space</span>
          </button>
        )}

        {/* Paragraph / Split / Delete */}
        {supportsSplit && onSplitParagraph && (
          <button
            type="button"
            title="Split paragraph at cursor"
            aria-label="Split paragraph"
            onMouseDown={keepSelection}
            onClick={onSplitParagraph}
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#F5F6F8] hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <Scissors className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Split</span>
          </button>
        )}

        {canAddParagraph && onAddParagraphAfter && (
          <button
            type="button"
            title="Add new paragraph below"
            aria-label="Add paragraph below"
            onMouseDown={keepSelection}
            onClick={onAddParagraphAfter}
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#C8F542] hover:bg-[#C8F542]/15 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Para</span>
          </button>
        )}

        {onClearFormatting && (
          <button
            type="button"
            title="Clear messy formatting (keeps text and images)"
            aria-label="Clear formatting"
            data-testid="toolbar-clear-format-btn"
            onMouseDown={keepSelection}
            onClick={onClearFormatting}
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#9BA3B8] hover:bg-white/10 hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Clear</span>
          </button>
        )}

        {onOpenStudio && (
          <button
            type="button"
            title="Open spacious Write-Up Studio with live side-by-side preview"
            aria-label="Open Write-Up Studio"
            data-testid="toolbar-open-studio-btn"
            onMouseDown={keepSelection}
            onClick={onOpenStudio}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/20 bg-[#161A2E] px-2.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542] hover:text-[#C8F542] cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Studio</span>
          </button>
        )}

        {canDelete && onDelete && (
          <button
            type="button"
            title="Delete or clear text"
            aria-label="Delete text"
            onMouseDown={keepSelection}
            onClick={onDelete}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-300 hover:bg-red-500/20 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}

        <span className="mx-0.5 h-5 w-px bg-white/15" />

        {/* Undo / Redo / Done */}
        <button
          type="button"
          disabled={!canUndo}
          title="Undo"
          aria-label="Undo edit"
          onMouseDown={keepSelection}
          onClick={onUndo}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          title="Redo"
          aria-label="Redo edit"
          onMouseDown={keepSelection}
          onClick={onRedo}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title="Finish editing this text"
          aria-label="Done editing text"
          onMouseDown={keepSelection}
          onClick={onDone}
          className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg bg-[#C8F542] px-2.5 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer whitespace-nowrap"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Done</span>
        </button>
      </div>

      {selectionHint && (
        <div
          data-testid="toolbar-selection-hint"
          className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-200"
        >
          {selectionHint}
        </div>
      )}

      {/* Expandable Highlight Sub-Bar */}
      {openMenu === 'highlight' && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-1.5">
          <span className="text-[11px] font-medium text-[#9BA3B8] mr-1">
            {hasSelection
              ? 'Highlight selected words:'
              : 'Select words first to highlight:'}
          </span>
          {HIGHLIGHT_COLOR_SWATCHES.map((swatch) => {
            const active =
              hasSelection && selectedInlineHighlightHex === swatch.hex;
            return (
              <button
                key={swatch.label}
                type="button"
                title={swatch.label}
                onMouseDown={keepSelection}
                onClick={() => handlePickHighlight(swatch.hex)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] cursor-pointer ${
                  active
                    ? 'border-[#C8F542] bg-[#C8F542]/20 text-[#C8F542]'
                    : 'border-white/15 bg-[#161A2E] text-[#F5F6F8] hover:border-white/40'
                }`}
              >
                {swatch.hex ? (
                  <span
                    className="h-3 w-3 rounded-sm border border-black/20"
                    style={{ backgroundColor: swatch.hex }}
                  />
                ) : (
                  <span className="text-[10px]">✕</span>
                )}
                <span>{swatch.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Expandable Text Color Sub-Bar */}
      {openMenu === 'color' && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-1.5">
          <span className="text-[11px] font-medium text-[#9BA3B8] mr-1">
            {hasSelection
              ? 'Color selected words:'
              : 'Whole block color (select words for partial):'}
          </span>
          {TEXT_COLOR_SWATCHES.map((swatch) => {
            const active = !hasSelection && (textStyle?.color || '') === swatch.hex;
            return (
              <button
                key={swatch.label}
                type="button"
                title={swatch.label}
                onMouseDown={keepSelection}
                onClick={() => handlePickTextColor(swatch.hex)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer ${
                  active
                    ? 'border-[#C8F542] bg-[#C8F542]/15 text-[#C8F542]'
                    : 'border-white/15 bg-[#161A2E] text-[#F5F6F8] hover:border-white/40'
                }`}
              >
                {swatch.hex ? (
                  <span
                    className="h-3 w-3 rounded-full border border-white/30"
                    style={{ backgroundColor: swatch.hex }}
                  />
                ) : (
                  <span className="text-[10px]">Auto</span>
                )}
                <span className="hidden sm:inline">{swatch.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Expandable Font Size Sub-Bar */}
      {openMenu === 'size' && (
        <div className="flex flex-wrap items-center gap-1 border-t border-white/10 pt-1.5">
          <span className="text-[11px] font-medium text-[#9BA3B8] mr-1">
            {hasSelection ? 'Selected words size:' : 'Text size:'}
          </span>
          <button
            type="button"
            onMouseDown={keepSelection}
            onClick={() => handleApplySpecificPx(undefined)}
            className={`rounded-md border px-2 py-1 text-[11px] cursor-pointer ${
              !hasSelection && !textStyle?.fontSize && !textStyle?.fontSizePx
                ? 'border-[#C8F542] bg-[#C8F542]/15 text-[#C8F542]'
                : 'border-white/15 bg-[#161A2E] text-[#F5F6F8]'
            }`}
          >
            Default
          </button>
          {QUICK_PX_SIZES.map((px) => {
            const active =
              (hasSelection && selectedInlineFontSizePx === px) ||
              (!hasSelection && textStyle?.fontSizePx === px);
            return (
              <button
                key={px}
                type="button"
                onMouseDown={keepSelection}
                onClick={() => handleApplySpecificPx(px)}
                className={`rounded-md border px-2 py-1 text-[11px] font-mono-num font-semibold cursor-pointer ${
                  active
                    ? 'border-[#C8F542] bg-[#C8F542] text-[#101323]'
                    : 'border-white/15 bg-[#161A2E] text-[#F5F6F8] hover:border-white/40'
                }`}
              >
                {px}px
              </button>
            );
          })}
          <span className="mx-1 h-4 w-px bg-white/15" />
          {TEXT_SIZE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onMouseDown={keepSelection}
              onClick={() => handleApplyPresetSize(opt.id)}
              className={`rounded-md border px-1.5 py-1 text-[10px] font-semibold cursor-pointer ${
                !hasSelection && textStyle?.fontSize === opt.id
                  ? 'border-[#C8F542] bg-[#C8F542] text-[#101323]'
                  : 'border-white/15 bg-[#161A2E] text-[#F5F6F8] hover:border-white/40'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Expandable Spacing Sub-Bar */}
      {openMenu === 'space' && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-1.5">
          {onChangeSpaceAfter && (
            <>
              <span className="text-[11px] font-medium text-[#9BA3B8] mr-1">
                Spacing below:
              </span>
              {SPACE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onMouseDown={keepSelection}
                  onClick={() => {
                    onChangeSpaceAfter(opt.id);
                    setOpenMenu(null);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    (spaceAfter || 'normal') === opt.id
                      ? 'border-[#C8F542] bg-[#C8F542] text-[#101323]'
                      : 'border-white/15 bg-[#161A2E] text-[#F5F6F8] hover:border-white/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </>
          )}
          {canAddSpaceBlock && onAddSpaceBlock && (
            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => {
                onAddSpaceBlock();
                setOpenMenu(null);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#C8F542]/45 bg-[#C8F542]/15 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] hover:bg-[#C8F542]/25 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>Insert Blank Space Below</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(toolbarNode, document.body);
  }
  return toolbarNode;
};
