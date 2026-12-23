import React, { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import type { BlockSpaceAfter } from '../../utils/pageBuilder';
import {
  InlineTokenKind,
  VisualEditorDraftSnapshot,
  applyInlineTokenToSelection,
  extractSelectionInlineHighlight,
  extractSelectionInlineSizePx,
  splitParagraphAtOffset,
} from '../../utils/visualEditor';
import { InlineTextToolbar } from './InlineTextToolbar';
import { RichTextRenderer, buildTextStyleProps } from './RichTextRenderer';

export interface EditableRichTextProps {
  /** Key in LANDING_COPY_FIELDS / overrides. If omitted, provide value + onChange directly. */
  fieldKey?: string;
  /** Key in visualEditorMeta.textStyles (defaults to fieldKey). */
  styleKey?: string;
  value: string;
  onChange?: (nextValue: string, pushUndo?: boolean) => void;
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'div';
  className?: string;
  accentClassName?: string;
  multiline?: boolean;
  allowFontSize?: boolean;
  supportsSplit?: boolean;
  onSplitParagraph?: (firstPart: string, secondPart: string) => void;
  onAddParagraphAfter?: () => void;
  /** Insert an image or video strictly at the active blinking cursor position. */
  onAddMedia?: (cursorOffset: number, currentText: string) => void;
  /** Optional spacing override below this text block. */
  spaceAfter?: BlockSpaceAfter;
  onChangeSpaceAfter?: (spaceAfter: BlockSpaceAfter) => void;
  /** Optional fallback section / anchor for inserting media or blank space blocks from built-in copy. */
  mediaAnchorSectionId?: string;
  mediaAnchorElementId?: string;
  onDelete?: () => void;
  label?: string;
  /** Set true when rendered inside <button> or <a> so Edit Mode avoids invalid nested <textarea> inside <button>. */
  insideInteractive?: boolean;
  /** Optional custom read-mode renderer (e.g. accented phrase highlight in built-in headings). */
  renderReadContent?: (text: string, defaultNode: React.ReactNode) => React.ReactNode;
}

export const EditableRichText: React.FC<EditableRichTextProps> = ({
  fieldKey,
  styleKey,
  value,
  onChange,
  as: Tag = 'span',
  className = '',
  accentClassName = 'text-[#C8F542]',
  multiline = true,
  allowFontSize = true,
  supportsSplit = false,
  onSplitParagraph,
  onAddParagraphAfter,
  onAddMedia,
  spaceAfter,
  onChangeSpaceAfter,
  mediaAnchorSectionId,
  mediaAnchorElementId,
  onDelete,
  label,
  insideInteractive = false,
  renderReadContent,
}) => {
  const ve = useOptionalVisualEditor();
  const effectiveStyleKey = styleKey || fieldKey || '';
  const textStyle = effectiveStyleKey
    ? ve?.activeTextStyles[effectiveStyleKey]
    : undefined;
  const styleProps = buildTextStyleProps(textStyle);

  const isSelected = Boolean(
    ve?.isActivelyEditing &&
      effectiveStyleKey &&
      ve.selectedTextId === effectiveStyleKey
  );

  const [localVal, setLocalVal] = useState(value);
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });
  const [computedFontPx, setComputedFontPx] = useState<number>(18);
  const [detectedSectionId, setDetectedSectionId] = useState<string>('');

  const wrapperRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const preEditSnapshotRef = useRef<VisualEditorDraftSnapshot | null>(null);
  const hasTypedSinceFocusRef = useRef(false);
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (!isSelected) {
      prevValueRef.current = value;
      setLocalVal(value);
      selectionRef.current = { start: 0, end: 0 };
      setSelectionRange({ start: 0, end: 0 });
      return;
    }

    if (value !== prevValueRef.current) {
      prevValueRef.current = value;
      if (value !== localVal) {
        setLocalVal(value);
        hasTypedSinceFocusRef.current = false;
        selectionRef.current = { start: 0, end: 0 };
        setSelectionRange({ start: 0, end: 0 });
      }
    }
  }, [value, isSelected, localVal]);

  // Auto-resize multiline textarea height cleanly while preserving intentional newlines
  useEffect(() => {
    if (!isSelected || !multiline) return;
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 32)}px`;
  }, [isSelected, localVal, multiline, styleProps.style?.fontSize]);

  useEffect(() => {
    if (!isSelected) return;
    const target = multiline ? textareaRef.current : inputRef.current;
    if (target && document.activeElement !== target) {
      target.focus();
    }
  }, [isSelected, multiline]);

  const syncSelectionFromElement = () => {
    const el = multiline ? textareaRef.current : inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? start;
    if (
      selectionRef.current.start !== start ||
      selectionRef.current.end !== end
    ) {
      selectionRef.current = { start, end };
      setSelectionRange({ start, end });
    }
  };

  useEffect(() => {
    if (!isSelected) return;
    const el = multiline ? textareaRef.current : inputRef.current;
    if (!el) return;

    const handleNativeSelection = () => {
      if (document.activeElement === el) {
        syncSelectionFromElement();
      }
    };

    el.addEventListener('select', handleNativeSelection);
    document.addEventListener('selectionchange', handleNativeSelection);
    return () => {
      el.removeEventListener('select', handleNativeSelection);
      document.removeEventListener('selectionchange', handleNativeSelection);
    };
  }, [isSelected, multiline]);

  const richNode = (
    <RichTextRenderer
      text={value}
      textStyle={textStyle}
      accentClassName={accentClassName}
    />
  );

  const readNode = renderReadContent ? renderReadContent(value, richNode) : richNode;
  const combinedClassName = `${className} ${styleProps.className}`.trim();

  // Fast clean public / preview path: zero editing chrome and hide empty write-ups completely
  if (!ve || !ve.isActivelyEditing || !effectiveStyleKey) {
    if (!value || value.trim().length === 0) {
      return null;
    }
    return (
      <Tag className={combinedClassName} style={styleProps.style}>
        {readNode}
      </Tag>
    );
  }

  const commitChange = (nextVal: string, pushUndo = true) => {
    setLocalVal(nextVal);
    if (onChange) {
      onChange(nextVal, pushUndo);
    } else if (fieldKey) {
      ve.updateCopyField(fieldKey, nextVal, pushUndo);
    }
  };

  const handleOpenEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const targetEl = e.currentTarget as HTMLElement;
    const pxNum = parseFloat(window.getComputedStyle(targetEl).fontSize || '18');
    if (Number.isFinite(pxNum) && pxNum >= 10) {
      setComputedFontPx(Math.round(pxNum));
    }

    const sectionEl = targetEl.closest('[data-section-id]') as HTMLElement | null;
    if (sectionEl?.dataset.sectionId) {
      setDetectedSectionId(sectionEl.dataset.sectionId);
    }

    hasTypedSinceFocusRef.current = false;
    preEditSnapshotRef.current = JSON.parse(JSON.stringify(ve.draft));
    setLocalVal(value);
    selectionRef.current = { start: 0, end: 0 };
    setSelectionRange({ start: 0, end: 0 });
    ve.setSelectedTextId(effectiveStyleKey);
  };

  const handleDone = () => {
    if (hasTypedSinceFocusRef.current && preEditSnapshotRef.current) {
      ve.commitSnapshotToHistory(preEditSnapshotRef.current);
      hasTypedSinceFocusRef.current = false;
    }
    ve.setSelectedTextId(null);
  };

  const getSelectionOffsets = (): [number, number] => {
    const el = multiline ? textareaRef.current : inputRef.current;
    if (el && document.activeElement === el) {
      return [el.selectionStart ?? 0, el.selectionEnd ?? 0];
    }
    return [selectionRef.current.start, selectionRef.current.end];
  };

  const handleFormatToken = (
    kind: InlineTokenKind,
    optionArg?: string | number
  ): boolean => {
    const [start, end] = getSelectionOffsets();
    const hasSelection = end > start;

    // For B/I/U with collapsed cursor, toggle block-level emphasis cleanly
    if (
      !hasSelection &&
      (kind === 'bold' || kind === 'italic' || kind === 'underline')
    ) {
      ve.updateTextStyle(effectiveStyleKey, {
        [kind]: !textStyle?.[kind],
      });
      return true;
    }

    if (!hasSelection) {
      return false;
    }

    const { nextValue, nextSelectionStart, nextSelectionEnd, applied } =
      applyInlineTokenToSelection(localVal, start, end, kind, optionArg);

    if (!applied) {
      return false;
    }

    commitChange(nextValue, true);
    selectionRef.current = { start: nextSelectionStart, end: nextSelectionEnd };
    setSelectionRange({ start: nextSelectionStart, end: nextSelectionEnd });

    requestAnimationFrame(() => {
      const el = multiline ? textareaRef.current : inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextSelectionStart, nextSelectionEnd);
      }
    });
    return true;
  };

  const handleSplit = () => {
    if (!onSplitParagraph) return;
    const [start] = getSelectionOffsets();
    const [first, second] = splitParagraphAtOffset(localVal, start);
    onSplitParagraph(first, second);
    ve.setSelectedTextId(null);
  };

  const handleDelete = () => {
    if (onDelete) {
      onDelete();
      ve.setSelectedTextId(null);
    } else {
      commitChange('', true);
      ve.setSelectedTextId(null);
    }
  };

  const selectedCharCount = Math.max(
    0,
    selectionRange.end - selectionRange.start
  );
  const selectedInlineFontSizePx = extractSelectionInlineSizePx(
    localVal,
    selectionRange.start,
    selectionRange.end
  );
  const selectedInlineHighlightHex = extractSelectionInlineHighlight(
    localVal,
    selectionRange.start,
    selectionRange.end
  );

  const effectiveSectionId = mediaAnchorSectionId || detectedSectionId;
  const resolvedAddMediaHandler = onAddMedia
    ? () => {
        const [cursorStart] = getSelectionOffsets();
        if (hasTypedSinceFocusRef.current && preEditSnapshotRef.current) {
          ve.commitSnapshotToHistory(preEditSnapshotRef.current);
          hasTypedSinceFocusRef.current = false;
        }
        onAddMedia(cursorStart, localVal);
      }
    : !insideInteractive
      ? () => {
          const [cursorStart] = getSelectionOffsets();
          if (hasTypedSinceFocusRef.current && preEditSnapshotRef.current) {
            ve.commitSnapshotToHistory(preEditSnapshotRef.current);
            hasTypedSinceFocusRef.current = false;
          }
          ve.insertBuiltInInlineMediaAtCursor({
            currentText: localVal,
            cursorOffset: cursorStart,
            onApplyTokenText: (nextText) => commitChange(nextText, false),
            title: label ? `Media in ${label}` : 'Write-Up Image or Video',
          });
        }
      : undefined;

  const resolvedAddSpaceBlockHandler =
    !insideInteractive && effectiveSectionId && !onChangeSpaceAfter
      ? () => {
          handleDone();
          ve.insertInlineSpacer(
            effectiveSectionId,
            mediaAnchorElementId || null,
            'md'
          );
        }
      : undefined;

  // Interactive parent (<button> / <a>): avoid nested inputs; show inline popover above/below when selected
  if (insideInteractive) {
    return (
      <span
        data-editable-id={effectiveStyleKey}
        onClick={handleOpenEdit}
        className={`relative inline-flex items-center gap-1.5 rounded px-0.5 transition-all cursor-text ${
          isSelected
            ? 'ring-2 ring-[#C8F542] ring-offset-2 ring-offset-[#101323]'
            : 'outline-dashed outline-1 outline-[#C8F542]/60 hover:outline-[#C8F542]'
        }`}
      >
        <Tag className={combinedClassName} style={styleProps.style}>
          {value.trim().length > 0 ? (
            readNode
          ) : (
            <span className="italic opacity-65">
              [Click to add {label || 'label'}]
            </span>
          )}
        </Tag>
        <Pencil
          className="h-3 w-3 shrink-0 opacity-75"
          aria-hidden="true"
        />

        {isSelected && (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              letterSpacing: 'normal',
              textTransform: 'none',
              fontStyle: 'normal',
              fontWeight: 400,
            }}
            className="fixed bottom-24 inset-x-3 sm:absolute sm:inset-auto sm:left-1/2 sm:-translate-x-1/2 sm:top-full sm:mt-2 z-50 w-auto sm:w-[300px] max-w-[90vw] rounded-xl border border-[#C8F542]/60 bg-[#101323] p-3 text-left text-[#F5F6F8] shadow-2xl normal-case tracking-normal font-sans font-normal not-italic leading-normal text-sm"
          >
            <p className="mb-1.5 text-[10px] font-mono-num uppercase tracking-wider text-[#C8F542]">
              {label || 'Edit Button Label'}
            </p>
            <input
              ref={inputRef}
              data-testid={`inline-editor-${effectiveStyleKey}`}
              type="text"
              value={localVal}
              onSelect={syncSelectionFromElement}
              onKeyUp={syncSelectionFromElement}
              onMouseUp={syncSelectionFromElement}
              onTouchEnd={syncSelectionFromElement}
              onChange={(e) => {
                const next = e.target.value;
                setLocalVal(next);
                syncSelectionFromElement();
                const shouldPushUndo = !hasTypedSinceFocusRef.current;
                if (shouldPushUndo) {
                  hasTypedSinceFocusRef.current = true;
                  preEditSnapshotRef.current = null;
                }
                if (onChange) onChange(next, shouldPushUndo);
                else if (fieldKey)
                  ve.updateCopyField(fieldKey, next, shouldPushUndo);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  handleDone();
                }
              }}
              className="w-full rounded-lg border border-white/20 bg-[#161A2E] px-3 py-1.5 text-sm font-medium text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
            />
            <InlineTextToolbar
              label={label}
              textStyle={textStyle}
              selectedCharCount={selectedCharCount}
              selectedInlineFontSizePx={selectedInlineFontSizePx}
              selectedInlineHighlightHex={selectedInlineHighlightHex}
              currentComputedFontSizePx={computedFontPx}
              allowFontSize={false}
              canDelete={true}
              canUndo={ve.canUndo}
              canRedo={ve.canRedo}
              onFormatToken={handleFormatToken}
              onUpdateStyle={(patch) =>
                ve.updateTextStyle(effectiveStyleKey, patch)
              }
              onDelete={handleDelete}
              onUndo={ve.undo}
              onRedo={ve.redo}
              onDone={handleDone}
            />
          </div>
        )}
      </span>
    );
  }

  // Standard block or inline text element
  const isInlineDisplay = Tag === 'span';
  const ContainerTag = isInlineDisplay ? 'span' : 'div';

  if (isSelected) {
    return (
      <ContainerTag
        data-editable-id={effectiveStyleKey}
        onClick={(e) => e.stopPropagation()}
        className={`relative ${isInlineDisplay ? 'inline-block min-w-[140px]' : 'block w-full'} rounded-lg ring-2 ring-[#C8F542] bg-[#101323]/15 p-1 -m-1`}
      >
        {multiline ? (
          <textarea
            ref={textareaRef}
            data-testid={`inline-editor-${effectiveStyleKey}`}
            rows={1}
            value={localVal}
            onSelect={syncSelectionFromElement}
            onKeyUp={syncSelectionFromElement}
            onMouseUp={syncSelectionFromElement}
            onTouchEnd={syncSelectionFromElement}
            onChange={(e) => {
              const next = e.target.value;
              setLocalVal(next);
              syncSelectionFromElement();
              const shouldPushUndo = !hasTypedSinceFocusRef.current;
              if (shouldPushUndo) {
                hasTypedSinceFocusRef.current = true;
                preEditSnapshotRef.current = null;
              }
              if (onChange) onChange(next, shouldPushUndo);
              else if (fieldKey)
                ve.updateCopyField(fieldKey, next, shouldPushUndo);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                handleDone();
              } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleDone();
              }
            }}
            style={styleProps.style}
            className={`${combinedClassName} w-full resize-none overflow-hidden bg-transparent focus:outline-none`}
          />
        ) : (
          <input
            ref={inputRef}
            data-testid={`inline-editor-${effectiveStyleKey}`}
            type="text"
            value={localVal}
            onSelect={syncSelectionFromElement}
            onKeyUp={syncSelectionFromElement}
            onMouseUp={syncSelectionFromElement}
            onTouchEnd={syncSelectionFromElement}
            onChange={(e) => {
              const next = e.target.value;
              setLocalVal(next);
              syncSelectionFromElement();
              const shouldPushUndo = !hasTypedSinceFocusRef.current;
              if (shouldPushUndo) {
                hasTypedSinceFocusRef.current = true;
                preEditSnapshotRef.current = null;
              }
              if (onChange) onChange(next, shouldPushUndo);
              else if (fieldKey)
                ve.updateCopyField(fieldKey, next, shouldPushUndo);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault();
                handleDone();
              }
            }}
            style={styleProps.style}
            className={`${combinedClassName} w-full bg-transparent focus:outline-none`}
          />
        )}

        <InlineTextToolbar
          label={label}
          textStyle={textStyle}
          selectedCharCount={selectedCharCount}
          selectedInlineFontSizePx={selectedInlineFontSizePx}
          selectedInlineHighlightHex={selectedInlineHighlightHex}
          currentComputedFontSizePx={computedFontPx}
          allowFontSize={allowFontSize}
          supportsSplit={supportsSplit && Boolean(onSplitParagraph)}
          canAddParagraph={Boolean(onAddParagraphAfter)}
          canAddMedia={Boolean(resolvedAddMediaHandler)}
          spaceAfter={spaceAfter}
          canAddSpaceBlock={Boolean(resolvedAddSpaceBlockHandler)}
          canDelete={true}
          canUndo={ve.canUndo}
          canRedo={ve.canRedo}
          onFormatToken={handleFormatToken}
          onUpdateStyle={(patch) =>
            ve.updateTextStyle(effectiveStyleKey, patch)
          }
          onSplitParagraph={handleSplit}
          onAddParagraphAfter={() => {
            handleDone();
            if (onAddParagraphAfter) onAddParagraphAfter();
          }}
          onAddMedia={resolvedAddMediaHandler}
          onChangeSpaceAfter={onChangeSpaceAfter}
          onAddSpaceBlock={resolvedAddSpaceBlockHandler}
          onDelete={handleDelete}
          onUndo={ve.undo}
          onRedo={ve.redo}
          onDone={handleDone}
        />
      </ContainerTag>
    );
  }

  return (
    <Tag
      ref={wrapperRef as React.RefObject<never>}
      data-editable-id={effectiveStyleKey}
      onClick={handleOpenEdit}
      style={styleProps.style}
      title="Click to edit text"
      className={`${combinedClassName} cursor-text rounded transition-all outline-dashed outline-1 outline-transparent hover:outline-[#C8F542]/80 hover:bg-[#C8F542]/5`.trim()}
    >
      {value.trim().length > 0 ? (
        readNode
      ) : (
        <span className="italic opacity-60">
          [Click to add {label || 'text'}]
        </span>
      )}
    </Tag>
  );
};
