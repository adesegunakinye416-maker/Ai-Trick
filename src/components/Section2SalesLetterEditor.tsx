import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignCenter,
  AlignLeft,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  CheckCircle2,
  Copy,
  Eye,
  Film,
  GripVertical,
  Heading,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Loader2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  type MediaAssetRecord,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  type Section2Block,
  type Section2BlockType,
  type Section2SalesLetterDocument,
  type Section2SeedMediaOptions,
  type Section2StripDirection,
  type Section2StripSpeed,
  addVideoToStrip,
  createDefaultSection2SalesLetter,
  createNewSection2Block,
  deleteSection2Block,
  duplicateSection2Block,
  insertSection2BlockAfter,
  moveSection2Block,
  moveVideoInStrip,
  removeVideoFromStrip,
  reorderSection2Blocks,
  updateSection2Block,
  updateVideoInStrip,
  validateSection2SalesLetterDocument,
} from '../utils/section2SalesLetter';
import { AiVisualShowcaseSection } from './AiVisualShowcaseSection';
import { LightboxMediaItem, MediaLightboxModal } from './MediaLightboxModal';

export interface Section2SalesLetterEditorProps {
  savedDocument: Section2SalesLetterDocument | null;
  fallbackSeed: Section2SeedMediaOptions;
  saving: boolean;
  mediaAssets: MediaAssetRecord[];
  onPublishDocument: (
    doc: Section2SalesLetterDocument
  ) => Promise<{ ok: boolean; message: string; document?: Section2SalesLetterDocument }>;
  onUploadFileForSection2: (
    file: File,
    onProgress: (percent: number) => void
  ) => Promise<{ ok: boolean; asset?: MediaAssetRecord; error?: string }>;
}

const AutoGrowTextarea: React.FC<{
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}> = ({
  value,
  onChange,
  onFocus,
  placeholder,
  ariaLabel,
  className = '',
  textareaRef,
}) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const resolvedRef = textareaRef || internalRef;

  useEffect(() => {
    const el = resolvedRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 36)}px`;
  }, [value, resolvedRef]);

  return (
    <textarea
      ref={resolvedRef}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={`w-full resize-none overflow-hidden bg-transparent outline-none focus:bg-[#F7F9F2]/60 rounded-lg px-2 py-1.5 transition-colors ${className}`}
    />
  );
};

interface InsertBlockBarProps {
  label?: string;
  onInsert: (
    type: Section2BlockType,
    options?: { direction?: Section2StripDirection; stripKey?: string }
  ) => void;
}

const InsertBlockBar: React.FC<InsertBlockBarProps> = ({ label, onInsert }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="my-2 flex flex-col items-center">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="group inline-flex items-center gap-1.5 rounded-full border border-[#151515]/12 bg-[#F7F7F4] px-3 py-1 text-[11px] font-semibold text-[#555555] hover:border-[#151515]/35 hover:text-[#151515] transition-colors cursor-pointer"
        >
          <Plus className="w-3 h-3" aria-hidden="true" />
          <span>{label || 'Insert block here'}</span>
        </button>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#151515]/15 bg-[#F7F7F4] p-2 shadow-sm">
          <button
            type="button"
            onClick={() => {
              onInsert('paragraph');
              setExpanded(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#151515]/12 px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
          >
            <Type className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Paragraph</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onInsert('heading');
              setExpanded(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#151515]/12 px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
          >
            <Heading className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Heading</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onInsert('media');
              setExpanded(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#151515]/12 px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Image / Video</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onInsert('video-strip', { direction: 'rtl', stripKey: 'strip-1' });
              setExpanded(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#151515]/12 px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Video Strip (R→L)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onInsert('video-strip', { direction: 'ltr', stripKey: 'strip-2' });
              setExpanded(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#151515]/12 px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Video Strip (L→R)</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-label="Close insert options"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#555555] hover:bg-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const Section2SalesLetterEditor: React.FC<Section2SalesLetterEditorProps> = ({
  savedDocument,
  fallbackSeed,
  saving,
  mediaAssets,
  onPublishDocument,
  onUploadFileForSection2,
}) => {
  const effectiveSaved = savedDocument || createDefaultSection2SalesLetter(fallbackSeed);

  const [draftDoc, setDraftDoc] = useState<Section2SalesLetterDocument>(effectiveSaved);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<'edit' | 'preview'>('edit');
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dragBlockIndex, setDragBlockIndex] = useState<number | null>(null);

  // Asset picker modal targeting either a standalone media block or a video strip
  const [pickerTarget, setPickerTarget] = useState<{
    kind: 'media' | 'video-strip';
    blockId: string;
  } | null>(null);
  const [pickerFilter, setPickerFilter] = useState<'all' | 'video' | 'image'>('all');
  const [pickerSearch, setPickerSearch] = useState('');

  // Upload progress keyed by blockId
  const [uploadStateByBlock, setUploadStateByBlock] = useState<
    Record<string, { uploading: boolean; label: string; error?: string }>
  >({});

  // Lightbox preview inside workspace
  const [previewItem, setPreviewItem] = useState<LightboxMediaItem | null>(null);

  // Map of textarea refs so inline format buttons can wrap current selection cleanly
  const textAreaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  // Sync incoming saved document only when admin doesn't have unsaved edits
  useEffect(() => {
    if (!hasUnsavedChanges && savedDocument) {
      setDraftDoc(savedDocument);
    }
  }, [savedDocument, hasUnsavedChanges]);

  const mutateBlocks = (
    updater: (prevBlocks: Section2Block[]) => Section2Block[]
  ) => {
    setDraftDoc((prev) => ({
      ...prev,
      blocks: updater(prev.blocks),
    }));
    setHasUnsavedChanges(true);
    setStatusFeedback(null);
  };

  const applyInlineWrap = (
    blockId: string,
    currentText: string,
    marker: '**' | '_' | '=='
  ) => {
    const el = textAreaRefs.current[blockId];
    if (!el) {
      mutateBlocks((blks) =>
        updateSection2Block(blks, blockId, {
          text: `${currentText} ${marker}highlighted text${marker}`.trim(),
        })
      );
      return;
    }

    const start = el.selectionStart ?? currentText.length;
    const end = el.selectionEnd ?? currentText.length;
    const selected = currentText.slice(start, end) || 'emphasized phrase';
    const nextText =
      currentText.slice(0, start) +
      `${marker}${selected}${marker}` +
      currentText.slice(end);

    mutateBlocks((blks) =>
      updateSection2Block(blks, blockId, { text: nextText })
    );

    window.requestAnimationFrame(() => {
      el.focus();
      const cursorEnd = start + marker.length + selected.length + marker.length;
      el.setSelectionRange(cursorEnd, cursorEnd);
    });
  };

  const handleSaveAndPublish = async () => {
    const validation = validateSection2SalesLetterDocument(draftDoc);
    if (!validation.valid) {
      setStatusFeedback({
        type: 'error',
        text: validation.errors.join(' '),
      });
      return;
    }

    const result = await onPublishDocument(draftDoc);
    if (result.ok) {
      if (result.document) {
        setDraftDoc(result.document);
      }
      setHasUnsavedChanges(false);
      setStatusFeedback({
        type: 'success',
        text: result.message,
      });
    } else {
      setStatusFeedback({
        type: 'error',
        text: result.message,
      });
    }
  };

  const handleFilesUploadForBlock = async (
    blockId: string,
    kind: 'media' | 'video-strip',
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);

    setUploadStateByBlock((prev) => ({
      ...prev,
      [blockId]: {
        uploading: true,
        label: `Uploading 1/${fileArray.length} (0%)...`,
      },
    }));

    for (let i = 0; i < fileArray.length; i += 1) {
      const file = fileArray[i];
      const res = await onUploadFileForSection2(file, (pct) => {
        setUploadStateByBlock((prev) => ({
          ...prev,
          [blockId]: {
            uploading: true,
            label: `Uploading ${i + 1}/${fileArray.length} (${pct}%)...`,
          },
        }));
      });

      if (!res.ok || !res.asset) {
        setUploadStateByBlock((prev) => ({
          ...prev,
          [blockId]: {
            uploading: false,
            label: '',
            error: res.error || 'Upload failed.',
          },
        }));
        return;
      }

      const asset = res.asset;
      const posterUrl =
        asset.resourceType === 'video'
          ? getCloudinaryVideoPosterUrl(asset.secureUrl, { width: 640 })
          : '';

      if (kind === 'media') {
        mutateBlocks((blks) =>
          updateSection2Block(blks, blockId, {
            resourceType: asset.resourceType,
            assetId: asset.id,
            publicId: asset.publicId,
            secureUrl: asset.secureUrl,
            posterUrl,
            title: asset.title,
          })
        );
        break;
      } else {
        mutateBlocks((blks) =>
          addVideoToStrip(blks, blockId, {
            assetId: asset.id,
            publicId: asset.publicId,
            secureUrl: asset.secureUrl,
            posterUrl,
            resourceType: asset.resourceType,
            title: asset.title,
            caption: '',
          })
        );
      }
    }

    setUploadStateByBlock((prev) => ({
      ...prev,
      [blockId]: { uploading: false, label: '' },
    }));
  };

  const handlePickLibraryAsset = (asset: MediaAssetRecord) => {
    if (!pickerTarget) return;
    const posterUrl =
      asset.resourceType === 'video'
        ? getCloudinaryVideoPosterUrl(asset.secureUrl, { width: 640 })
        : '';

    if (pickerTarget.kind === 'media') {
      mutateBlocks((blks) =>
        updateSection2Block(blks, pickerTarget.blockId, {
          resourceType: asset.resourceType,
          assetId: asset.id,
          publicId: asset.publicId,
          secureUrl: asset.secureUrl,
          posterUrl,
          title: asset.title,
        })
      );
      setPickerTarget(null);
      return;
    }

    mutateBlocks((blks) =>
      addVideoToStrip(blks, pickerTarget.blockId, {
        assetId: asset.id,
        publicId: asset.publicId,
        secureUrl: asset.secureUrl,
        posterUrl,
        resourceType: asset.resourceType,
        title: asset.title,
        caption: '',
      })
    );
    setPickerTarget(null);
  };

  const filteredLibraryAssets = mediaAssets.filter((asset) => {
    if (pickerFilter !== 'all' && asset.resourceType !== pickerFilter) {
      return false;
    }
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      asset.title.toLowerCase().includes(q) ||
      asset.category.toLowerCase().includes(q) ||
      asset.publicId.toLowerCase().includes(q)
    );
  });

  return (
    <div id="admin-section2-sales-letter" className="space-y-5">
      {/* Sticky Google Docs-Style Control Bar */}
      <div className="sticky top-0 z-30 rounded-2xl border border-[#F5F6F8]/15 bg-[#161A2E]/95 backdrop-blur-md p-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]">
                Section 2 · Sales-Letter Document Workspace
              </span>
              {hasUnsavedChanges ? (
                <span className="rounded-md bg-amber-400/15 border border-amber-300/40 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                  Unsaved Draft
                </span>
              ) : (
                <span className="rounded-md bg-[#C8F542]/15 border border-[#C8F542]/40 px-2 py-0.5 text-[11px] font-semibold text-[#C8F542]">
                  Published Live
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#9BA3B8]">
              Click any text to write directly, insert images or videos between paragraphs, and organize your two animated video strips in any order.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Workspace View Mode"
              className="inline-flex rounded-xl border border-[#F5F6F8]/15 bg-[#101323] p-1"
            >
              <button
                type="button"
                onClick={() => setWorkspaceMode('edit')}
                data-testid="s2-mode-edit-btn"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  workspaceMode === 'edit'
                    ? 'bg-[#C8F542] text-[#101323]'
                    : 'text-[#9BA3B8] hover:text-white'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit Letter</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('preview')}
                data-testid="s2-mode-preview-btn"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  workspaceMode === 'preview'
                    ? 'bg-[#C8F542] text-[#101323]'
                    : 'text-[#9BA3B8] hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview Live</span>
              </button>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#9BA3B8] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Starter</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-500/10 px-2.5 py-1.5">
                <span className="text-[11px] font-semibold text-red-200">
                  Reset draft?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDoc(createDefaultSection2SalesLetter(fallbackSeed));
                    setHasUnsavedChanges(true);
                    setConfirmReset(false);
                    setStatusFeedback(null);
                  }}
                  className="rounded-md bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  No
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAndPublish}
              data-testid="s2-save-publish-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] disabled:opacity-60 cursor-pointer shadow"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{saving ? 'Saving...' : 'Save & Publish Live'}</span>
            </button>
          </div>
        </div>

        {statusFeedback && (
          <div
            role={statusFeedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-3 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
              statusFeedback.type === 'error'
                ? 'border border-red-500/40 bg-red-500/10 text-red-200'
                : 'border border-[#C8F542]/40 bg-[#101323] text-[#C8F542]'
            }`}
          >
            {statusFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusFeedback.text}</span>
          </div>
        )}
      </div>

      {/* Mode 1: Visitor Preview */}
      {workspaceMode === 'preview' ? (
        <div
          data-testid="s2-live-preview-pane"
          className="overflow-hidden rounded-2xl border border-[#F5F6F8]/20 shadow-2xl"
        >
          <div className="bg-[#101323] px-4 py-2.5 text-xs font-mono-num text-[#C8F542] border-b border-white/10 flex items-center justify-between">
            <span>Visitor Preview (Matches Live Section 2)</span>
            <button
              type="button"
              onClick={() => setWorkspaceMode('edit')}
              className="rounded-lg bg-white/10 px-2.5 py-1 text-white hover:bg-white/20 cursor-pointer"
            >
              Back to Editor
            </button>
          </div>
          <AiVisualShowcaseSection salesLetter={draftDoc} isPreviewMode />
        </div>
      ) : (
        /* Mode 2: Google Docs-Style White Document Canvas */
        <div className="rounded-2xl bg-white text-[#151515] border border-[#151515]/10 shadow-2xl px-4 py-8 sm:px-8 sm:py-12">
          {/* Document Top Kicker */}
          <div className="mx-auto max-w-2xl mb-4">
            <label
              htmlFor="s2-kicker-input"
              className="block text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#555555] text-center mb-1"
            >
              Optional Section Eyebrow Label
            </label>
            <input
              id="s2-kicker-input"
              type="text"
              value={draftDoc.kicker}
              onChange={(e) => {
                setDraftDoc((prev) => ({ ...prev, kicker: e.target.value }));
                setHasUnsavedChanges(true);
              }}
              placeholder="01 · WHAT AI CAN CREATE"
              className="w-full bg-transparent text-center text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#4A4E5A] rounded-lg px-2 py-1.5 hover:bg-[#F7F7F4] focus:bg-[#F7F9F2] outline-none"
            />
          </div>

          <InsertBlockBar
            label="Insert block at top"
            onInsert={(type, opts) => {
              const blk = createNewSection2Block(type, opts);
              mutateBlocks((blks) => insertSection2BlockAfter(blks, null, blk));
              setFocusedBlockId(blk.id);
            }}
          />

          <div className="space-y-3">
            {draftDoc.blocks.map((block, index) => {
              const isFocused = focusedBlockId === block.id;
              const isProse = block.type === 'heading' || block.type === 'paragraph';
              const uploadState = uploadStateByBlock[block.id];

              return (
                <React.Fragment key={block.id}>
                  <div
                    draggable
                    onDragStart={() => setDragBlockIndex(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragBlockIndex !== null && dragBlockIndex !== index) {
                        mutateBlocks((blks) =>
                          reorderSection2Blocks(blks, dragBlockIndex, index)
                        );
                      }
                      setDragBlockIndex(null);
                    }}
                    onDragEnd={() => setDragBlockIndex(null)}
                    data-editor-block={block.id}
                    data-block-type={block.type}
                    onClick={() => setFocusedBlockId(block.id)}
                    className={`relative rounded-2xl transition-all ${
                      isProse ? 'mx-auto max-w-2xl' : 'mx-auto max-w-5xl'
                    } ${
                      isFocused
                        ? 'ring-2 ring-[#98C810] bg-[#FAFBF7] p-3 sm:p-4 shadow-sm'
                        : 'hover:bg-[#F8F8F5] p-2 sm:p-3'
                    }`}
                  >
                    {/* Block Action Toolbar (shown prominently on focus/hover or always for media/strip cards) */}
                    <div
                      className={`mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#151515]/10 pb-2 ${
                        isFocused || !isProse ? 'opacity-100' : 'opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-mono-num font-bold text-[#4A4E5A]">
                        <span
                          title="Drag to reorder"
                          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#555555] cursor-grab"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>
                        <span className="uppercase">
                          {block.type === 'heading'
                            ? `Heading (${block.level === 'h3' ? 'Sub' : 'Main'})`
                            : block.type === 'paragraph'
                              ? 'Paragraph'
                              : block.type === 'media'
                                ? `Embedded ${block.resourceType === 'video' ? 'Video' : 'Image'}`
                                : `Video Strip (${block.direction === 'ltr' ? 'Left → Right' : 'Right → Left'})`}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {/* Heading formatting buttons */}
                        {block.type === 'heading' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    level: block.level === 'h3' ? 'h2' : 'h3',
                                  })
                                )
                              }
                              className="rounded-lg border border-[#151515]/12 bg-white px-2 py-1 text-[11px] font-bold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
                            >
                              {block.level === 'h3' ? 'H3' : 'H2'}
                            </button>
                            <button
                              type="button"
                              aria-label="Align center"
                              onClick={() =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    align: 'center',
                                  })
                                )
                              }
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${
                                block.align !== 'left'
                                  ? 'border-[#151515] bg-[#151515] text-white'
                                  : 'border-[#151515]/12 bg-white text-[#555555]'
                              }`}
                            >
                              <AlignCenter className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Align left"
                              onClick={() =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    align: 'left',
                                  })
                                )
                              }
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${
                                block.align === 'left'
                                  ? 'border-[#151515] bg-[#151515] text-white'
                                  : 'border-[#151515]/12 bg-white text-[#555555]'
                              }`}
                            >
                              <AlignLeft className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        {/* Paragraph formatting buttons */}
                        {block.type === 'paragraph' && (
                          <>
                            <select
                              aria-label="Paragraph style"
                              value={block.variant || 'body'}
                              onChange={(e) =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    variant: e.target
                                      .value as Section2Block['variant'],
                                  })
                                )
                              }
                              className="rounded-lg border border-[#151515]/12 bg-white px-2 py-1 text-[11px] font-semibold text-[#151515]"
                            >
                              <option value="body">Body Copy</option>
                              <option value="lead">Lead Opening</option>
                              <option value="bold-statement">Bold Statement</option>
                              <option value="italic-beat">Italic Beat</option>
                              <option value="quote">Editorial Quote</option>
                            </select>

                            <button
                              type="button"
                              title="Bold selected text (**text**)"
                              aria-label="Make selection bold"
                              onClick={() =>
                                applyInlineWrap(block.id, block.text || '', '**')
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
                            >
                              <Bold className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Italicize selected text (_text_)"
                              aria-label="Make selection italic"
                              onClick={() =>
                                applyInlineWrap(block.id, block.text || '', '_')
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
                            >
                              <Italic className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Underline highlight selected text (==text==)"
                              aria-label="Highlight selection"
                              onClick={() =>
                                applyInlineWrap(block.id, block.text || '', '==')
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#C8F542] cursor-pointer"
                            >
                              <Highlighter className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              aria-label="Align center"
                              onClick={() =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    align: 'center',
                                  })
                                )
                              }
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${
                                block.align !== 'left'
                                  ? 'border-[#151515] bg-[#151515] text-white'
                                  : 'border-[#151515]/12 bg-white text-[#555555]'
                              }`}
                            >
                              <AlignCenter className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Align left"
                              onClick={() =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    align: 'left',
                                  })
                                )
                              }
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer ${
                                block.align === 'left'
                                  ? 'border-[#151515] bg-[#151515] text-white'
                                  : 'border-[#151515]/12 bg-white text-[#555555]'
                              }`}
                            >
                              <AlignLeft className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        <span className="h-4 w-px bg-[#151515]/15 mx-0.5" />

                        {/* Standard Rearrange / Duplicate / Delete Controls */}
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            mutateBlocks((blks) =>
                              moveSection2Block(blks, block.id, 'up')
                            );
                          }}
                          aria-label={`Move block ${index + 1} up`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#F0F1F4] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === draftDoc.blocks.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            mutateBlocks((blks) =>
                              moveSection2Block(blks, block.id, 'down')
                            );
                          }}
                          aria-label={`Move block ${index + 1} down`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#F0F1F4] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            mutateBlocks((blks) =>
                              duplicateSection2Block(blks, block.id)
                            );
                          }}
                          aria-label={`Duplicate block ${index + 1}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={draftDoc.blocks.length <= 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            mutateBlocks((blks) =>
                              deleteSection2Block(blks, block.id)
                            );
                          }}
                          aria-label={`Delete block ${index + 1}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-35 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Block Content Area */}
                    {block.type === 'heading' && (
                      <div className="space-y-2">
                        <AutoGrowTextarea
                          textareaRef={{
                            get current() {
                              return textAreaRefs.current[block.id] || null;
                            },
                            set current(node: HTMLTextAreaElement | null) {
                              textAreaRefs.current[block.id] = node;
                            },
                          }}
                          value={block.text || ''}
                          onChange={(val) =>
                            mutateBlocks((blks) =>
                              updateSection2Block(blks, block.id, { text: val })
                            )
                          }
                          onFocus={() => setFocusedBlockId(block.id)}
                          ariaLabel={`Heading text for block ${index + 1}`}
                          placeholder="Write your section headline..."
                          className={`font-extrabold tracking-[-0.02em] text-[#151515] ${
                            block.level === 'h3'
                              ? 'text-xl sm:text-2xl'
                              : 'text-2xl sm:text-3xl'
                          } ${block.align === 'left' ? 'text-left' : 'text-center'}`}
                        />
                        {isFocused && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Sparkles
                              className="w-3.5 h-3.5 text-[#759E0B]"
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              value={block.highlightPhrase || ''}
                              onChange={(e) =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    highlightPhrase: e.target.value,
                                  })
                                )
                              }
                              placeholder="Optional exact phrase to underline in lime..."
                              className="flex-1 min-w-[200px] rounded-lg border border-[#151515]/15 bg-white px-2.5 py-1 text-xs text-[#151515]"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === 'paragraph' && (
                      <div className="space-y-2">
                        <AutoGrowTextarea
                          textareaRef={{
                            get current() {
                              return textAreaRefs.current[block.id] || null;
                            },
                            set current(node: HTMLTextAreaElement | null) {
                              textAreaRefs.current[block.id] = node;
                            },
                          }}
                          value={block.text || ''}
                          onChange={(val) =>
                            mutateBlocks((blks) =>
                              updateSection2Block(blks, block.id, { text: val })
                            )
                          }
                          onFocus={() => setFocusedBlockId(block.id)}
                          ariaLabel={`Paragraph text for block ${index + 1}`}
                          placeholder="Write your sales letter statement..."
                          className={`leading-[1.65] ${
                            block.variant === 'lead'
                              ? 'text-lg sm:text-xl font-semibold text-[#151515]'
                              : block.variant === 'bold-statement'
                                ? 'text-lg sm:text-xl font-extrabold text-[#151515]'
                                : block.variant === 'italic-beat'
                                  ? 'text-base sm:text-lg italic text-[#454854]'
                                  : block.variant === 'quote'
                                    ? 'text-base sm:text-lg font-medium text-[#151515] border-l-4 border-[#98C810] pl-4 text-left'
                                    : 'text-base sm:text-[17px] text-[#3F434F]'
                          } ${
                            block.variant === 'quote'
                              ? 'text-left'
                              : block.align === 'left'
                                ? 'text-left'
                                : 'text-center'
                          }`}
                        />
                        {isFocused && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Sparkles
                              className="w-3.5 h-3.5 text-[#759E0B]"
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              value={block.highlightPhrase || ''}
                              onChange={(e) =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    highlightPhrase: e.target.value,
                                  })
                                )
                              }
                              placeholder="Optional keyword to underline-highlight (or wrap with ==text==)"
                              className="flex-1 min-w-[220px] rounded-lg border border-[#151515]/15 bg-white px-2.5 py-1 text-xs text-[#151515]"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === 'media' && (
                      <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#151515] px-3.5 py-2 text-xs font-bold text-[#C8F542] hover:bg-[#252834] cursor-pointer">
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Upload Image / Video</span>
                              <input
                                type="file"
                                accept="image/*,video/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleFilesUploadForBlock(
                                    block.id,
                                    'media',
                                    e.target.files
                                  )
                                }
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setPickerTarget({
                                  kind: 'media',
                                  blockId: block.id,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#151515]/20 bg-white px-3.5 py-2 text-xs font-bold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Pick from Media Library</span>
                            </button>
                          </div>

                          <select
                            aria-label="Embedded media aspect ratio"
                            value={block.aspectRatio || '16:9'}
                            onChange={(e) =>
                              mutateBlocks((blks) =>
                                updateSection2Block(blks, block.id, {
                                  aspectRatio: e.target
                                    .value as Section2Block['aspectRatio'],
                                })
                              )
                            }
                            className="rounded-xl border border-[#151515]/15 bg-white px-3 py-2 text-xs font-semibold text-[#151515]"
                          >
                            <option value="16:9">16:9 Widescreen</option>
                            <option value="4:3">4:3 Editorial</option>
                            <option value="auto">Natural Original Size</option>
                          </select>
                        </div>

                        {uploadState?.uploading && (
                          <div className="flex items-center gap-2 rounded-xl bg-[#EEF6D6] px-3 py-2 text-xs font-semibold text-[#151515]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{uploadState.label}</span>
                          </div>
                        )}
                        {uploadState?.error && (
                          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                            {uploadState.error}
                          </div>
                        )}

                        {block.secureUrl ? (() => {
                          const previewFrame = resolveCroppedMediaFrame({
                            url: block.secureUrl,
                            explicitAspectRatio: block.aspectRatio,
                            fallbackAspectRatio: '16:9',
                            fallbackObjectFit:
                              block.resourceType === 'video' ? 'cover' : 'contain',
                          });
                          return (
                            <div
                              style={
                                previewFrame.cssAspectRatio
                                  ? { aspectRatio: previewFrame.cssAspectRatio }
                                  : undefined
                              }
                              className="overflow-hidden rounded-xl border border-[#151515]/12 bg-[#121622] max-w-xl mx-auto"
                            >
                              {block.resourceType === 'video' ? (
                                <video
                                  src={block.secureUrl}
                                  poster={block.posterUrl || undefined}
                                  controls
                                  muted
                                  playsInline
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <img
                                  src={
                                    getOptimizedCloudinaryUrl(block.secureUrl, {
                                      width: 900,
                                    }) || block.secureUrl
                                  }
                                  alt={block.title || 'Inserted media'}
                                  referrerPolicy="no-referrer"
                                  style={{ objectFit: previewFrame.effectiveObjectFit }}
                                  className={`w-full ${
                                    previewFrame.cssAspectRatio
                                      ? 'h-full'
                                      : 'max-h-[340px]'
                                  } bg-[#F7F7F4]`}
                                />
                              )}
                            </div>
                          );
                        })() : (
                          <div className="rounded-xl border border-dashed border-[#151515]/20 bg-white py-8 px-4 text-center text-xs text-[#555555]">
                            No image or video selected yet. Upload a file or choose from Media Library.
                          </div>
                        )}

                        <input
                          type="text"
                          value={block.caption || ''}
                          onChange={(e) =>
                            mutateBlocks((blks) =>
                              updateSection2Block(blks, block.id, {
                                caption: e.target.value,
                              })
                            )
                          }
                          placeholder="Optional caption displayed under this image/video..."
                          className="w-full rounded-xl border border-[#151515]/15 bg-white px-3 py-2 text-xs text-[#151515]"
                        />
                      </div>
                    )}

                    {block.type === 'video-strip' && (
                      <div className="space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-[#151515]/12 bg-white p-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label="Strip scroll direction"
                              value={block.direction || 'rtl'}
                              onChange={(e) =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    direction: e.target
                                      .value as Section2StripDirection,
                                  })
                                )
                              }
                              className="rounded-xl border border-[#151515]/15 bg-[#F7F7F4] px-3 py-1.5 text-xs font-bold text-[#151515]"
                            >
                              <option value="rtl">Moves Right → Left</option>
                              <option value="ltr">Moves Left → Right</option>
                            </select>

                            <select
                              aria-label="Strip animation speed"
                              value={block.speed || 'normal'}
                              onChange={(e) =>
                                mutateBlocks((blks) =>
                                  updateSection2Block(blks, block.id, {
                                    speed: e.target.value as Section2StripSpeed,
                                  })
                                )
                              }
                              className="rounded-xl border border-[#151515]/15 bg-[#F7F7F4] px-3 py-1.5 text-xs font-semibold text-[#151515]"
                            >
                              <option value="slow">Slow Smooth Glide</option>
                              <option value="normal">Normal Glide</option>
                              <option value="fast">Brisk Glide</option>
                            </select>

                            <span className="rounded-lg bg-[#EEF6D6] px-2.5 py-1 text-[11px] font-mono-num font-bold text-[#151515]">
                              {(block.videos || []).length} videos
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#151515] px-3.5 py-2 text-xs font-bold text-[#C8F542] hover:bg-[#252834] cursor-pointer">
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Upload Videos</span>
                              <input
                                type="file"
                                multiple
                                accept="video/*,image/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleFilesUploadForBlock(
                                    block.id,
                                    'video-strip',
                                    e.target.files
                                  )
                                }
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setPickerTarget({
                                  kind: 'video-strip',
                                  blockId: block.id,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#151515]/20 bg-white px-3.5 py-2 text-xs font-bold text-[#151515] hover:bg-[#EEF6D6] cursor-pointer"
                            >
                              <Film className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Pick from Media Library</span>
                            </button>
                          </div>
                        </div>

                        {uploadState?.uploading && (
                          <div className="flex items-center gap-2 rounded-xl bg-[#EEF6D6] px-3 py-2 text-xs font-semibold text-[#151515]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{uploadState.label}</span>
                          </div>
                        )}
                        {uploadState?.error && (
                          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                            {uploadState.error}
                          </div>
                        )}

                        {(block.videos || []).length === 0 ? (
                          <div className="rounded-xl border border-dashed border-[#151515]/20 bg-white py-8 px-4 text-center text-xs text-[#555555]">
                            No videos added to this strip yet. Click <strong>Upload Videos</strong> or <strong>Pick from Media Library</strong> to add videos.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {(block.videos || []).map((vid, vidIdx) => {
                              const thumbUrl =
                                vid.posterUrl ||
                                (vid.resourceType === 'video'
                                  ? getCloudinaryVideoPosterUrl(vid.secureUrl, {
                                      width: 480,
                                    })
                                  : getOptimizedCloudinaryUrl(vid.secureUrl, {
                                      width: 480,
                                    }));

                              return (
                                <div
                                  key={vid.id}
                                  className="rounded-xl border border-[#151515]/12 bg-white p-2.5 space-y-2.5 shadow-xs"
                                >
                                  <div className="relative aspect-video overflow-hidden rounded-lg bg-[#121622]">
                                    {thumbUrl ? (
                                      <img
                                        src={thumbUrl}
                                        alt={vid.title}
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <video
                                        src={vid.secureUrl}
                                        muted
                                        playsInline
                                        preload="metadata"
                                        className="h-full w-full object-cover"
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewItem({
                                          url: vid.secureUrl,
                                          title: vid.title,
                                          resourceType: vid.resourceType,
                                        })
                                      }
                                      aria-label={`Preview ${vid.title}`}
                                      className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/45 transition-colors cursor-pointer"
                                    >
                                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-[#C8F542]">
                                        <Play className="w-4 h-4 fill-current ml-0.5" />
                                      </span>
                                    </button>
                                  </div>

                                  <input
                                    type="text"
                                    value={vid.title}
                                    onChange={(e) =>
                                      mutateBlocks((blks) =>
                                        updateVideoInStrip(blks, block.id, vid.id, {
                                          title: e.target.value,
                                        })
                                      )
                                    }
                                    aria-label={`Title for strip video ${vidIdx + 1}`}
                                    className="w-full rounded-lg border border-[#151515]/15 bg-[#F7F7F4] px-2.5 py-1.5 text-xs font-semibold text-[#151515]"
                                  />

                                  <div className="flex items-center justify-between gap-1">
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={vidIdx === 0}
                                        onClick={() =>
                                          mutateBlocks((blks) =>
                                            moveVideoInStrip(
                                              blks,
                                              block.id,
                                              vid.id,
                                              'left'
                                            )
                                          )
                                        }
                                        aria-label={`Move ${vid.title} left`}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#F0F1F4] disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowLeft className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={
                                          vidIdx === (block.videos || []).length - 1
                                        }
                                        onClick={() =>
                                          mutateBlocks((blks) =>
                                            moveVideoInStrip(
                                              blks,
                                              block.id,
                                              vid.id,
                                              'right'
                                            )
                                          )
                                        }
                                        aria-label={`Move ${vid.title} right`}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#151515]/12 bg-white text-[#151515] hover:bg-[#F0F1F4] disabled:opacity-35 cursor-pointer"
                                      >
                                        <ArrowRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        mutateBlocks((blks) =>
                                          removeVideoFromStrip(
                                            blks,
                                            block.id,
                                            vid.id
                                          )
                                        )
                                      }
                                      aria-label={`Remove ${vid.title} from strip`}
                                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Remove</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <input
                          type="text"
                          value={block.caption || ''}
                          onChange={(e) =>
                            mutateBlocks((blks) =>
                              updateSection2Block(blks, block.id, {
                                caption: e.target.value,
                              })
                            )
                          }
                          placeholder="Optional helper note under strip (e.g., Tap any video to view larger with playback controls.)"
                          className="w-full rounded-xl border border-[#151515]/15 bg-white px-3 py-2 text-xs text-[#151515]"
                        />
                      </div>
                    )}
                  </div>

                  <InsertBlockBar
                    onInsert={(type, opts) => {
                      const blk = createNewSection2Block(type, opts);
                      mutateBlocks((blks) =>
                        insertSection2BlockAfter(blks, block.id, blk)
                      );
                      setFocusedBlockId(blk.id);
                    }}
                  />
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Built-in Cloudinary Media Library Picker Modal for Section 2 */}
      {pickerTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose Media from Cloudinary Library"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0E1B]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/20 p-5 sm:p-6 shadow-2xl text-[#F5F6F8]">
            <div className="flex items-start justify-between gap-4 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  Cloudinary Media Library
                </p>
                <h3 className="mt-1 text-lg font-bold">
                  {pickerTarget.kind === 'video-strip'
                    ? 'Select a Video for This Strip'
                    : 'Select an Image or Video'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close library picker"
                onClick={() => setPickerTarget(null)}
                className="rounded-lg p-1.5 text-[#9BA3B8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B8]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search uploaded videos or images..."
                  className="w-full rounded-xl border border-[#F5F6F8]/15 bg-[#101323] pl-9 pr-3 py-2 text-xs text-white placeholder-[#9BA3B8]/60"
                />
              </div>
              <div className="flex items-center gap-1.5">
                {(['all', 'video', 'image'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPickerFilter(t)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold capitalize cursor-pointer ${
                      pickerFilter === t
                        ? 'bg-[#C8F542] text-[#101323]'
                        : 'bg-[#101323] text-[#9BA3B8] hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#C8F542]/15 px-3 py-2 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/25 cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload New</span>
                  <input
                    type="file"
                    accept={
                      pickerTarget.kind === 'video-strip'
                        ? 'video/*,image/*'
                        : 'image/*,video/*'
                    }
                    multiple={pickerTarget.kind === 'video-strip'}
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files;
                      if (files && files.length > 0) {
                        const targetSnap = pickerTarget;
                        setPickerTarget(null);
                        void handleFilesUploadForBlock(
                          targetSnap.blockId,
                          targetSnap.kind,
                          files
                        );
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto space-y-2.5 pr-1">
              {filteredLibraryAssets.length === 0 ? (
                <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323] py-10 px-4 text-center space-y-3">
                  <p className="text-xs text-[#9BA3B8]">
                    No matching media found in your Cloudinary library yet.
                  </p>
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload Image or Video</span>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      multiple={pickerTarget.kind === 'video-strip'}
                      className="hidden"
                      onChange={(e) => {
                        const files = e.target.files;
                        if (files && files.length > 0) {
                          const targetSnap = pickerTarget;
                          setPickerTarget(null);
                          void handleFilesUploadForBlock(
                            targetSnap.blockId,
                            targetSnap.kind,
                            files
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              ) : (
                filteredLibraryAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#F5F6F8]/10 bg-[#101323] p-3 hover:border-[#C8F542]/45 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-[#161A2E] flex items-center justify-center">
                        {asset.resourceType === 'video' ? (
                          <video
                            src={
                              getOptimizedCloudinaryUrl(asset.secureUrl, {
                                width: 320,
                                quality: 'auto:eco',
                              }) || asset.secureUrl
                            }
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={getOptimizedCloudinaryUrl(asset.secureUrl, {
                              width: 240,
                            })}
                            alt={asset.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#C8F542] uppercase font-mono-num">
                          {asset.resourceType} · {asset.category}
                        </p>
                        <p className="text-sm font-bold text-white truncate">
                          {asset.title}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePickLibraryAsset(asset)}
                      className="rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] shrink-0 cursor-pointer"
                    >
                      Use Media
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <MediaLightboxModal item={previewItem} onClose={() => setPreviewItem(null)} />
    </div>
  );
};
