import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { FaqEntry } from '../data/landingContent';
import { EditableRichText } from './visual-editor/EditableRichText';

export interface FaqItemProps {
  item: FaqEntry;
  index: number;
  isOpen: boolean;
  onToggle: (id: string) => void;
}

export const FaqItem: React.FC<FaqItemProps> = React.memo(({
  item,
  index,
  isOpen,
  onToggle,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  if (!isActivelyEditing && !item.question.trim()) {
    return null;
  }
  const parsedNum = Number.parseInt(item.id.replace(/\D/g, ''), 10);
  const faqNum = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : index + 1;

  const panelId = `faq-panel-${item.id}`;
  const buttonId = `faq-button-${item.id}`;

  return (
    <div
      className={`rounded-2xl border transition-colors duration-150 ${
        isOpen || isActivelyEditing
          ? 'bg-[#161A2E] border-[#C8F542]/45 text-[#F5F6F8]'
          : 'bg-[#161A2E]/75 border-[#F5F6F8]/10 hover:border-[#F5F6F8]/25 text-[#F5F6F8]'
      }`}
    >
      <h3>
        <button
          id={buttonId}
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => onToggle(item.id)}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] rounded-2xl cursor-pointer"
        >
          <div className="flex items-baseline gap-3 min-w-0 flex-1">
            <span className="font-mono-num text-xs font-bold text-[#C8F542] shrink-0">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0 flex-1">
              <EditableRichText
                fieldKey={`faq_${faqNum}_question`}
                value={item.question}
                as="span"
                label={`FAQ ${index + 1} Question`}
                multiline={false}
                insideInteractive
                className="text-base sm:text-lg font-bold leading-snug text-[#F5F6F8]"
              />
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 shrink-0 text-[#C8F542] transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </h3>
      {(isOpen || isActivelyEditing) && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          className="px-5 pb-5 sm:px-6 sm:pb-6 pt-3 border-t border-[#F5F6F8]/10 text-sm sm:text-base leading-relaxed text-[#9BA3B8] pl-11 sm:pl-12"
        >
          <EditableRichText
            fieldKey={`faq_${faqNum}_answer`}
            value={item.answer}
            as="p"
            label={`FAQ ${index + 1} Answer`}
          />
        </div>
      )}
    </div>
  );
});

FaqItem.displayName = 'FaqItem';
