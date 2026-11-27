import React, { useState } from 'react';
import { Sparkles, Sliders, Trash2, ChevronRight, ChevronLeft } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useDesignOverrides } from '../../context/DesignOverridesContext';

interface AdminQuickBarProps {
  onOpenAdmin: (initialTab?: string) => void;
  onOpenLiveEdit: () => void;
}

/**
 * Compact collapsible owner quick-dock visible ONLY on the public website
 * when the verified site owner is signed in (invisible to visitors).
 */
export const AdminQuickBar: React.FC<AdminQuickBarProps> = ({
  onOpenAdmin,
  onOpenLiveEdit
}) => {
  const { isAdmin, trashBin } = usePortfolio();
  const { overrides, domOverrides, deletedLayers, isLiveEditMode } = useDesignOverrides();
  const [collapsed, setCollapsed] = useState(false);

  if (!isAdmin || isLiveEditMode) return null;

  const trashCount =
    trashBin.length +
    Object.values(overrides).filter((o) => o.hidden).length +
    Object.values(domOverrides).filter((o) => o.hidden).length +
    deletedLayers.length;

  return (
    <div
      data-live-chrome="true"
      className="fixed bottom-4 right-20 z-[99990] flex items-center gap-1.5 bg-[#0F1116]/95 backdrop-blur-md border border-white/[0.14] rounded-xl p-1.5 shadow-2xl text-[#F4F0E8] font-sans"
    >
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#F4F0E8] hover:bg-white/[0.08] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          title="Expand Studio Owner Quick Bar"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-[#E4583B]" />
          <span>Studio</span>
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={onOpenLiveEdit}
            className="px-3 py-1.5 rounded-lg bg-[#E4583B] hover:bg-[#D0492D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            title="Live Edit any text, column, or section on this page"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Live Edit</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAdmin('overview')}
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#EAE5DC] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            title="Open Admin Dashboard"
          >
            <Sliders className="w-3.5 h-3.5 text-[#A7A298]" />
            <span className="hidden sm:inline">Admin</span>
          </button>

          {trashCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenAdmin('trash')}
              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              title="Open Recycle Bin to restore deleted items"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{trashCount}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="p-1.5 rounded-lg text-[#8E8A82] hover:text-white hover:bg-white/[0.06] cursor-pointer"
            title="Minimize quick bar"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
};
