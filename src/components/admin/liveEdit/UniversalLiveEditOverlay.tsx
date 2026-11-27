/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Type, Trash2, RotateCcw, ArrowUp, Check, X } from 'lucide-react';
import { useDesignOverrides, DomNodeSelectionMeta } from '../../../context/DesignOverridesContext';
import { usePortfolio } from '../../../context/PortfolioContext';

interface UniversalLiveEditOverlayProps {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  activePage: string;
}

function escapeCssIdent(str: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(str);
  }
  return str.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
}

function buildStableSelector(el: HTMLElement, root: HTMLElement): string {
  if (el.id && !el.id.startsWith(':r')) {
    return `#${escapeCssIdent(el.id)}`;
  }

  const parts: string[] = [];
  let current: HTMLElement | null = el;

  while (current && current !== root && current !== document.body) {
    if (current.id && !current.id.startsWith(':r')) {
      parts.unshift(`#${escapeCssIdent(current.id)}`);
      break;
    }

    const tag = current.tagName.toLowerCase();
    const parent: HTMLElement | null = current.parentElement;
    if (!parent) {
      parts.unshift(tag);
      break;
    }

    const sameTagSiblings = Array.from(parent.children).filter(
      (child): child is HTMLElement => child.tagName.toLowerCase() === tag
    );
    if (sameTagSiblings.length === 1) {
      parts.unshift(tag);
    } else {
      const idx = sameTagSiblings.indexOf(current) + 1;
      parts.unshift(`${tag}:nth-of-type(${idx})`);
    }

    if (tag === 'header' || tag === 'footer' || tag === 'nav' || tag === 'main') {
      break;
    }
    current = parent;
  }

  return parts.join(' > ');
}

function isDirectTextEditable(el: HTMLElement): boolean {
  const tag = el.tagName.toUpperCase();
  if (['IMG', 'SVG', 'PATH', 'CANVAS', 'VIDEO', 'IFRAME', 'HR', 'INPUT', 'TEXTAREA'].includes(tag)) {
    return false;
  }
  // Editable if it has no block children and contains visible text
  const hasComplexChildren = Array.from(el.children).some((child) => {
    const t = child.tagName.toUpperCase();
    return !['BR', 'STRONG', 'EM', 'B', 'I', 'SMALL', 'MARK'].includes(t);
  });
  return !hasComplexChildren && (el.textContent?.trim().length || 0) > 0;
}

function classifyElementLabel(el: HTMLElement): string {
  const tag = el.tagName.toUpperCase();
  const snippet = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
  const suffix = snippet ? ` · "${snippet}${snippet.length >= 28 ? '…' : ''}"` : '';

  if (/^H[1-6]$/.test(tag)) return `Heading (${tag})${suffix}`;
  if (tag === 'P') return `Paragraph${suffix}`;
  if (tag === 'BUTTON') return `Button${suffix}`;
  if (tag === 'A') return `Link${suffix}`;
  if (tag === 'SPAN' || tag === 'LABEL') return `Text${suffix}`;
  if (tag === 'LI') return `List Item${suffix}`;
  if (tag === 'SECTION') return `Section${el.id ? ` (#${el.id})` : ''}`;
  if (tag === 'HEADER' || tag === 'NAV') return `Navigation Bar`;
  if (tag === 'FOOTER') return `Footer`;
  if (tag === 'IMG') return `Image`;
  if (tag === 'ARTICLE') return `Card / Article`;
  return `Column / Block${suffix}`;
}

export const UniversalLiveEditOverlay: React.FC<UniversalLiveEditOverlayProps> = ({
  canvasRef,
  activePage
}) => {
  const {
    isLiveEditMode,
    universalEditMode,
    activeDomKey,
    selectDomNode,
    domOverrides,
    updateDomOverride,
    resetDomOverride,
    hideDomNode
  } = useDesignOverrides();
  const { language } = usePortfolio();

  const [hoveredEl, setHoveredEl] = useState<HTMLElement | null>(null);
  const [selectedEl, setSelectedEl] = useState<HTMLElement | null>(null);
  const [hoverRect, setHoverRect] = useState<DOMRect | null>(null);
  const [selectedRect, setSelectedRect] = useState<DOMRect | null>(null);
  const [inlineEditing, setInlineEditing] = useState(false);
  const [inlineText, setInlineText] = useState('');
  const activeKeyRef = useRef<string | null>(null);
  activeKeyRef.current = activeDomKey;

  const isEligibleTarget = useCallback(
    (node: EventTarget | null): HTMLElement | null => {
      if (!(node instanceof HTMLElement)) return null;
      const root = canvasRef.current;
      if (!root || !root.contains(node)) return null;
      if (node === root) return null;
      if (node.closest('[data-live-chrome="true"]')) return null;
      // Let native EditableElement handle its own elements seamlessly
      if (node.closest('[data-editable-element="true"]')) return null;

      // Climb out of SVG internals
      let el: HTMLElement | null = node;
      while (el && el !== root) {
        const tag = el.tagName.toUpperCase();
        if (['SVG', 'PATH', 'CIRCLE', 'RECT', 'LINE', 'POLYLINE', 'POLYGON', 'G'].includes(tag)) {
          el = el.parentElement;
          continue;
        }
        break;
      }
      if (!el || el === root) return null;
      return el;
    },
    [canvasRef]
  );

  // Sync selectedEl rect when activeDomKey clears or scrolls/resizes
  useEffect(() => {
    if (!activeDomKey) {
      setSelectedEl(null);
      setSelectedRect(null);
      setInlineEditing(false);
    }
  }, [activeDomKey]);

  useEffect(() => {
    if (!selectedEl) return;
    const syncRect = () => {
      if (selectedEl && document.contains(selectedEl)) {
        setSelectedRect(selectedEl.getBoundingClientRect());
      } else {
        setSelectedRect(null);
      }
    };
    syncRect();
    window.addEventListener('scroll', syncRect, { passive: true, capture: true });
    window.addEventListener('resize', syncRect, { passive: true });
    const id = window.setInterval(syncRect, 350);
    return () => {
      window.removeEventListener('scroll', syncRect, true);
      window.removeEventListener('resize', syncRect);
      window.clearInterval(id);
    };
  }, [selectedEl, domOverrides]);

  const selectTargetElement = useCallback(
    (el: HTMLElement, startTextEdit = false) => {
      const root = canvasRef.current;
      if (!root) return;
      const selector = buildStableSelector(el, root);
      if (!selector) return;
      const key = `dom::${selector}`;
      const existing = domOverrides[key];
      const origText = existing?.originalText ?? (el.dataset.liveOrigText ?? el.textContent?.trim() ?? '');
      const meta: DomNodeSelectionMeta = {
        selector,
        label: existing?.label || classifyElementLabel(el),
        tagName: el.tagName.toUpperCase(),
        originalText: origText,
        page: activePage
      };

      setSelectedEl(el);
      setSelectedRect(el.getBoundingClientRect());
      selectDomNode(key, meta);

      if (startTextEdit && isDirectTextEditable(el)) {
        const currentVal =
          existing?.textOverride?.[language] ??
          existing?.textOverride?.default ??
          el.textContent?.trim() ??
          '';
        setInlineText(currentVal);
        setInlineEditing(true);
      } else {
        setInlineEditing(false);
      }
    },
    [canvasRef, domOverrides, activePage, selectDomNode, language]
  );

  useEffect(() => {
    if (!isLiveEditMode || !universalEditMode) {
      setHoveredEl(null);
      setHoverRect(null);
      return;
    }

    const root = canvasRef.current;
    if (!root) return;

    const handleMouseMove = (e: MouseEvent) => {
      const target = isEligibleTarget(e.target);
      if (!target || target === selectedEl) {
        setHoveredEl(null);
        setHoverRect(null);
        return;
      }
      setHoveredEl(target);
      setHoverRect(target.getBoundingClientRect());
    };

    const handleMouseLeave = () => {
      setHoveredEl(null);
      setHoverRect(null);
    };

    const handleClick = (e: MouseEvent) => {
      const target = isEligibleTarget(e.target);
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      selectTargetElement(target, false);
    };

    const handleDoubleClick = (e: MouseEvent) => {
      const target = isEligibleTarget(e.target);
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      selectTargetElement(target, true);
    };

    root.addEventListener('mousemove', handleMouseMove);
    root.addEventListener('mouseleave', handleMouseLeave);
    root.addEventListener('click', handleClick, true);
    root.addEventListener('dblclick', handleDoubleClick, true);

    return () => {
      root.removeEventListener('mousemove', handleMouseMove);
      root.removeEventListener('mouseleave', handleMouseLeave);
      root.removeEventListener('click', handleClick, true);
      root.removeEventListener('dblclick', handleDoubleClick, true);
    };
  }, [isLiveEditMode, universalEditMode, canvasRef, isEligibleTarget, selectedEl, selectTargetElement]);

  if (!isLiveEditMode || !universalEditMode) return null;

  const activeOverride = activeDomKey ? domOverrides[activeDomKey] : undefined;
  const canInlineText = selectedEl ? isDirectTextEditable(selectedEl) : false;

  const commitInlineEdit = () => {
    if (!activeDomKey || !selectedEl || !canvasRef.current) {
      setInlineEditing(false);
      return;
    }
    const selector = buildStableSelector(selectedEl, canvasRef.current);
    const origText =
      activeOverride?.originalText ?? selectedEl.dataset.liveOrigText ?? selectedEl.textContent?.trim() ?? '';
    updateDomOverride(
      activeDomKey,
      {
        textOverride: {
          ...(activeOverride?.textOverride || {}),
          [language]: inlineText,
          default: activeOverride?.textOverride?.default ?? inlineText
        }
      },
      {
        selector,
        label: activeOverride?.label || classifyElementLabel(selectedEl),
        tagName: selectedEl.tagName.toUpperCase(),
        originalText: origText,
        page: activePage
      }
    );
    setInlineEditing(false);
  };

  const handleSelectParent = () => {
    if (!selectedEl || !canvasRef.current) return;
    let parent = selectedEl.parentElement;
    while (parent && parent !== canvasRef.current) {
      if (!parent.closest('[data-editable-element="true"]')) {
        selectTargetElement(parent, false);
        return;
      }
      parent = parent.parentElement;
    }
  };

  const handleDeleteSelected = () => {
    if (!activeDomKey || !selectedEl || !canvasRef.current) return;
    const selector = buildStableSelector(selectedEl, canvasRef.current);
    hideDomNode(activeDomKey, {
      selector,
      label: activeOverride?.label || classifyElementLabel(selectedEl),
      tagName: selectedEl.tagName.toUpperCase(),
      originalText: selectedEl.dataset.liveOrigText ?? selectedEl.textContent?.trim() ?? '',
      page: activePage
    });
    setSelectedEl(null);
    setSelectedRect(null);
    setInlineEditing(false);
  };

  return (
    <div data-live-chrome="true" className="fixed inset-0 pointer-events-none z-[75]">
      {/* Hover Bounding Box */}
      {hoverRect && hoveredEl && (
        <div
          style={{
            position: 'fixed',
            top: hoverRect.top,
            left: hoverRect.left,
            width: hoverRect.width,
            height: hoverRect.height
          }}
          className="border border-dashed border-[#E4583B]/85 bg-[#E4583B]/[0.05] rounded transition-none"
        >
          <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-[#111318]/95 border border-[#E4583B]/60 text-[10px] font-medium text-[#F4F0E8] whitespace-nowrap shadow">
            {classifyElementLabel(hoveredEl)}
          </span>
        </div>
      )}

      {/* Active Selected Element Frame + Floating Toolbar */}
      {selectedRect && selectedEl && activeDomKey && (
        <div
          style={{
            position: 'fixed',
            top: selectedRect.top,
            left: selectedRect.left,
            width: selectedRect.width,
            height: selectedRect.height
          }}
          className="border-2 border-[#E4583B] rounded shadow-[0_0_0_3px_rgba(228,88,59,0.2)]"
        >
          {/* Floating Action Bar */}
          <div
            style={{
              top: selectedRect.top < 44 ? '100%' : undefined,
              bottom: selectedRect.top >= 44 ? '100%' : undefined,
              marginTop: selectedRect.top < 44 ? 6 : undefined,
              marginBottom: selectedRect.top >= 44 ? 6 : undefined
            }}
            className="pointer-events-auto absolute left-0 inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#0F1116] border border-[#E4583B] text-white shadow-2xl whitespace-nowrap"
          >
            <span className="px-1.5 py-0.5 rounded bg-[#E4583B] text-[10px] font-semibold max-w-[170px] truncate">
              {activeOverride?.label || classifyElementLabel(selectedEl)}
            </span>

            {canInlineText && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const cur =
                    activeOverride?.textOverride?.[language] ??
                    activeOverride?.textOverride?.default ??
                    selectedEl.textContent?.trim() ??
                    '';
                  setInlineText(cur);
                  setInlineEditing(true);
                }}
                className="px-1.5 py-1 rounded hover:bg-white/10 text-[10px] font-medium text-[#F4F0E8] inline-flex items-center gap-1 cursor-pointer"
                title="Edit every letter & word directly"
              >
                <Type className="w-3 h-3 text-[#E4583B]" />
                <span>Edit Text</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectParent();
              }}
              className="px-1.5 py-1 rounded hover:bg-white/10 text-[10px] text-[#D7D2C8] inline-flex items-center gap-0.5 cursor-pointer"
              title="Select parent Column / Section"
            >
              <ArrowUp className="w-3 h-3" />
              <span>Parent</span>
            </button>

            {activeOverride && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  resetDomOverride(activeDomKey);
                }}
                className="p-1 rounded hover:bg-white/10 text-[#A7A298] hover:text-white cursor-pointer"
                title="Reset changes on this element"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteSelected();
              }}
              className="px-1.5 py-1 rounded hover:bg-rose-500/20 text-rose-400 text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
              title="Delete element (can restore anytime from Recycle Bin)"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete</span>
            </button>
          </div>

          {/* Direct On-Canvas Character/Word Inline Editor */}
          {inlineEditing && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute inset-0 min-w-[240px] min-h-[72px] z-50 bg-[#0B0C0F]/98 border-2 border-[#E4583B] rounded-lg p-2 shadow-2xl flex flex-col gap-1.5"
            >
              <textarea
                autoFocus
                rows={3}
                value={inlineText}
                onChange={(e) => setInlineText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
                    e.preventDefault();
                    commitInlineEdit();
                  } else if (e.key === 'Escape') {
                    setInlineEditing(false);
                  }
                }}
                className="w-full flex-1 bg-[#14171E] border border-white/[0.12] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#E4583B] resize-y"
                placeholder="Type exact letters or words..."
              />
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-[#8E8A82]">Enter to save · Shift+Enter new line</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setInlineEditing(false)}
                    className="px-2 py-1 rounded bg-white/[0.08] text-[#D7D2C8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={commitInlineEdit}
                    className="px-2.5 py-1 rounded bg-[#E4583B] hover:bg-[#D0492D] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>Apply</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
