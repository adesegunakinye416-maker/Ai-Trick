import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import {
  CustomSectionTemplateKey,
  createNewBlock,
} from '../../utils/pageBuilder';

const SECTION_TEMPLATES: Array<{
  id: CustomSectionTemplateKey;
  title: string;
  desc: string;
}> = [
  {
    id: 'blank',
    title: 'Blank Headline & Paragraph Section',
    desc: 'Start with a clean heading + Google Docs paragraph that you can customize freely.',
  },
  {
    id: 'writeup-paired-images',
    title: 'Write-Up & Paired 2-Images',
    desc: 'Editorial heading, narrative paragraph, and two side-by-side comparison images.',
  },
  {
    id: 'single-media-spotlight',
    title: 'Media Spotlight (Image or Video)',
    desc: 'Full-width image or video spotlight paired with a descriptive write-up.',
  },
  {
    id: 'cta-feature-banner',
    title: 'Conversion & Call-to-Action Band',
    desc: 'Centered headline, supporting message, and direct WhatsApp access button.',
  },
];

export const VisualEditorDock: React.FC = () => {
  const ve = useOptionalVisualEditor();
  const [showAddSectionModal, setShowAddSectionModal] = useState(false);

  if (!ve || !ve.isAdminEligible || !ve.isEditMode || ve.isWritingFocused) {
    return null;
  }

  const handleQuickAddMedia = () => {
    const sections = ve.activePageSections.filter((s) => s.visible);
    const fallbackSec = sections[0] || ve.activePageSections[0];
    let targetSectionId = fallbackSec?.sectionId || '';

    // Prefer the visible section currently closest to the center of the viewport
    const midY = window.innerHeight / 2;
    let bestDist = Infinity;
    for (const sec of sections) {
      const el = document.querySelector<HTMLElement>(
        `[data-section-id="${sec.sectionId}"], #${CSS.escape(sec.sectionId)}`
      );
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) continue;
      const dist =
        rect.top <= midY && rect.bottom >= midY
          ? 0
          : Math.min(Math.abs(rect.top - midY), Math.abs(rect.bottom - midY));
      if (dist < bestDist) {
        bestDist = dist;
        targetSectionId = sec.sectionId;
      }
    }

    if (!targetSectionId) {
      const created = ve.addCustomSection('single-media-spotlight');
      const mediaBlk = created.blocks.find((b) => b.type === 'single-media');
      if (mediaBlk) {
        ve.openMediaInspector({
          kind: 'page-block',
          sectionId: created.sectionId,
          blockId: mediaBlk.id,
          side: 'single',
          title: 'Upload Image or Video',
          defaultAspect: 'auto',
          expectedType: 'any',
        });
      }
      return;
    }

    const blk = createNewBlock('single-media', 'bottom');
    ve.insertPageBlock(targetSectionId, blk);
    ve.openMediaInspector({
      kind: 'page-block',
      sectionId: targetSectionId,
      blockId: blk.id,
      side: 'single',
      title: 'Upload Image or Video',
      defaultAspect: 'auto',
      expectedType: 'any',
    });
  };

  if (ve.isPreviewMode) {
    return (
      <div
        data-testid="visual-editor-preview-bar"
        className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-[#C8F542]/50 bg-[#101323]/95 px-3 py-2 text-xs text-[#F5F6F8] shadow-2xl backdrop-blur-md"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#C8F542] whitespace-nowrap">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Preview</span>
        </span>
        <button
          type="button"
          onClick={ve.togglePreviewMode}
          className="inline-flex h-8 items-center gap-1 rounded-full bg-white/10 px-3 font-semibold text-[#F5F6F8] hover:bg-white/20 cursor-pointer whitespace-nowrap"
        >
          <Pencil className="h-3 w-3" aria-hidden="true" />
          <span>Resume Editing</span>
        </button>
        <button
          type="button"
          disabled={ve.isPublishing}
          onClick={ve.saveAndPublish}
          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#C8F542] px-3 font-bold text-[#101323] hover:bg-[#d6f868] disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          {ve.isPublishing ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Check className="h-3 w-3" />
          )}
          <span>Publish</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        data-testid="visual-editor-dock"
        className="fixed top-0 inset-x-0 z-50 max-w-full overflow-x-hidden border-b border-[#C8F542]/35 bg-[#101323]/95 text-[#F5F6F8] shadow-xl backdrop-blur-md"
      >
        <div className="mx-auto flex flex-col sm:flex-row sm:h-12 max-w-[1440px] sm:items-center sm:justify-between gap-1 sm:gap-2 px-2.5 py-1.5 sm:py-0 sm:px-5">
          {/* Top/Left Row: Mode Indicator, Status, History, and Mobile Exit */}
          <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#C8F542]/15 px-2 py-1 text-[11px] font-bold text-[#C8F542] whitespace-nowrap">
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span className="hidden md:inline">Visual Editing</span>
              </span>

              {ve.autoPublishState === 'saving' || ve.isPublishing ? (
                <span
                  data-testid="unsaved-changes-indicator"
                  className="inline-flex items-center gap-1 rounded-full bg-[#C8F542]/15 px-2 py-0.5 text-[10px] font-bold text-[#C8F542] whitespace-nowrap"
                >
                  <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden="true" />
                  <span>Publishing…</span>
                </span>
              ) : ve.autoPublishState === 'error' ? (
                <span
                  data-testid="unsaved-changes-indicator"
                  className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-300 whitespace-nowrap"
                >
                  <span>Retry Publish</span>
                </span>
              ) : ve.hasUnsavedChanges ? (
                <span
                  data-testid="unsaved-changes-indicator"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 whitespace-nowrap"
                >
                  <span>Saving live…</span>
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#C8F542]/90 whitespace-nowrap">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Published live</span>
                </span>
              )}

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  data-testid="visual-editor-undo"
                  disabled={!ve.canUndo}
                  onClick={ve.undo}
                  title="Undo"
                  aria-label="Undo"
                  className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="visual-editor-redo"
                  disabled={!ve.canRedo}
                  onClick={ve.redo}
                  title="Redo"
                  aria-label="Redo"
                  className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[#F5F6F8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Mobile quick Exit button on top row so Publish never hides it */}
            <button
              type="button"
              onClick={ve.exitEditMode}
              title="Exit Editing Mode"
              aria-label="Exit Editing Mode"
              className="inline-flex sm:hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#161A2E] text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Bottom/Right Row: Actions Strip (fits cleanly on 390px without wrapping to 3 rows) */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-1 sm:gap-1.5 min-w-0">
            <button
              type="button"
              data-testid="visual-editor-add-section"
              onClick={() => setShowAddSectionModal(true)}
              className="inline-flex h-7 sm:h-8 shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg border border-white/15 bg-[#161A2E] px-1.5 sm:px-2.5 text-[10.5px] sm:text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/60 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#C8F542]" aria-hidden="true" />
              <span>Section</span>
            </button>

            <button
              type="button"
              data-testid="visual-editor-add-media"
              onClick={handleQuickAddMedia}
              title="Insert and upload a new image or video into this section"
              className="inline-flex h-7 sm:h-8 shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg border border-[#C8F542]/45 bg-[#C8F542]/12 px-1.5 sm:px-2.5 text-[10.5px] sm:text-[11px] font-bold text-[#C8F542] hover:bg-[#C8F542]/20 cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Media</span>
            </button>

            <button
              type="button"
              data-testid="visual-editor-preview"
              onClick={ve.togglePreviewMode}
              className="inline-flex h-7 sm:h-8 shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg border border-white/15 bg-[#161A2E] px-1.5 sm:px-2.5 text-[10.5px] sm:text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/60 cursor-pointer whitespace-nowrap"
            >
              <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Preview</span>
            </button>

            <button
              type="button"
              data-testid="visual-editor-save-draft"
              disabled={ve.isSavingDraft}
              onClick={ve.saveDraft}
              className="inline-flex h-7 sm:h-8 shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg border border-white/15 bg-[#161A2E] px-1.5 sm:px-2.5 text-[10.5px] sm:text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/60 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {ve.isSavingDraft ? (
                <Loader2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin" />
              ) : (
                <Save className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              )}
              <span>Draft</span>
            </button>

            {(ve.hasUnsavedChanges || ve.hasSavedServerDraft) && (
              <button
                type="button"
                data-testid="visual-editor-discard"
                onClick={ve.discardChanges}
                title="Discard unsaved changes"
                className="inline-flex h-7 sm:h-8 shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg border border-red-400/30 bg-red-500/10 px-1.5 sm:px-2.5 text-[10.5px] sm:text-[11px] font-semibold text-red-200 hover:bg-red-500/20 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Discard</span>
              </button>
            )}

            <button
              type="button"
              data-testid="visual-editor-publish"
              disabled={ve.isPublishing}
              onClick={ve.saveAndPublish}
              className="inline-flex h-7 sm:h-8 shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg bg-[#C8F542] px-2 sm:px-3 text-[10.5px] sm:text-[11px] font-extrabold text-[#101323] hover:bg-[#d5f866] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {ve.isPublishing ? (
                <Loader2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin" />
              ) : (
                <UploadCloud className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              )}
              <span>{ve.isPublishing ? 'Publishing...' : 'Publish'}</span>
            </button>

            <button
              type="button"
              data-testid="visual-editor-exit"
              onClick={ve.exitEditMode}
              title="Exit Editing Mode"
              aria-label="Exit Editing Mode"
              className="hidden sm:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#161A2E] text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

      </div>

      {/* Upload Safety & Status Notice Floating Pill (keeps top dock height constant so Header never clips) */}
      {(ve.activeUploadsCount > 0 || ve.failedUploadCount > 0 || ve.statusNotice) && (
        <div className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-50 sm:w-auto sm:max-w-xl rounded-xl border border-white/15 bg-[#0D101D]/95 px-3.5 py-2 text-xs shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2.5">
            {ve.activeUploadsCount > 0 ? (
              <p className="flex items-center gap-2 text-[#C8F542] font-medium">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>
                  Uploading {ve.activeUploadsCount} file
                  {ve.activeUploadsCount === 1 ? '' : 's'} to Cloudinary...
                  Publishing will unlock when complete.
                </span>
              </p>
            ) : ve.failedUploadCount > 0 ? (
              <div className="flex items-center justify-between gap-2 w-full text-red-300">
                <p className="flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    A media upload failed. Retry or dismiss before publishing.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={ve.dismissFailedUploads}
                  className="rounded border border-red-400/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-red-500/20 cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            ) : ve.statusNotice ? (
              <div
                className={`flex items-center justify-between gap-2 w-full ${
                  ve.statusNotice.type === 'error'
                    ? 'text-red-300'
                    : ve.statusNotice.type === 'success'
                      ? 'text-[#C8F542]'
                      : 'text-[#9BA3B8]'
                }`}
              >
                <p className="font-medium truncate">{ve.statusNotice.text}</p>
                <button
                  type="button"
                  onClick={ve.clearStatusNotice}
                  aria-label="Dismiss notice"
                  className="text-[#9BA3B8] hover:text-white cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Add Custom Section Modal */}
      {showAddSectionModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Website Section"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowAddSectionModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#161A2E] p-5 text-[#F5F6F8] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
                  Add New Section
                </p>
                <h3 className="text-base font-bold">
                  Choose a Modular Section Layout
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSectionModal(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#9BA3B8] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-2.5">
              {SECTION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    const created = ve.addCustomSection(tpl.id);
                    setShowAddSectionModal(false);
                    requestAnimationFrame(() => {
                      document
                        .getElementById(created.sectionId)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    });
                    if (tpl.id === 'single-media-spotlight') {
                      const mediaBlk = created.blocks.find(
                        (b) => b.type === 'single-media'
                      );
                      if (mediaBlk) {
                        ve.openMediaInspector({
                          kind: 'page-block',
                          sectionId: created.sectionId,
                          blockId: mediaBlk.id,
                          side: 'single',
                          title: 'Upload Spotlight Image or Video',
                          defaultAspect: 'auto',
                          expectedType: 'any',
                        });
                      }
                    }
                  }}
                  className="rounded-xl border border-white/15 bg-[#101323] p-3.5 text-left transition-colors hover:border-[#C8F542] cursor-pointer"
                >
                  <p className="text-sm font-bold text-[#F5F6F8]">{tpl.title}</p>
                  <p className="mt-0.5 text-xs text-[#9BA3B8]">{tpl.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Spacer for fixed 48px dock */}
      <div className="h-12" aria-hidden="true" />
      {false && <EyeOff />}
    </>
  );
};
