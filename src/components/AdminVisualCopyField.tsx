import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bold,
  Check,
  Code2,
  Eraser,
  Eye,
  ImagePlus,
  Italic,
  Maximize2,
  Underline,
  X,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  countRichDocWords,
  createSafeInlineMediaKey,
} from '../utils/richDocEditor';
import {
  VisualWriteUpEditor,
  VisualWriteUpEditorHandle,
} from './visual-editor/VisualWriteUpEditor';

export interface AdminVisualCopyFieldProps {
  id: string;
  value: string;
  maxLength: number;
  onChange: (nextVal: string) => void;
}

/**
 * Clean visual write-up editor used inside Admin copy panels so editors never
 * have to read or type raw formatting syntax tags unless they toggle Raw mode.
 * Includes a Full Focus expand toggle that hides all dashboard clutter while writing.
 */
export const AdminVisualCopyField: React.FC<AdminVisualCopyFieldProps> = ({
  id,
  value,
  maxLength,
  onChange,
}) => {
  const ve = useOptionalVisualEditor();
  const editorRef = useRef<VisualWriteUpEditorHandle | null>(null);
  const focusEditorRef = useRef<VisualWriteUpEditorHandle | null>(null);
  const [mode, setMode] = useState<'visual' | 'raw'>('visual');
  const [isFullFocus, setIsFullFocus] = useState(false);

  useEffect(() => {
    if (!isFullFocus) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullFocus]);

  const keepSelection = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const activeHandle = () =>
    isFullFocus ? focusEditorRef.current : editorRef.current;

  const handleFormat = (kind: 'bold' | 'italic' | 'underline') => {
    activeHandle()?.applyFormat(kind);
  };

  const handleClear = () => {
    activeHandle()?.clearAllFormatting();
  };

  const openMediaPickerForKey = (mediaKey: string) => {
    if (!ve) return;
    const meta = ve.activeMediaSettings[mediaKey];
    ve.openMediaInspector({
      kind: 'inline-text-media',
      mediaKey,
      title: meta?.inlineTitle || 'Write-Up Image or Video',
      defaultAspect: 'auto',
      expectedType: 'any',
    });
  };

  const handleInsertMedia = () => {
    if (!ve) return;
    const mediaKey = createSafeInlineMediaKey();
    ve.updateMediaSettings(mediaKey, {
      aspectRatio: 'auto',
      objectFit: 'contain',
      maxWidth: 'full',
      autoPlay: true,
      muted: true,
      loop: true,
      controls: true,
      inlineTitle: 'Write-Up Image or Video',
    });
    if (mode === 'raw') {
      setMode('visual');
      requestAnimationFrame(() => {
        activeHandle()?.insertMediaCardAtCursor(mediaKey);
      });
    } else {
      activeHandle()?.insertMediaCardAtCursor(mediaKey);
    }
    ve.refreshMediaLibrary();
    openMediaPickerForKey(mediaKey);
  };

  const wordCount = countRichDocWords(value);
  const mediaSettings = ve?.activeMediaSettings || {};

  const renderToolbar = (expanded: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#13172B] px-3 py-1.5">
      {mode === 'visual' ? (
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            title="Bold selected text"
            aria-label="Bold"
            onMouseDown={keepSelection}
            onClick={() => handleFormat('bold')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Italicize selected text"
            aria-label="Italic"
            onMouseDown={keepSelection}
            onClick={() => handleFormat('italic')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Underline selected text"
            aria-label="Underline"
            onMouseDown={keepSelection}
            onClick={() => handleFormat('underline')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-white/10" />
          {ve && (
            <button
              type="button"
              data-testid={
                expanded ? 'fullfocus-upload-media-btn' : 'admin-copy-upload-media-btn'
              }
              title="Upload or insert an image or video at your cursor"
              aria-label="Upload image or video"
              onMouseDown={keepSelection}
              onClick={handleInsertMedia}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#C8F542]/45 bg-[#C8F542]/12 px-2 text-[11px] font-bold text-[#C8F542] hover:bg-[#C8F542]/20 cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="h-3 w-3" />
              <span>Upload Media</span>
            </button>
          )}
          <button
            type="button"
            title="Clear formatting while keeping text and media"
            aria-label="Clear formatting"
            onMouseDown={keepSelection}
            onClick={handleClear}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#9BA3B8] hover:bg-white/10 hover:text-[#F5F6F8] cursor-pointer"
          >
            <Eraser className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-[#9BA3B8]">Plain text mode</span>
          {ve && (
            <button
              type="button"
              title="Switch to visual mode and upload an image or video"
              aria-label="Upload image or video"
              onClick={handleInsertMedia}
              className="inline-flex h-6 items-center gap-1 rounded-md border border-[#C8F542]/45 bg-[#C8F542]/12 px-2 text-[11px] font-bold text-[#C8F542] hover:bg-[#C8F542]/20 cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="h-3 w-3" />
              <span>Upload Media</span>
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <span className="text-[11px] text-[#9BA3B8] tabular-nums">
          {wordCount} {wordCount === 1 ? 'word' : 'words'}
        </span>
        <button
          type="button"
          onClick={() => setMode(mode === 'visual' ? 'raw' : 'visual')}
          className="inline-flex h-6 items-center gap-1 rounded-md border border-white/15 px-2 text-[11px] font-semibold text-[#C8F542] hover:bg-white/10 cursor-pointer whitespace-nowrap"
        >
          {mode === 'visual' ? (
            <>
              <Code2 className="h-3 w-3" />
              <span>Raw</span>
            </>
          ) : (
            <>
              <Eye className="h-3 w-3" />
              <span>Visual</span>
            </>
          )}
        </button>
        {!expanded ? (
          <button
            type="button"
            onClick={() => setIsFullFocus(true)}
            title="Expand to full-screen distraction-free writing"
            aria-label="Full focus writing mode"
            className="inline-flex h-6 items-center gap-1 rounded-md border border-[#C8F542]/45 bg-[#C8F542]/10 px-2 text-[11px] font-semibold text-[#C8F542] hover:bg-[#C8F542]/20 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="h-3 w-3" />
            <span>Full Focus</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setIsFullFocus(false)}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#C8F542] px-3 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Done</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullFocus(false)}
              aria-label="Close full focus mode"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/15 text-[#9BA3B8] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );

  const fullFocusOverlay =
    isFullFocus && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Full Focus Write-Up Editor"
            className="fixed inset-0 z-[120] flex flex-col bg-[#0B0D18] text-[#F5F6F8]"
          >
            {renderToolbar(true)}
            <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-10">
              <div className="mx-auto w-full max-w-3xl">
                {mode === 'visual' ? (
                  <VisualWriteUpEditor
                    ref={focusEditorRef}
                    value={value}
                    mediaSettings={mediaSettings}
                    minHeightPx={460}
                    autoFocus={true}
                    onChange={(next) => onChange(next.slice(0, maxLength))}
                    onEditMedia={ve ? openMediaPickerForKey : undefined}
                    onRemoveMedia={ve ? (key) => ve.removeInlineMedia(key) : undefined}
                    onRequestDone={() => setIsFullFocus(false)}
                    placeholder="Start writing clearly with zero distractions..."
                    style={{
                      fontSize: '18px',
                      lineHeight: 1.75,
                      color: '#F5F6F8',
                    }}
                  />
                ) : (
                  <textarea
                    rows={18}
                    autoFocus
                    value={value}
                    maxLength={maxLength}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        setIsFullFocus(false);
                      }
                    }}
                    className="w-full bg-transparent text-lg leading-relaxed text-[#F5F6F8] focus:outline-none resize-none"
                  />
                )}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 bg-[#101323] px-4 py-2 text-xs text-[#9BA3B8] sm:px-6">
              <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
              <span>Ctrl+B bold · Ctrl+I italic · Ctrl+U underline · Esc done</span>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-[#F5F6F8]/15 bg-[#0C0E1B] focus-within:border-[#C8F542]">
        {renderToolbar(false)}

        {mode === 'visual' ? (
          <div className="px-3.5 py-2.5 text-sm leading-relaxed text-[#F5F6F8]">
            <VisualWriteUpEditor
              ref={editorRef}
              value={value}
              mediaSettings={mediaSettings}
              minHeightPx={value.length > 160 ? 148 : 84}
              onChange={(next) => onChange(next.slice(0, maxLength))}
              onEditMedia={ve ? openMediaPickerForKey : undefined}
              onRemoveMedia={ve ? (key) => ve.removeInlineMedia(key) : undefined}
              placeholder="Start typing here..."
            />
          </div>
        ) : (
          <textarea
            id={id}
            rows={value.length > 160 ? 5 : 3}
            value={value}
            maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-[#0C0E1B] px-3.5 py-2.5 text-sm leading-relaxed text-[#F5F6F8] focus:outline-none resize-y"
          />
        )}
      </div>
      {fullFocusOverlay}
    </>
  );
};
