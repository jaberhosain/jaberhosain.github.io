import React, { useMemo, useState } from 'react';
import { Trash2, RotateCcw, Search, Layers, LayoutGrid, FileText, Eye } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useDesignOverrides } from '../../context/DesignOverridesContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

type TrashFilter = 'all' | 'content' | 'live' | 'sections';

const SECTION_LABELS: Record<string, string> = {
  caseStudies: 'Case Studies Section',
  videoShowcase: 'Video & Motion Showcase',
  graphicShowcase: 'Graphic Poster Showcase',
  aboutPreview: 'About & Toolkit Section',
  trustTestimonials: 'Stats & Client Testimonials',
  overviewDirectory: 'Portfolio Directory Section'
};

function formatDeletedTime(iso?: string): string {
  if (!iso) return 'Recently';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Recently';
  const diffMin = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString();
}

export const RecycleBinPanel: React.FC = () => {
  const {
    draftPortfolio,
    updateDraft,
    trashBin,
    restoreTrashItem,
    restoreAllTrash,
    permanentlyDeleteTrashItem,
    emptyTrash
  } = usePortfolio();

  const {
    overrides,
    domOverrides,
    deletedLayers,
    restoreElement,
    restoreDomNode,
    resetElementOverride,
    resetDomOverride,
    restoreDeletedLayer,
    permanentlyDeleteLayer,
    restoreAllHiddenDesignItems
  } = useDesignOverrides();

  const [filter, setFilter] = useState<TrashFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    itemName?: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const hiddenElements = useMemo(
    () => Object.entries(overrides).filter(([, v]) => Boolean(v.hidden)),
    [overrides]
  );

  const hiddenDomItems = useMemo(
    () => Object.values(domOverrides).filter((v) => Boolean(v.hidden)),
    [domOverrides]
  );

  const hiddenSections = useMemo(() => {
    const vis = (draftPortfolio.homeSectionVisibility || {}) as Record<string, boolean>;
    return Object.entries(vis)
      .filter(([, v]) => v === false)
      .map(([secId]) => ({
        id: secId,
        label: SECTION_LABELS[secId] || secId
      }));
  }, [draftPortfolio.homeSectionVisibility]);

  const totalCount =
    trashBin.length +
    hiddenElements.length +
    hiddenDomItems.length +
    deletedLayers.length +
    hiddenSections.length;

  const q = searchQuery.trim().toLowerCase();

  const filteredContent = useMemo(
    () =>
      trashBin.filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q) ||
          item.kind.toLowerCase().includes(q)
      ),
    [trashBin, q]
  );

  const filteredDom = useMemo(
    () =>
      hiddenDomItems.filter(
        (item) =>
          !q ||
          item.label.toLowerCase().includes(q) ||
          item.tagName.toLowerCase().includes(q) ||
          (item.originalText || '').toLowerCase().includes(q)
      ),
    [hiddenDomItems, q]
  );

  const filteredNative = useMemo(
    () => hiddenElements.filter(([id]) => !q || id.toLowerCase().includes(q)),
    [hiddenElements, q]
  );

  const filteredLayers = useMemo(
    () =>
      deletedLayers.filter(
        (d) => !q || d.layer.name.toLowerCase().includes(q) || d.layer.type.toLowerCase().includes(q)
      ),
    [deletedLayers, q]
  );

  const filteredSections = useMemo(
    () => hiddenSections.filter((s) => !q || s.label.toLowerCase().includes(q)),
    [hiddenSections, q]
  );

  const handleRestoreAllEverything = () => {
    restoreAllTrash();
    restoreAllHiddenDesignItems();
    if (hiddenSections.length > 0) {
      updateDraft((prev) => {
        const nextVis = { ...(prev.homeSectionVisibility || {}) } as Record<string, boolean>;
        hiddenSections.forEach((s) => {
          nextVis[s.id] = true;
        });
        return { ...prev, homeSectionVisibility: nextVis };
      });
    }
  };

  const handleEmptyAllTrash = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Empty Entire Recycle Bin?',
      itemName: `${totalCount} deleted items`,
      message:
        'This will permanently clear all archived items from the Recycle Bin. Restorable live-edit elements will be cleared from trash. Are you sure?',
      onConfirm: () => {
        emptyTrash();
        deletedLayers.forEach((d) => permanentlyDeleteLayer(d.layer.id));
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white tracking-tight">
            Recycle Bin &amp; Recovery ({totalCount})
          </h2>
          <p className="text-xs text-[#A7A298] mt-1">
            ভুলে কোনো প্রজেক্ট, ভিডিও, লেখা, কলাম বা সেকশন ডিলিট হয়ে গেলে এখান থেকে ১ ক্লিকেই আগের জায়গায় ফিরিয়ে আনতে পারবেন।
          </p>
        </div>

        {totalCount > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRestoreAllEverything}
              className="px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore All / সব ফিরিয়ে আনুন</span>
            </button>
            {(trashBin.length > 0 || deletedLayers.length > 0) && (
              <button
                type="button"
                onClick={handleEmptyAllTrash}
                className="px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Empty Trash</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0C10] border border-white/[0.08] overflow-x-auto">
          {(
            [
              { id: 'all', label: `All (${totalCount})` },
              { id: 'content', label: `Portfolio Items (${trashBin.length})` },
              {
                id: 'live',
                label: `Live Elements (${hiddenDomItems.length + hiddenElements.length + deletedLayers.length})`
              },
              { id: 'sections', label: `Hidden Sections (${hiddenSections.length})` }
            ] as { id: TrashFilter; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filter === t.id
                  ? 'bg-[#E4583B] text-white'
                  : 'text-[#A7A298] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#8E8A82] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search deleted items..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-xs text-white placeholder-[#6F6B64] focus:border-[#E4583B] focus:outline-none"
          />
        </div>
      </div>

      {/* Empty State */}
      {totalCount === 0 ? (
        <div className="py-16 px-6 rounded-2xl bg-[#0B0C10] border border-white/[0.08] text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-[#171A21] border border-white/[0.08] flex items-center justify-center text-[#A7A298] mx-auto">
            <Trash2 className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-white">Recycle Bin is Empty</h3>
          <p className="text-xs text-[#8E8A82] max-w-md mx-auto leading-relaxed">
            আপনি যখন কোনো প্রজেক্ট, ভিডিও, স্কিল, সার্ভিস, অথবা লাইভ এডিটের কোনো লেখা, কলাম বা সেকশন ডিলিট করবেন, সেটি ওয়েবসাইট থেকে মুছে গিয়ে এখানে নিরাপদে জমা হবে—যাতে ভুলে ডিলিট হলে যেকোনো সময় ফিরিয়ে আনতে পারেন।
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Deleted Portfolio Content Items */}
          {(filter === 'all' || filter === 'content') && filteredContent.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#D7D2C8]">
                <FileText className="w-3.5 h-3.5 text-[#E4583B]" />
                <span>Deleted Portfolio Content ({filteredContent.length})</span>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] divide-y divide-white/[0.06] overflow-hidden">
                {filteredContent.map((item) => (
                  <div
                    key={item.trashId}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                      <div className="text-[11px] text-[#8E8A82] tabular-nums">
                        {item.subtitle || item.kind} &middot; Deleted {formatDeletedTime(item.deletedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => restoreTrashItem(item.trashId)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore / ফিরিয়ে আনুন</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            isOpen: true,
                            title: 'Delete Permanently?',
                            itemName: item.title,
                            message:
                              'This item will be permanently removed from your Recycle Bin and cannot be recovered afterwards.',
                            onConfirm: () => {
                              permanentlyDeleteTrashItem(item.trashId);
                              setConfirmModal((prev) => ({ ...prev, isOpen: false }));
                            }
                          })
                        }
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        title="Delete permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Deleted Live Edit Elements, Columns & Canvas Layers */}
          {(filter === 'all' || filter === 'live') &&
            (filteredDom.length > 0 || filteredNative.length > 0 || filteredLayers.length > 0) && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#D7D2C8]">
                  <Layers className="w-3.5 h-3.5 text-[#E4583B]" />
                  <span>
                    Deleted Live Edit Elements &amp; Layers (
                    {filteredDom.length + filteredNative.length + filteredLayers.length})
                  </span>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] divide-y divide-white/[0.06] overflow-hidden">
                  {filteredDom.map((item) => (
                    <div
                      key={item.key}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{item.label}</div>
                        <div className="text-[11px] text-[#8E8A82]">
                          Live Element ({item.tagName}) &middot; Deleted {formatDeletedTime(item.deletedAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => restoreDomNode(item.key)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => resetDomOverride(item.key)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#171A21] border border-white/[0.08] text-xs text-[#A7A298] hover:text-white cursor-pointer"
                          title="Reset all overrides on this element"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  ))}

                  {filteredNative.map(([elId]) => (
                    <div
                      key={elId}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold font-mono text-white truncate">{elId}</div>
                        <div className="text-[11px] text-[#8E8A82]">Studio Editable Block</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => restoreElement(elId)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => resetElementOverride(elId)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#171A21] border border-white/[0.08] text-xs text-[#A7A298] hover:text-white cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  ))}

                  {filteredLayers.map((d) => (
                    <div
                      key={d.layer.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{d.layer.name}</div>
                        <div className="text-[11px] text-[#8E8A82]">
                          Canvas Layer ({d.layer.type}) &middot; Deleted {formatDeletedTime(d.deletedAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => restoreDeletedLayer(d.layer.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => permanentlyDeleteLayer(d.layer.id)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* 3. Hidden Homepage Sections */}
          {(filter === 'all' || filter === 'sections') && filteredSections.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#D7D2C8]">
                <LayoutGrid className="w-3.5 h-3.5 text-[#E4583B]" />
                <span>Hidden Website Sections ({filteredSections.length})</span>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] divide-y divide-white/[0.06] overflow-hidden">
                {filteredSections.map((sec) => (
                  <div
                    key={sec.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{sec.label}</div>
                      <div className="text-[11px] text-[#8E8A82]">Currently hidden from public visitors</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          homeSectionVisibility: {
                            ...(prev.homeSectionVisibility || {}),
                            [sec.id]: true
                          }
                        }))
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Show Section</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        itemName={confirmModal.itemName}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
