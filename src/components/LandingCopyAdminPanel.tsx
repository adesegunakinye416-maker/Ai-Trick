import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  LANDING_COPY_FIELDS,
  LANDING_COPY_SECTIONS,
  LandingCopyFieldDefinition,
  LandingCopyOverrides,
  LandingCopySectionId,
  MAX_LANDING_COPY_VALUE_LENGTH,
  sanitizeLandingCopyOverrides,
} from '../utils/landingCopy';

export interface LandingCopyAdminPanelProps {
  savedOverrides: LandingCopyOverrides;
  saving: boolean;
  isCloudAdmin: boolean;
  onPublishOverrides: (
    nextOverrides: LandingCopyOverrides
  ) => Promise<{ ok: boolean; message: string }>;
}

export const LandingCopyAdminPanel: React.FC<LandingCopyAdminPanelProps> = ({
  savedOverrides,
  saving,
  isCloudAdmin,
  onPublishOverrides,
}) => {
  const [activeSectionId, setActiveSectionId] =
    useState<LandingCopySectionId>('hero');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModifiedOnly, setShowModifiedOnly] = useState(false);

  // Local working map of values for every field (defaultValue layered with overrides)
  const buildDraftValues = (overrides: LandingCopyOverrides) => {
    const map: Record<string, string> = {};
    for (const field of LANDING_COPY_FIELDS) {
      map[field.key] =
        typeof overrides[field.key] === 'string'
          ? overrides[field.key]
          : field.defaultValue;
    }
    return map;
  };

  const [draftValues, setDraftValues] = useState<Record<string, string>>(() =>
    buildDraftValues(savedOverrides)
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  // Sync draft when saved overrides update from Firestore or server
  useEffect(() => {
    setDraftValues(buildDraftValues(savedOverrides));
  }, [savedOverrides]);

  const draftOverrides = useMemo(
    () => sanitizeLandingCopyOverrides(draftValues),
    [draftValues]
  );

  const normalizedSaved = useMemo(
    () => sanitizeLandingCopyOverrides(savedOverrides),
    [savedOverrides]
  );

  // Count how many fields differ between current draft and last published state
  const unsavedChangeCount = useMemo(() => {
    let count = 0;
    for (const field of LANDING_COPY_FIELDS) {
      const curr = draftOverrides[field.key] ?? '';
      const prev = normalizedSaved[field.key] ?? '';
      if (curr !== prev) count += 1;
    }
    return count;
  }, [draftOverrides, normalizedSaved]);

  const totalCustomizedCount = Object.keys(draftOverrides).length;

  const modifiedCountBySection = useMemo(() => {
    const counts: Record<LandingCopySectionId, number> = {
      header: 0,
      hero: 0,
      problem: 0,
      solution: 0,
      proof: 0,
      pricing: 0,
      faq: 0,
      'final-cta': 0,
      footer: 0,
    };
    for (const field of LANDING_COPY_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(draftOverrides, field.key)) {
        counts[field.sectionId] += 1;
      }
    }
    return counts;
  }, [draftOverrides]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const visibleFields = useMemo(() => {
    return LANDING_COPY_FIELDS.filter((field) => {
      const isModified = Object.prototype.hasOwnProperty.call(
        draftOverrides,
        field.key
      );
      if (showModifiedOnly && !isModified) return false;

      if (normalizedSearch) {
        const currentVal = (draftValues[field.key] ?? '').toLowerCase();
        return (
          field.label.toLowerCase().includes(normalizedSearch) ||
          field.groupLabel.toLowerCase().includes(normalizedSearch) ||
          field.defaultValue.toLowerCase().includes(normalizedSearch) ||
          currentVal.includes(normalizedSearch) ||
          field.key.toLowerCase().includes(normalizedSearch)
        );
      }

      return field.sectionId === activeSectionId;
    });
  }, [
    activeSectionId,
    draftOverrides,
    draftValues,
    normalizedSearch,
    showModifiedOnly,
  ]);

  const groupedVisibleFields = useMemo(() => {
    const groups: Array<{
      groupKey: string;
      sectionLabel: string;
      groupLabel: string;
      fields: LandingCopyFieldDefinition[];
    }> = [];
    const sectionMap = new Map(
      LANDING_COPY_SECTIONS.map((s) => [s.id, s.label])
    );

    for (const field of visibleFields) {
      const groupKey = `${field.sectionId}::${field.groupLabel}`;
      let group = groups.find((g) => g.groupKey === groupKey);
      if (!group) {
        group = {
          groupKey,
          sectionLabel: sectionMap.get(field.sectionId) || field.sectionId,
          groupLabel: field.groupLabel,
          fields: [],
        };
        groups.push(group);
      }
      group.fields.push(field);
    }

    return groups;
  }, [visibleFields]);

  const activeSectionMeta = LANDING_COPY_SECTIONS.find(
    (s) => s.id === activeSectionId
  );

  const handleFieldChange = (key: string, value: string) => {
    setDraftValues((prev) => ({
      ...prev,
      [key]: value.slice(0, MAX_LANDING_COPY_VALUE_LENGTH),
    }));
    if (feedback) setFeedback(null);
  };

  const handleResetField = (field: LandingCopyFieldDefinition) => {
    setDraftValues((prev) => ({
      ...prev,
      [field.key]: field.defaultValue,
    }));
    setFeedback({
      type: 'info',
      text: `Restored "${field.label}" to default copy. Click Publish Text Changes to save live.`,
    });
  };

  const handleResetSection = (sectionId: LandingCopySectionId) => {
    setDraftValues((prev) => {
      const next = { ...prev };
      for (const field of LANDING_COPY_FIELDS) {
        if (field.sectionId === sectionId) {
          next[field.key] = field.defaultValue;
        }
      }
      return next;
    });
    const meta = LANDING_COPY_SECTIONS.find((s) => s.id === sectionId);
    setFeedback({
      type: 'info',
      text: `Restored all fields in "${meta?.label || sectionId}" to defaults. Click Publish Text Changes to save live.`,
    });
  };

  const handleResetAllDefaults = () => {
    setDraftValues(buildDraftValues({}));
    setConfirmResetAll(false);
    setFeedback({
      type: 'info',
      text: 'All landing page text fields restored to built-in defaults. Click Publish Text Changes to apply live.',
    });
  };

  const handleDiscardUnsaved = () => {
    setDraftValues(buildDraftValues(savedOverrides));
    setFeedback({
      type: 'info',
      text: 'Discarded unsaved edits and reloaded the currently published text.',
    });
  };

  const handlePublish = async () => {
    setFeedback(null);
    const result = await onPublishOverrides(draftOverrides);
    setFeedback({
      type: result.ok ? 'success' : 'error',
      text: result.message,
    });
  };

  return (
    <div id="admin-landing-copy-panel" className="space-y-6">
      {/* Header & Sticky Publish Controls */}
      <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#F5F6F8]/10 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#C8F542]/15 text-[#C8F542]">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#F5F6F8]">
                Landing Page Copy Editor
              </h2>
              <span className="rounded-md bg-[#101323] border border-[#F5F6F8]/15 px-2.5 py-0.5 text-[11px] font-mono-num text-[#9BA3B8]">
                {LANDING_COPY_FIELDS.length} editable fields
              </span>
              {totalCustomizedCount > 0 && (
                <span className="rounded-md bg-[#C8F542]/15 border border-[#C8F542]/35 px-2.5 py-0.5 text-[11px] font-mono-num font-bold text-[#C8F542]">
                  {totalCustomizedCount} customized
                </span>
              )}
            </div>
            <p className="mt-2 text-xs sm:text-sm text-[#9BA3B8] max-w-3xl">
              Edit any headline, subheadline, paragraph, card, button label, FAQ,
              or footer write-up on the public landing page. Dynamic tokens like{' '}
              <code className="rounded bg-[#101323] px-1.5 py-0.5 font-mono-num text-[#C8F542]">
                {'{PRICE}'}
              </code>{' '}
              and{' '}
              <code className="rounded bg-[#101323] px-1.5 py-0.5 font-mono-num text-[#C8F542]">
                {'{SAVINGS}'}
              </code>{' '}
              automatically stay synced with Offer Management.
            </p>
            <p className="mt-1.5 text-[11px] font-mono-num text-[#9BA3B8]">
              Storage sync:{' '}
              {isCloudAdmin
                ? 'Firestore Cloud Database + Server Persistence + Live Preview'
                : 'Server Persistence + Live Preview (Sign in with Google Admin to sync across Firestore)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {unsavedChangeCount > 0 && (
              <button
                type="button"
                onClick={handleDiscardUnsaved}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3.5 py-2.5 text-xs font-semibold text-[#F5F6F8] hover:bg-[#101323]/80 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Discard ({unsavedChangeCount})</span>
              </button>
            )}

            {!confirmResetAll ? (
              <button
                type="button"
                onClick={() => setConfirmResetAll(true)}
                disabled={saving || totalCustomizedCount === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3.5 py-2.5 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] hover:border-[#F5F6F8]/30 transition-colors cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset All</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5">
                <span className="text-[11px] font-semibold text-amber-200">
                  Restore all defaults?
                </span>
                <button
                  type="button"
                  onClick={handleResetAllDefaults}
                  className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#101323] hover:bg-amber-300 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(false)}
                  className="rounded-lg px-2 py-1 text-[11px] text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              id="admin-publish-landing-copy-btn"
              type="button"
              onClick={handlePublish}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C8F542] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors shadow-lg cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>
                {saving
                  ? 'Publishing...'
                  : unsavedChangeCount > 0
                    ? `Publish Text Changes (${unsavedChangeCount})`
                    : 'Publish Text Changes'}
              </span>
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
              feedback.type === 'success'
                ? 'border-[#C8F542]/40 bg-[#C8F542]/10 text-[#C8F542]'
                : feedback.type === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-300'
                  : 'border-[#F5F6F8]/20 bg-[#101323] text-[#F5F6F8]'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Search & Filter Row */}
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B8]"
              aria-hidden="true"
            />
            <input
              id="admin-landing-copy-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any heading, paragraph, card, button, or FAQ across the entire page..."
              className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 pl-10 pr-9 py-2.5 text-sm text-[#F5F6F8] placeholder:text-[#9BA3B8]/70 focus:outline-none focus:border-[#C8F542]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowModifiedOnly((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              showModifiedOnly
                ? 'border-[#C8F542]/50 bg-[#C8F542]/15 text-[#C8F542]'
                : 'border-[#F5F6F8]/15 bg-[#101323] text-[#9BA3B8] hover:text-[#F5F6F8]'
            }`}
          >
            <span>
              {showModifiedOnly
                ? `Showing Edited Only (${totalCustomizedCount})`
                : `Filter: Edited Only (${totalCustomizedCount})`}
            </span>
          </button>
        </div>

        {/* Section Tabs (All 9 Landing Page Sections) */}
        <div
          role="tablist"
          aria-label="Landing Page Sections"
          className="mt-4 flex flex-wrap gap-2"
        >
          {LANDING_COPY_SECTIONS.map((section) => {
            const isSelected =
              !normalizedSearch && activeSectionId === section.id;
            const modCount = modifiedCountBySection[section.id];
            return (
              <button
                key={section.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-copy-section-tab={section.id}
                onClick={() => {
                  setActiveSectionId(section.id);
                  if (normalizedSearch) setSearchQuery('');
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#C8F542] bg-[#C8F542] text-[#101323]'
                    : 'border-[#F5F6F8]/12 bg-[#101323] text-[#9BA3B8] hover:text-[#F5F6F8] hover:border-[#F5F6F8]/25'
                }`}
              >
                <span>{section.label}</span>
                {modCount > 0 && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-mono-num font-bold ${
                      isSelected
                        ? 'bg-[#101323] text-[#C8F542]'
                        : 'bg-[#C8F542]/15 text-[#C8F542]'
                    }`}
                  >
                    {modCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Section Banner & Section Reset */}
      {!normalizedSearch && activeSectionMeta && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#161A2E]/70 border border-[#F5F6F8]/10 px-5 py-4">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#F5F6F8]">
              {activeSectionMeta.label}
            </h3>
            <p className="mt-0.5 text-xs text-[#9BA3B8]">
              {activeSectionMeta.description}
            </p>
          </div>
          {modifiedCountBySection[activeSectionMeta.id] > 0 && (
            <button
              type="button"
              onClick={() => handleResetSection(activeSectionMeta.id)}
              className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg border border-[#F5F6F8]/15 bg-[#101323] px-3 py-1.5 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset This Section</span>
            </button>
          )}
        </div>
      )}

      {/* Field Groups */}
      {groupedVisibleFields.length === 0 ? (
        <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-10 text-center">
          <p className="text-sm font-semibold text-[#F5F6F8]">
            No matching text fields found.
          </p>
          <p className="mt-1 text-xs text-[#9BA3B8]">
            Try clearing your search query or disabling the Edited Only filter.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedVisibleFields.map((group) => (
            <section
              key={group.groupKey}
              className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F6F8]/10 pb-3">
                <div>
                  {normalizedSearch && (
                    <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
                      {group.sectionLabel}
                    </p>
                  )}
                  <h4 className="text-sm sm:text-base font-extrabold text-[#F5F6F8]">
                    {group.groupLabel}
                  </h4>
                </div>
                <span className="text-[11px] font-mono-num text-[#9BA3B8]">
                  {group.fields.length}{' '}
                  {group.fields.length === 1 ? 'field' : 'fields'}
                </span>
              </div>

              <div className="space-y-4">
                {group.fields.map((field) => {
                  const value = draftValues[field.key] ?? field.defaultValue;
                  const isModified = Object.prototype.hasOwnProperty.call(
                    draftOverrides,
                    field.key
                  );
                  const isUnsaved =
                    (draftOverrides[field.key] ?? '') !==
                    (normalizedSaved[field.key] ?? '');

                  return (
                    <div
                      key={field.key}
                      data-copy-field-key={field.key}
                      className={`rounded-xl border p-4 transition-colors ${
                        isUnsaved
                          ? 'border-[#C8F542]/50 bg-[#101323]'
                          : isModified
                            ? 'border-[#C8F542]/25 bg-[#101323]/80'
                            : 'border-[#F5F6F8]/10 bg-[#101323]/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <label
                          htmlFor={`copy-field-${field.key}`}
                          className="text-xs sm:text-sm font-bold text-[#F5F6F8]"
                        >
                          {field.label}
                        </label>

                        <div className="flex items-center gap-2">
                          {isUnsaved && (
                            <span className="rounded bg-[#C8F542]/20 px-2 py-0.5 text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#C8F542]">
                              Unsaved
                            </span>
                          )}
                          {isModified && !isUnsaved && (
                            <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-mono-num font-semibold uppercase tracking-wider text-[#C8F542]">
                              Customized
                            </span>
                          )}
                          {isModified && (
                            <button
                              type="button"
                              onClick={() => handleResetField(field)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#F5F6F8]/15 px-2 py-0.5 text-[11px] font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] hover:border-[#F5F6F8]/35 cursor-pointer"
                            >
                              <RotateCcw
                                className="w-3 h-3"
                                aria-hidden="true"
                              />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {field.multiline ? (
                        <textarea
                          id={`copy-field-${field.key}`}
                          rows={value.length > 160 ? 4 : 3}
                          value={value}
                          maxLength={MAX_LANDING_COPY_VALUE_LENGTH}
                          onChange={(e) =>
                            handleFieldChange(field.key, e.target.value)
                          }
                          className="w-full rounded-lg bg-[#0C0E1B] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8] leading-relaxed focus:outline-none focus:border-[#C8F542] resize-y"
                        />
                      ) : (
                        <input
                          id={`copy-field-${field.key}`}
                          type="text"
                          value={value}
                          maxLength={MAX_LANDING_COPY_VALUE_LENGTH}
                          onChange={(e) =>
                            handleFieldChange(field.key, e.target.value)
                          }
                          className="w-full rounded-lg bg-[#0C0E1B] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9BA3B8]">
                        <span>
                          {field.helperText || `Field ID: ${field.key}`}
                        </span>
                        <span className="font-mono-num">
                          {value.length}/{MAX_LANDING_COPY_VALUE_LENGTH}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Bottom Publish Bar for Long Sections */}
      {groupedVisibleFields.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#161A2E] border border-[#C8F542]/25 px-5 py-4">
          <p className="text-xs text-[#9BA3B8]">
            {unsavedChangeCount > 0
              ? `You have ${unsavedChangeCount} unsaved text ${
                  unsavedChangeCount === 1 ? 'change' : 'changes'
                } ready to publish.`
              : 'All landing page text changes are published and live.'}
          </p>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F542] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>
              {saving ? 'Publishing...' : 'Publish Text Changes'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
