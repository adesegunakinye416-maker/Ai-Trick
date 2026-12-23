import React from 'react';
import { Pencil } from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';

export const FloatingAdminPencil: React.FC = () => {
  const ve = useOptionalVisualEditor();

  // Security & Visitor Parity: never render for public visitors or while already in Edit Mode
  if (!ve || !ve.isAdminEligible || ve.isEditMode) {
    return null;
  }

  return (
    <button
      type="button"
      data-testid="visual-editor-toggle"
      onClick={ve.enterEditMode}
      aria-label="Enter Visual Website Editing Mode"
      title="Edit Page Visually"
      className="fixed bottom-5 right-5 z-40 inline-flex h-12 min-w-[48px] items-center justify-center gap-2 rounded-full border-2 border-[#101323] bg-[#C8F542] px-4 text-xs font-extrabold uppercase tracking-wider text-[#101323] shadow-[0_12px_32px_rgba(16,19,35,0.45)] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
    >
      <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline whitespace-nowrap">
        {ve.hasUnsavedChanges ? 'Edit (Draft)' : 'Edit Site'}
      </span>
    </button>
  );
};
