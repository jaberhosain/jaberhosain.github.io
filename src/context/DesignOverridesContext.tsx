/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ElementStyleOverride,
  DomNodeOverride,
  DeletedCanvasLayerItem,
  DesignOverridesDoc,
  Studio3DBackgroundConfig,
  SectionBackgroundConfig,
  CustomCanvasLayer,
  DEFAULT_STUDIO_3D
} from '../types/designOverrides';

interface DesignSnapshot {
  elements: Record<string, ElementStyleOverride>;
  domOverrides: Record<string, DomNodeOverride>;
  deletedLayers: DeletedCanvasLayerItem[];
  studio3D: Studio3DBackgroundConfig;
  sectionBackgrounds: Record<string, SectionBackgroundConfig>;
  customLayers: CustomCanvasLayer[];
  sectionOrder: string[];
}

const DEFAULT_SECTION_ORDER = [
  'caseStudies',
  'videoShowcase',
  'graphicShowcase',
  'aboutPreview',
  'trustTestimonials',
  'overviewDirectory'
];

function createEmptySnapshot(): DesignSnapshot {
  return {
    elements: {},
    domOverrides: {},
    deletedLayers: [],
    studio3D: { ...DEFAULT_STUDIO_3D },
    sectionBackgrounds: {},
    customLayers: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER]
  };
}

function hydrateDocToSnapshot(data?: Partial<DesignOverridesDoc> | null): DesignSnapshot {
  return {
    elements: data?.elements ? { ...data.elements } : {},
    domOverrides: data?.domOverrides ? { ...data.domOverrides } : {},
    deletedLayers: Array.isArray(data?.deletedLayers) ? [...data.deletedLayers] : [],
    studio3D: { ...DEFAULT_STUDIO_3D, ...(data?.studio3D || {}) },
    sectionBackgrounds: data?.sectionBackgrounds ? { ...data.sectionBackgrounds } : {},
    customLayers: Array.isArray(data?.customLayers) ? [...data.customLayers] : [],
    sectionOrder:
      Array.isArray(data?.sectionOrder) && data.sectionOrder.length > 0
        ? [...data.sectionOrder]
        : [...DEFAULT_SECTION_ORDER]
  };
}

export interface DomNodeSelectionMeta {
  selector: string;
  label: string;
  tagName: string;
  originalText?: string;
  page?: string;
}

interface DesignUndoToast {
  label: string;
  restore: () => void;
}

interface DesignOverridesContextType {
  isLiveEditMode: boolean;
  setIsLiveEditMode: (val: boolean) => void;
  universalEditMode: boolean;
  setUniversalEditMode: (val: boolean) => void;
  activeElementId: string | null;
  activeElementLabel: string | null;
  selectElement: (id: string | null, label?: string | null) => void;
  activeDomKey: string | null;
  activeDomMeta: DomNodeSelectionMeta | null;
  selectDomNode: (key: string | null, meta?: DomNodeSelectionMeta | null) => void;
  activeLayerId: string | null;
  selectLayer: (id: string | null) => void;
  overrides: Record<string, ElementStyleOverride>;
  domOverrides: Record<string, DomNodeOverride>;
  deletedLayers: DeletedCanvasLayerItem[];
  studio3D: Studio3DBackgroundConfig;
  sectionBackgrounds: Record<string, SectionBackgroundConfig>;
  customLayers: CustomCanvasLayer[];
  sectionOrder: string[];
  showHiddenInLiveEdit: boolean;
  setShowHiddenInLiveEdit: (val: boolean) => void;
  updateElementOverride: (id: string, style: Partial<ElementStyleOverride>) => void;
  resetElementOverride: (id: string) => void;
  hideElement: (id: string, label?: string) => void;
  restoreElement: (id: string) => void;
  updateDomOverride: (key: string, patch: Partial<DomNodeOverride>, meta?: DomNodeSelectionMeta) => void;
  resetDomOverride: (key: string) => void;
  hideDomNode: (key: string, meta?: DomNodeSelectionMeta) => void;
  restoreDomNode: (key: string) => void;
  resetAllOverrides: () => void;
  updateStudio3D: (patch: Partial<Studio3DBackgroundConfig>) => void;
  updateSectionBackground: (sectionId: string, patch: Partial<SectionBackgroundConfig>) => void;
  resetSectionBackground: (sectionId: string) => void;
  addCustomLayer: (layer: CustomCanvasLayer) => void;
  updateCustomLayer: (id: string, patch: Partial<CustomCanvasLayer>) => void;
  removeCustomLayer: (id: string) => void;
  restoreDeletedLayer: (layerId: string) => void;
  permanentlyDeleteLayer: (layerId: string) => void;
  duplicateCustomLayer: (id: string) => void;
  setSectionOrder: (order: string[]) => void;
  restoreAllHiddenDesignItems: () => void;
  saveDraftDesign: () => Promise<boolean>;
  publishDesign: () => Promise<boolean>;
  isSavingDraft: boolean;
  isPublishing: boolean;
  hasUnsavedChanges: boolean;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  getElementStyle: (id: string) => React.CSSProperties;
  getElementText: (id: string, language?: string) => string | undefined;
  isElementHidden: (id: string) => boolean;
}

const DesignOverridesContext = createContext<DesignOverridesContextType | undefined>(undefined);

/**
 * Apply or clear a single DomNodeOverride onto its matching DOM element(s),
 * preserving exact original text & inline styles for instant lossless restore.
 */
function applyDomOverrideToElement(
  el: HTMLElement,
  ov: DomNodeOverride,
  lang: string,
  isLiveEditMode: boolean,
  showHiddenInLiveEdit: boolean
) {
  if (el.closest('[data-live-chrome="true"]')) return;

  el.dataset.liveDomKey = ov.key;

  // 1. Visibility (Delete / Hide vs Show Hidden Placeholders in Live Edit)
  if (ov.hidden) {
    if (isLiveEditMode && showHiddenInLiveEdit) {
      el.style.removeProperty('display');
      el.style.opacity = '0.26';
      el.style.filter = 'grayscale(0.9)';
      el.style.outline = '1px dashed rgba(244, 63, 94, 0.75)';
    } else {
      el.style.setProperty('display', 'none', 'important');
    }
  } else {
    if (el.style.display === 'none') {
      el.style.removeProperty('display');
    }
    el.style.removeProperty('filter');
    if (el.style.outline.includes('244, 63, 94')) {
      el.style.removeProperty('outline');
    }
  }

  // 2. Text override (safe for leaf/text elements only so we don't wipe nested grids)
  const textVal = ov.textOverride?.[lang] ?? ov.textOverride?.default;
  if (textVal !== undefined) {
    if (el.dataset.liveOrigText === undefined) {
      el.dataset.liveOrigText = el.textContent || '';
    }
    if (el.textContent !== textVal) {
      el.textContent = textVal;
    }
  } else if (el.dataset.liveOrigText !== undefined) {
    if (el.textContent !== el.dataset.liveOrigText) {
      el.textContent = el.dataset.liveOrigText;
    }
    delete el.dataset.liveOrigText;
  }

  // 3. Typography & surface styles
  if (ov.color) {
    el.style.color = ov.color;
    (el.style as any).webkitTextFillColor = ov.color;
  } else {
    el.style.removeProperty('color');
    el.style.removeProperty('-webkit-text-fill-color');
  }

  if (ov.fontSize !== undefined) el.style.fontSize = `${ov.fontSize}px`;
  else el.style.removeProperty('font-size');

  if (ov.fontFamily) el.style.fontFamily = `"${ov.fontFamily}", sans-serif`;
  else el.style.removeProperty('font-family');

  if (ov.fontWeight) el.style.fontWeight = ov.fontWeight;
  else el.style.removeProperty('font-weight');

  if (ov.letterSpacing !== undefined) el.style.letterSpacing = `${ov.letterSpacing}px`;
  else el.style.removeProperty('letter-spacing');

  if (ov.lineHeight !== undefined) el.style.lineHeight = String(ov.lineHeight);
  else el.style.removeProperty('line-height');

  if (ov.textAlign) el.style.textAlign = ov.textAlign;
  else el.style.removeProperty('text-align');

  if (ov.bgColor) el.style.backgroundColor = ov.bgColor;
  else el.style.removeProperty('background-color');

  if (ov.padding !== undefined) el.style.padding = `${ov.padding}px`;
  else el.style.removeProperty('padding');

  if (ov.borderRadius !== undefined) el.style.borderRadius = `${ov.borderRadius}px`;
  else el.style.removeProperty('border-radius');

  if (!ov.hidden) {
    if (ov.opacity !== undefined) el.style.opacity = String(ov.opacity);
    else el.style.removeProperty('opacity');
  }

  if (ov.width !== undefined && ov.width !== '') {
    el.style.width = typeof ov.width === 'number' ? `${ov.width}px` : ov.width;
    el.style.maxWidth = '100%';
  } else {
    el.style.removeProperty('width');
  }

  if (ov.height !== undefined && ov.height !== '') {
    el.style.minHeight = typeof ov.height === 'number' ? `${ov.height}px` : ov.height;
  } else {
    el.style.removeProperty('min-height');
  }

  const transforms: string[] = [];
  if (ov.offsetX || ov.offsetY) {
    transforms.push(`translate3d(${ov.offsetX || 0}px, ${ov.offsetY || 0}px, 0)`);
  }
  if (ov.scale !== undefined && ov.scale !== 1) {
    transforms.push(`scale(${ov.scale})`);
  }
  if (ov.rotate !== undefined && ov.rotate !== 0) {
    transforms.push(`rotate(${ov.rotate}deg)`);
  }
  if (transforms.length > 0) {
    el.style.transform = transforms.join(' ');
  } else {
    el.style.removeProperty('transform');
  }

  if (ov.shadowIntensity !== undefined && ov.shadowIntensity > 0) {
    el.style.boxShadow = `0 ${Math.round(ov.shadowIntensity * 0.4)}px ${ov.shadowIntensity}px rgba(0,0,0,0.45)`;
  } else {
    el.style.removeProperty('box-shadow');
  }
}

function clearDomOverrideFromElement(el: HTMLElement) {
  if (el.dataset.liveOrigText !== undefined) {
    el.textContent = el.dataset.liveOrigText;
    delete el.dataset.liveOrigText;
  }
  const props = [
    'display',
    'color',
    '-webkit-text-fill-color',
    'font-size',
    'font-family',
    'font-weight',
    'letter-spacing',
    'line-height',
    'text-align',
    'background-color',
    'padding',
    'border-radius',
    'opacity',
    'filter',
    'outline',
    'width',
    'min-height',
    'transform',
    'box-shadow'
  ];
  props.forEach((p) => el.style.removeProperty(p));
  delete el.dataset.liveDomKey;
}

export const DesignOverridesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLiveEditMode, setIsLiveEditMode] = useState<boolean>(false);
  const [universalEditMode, setUniversalEditMode] = useState<boolean>(true);
  const [activeElementId, setActiveElementId] = useState<string | null>(null);
  const [activeElementLabel, setActiveElementLabel] = useState<string | null>(null);
  const [activeDomKey, setActiveDomKey] = useState<string | null>(null);
  const [activeDomMeta, setActiveDomMeta] = useState<DomNodeSelectionMeta | null>(null);
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);
  const [showHiddenInLiveEdit, setShowHiddenInLiveEdit] = useState<boolean>(false);

  const [snapshot, setSnapshot] = useState<DesignSnapshot>(createEmptySnapshot);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [undoToast, setUndoToast] = useState<DesignUndoToast | null>(null);
  const undoToastTimerRef = useRef<number | null>(null);

  // Undo / Redo history stacks (max 30)
  const historyRef = useRef<DesignSnapshot[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const showUndoToast = useCallback((label: string, restore: () => void) => {
    setUndoToast({ label, restore });
    if (undoToastTimerRef.current) {
      window.clearTimeout(undoToastTimerRef.current);
    }
    undoToastTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
    }, 8000);
  }, []);

  const syncHistoryFlags = () => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  };

  const commitSnapshot = useCallback((updater: (prev: DesignSnapshot) => DesignSnapshot) => {
    setSnapshot((prev) => {
      const next = updater(prev);
      const trimmed = historyRef.current.slice(0, historyIndexRef.current + 1);
      trimmed.push(JSON.parse(JSON.stringify(next)));
      if (trimmed.length > 30) {
        trimmed.shift();
      }
      historyRef.current = trimmed;
      historyIndexRef.current = trimmed.length - 1;
      syncHistoryFlags();
      setHasUnsavedChanges(true);
      return next;
    });
  }, []);

  // 1. Initial Load for Public Site: loads 'design_published'
  useEffect(() => {
    const loadPublishedDesign = async () => {
      try {
        const snap = await getDoc(doc(db, 'portfolio', 'design_published'));
        if (snap.exists()) {
          const data = snap.data() as DesignOverridesDoc;
          const hydrated = hydrateDocToSnapshot(data);
          setSnapshot(hydrated);
          historyRef.current = [JSON.parse(JSON.stringify(hydrated))];
          historyIndexRef.current = 0;
          syncHistoryFlags();
        }
      } catch (err) {
        console.warn('Design published doc not found or unreachable. Using clean default styling.', err);
      }
    };

    if (!isLiveEditMode) {
      loadPublishedDesign();
    }
  }, [isLiveEditMode]);

  // 2. When entering Live Edit Mode: load 'design_draft' (or current snapshot)
  useEffect(() => {
    if (!isLiveEditMode) return;

    const loadDraftDesign = async () => {
      try {
        const snap = await getDoc(doc(db, 'portfolio', 'design_draft'));
        if (snap.exists()) {
          const data = snap.data() as DesignOverridesDoc;
          const hydrated = hydrateDocToSnapshot(data);
          setSnapshot(hydrated);
          historyRef.current = [JSON.parse(JSON.stringify(hydrated))];
          historyIndexRef.current = 0;
          syncHistoryFlags();
          setHasUnsavedChanges(false);
          return;
        }
      } catch (err) {
        console.warn('Draft design load fallback', err);
      }

      historyRef.current = [JSON.parse(JSON.stringify(snapshot))];
      historyIndexRef.current = 0;
      syncHistoryFlags();
      setHasUnsavedChanges(false);
    };

    loadDraftDesign();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLiveEditMode]);

  // 3. Universal DOM Override Applier (runs smoothly on Public Site + Live Edit; ZERO overhead when empty)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const entries = Object.values(snapshot.domOverrides || {});
    const activeKeys = new Set(entries.map((e) => e.key));

    // Clean up any previously overridden elements that were reset/removed
    document.querySelectorAll<HTMLElement>('[data-live-dom-key]').forEach((el) => {
      const k = el.dataset.liveDomKey;
      if (k && !activeKeys.has(k)) {
        clearDomOverrideFromElement(el);
      }
    });

    if (entries.length === 0) return;

    const applyAll = () => {
      const lang = document.documentElement.lang || 'en';
      const scopeRoot: ParentNode =
        (isLiveEditMode
          ? document.querySelector('[data-live-canvas-root="true"]')
          : document.querySelector('.app-shell-canvas')) || document;

      entries.forEach((ov) => {
        if (!ov.selector) return;
        try {
          const matches = scopeRoot.querySelectorAll<HTMLElement>(ov.selector);
          matches.forEach((el) => {
            applyDomOverrideToElement(el, ov, lang, isLiveEditMode, showHiddenInLiveEdit);
          });
        } catch {
          // Ignore malformed selector gracefully
        }
      });
    };

    applyAll();

    // Debounced MutationObserver only while overrides exist so route switches / language changes stay synced
    let timer = 0;
    const observer = new MutationObserver(() => {
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = 0;
        applyAll();
      }, 90);
    });

    const targetRoot =
      (isLiveEditMode
        ? document.querySelector('[data-live-canvas-root="true"]')
        : document.body) || document.body;

    observer.observe(targetRoot, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [snapshot.domOverrides, isLiveEditMode, showHiddenInLiveEdit]);

  const selectElement = useCallback((id: string | null, label?: string | null) => {
    setActiveElementId(id);
    setActiveElementLabel(label || id);
    if (id) {
      setActiveLayerId(null);
      setActiveDomKey(null);
      setActiveDomMeta(null);
    }
  }, []);

  const selectDomNode = useCallback((key: string | null, meta?: DomNodeSelectionMeta | null) => {
    setActiveDomKey(key);
    setActiveDomMeta(meta || null);
    if (key) {
      setActiveElementId(null);
      setActiveElementLabel(null);
      setActiveLayerId(null);
    }
  }, []);

  const selectLayer = useCallback((id: string | null) => {
    setActiveLayerId(id);
    if (id) {
      setActiveElementId(null);
      setActiveElementLabel(null);
      setActiveDomKey(null);
      setActiveDomMeta(null);
    }
  }, []);

  const updateElementOverride = useCallback(
    (id: string, style: Partial<ElementStyleOverride>) => {
      commitSnapshot((prev) => {
        const current = prev.elements[id] || {};
        const updatedItem: ElementStyleOverride = {
          ...current,
          ...style
        };

        if (updatedItem.color === '') delete updatedItem.color;
        if (updatedItem.fontFamily === '') delete updatedItem.fontFamily;
        if (updatedItem.fontSize === undefined) delete updatedItem.fontSize;
        if (updatedItem.bgColor === '') delete updatedItem.bgColor;

        return {
          ...prev,
          elements: {
            ...prev.elements,
            [id]: updatedItem
          }
        };
      });
    },
    [commitSnapshot]
  );

  const resetElementOverride = useCallback(
    (id: string) => {
      commitSnapshot((prev) => {
        if (!prev.elements[id]) return prev;
        const nextElements = { ...prev.elements };
        delete nextElements[id];
        return { ...prev, elements: nextElements };
      });
    },
    [commitSnapshot]
  );

  const restoreElement = useCallback(
    (id: string) => {
      updateElementOverride(id, { hidden: false });
    },
    [updateElementOverride]
  );

  const hideElement = useCallback(
    (id: string, label?: string) => {
      updateElementOverride(id, { hidden: true });
      if (activeElementId === id) {
        setActiveElementId(null);
        setActiveElementLabel(null);
      }
      showUndoToast(label || activeElementLabel || id, () => restoreElement(id));
    },
    [updateElementOverride, activeElementId, activeElementLabel, showUndoToast, restoreElement]
  );

  const updateDomOverride = useCallback(
    (key: string, patch: Partial<DomNodeOverride>, meta?: DomNodeSelectionMeta) => {
      commitSnapshot((prev) => {
        const existing = prev.domOverrides[key];
        const base: DomNodeOverride = existing || {
          key,
          selector: meta?.selector || patch.selector || '',
          label: meta?.label || patch.label || 'Element',
          tagName: meta?.tagName || patch.tagName || 'DIV',
          originalText: meta?.originalText ?? patch.originalText,
          page: meta?.page ?? patch.page
        };
        const updated: DomNodeOverride = { ...base, ...patch };
        if (updated.color === '') delete updated.color;
        if (updated.fontFamily === '') delete updated.fontFamily;
        if (updated.bgColor === '') delete updated.bgColor;
        if (updated.fontWeight === '') delete updated.fontWeight;

        return {
          ...prev,
          domOverrides: {
            ...prev.domOverrides,
            [key]: updated
          }
        };
      });
    },
    [commitSnapshot]
  );

  const resetDomOverride = useCallback(
    (key: string) => {
      commitSnapshot((prev) => {
        if (!prev.domOverrides[key]) return prev;
        const nextDom = { ...prev.domOverrides };
        delete nextDom[key];
        return { ...prev, domOverrides: nextDom };
      });
    },
    [commitSnapshot]
  );

  const restoreDomNode = useCallback(
    (key: string) => {
      commitSnapshot((prev) => {
        const existing = prev.domOverrides[key];
        if (!existing) return prev;
        const updated = { ...existing, hidden: false };
        delete updated.deletedAt;
        return {
          ...prev,
          domOverrides: {
            ...prev.domOverrides,
            [key]: updated
          }
        };
      });
    },
    [commitSnapshot]
  );

  const hideDomNode = useCallback(
    (key: string, meta?: DomNodeSelectionMeta) => {
      const m = meta || activeDomMeta || undefined;
      updateDomOverride(key, { hidden: true, deletedAt: new Date().toISOString() }, m);
      if (activeDomKey === key) {
        setActiveDomKey(null);
        setActiveDomMeta(null);
      }
      showUndoToast(m?.label || 'Page Element', () => restoreDomNode(key));
    },
    [updateDomOverride, activeDomKey, activeDomMeta, showUndoToast, restoreDomNode]
  );

  const resetAllOverrides = useCallback(() => {
    const empty = createEmptySnapshot();
    commitSnapshot(() => empty);
    setActiveElementId(null);
    setActiveElementLabel(null);
    setActiveDomKey(null);
    setActiveDomMeta(null);
    setActiveLayerId(null);
  }, [commitSnapshot]);

  const updateStudio3D = useCallback(
    (patch: Partial<Studio3DBackgroundConfig>) => {
      commitSnapshot((prev) => ({
        ...prev,
        studio3D: { ...prev.studio3D, ...patch }
      }));
    },
    [commitSnapshot]
  );

  const updateSectionBackground = useCallback(
    (sectionId: string, patch: Partial<SectionBackgroundConfig>) => {
      commitSnapshot((prev) => ({
        ...prev,
        sectionBackgrounds: {
          ...prev.sectionBackgrounds,
          [sectionId]: {
            ...(prev.sectionBackgrounds[sectionId] || {}),
            ...patch
          }
        }
      }));
    },
    [commitSnapshot]
  );

  const resetSectionBackground = useCallback(
    (sectionId: string) => {
      commitSnapshot((prev) => {
        const nextBg = { ...prev.sectionBackgrounds };
        delete nextBg[sectionId];
        return { ...prev, sectionBackgrounds: nextBg };
      });
    },
    [commitSnapshot]
  );

  const addCustomLayer = useCallback(
    (layer: CustomCanvasLayer) => {
      commitSnapshot((prev) => ({
        ...prev,
        customLayers: [...prev.customLayers, layer]
      }));
      setActiveLayerId(layer.id);
      setActiveElementId(null);
      setActiveDomKey(null);
    },
    [commitSnapshot]
  );

  const updateCustomLayer = useCallback(
    (id: string, patch: Partial<CustomCanvasLayer>) => {
      commitSnapshot((prev) => ({
        ...prev,
        customLayers: prev.customLayers.map((l) => (l.id === id ? { ...l, ...patch } : l))
      }));
    },
    [commitSnapshot]
  );

  const restoreDeletedLayer = useCallback(
    (layerId: string) => {
      commitSnapshot((prev) => {
        const found = prev.deletedLayers.find((d) => d.layer.id === layerId);
        if (!found) return prev;
        return {
          ...prev,
          customLayers: [...prev.customLayers, found.layer],
          deletedLayers: prev.deletedLayers.filter((d) => d.layer.id !== layerId)
        };
      });
    },
    [commitSnapshot]
  );

  const permanentlyDeleteLayer = useCallback(
    (layerId: string) => {
      commitSnapshot((prev) => ({
        ...prev,
        deletedLayers: prev.deletedLayers.filter((d) => d.layer.id !== layerId)
      }));
    },
    [commitSnapshot]
  );

  const removeCustomLayer = useCallback(
    (id: string) => {
      const target = snapshot.customLayers.find((l) => l.id === id);
      commitSnapshot((prev) => {
        const victim = prev.customLayers.find((l) => l.id === id);
        return {
          ...prev,
          customLayers: prev.customLayers.filter((l) => l.id !== id),
          deletedLayers: victim
            ? [{ deletedAt: new Date().toISOString(), layer: victim }, ...prev.deletedLayers].slice(0, 30)
            : prev.deletedLayers
        };
      });
      if (activeLayerId === id) setActiveLayerId(null);
      if (target) {
        showUndoToast(target.name || 'Canvas Layer', () => restoreDeletedLayer(id));
      }
    },
    [commitSnapshot, activeLayerId, snapshot.customLayers, showUndoToast, restoreDeletedLayer]
  );

  const duplicateCustomLayer = useCallback(
    (id: string) => {
      const source = snapshot.customLayers.find((l) => l.id === id);
      if (!source) return;
      const cloned: CustomCanvasLayer = {
        ...source,
        id: 'layer-' + Date.now(),
        name: `${source.name} Copy`,
        x: Math.min(85, (source.x ?? 10) + 4),
        y: (source.y ?? 40) + 28
      };
      addCustomLayer(cloned);
    },
    [snapshot.customLayers, addCustomLayer]
  );

  const setSectionOrder = useCallback(
    (order: string[]) => {
      commitSnapshot((prev) => ({
        ...prev,
        sectionOrder: order
      }));
    },
    [commitSnapshot]
  );

  const restoreAllHiddenDesignItems = useCallback(() => {
    commitSnapshot((prev) => {
      const nextElements: Record<string, ElementStyleOverride> = {};
      Object.entries(prev.elements).forEach(([k, v]) => {
        nextElements[k] = v.hidden ? { ...v, hidden: false } : v;
      });
      const nextDom: Record<string, DomNodeOverride> = {};
      Object.entries(prev.domOverrides).forEach(([k, v]) => {
        if (v.hidden) {
          const cleaned = { ...v, hidden: false };
          delete cleaned.deletedAt;
          nextDom[k] = cleaned;
        } else {
          nextDom[k] = v;
        }
      });
      const restoredLayers = prev.deletedLayers.map((d) => d.layer);
      return {
        ...prev,
        elements: nextElements,
        domOverrides: nextDom,
        customLayers: [...prev.customLayers, ...restoredLayers],
        deletedLayers: []
      };
    });
  }, [commitSnapshot]);

  const undo = useCallback(() => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current -= 1;
      const prev = JSON.parse(JSON.stringify(historyRef.current[historyIndexRef.current]));
      setSnapshot(prev);
      setHasUnsavedChanges(true);
      syncHistoryFlags();
    }
  }, []);

  const redo = useCallback(() => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyIndexRef.current += 1;
      const next = JSON.parse(JSON.stringify(historyRef.current[historyIndexRef.current]));
      setSnapshot(next);
      setHasUnsavedChanges(true);
      syncHistoryFlags();
    }
  }, []);

  const buildDocPayload = (snap: DesignSnapshot): DesignOverridesDoc => ({
    updatedAt: new Date().toISOString(),
    elements: snap.elements,
    domOverrides: snap.domOverrides,
    deletedLayers: snap.deletedLayers,
    studio3D: snap.studio3D,
    sectionBackgrounds: snap.sectionBackgrounds,
    customLayers: snap.customLayers,
    sectionOrder: snap.sectionOrder
  });

  const saveDraftDesign = useCallback(async (): Promise<boolean> => {
    setIsSavingDraft(true);
    try {
      await setDoc(doc(db, 'portfolio', 'design_draft'), buildDocPayload(snapshot));
      setHasUnsavedChanges(false);
      return true;
    } catch (err) {
      console.error('Failed to save draft design overrides:', err);
      return false;
    } finally {
      setIsSavingDraft(false);
    }
  }, [snapshot]);

  const publishDesign = useCallback(async (): Promise<boolean> => {
    setIsPublishing(true);
    try {
      const payload = buildDocPayload(snapshot);
      await setDoc(doc(db, 'portfolio', 'design_published'), payload);
      await setDoc(doc(db, 'portfolio', 'design_draft'), payload);
      setHasUnsavedChanges(false);
      return true;
    } catch (err) {
      console.error('Failed to publish design overrides:', err);
      return false;
    } finally {
      setIsPublishing(false);
    }
  }, [snapshot]);

  const getElementStyle = useCallback(
    (id: string): React.CSSProperties => {
      const o = snapshot.elements[id];
      if (!o) return {};

      const style: React.CSSProperties = {};
      if (o.color) {
        style.color = o.color;
        style.WebkitTextFillColor = o.color;
      }
      if (o.fontSize !== undefined) style.fontSize = `${o.fontSize}px`;
      if (o.fontFamily) style.fontFamily = `"${o.fontFamily}", sans-serif`;
      if (o.textAlign) style.textAlign = o.textAlign;
      if (o.opacity !== undefined) style.opacity = o.opacity;
      if (o.zIndex !== undefined) style.zIndex = o.zIndex;

      if (o.width !== undefined && o.width !== '') {
        style.width = typeof o.width === 'number' ? `${o.width}px` : o.width;
        style.maxWidth = '100%';
      }
      if (o.height !== undefined && o.height !== '') {
        style.minHeight = typeof o.height === 'number' ? `${o.height}px` : o.height;
      }
      if (o.padding !== undefined) style.padding = `${o.padding}px`;
      if (o.borderRadius !== undefined) style.borderRadius = `${o.borderRadius}px`;

      const transforms: string[] = [];
      if (o.offsetX || o.offsetY) {
        transforms.push(`translate3d(${o.offsetX || 0}px, ${o.offsetY || 0}px, 0)`);
      }
      if (o.scale !== undefined && o.scale !== 1) {
        transforms.push(`scale(${o.scale})`);
      }
      if (o.rotate !== undefined && o.rotate !== 0) {
        transforms.push(`rotate(${o.rotate}deg)`);
      }
      if (transforms.length > 0) {
        style.transform = transforms.join(' ');
      }

      if (o.blur !== undefined && o.blur > 0) {
        style.filter = `blur(${o.blur}px)`;
      }

      if (o.glassBlur !== undefined && o.glassBlur > 0) {
        style.backdropFilter = `blur(${o.glassBlur}px)`;
        (style as any).WebkitBackdropFilter = `blur(${o.glassBlur}px)`;
      }
      if (o.bgColor) {
        style.backgroundColor = o.bgColor;
      } else if (o.glassOpacity !== undefined && o.glassOpacity > 0) {
        style.backgroundColor = `rgba(255, 255, 255, ${o.glassOpacity})`;
        style.border = `1px solid rgba(255, 255, 255, ${Math.min(0.45, o.glassOpacity * 1.8)})`;
      }

      if (o.shadowIntensity !== undefined && o.shadowIntensity > 0) {
        const sColor = o.shadowColor || 'rgba(0,0,0,0.65)';
        style.boxShadow = `0 ${Math.round(o.shadowIntensity * 0.4)}px ${o.shadowIntensity}px ${sColor}`;
      }

      if (o.motionMode === 'none') {
        style.animation = 'none';
        style.transition = 'none';
      }

      return style;
    },
    [snapshot.elements]
  );

  const getElementText = useCallback(
    (id: string, language = 'en'): string | undefined => {
      const t = snapshot.elements[id]?.textOverride;
      if (!t) return undefined;
      return t[language] !== undefined ? t[language] : t.default;
    },
    [snapshot.elements]
  );

  const isElementHidden = useCallback(
    (id: string): boolean => {
      return Boolean(snapshot.elements[id]?.hidden);
    },
    [snapshot.elements]
  );

  return (
    <DesignOverridesContext.Provider
      value={{
        isLiveEditMode,
        setIsLiveEditMode,
        universalEditMode,
        setUniversalEditMode,
        activeElementId,
        activeElementLabel,
        selectElement,
        activeDomKey,
        activeDomMeta,
        selectDomNode,
        activeLayerId,
        selectLayer,
        overrides: snapshot.elements,
        domOverrides: snapshot.domOverrides,
        deletedLayers: snapshot.deletedLayers,
        studio3D: snapshot.studio3D,
        sectionBackgrounds: snapshot.sectionBackgrounds,
        customLayers: snapshot.customLayers,
        sectionOrder: snapshot.sectionOrder,
        showHiddenInLiveEdit,
        setShowHiddenInLiveEdit,
        updateElementOverride,
        resetElementOverride,
        hideElement,
        restoreElement,
        updateDomOverride,
        resetDomOverride,
        hideDomNode,
        restoreDomNode,
        resetAllOverrides,
        updateStudio3D,
        updateSectionBackground,
        resetSectionBackground,
        addCustomLayer,
        updateCustomLayer,
        removeCustomLayer,
        restoreDeletedLayer,
        permanentlyDeleteLayer,
        duplicateCustomLayer,
        setSectionOrder,
        restoreAllHiddenDesignItems,
        saveDraftDesign,
        publishDesign,
        isSavingDraft,
        isPublishing,
        hasUnsavedChanges,
        canUndo,
        canRedo,
        undo,
        redo,
        getElementStyle,
        getElementText,
        isElementHidden
      }}
    >
      {children}

      {/* Instant 1-Click Undo Toast inside Live Edit whenever an element, column, section, or layer is deleted */}
      {isLiveEditMode && undoToast && (
        <div
          data-live-chrome="true"
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[999999] bg-[#111318] border border-white/[0.15] text-[#F4F0E8] px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 max-w-md"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">
              Deleted: &ldquo;{undoToast.label}&rdquo;
            </p>
            <p className="text-[11px] text-[#A7A298]">
              ট্র্যাশে সেভ আছে · যেকোনো সময় ফিরিয়ে আনতে পারবেন
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              undoToast.restore();
              setUndoToast(null);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#E4583B] hover:bg-[#D0492D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Undo / ফিরিয়ে আনুন
          </button>
          <button
            type="button"
            onClick={() => setUndoToast(null)}
            className="text-xs text-[#8E8A82] hover:text-white px-1 cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
      )}
    </DesignOverridesContext.Provider>
  );
};

export const useDesignOverrides = () => {
  const ctx = useContext(DesignOverridesContext);
  if (!ctx) {
    throw new Error('useDesignOverrides must be used within a DesignOverridesProvider');
  }
  return ctx;
};
