import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import {
  PageBlockType,
  PageSectionConfig,
  createNewBlock,
} from '../../utils/pageBuilder';

export interface SectionArrangementWrapperProps {
  section: PageSectionConfig;
  index: number;
  total: number;
  children: React.ReactNode;
}

const BLOCK_CHOICES: Array<{ type: PageBlockType; label: string }> = [
  { type: 'heading', label: 'Heading' },
  { type: 'text', label: 'Paragraph' },
  { type: 'single-media', label: 'Image / Video' },
  { type: 'paired-images', label: '2 Side-by-Side Images' },
  { type: 'cta', label: 'CTA Button' },
  { type: 'bullet-list', label: 'Checklist / Steps' },
  { type: 'countdown', label: 'Offer Timer' },
  { type: 'spacer', label: 'Spacer / Divider' },
];

export const SectionArrangementWrapper: React.FC<SectionArrangementWrapperProps> = ({
  section,
  index,
  total,
  children,
}) => {
  const ve = useOptionalVisualEditor();
  const [showAddBlockMenu, setShowAddBlockMenu] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  if (!ve || !ve.isActivelyEditing || ve.isWritingFocused) {
    return <>{children}</>;
  }

  return (
    <div
      data-visual-section-wrapper={section.sectionId}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const draggedSectionId = e.dataTransfer.getData('text/section-id');
        if (draggedSectionId && draggedSectionId !== section.sectionId) {
          ve.reorderSections(draggedSectionId, section.sectionId);
        }
      }}
      className={`relative transition-all ${
        !section.visible ? 'opacity-50 grayscale-[40%]' : ''
      } ${
        dragOver
          ? 'ring-2 ring-[#C8F542] ring-inset'
          : 'outline-dashed outline-1 outline-[#C8F542]/40 -outline-offset-2'
      }`}
    >
      {/* Floating Section Control Bar */}
      <div className="sticky top-12 z-30 mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 pt-2 pointer-events-none">
        <div
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('text/section-id', section.sectionId);
            e.dataTransfer.effectAllowed = 'move';
          }}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#C8F542]/45 bg-[#101323]/95 px-2.5 py-1 text-[11px] font-bold text-[#F5F6F8] shadow-lg backdrop-blur-md"
        >
          <GripVertical
            className="h-3.5 w-3.5 cursor-grab text-[#C8F542]"
            aria-hidden="true"
          />
          <span className="max-w-[140px] sm:max-w-[220px] truncate">
            {section.title}
          </span>
          {!section.visible && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] uppercase text-amber-300">
              Hidden
            </span>
          )}
        </div>

        <div className="pointer-events-auto relative flex items-center gap-1 rounded-full border border-white/15 bg-[#101323]/95 px-2 py-1 text-[11px] text-[#F5F6F8] shadow-lg backdrop-blur-md">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => ve.moveSection(section.sectionId, 'up')}
            title="Move section up"
            aria-label={`Move ${section.title} up`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => ve.moveSection(section.sectionId, 'down')}
            title="Move section down"
            aria-label={`Move ${section.title} down`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => setShowAddBlockMenu((p) => !p)}
            title="Add content block to this section"
            className="inline-flex h-6 items-center gap-1 rounded-full bg-[#C8F542] px-2 font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3 w-3" />
            <span>Add</span>
          </button>

          <select
            aria-label={`Spacing for ${section.title}`}
            value={section.padding}
            onChange={(e) =>
              ve.updateSectionConfig(section.sectionId, {
                padding: e.target.value as 'compact' | 'normal' | 'spacious',
              })
            }
            className="hidden sm:inline-block rounded-full bg-[#161A2E] px-2 py-0.5 text-[10px] font-semibold text-[#9BA3B8] border border-white/15 cursor-pointer"
          >
            <option value="compact">Compact</option>
            <option value="normal">Normal</option>
            <option value="spacious">Spacious</option>
          </select>

          <button
            type="button"
            onClick={() =>
              ve.updateSectionConfig(section.sectionId, {
                visible: !section.visible,
              })
            }
            title={section.visible ? 'Hide section' : 'Show section'}
            aria-label={section.visible ? 'Hide section' : 'Show section'}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10 cursor-pointer"
          >
            {section.visible ? (
              <Eye className="h-3 w-3 text-[#C8F542]" />
            ) : (
              <EyeOff className="h-3 w-3 text-amber-300" />
            )}
          </button>

          {section.kind === 'custom' && (
            <button
              type="button"
              onClick={() => ve.removeCustomSection(section.sectionId)}
              title="Delete custom section"
              aria-label={`Delete ${section.title}`}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-red-300 hover:bg-red-500/20 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}

          {showAddBlockMenu && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-white/15 bg-[#101323] p-2 shadow-2xl z-40">
              <p className="px-2 py-1 text-[10px] font-mono-num uppercase tracking-wider text-[#C8F542]">
                Insert Block Into Section
              </p>
              <div className="mt-1 grid gap-1">
                {BLOCK_CHOICES.map((choice) => (
                  <button
                    key={choice.type}
                    type="button"
                    onClick={() => {
                      const blk = createNewBlock(choice.type, 'bottom');
                      ve.insertPageBlock(section.sectionId, blk);
                      setShowAddBlockMenu(false);
                      if (choice.type === 'single-media') {
                        ve.openMediaInspector({
                          kind: 'page-block',
                          sectionId: section.sectionId,
                          blockId: blk.id,
                          side: 'single',
                          title: `Upload Image or Video (${section.title})`,
                          defaultAspect: 'auto',
                          expectedType: 'any',
                        });
                      } else if (choice.type === 'paired-images') {
                        ve.openMediaInspector({
                          kind: 'page-block',
                          sectionId: section.sectionId,
                          blockId: blk.id,
                          side: 'left',
                          title: `Upload Left Image (${section.title})`,
                          defaultAspect: 'auto',
                          expectedType: 'any',
                        });
                      }
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#F5F6F8] hover:bg-[#C8F542] hover:text-[#101323] cursor-pointer"
                  >
                    + {choice.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {children}
    </div>
  );
};
