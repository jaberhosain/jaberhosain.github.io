/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Undo2,
  Redo2,
  Save,
  UploadCloud,
  RotateCcw,
  ArrowLeft,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MousePointerClick
} from 'lucide-react';
import { useDesignOverrides } from '../../../context/DesignOverridesContext';
import { usePortfolio } from '../../../context/PortfolioContext';

interface LiveEditHeaderProps {
  onExit: () => void;
}

export const LiveEditHeader: React.FC<LiveEditHeaderProps> = ({ onExit }) => {
  const {
    saveDraftDesign,
    publishDesign,
    isSavingDraft,
    isPublishing,
    hasUnsavedChanges,
    canUndo,
    canRedo,
    undo,
    redo,
    resetAllOverrides,
    overrides,
    domOverrides,
    customLayers,
    universalEditMode,
    setUniversalEditMode
  } = useDesignOverrides();

  const { saveDraftToDatabase, publishToLive } = usePortfolio();

  const [confirmResetAllOpen, setConfirmResetAllOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'draft' | 'publish' | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3800);
  };

  const handleSaveDraft = async () => {
    setBusyAction('draft');
    try {
      const [designOk] = await Promise.all([
        saveDraftDesign(),
        saveDraftToDatabase().catch(() => null)
      ]);
      if (designOk) {
        showToast('Draft saved (Design + Content).', 'success');
      } else {
        showToast('Failed to save draft. Please check connection.', 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    setBusyAction('publish');
    try {
      const [designOk] = await Promise.all([
        publishDesign(),
        publishToLive().catch(() => null)
      ]);
      if (designOk) {
        showToast('Published live! Visitors now see every updated word, column & style.', 'success');
      } else {
        showToast('Failed to publish live. Please check connection.', 'error');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmResetAll = () => {
    resetAllOverrides();
    setConfirmResetAllOpen(false);
    showToast('All visual live-edit overrides reset to default.', 'success');
  };

  const overriddenCount = Object.keys(overrides).length + Object.keys(domOverrides).length;
  const layersCount = customLayers.length;

  return (
    <>
      <header
        data-live-chrome="true"
        className="h-14 bg-[#0B0C0F] border-b border-white/[0.08] px-4 sm:px-5 flex items-center justify-between gap-3 z-50 shrink-0 font-sans"
      >
        {/* Left: Exit and Studio Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-1.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.09] text-[#EAE5DC] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Admin</span>
          </button>

          <div className="h-5 w-px bg-white/[0.08] hidden sm:block" />

          <div className="flex items-center gap-2 min-w-0">
            <span className="p-1.5 rounded-lg bg-[#E4583B]/15 text-[#E4583B] shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <span className="text-sm font-semibold text-[#F4F0E8] whitespace-nowrap">
              Live Visual Editor
            </span>
            <span className="text-xs text-[#8E8A82] tabular-nums hidden lg:inline whitespace-nowrap">
              &middot; {overriddenCount} {overriddenCount === 1 ? 'edit' : 'edits'}
              {layersCount > 0 ? ` · ${layersCount} ${layersCount === 1 ? 'layer' : 'layers'}` : ''}
            </span>
          </div>
        </div>

        {/* Center: Universal Picker Toggle + Undo / Redo + Reset */}
        <div className="flex items-center gap-1 bg-[#121419] border border-white/[0.08] p-1 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setUniversalEditMode(!universalEditMode)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              universalEditMode
                ? 'bg-[#E4583B] text-white'
                : 'text-[#A7A298] hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Click any text, word, button, column, or section on the page to edit"
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {universalEditMode ? 'Edit Any Element: ON' : 'Edit Any Element: OFF'}
            </span>
          </button>

          <div className="h-4 w-px bg-white/[0.08] mx-0.5" />

          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className={`p-1.5 rounded-lg text-xs transition-colors ${
              canUndo
                ? 'text-[#EAE5DC] hover:text-white hover:bg-white/[0.06] cursor-pointer'
                : 'text-[#5A5750] cursor-not-allowed'
            }`}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className={`p-1.5 rounded-lg text-xs transition-colors ${
              canRedo
                ? 'text-[#EAE5DC] hover:text-white hover:bg-white/[0.06] cursor-pointer'
                : 'text-[#5A5750] cursor-not-allowed'
            }`}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-white/[0.08] mx-0.5" />

          <button
            type="button"
            onClick={() => setConfirmResetAllOpen(true)}
            className="px-2 py-1.5 rounded-lg text-xs text-[#A7A298] hover:text-rose-400 hover:bg-rose-500/10 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            title="Reset all visual live-edit overrides"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Reset All</span>
          </button>
        </div>

        {/* Right: Save Draft & Publish Live */}
        <div className="flex items-center gap-2 shrink-0">
          {hasUnsavedChanges && (
            <span className="hidden xl:inline text-xs text-amber-300 font-medium whitespace-nowrap">
              Unsaved
            </span>
          )}

          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={isSavingDraft || busyAction !== null}
            className="px-3.5 py-1.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.09] text-[#F4F0E8] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {isSavingDraft || busyAction === 'draft' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E4583B]" />
            ) : (
              <Save className="w-3.5 h-3.5 text-[#A7A298]" />
            )}
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={isPublishing || busyAction !== null}
            className="px-4 py-1.5 rounded-lg bg-[#E4583B] hover:bg-[#D0492D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {isPublishing || busyAction === 'publish' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
            ) : (
              <UploadCloud className="w-3.5 h-3.5 text-white" />
            )}
            <span>Publish Live</span>
          </button>
        </div>
      </header>

      {/* Floating Status Toast */}
      {toastMsg && (
        <div
          data-live-chrome="true"
          className="fixed bottom-6 right-6 z-[99999] animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <div
            className={`px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-2 text-xs font-medium ${
              toastMsg.type === 'success'
                ? 'bg-[#121419] border-emerald-500/40 text-emerald-300'
                : 'bg-[#121419] border-rose-500/40 text-rose-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg.text}</span>
          </div>
        </div>
      )}

      {/* Reset All Confirmation Modal */}
      {confirmResetAllOpen && (
        <div
          data-live-chrome="true"
          className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#121419] border border-white/[0.1] rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#F4F0E8]">
                  Reset ALL Live Edit Overrides?
                </h3>
                <p className="text-xs text-[#A7A298]">
                  Restores every hidden element, text edit, and custom style back to default.
                </p>
              </div>
            </div>

            <p className="text-xs text-[#D7D2C8] leading-relaxed bg-[#0B0C0F] p-3.5 rounded-xl border border-white/[0.08]">
              Your portfolio database items (projects, videos, case studies, inquiries) will NOT be deleted. You can also press Undo right after if needed.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetAllOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#171A21] hover:bg-[#1E222B] text-[#D7D2C8] text-xs font-medium transition-colors border border-white/[0.09] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmResetAll}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Yes, Reset All
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
