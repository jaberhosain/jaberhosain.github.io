/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Monitor, Tablet, Smartphone, Sun, Moon, Globe } from 'lucide-react';
import { useDesignOverrides } from '../../../context/DesignOverridesContext';
import { usePortfolio } from '../../../context/PortfolioContext';
import { useNavigation } from '../../../context/NavigationContext';
import { LiveEditHeader } from './LiveEditHeader';
import { LiveEditSidePanel } from './LiveEditSidePanel';
import { UniversalLiveEditOverlay } from './UniversalLiveEditOverlay';
import { StudioBackdrop3D } from '../../three/StudioBackdrop3D';
import { CustomLayersRenderer } from '../../common/CustomLayersRenderer';
import { Language } from '../../../types/portfolio';

// Public site sections & pages rendered inside Live Edit preview
import { Navbar } from '../../Navbar';
import { Hero } from '../../Hero';
import { HomeHighlights } from '../../HomeHighlights';
import { About } from '../../About';
import { Experience } from '../../Experience';
import { WorkExperienceCVSection } from '../../WorkExperienceCVSection';
import { Services } from '../../Services';
import { Skills } from '../../Skills';
import { Portfolio } from '../../Portfolio';
import { GraphicBestShowcase } from '../../GraphicBestShowcase';
import { VideoShowcase } from '../../VideoShowcase';
import { CraftTimeline } from '../../CraftTimeline';
import { LayerExplosionShowcase } from '../../LayerExplosionShowcase';
import { ChannelLinks } from '../../ChannelLinks';
import { Contact } from '../../Contact';
import { Footer } from '../../Footer';

export type LivePageView = 'all' | 'home' | 'about' | 'videos' | 'design' | 'skills' | 'contact';

interface ThemeLiveEditViewProps {
  onExit: () => void;
  initialPage?: LivePageView;
}

const PAGE_TABS: { id: LivePageView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About & CV' },
  { id: 'videos', label: 'Videos' },
  { id: 'design', label: 'Design & Posters' },
  { id: 'skills', label: 'Skills & Services' },
  { id: 'contact', label: 'Contact & Footer' },
  { id: 'all', label: 'All Sections' }
];

type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export const ThemeLiveEditView: React.FC<ThemeLiveEditViewProps> = ({
  onExit,
  initialPage = 'home'
}) => {
  const { setIsLiveEditMode, selectElement, selectDomNode, selectLayer, undo, redo } =
    useDesignOverrides();
  const { isPreviewDraft, setIsPreviewDraft, language, setLanguage, activeThemeId, setActiveThemeId } =
    usePortfolio();
  const { focusMode, setFocusMode } = useNavigation();
  const prevDraftRef = useRef(isPreviewDraft);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [activeView, setActiveView] = useState<LivePageView>(initialPage);
  const [viewport, setViewport] = useState<ViewportMode>('desktop');

  // Activate live edit + ensure draft content is previewed cleanly
  useEffect(() => {
    prevDraftRef.current = isPreviewDraft;
    setIsLiveEditMode(true);
    setIsPreviewDraft(true);
    return () => {
      setIsLiveEditMode(false);
      selectElement(null);
      selectDomNode(null);
      selectLayer(null);
      setIsPreviewDraft(prevDraftRef.current);
    };
  }, [setIsLiveEditMode, selectElement, selectDomNode, selectLayer, setIsPreviewDraft]);

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Y, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTyping) {
        e.preventDefault();
        redo();
      } else if (e.key === 'Escape' && !isTyping) {
        selectElement(null);
        selectDomNode(null);
        selectLayer(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, selectElement, selectDomNode, selectLayer]);

  const handleExit = () => {
    setIsLiveEditMode(false);
    selectElement(null);
    selectDomNode(null);
    selectLayer(null);
    setIsPreviewDraft(prevDraftRef.current);
    onExit();
  };

  const isLightTheme = activeThemeId === 'light';

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0C0F] flex flex-col overflow-hidden text-[#F4F0E8] font-sans">
      {/* Live 3D Backdrop only on Dark/Accent themes (Light uses Daylight Gradient) */}
      {!isLightTheme && (
        <StudioBackdrop3D activePage={activeView === 'all' ? 'home' : activeView} />
      )}

      {/* Top Controls Header */}
      <LiveEditHeader onExit={handleExit} />

      {/* Universal Click-Anything Overlay (Hover/Select/Inline Character Edit/Delete) */}
      <UniversalLiveEditOverlay canvasRef={canvasRef} activePage={activeView} />

      {/* Main Studio Workspace: Public Website Live Stage + Inspector Side Panel */}
      <div className="flex-1 flex overflow-hidden relative z-10">
        {/* Left: Scrollable Public Website Preview */}
        <div
          className={`flex-1 overflow-y-auto relative custom-scrollbar ${
            isLightTheme ? 'bg-[#FAF8F3]' : 'bg-transparent'
          }`}
        >
          {/* Live Edit View, Viewport, Theme, Language & Focus Switcher Bar */}
          <div
            data-live-chrome="true"
            className="sticky top-0 z-30 bg-[#121419]/95 backdrop-blur-md border-b border-white/[0.08] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[#F4F0E8]"
          >
            {/* Page Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {PAGE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveView(tab.id);
                    selectElement(null);
                    selectDomNode(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeView === tab.id
                      ? 'bg-[#E4583B] text-white'
                      : 'bg-[#171A21] text-[#A7A298] hover:text-white border border-white/[0.07]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Right Controls: Viewport, Language, Theme, Focus */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Viewport Responsive Switcher */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0B0C0F] border border-white/[0.08]">
                {(
                  [
                    { id: 'desktop', icon: Monitor, title: 'Desktop View' },
                    { id: 'tablet', icon: Tablet, title: 'Tablet View (768px)' },
                    { id: 'mobile', icon: Smartphone, title: 'Mobile View (390px)' }
                  ] as const
                ).map((vp) => {
                  const Icon = vp.icon;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      onClick={() => setViewport(vp.id)}
                      title={vp.title}
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        viewport === vp.id
                          ? 'bg-[#E4583B] text-white'
                          : 'text-[#A7A298] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              {/* Language Switcher for Live Multilingual Editing */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0B0C0F] border border-white/[0.08]">
                <Globe className="w-3 h-3 text-[#8E8A82] mx-1.5" />
                {(['en', 'bn', 'ar'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold uppercase transition-colors cursor-pointer ${
                      language === lang
                        ? 'bg-[#E4583B] text-white'
                        : 'text-[#A7A298] hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? 'বাংলা' : lang.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Quick Daylight / Dark Toggle */}
              <button
                type="button"
                onClick={() => setActiveThemeId(isLightTheme ? 'dark' : 'light')}
                className="px-2.5 py-1 rounded-lg bg-[#0B0C0F] border border-white/[0.08] text-[11px] font-medium text-[#D7D2C8] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                title="Switch Daylight / Dark preview theme"
              >
                {isLightTheme ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Daylight</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-sky-300" />
                    <span>Dark</span>
                  </>
                )}
              </button>

              {/* Focus Switcher */}
              <div className="hidden 2xl:inline-flex items-center p-0.5 rounded-lg bg-[#0B0C0F] border border-white/[0.08]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'video', label: 'Video' },
                    { id: 'graphic', label: 'Graphic' }
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setFocusMode(mode.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      focusMode === mode.id
                        ? 'bg-[#E4583B] text-white'
                        : 'text-[#A7A298] hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Website Canvas Container (Responsive Frame) */}
          <div
            className={`min-h-screen transition-all duration-200 ${
              viewport === 'desktop'
                ? 'w-full'
                : viewport === 'tablet'
                ? 'max-w-[768px] mx-auto my-6 rounded-2xl overflow-hidden border border-white/15 shadow-2xl'
                : 'max-w-[390px] mx-auto my-6 rounded-2xl overflow-hidden border border-white/15 shadow-2xl'
            }`}
          >
            <div
              ref={canvasRef}
              data-live-canvas-root="true"
              onClick={() => {
                selectElement(null);
                selectDomNode(null);
                selectLayer(null);
              }}
              className={`min-h-screen relative z-10 ${
                isLightTheme ? 'bg-[#FAF8F3] text-[#14161A]' : 'bg-transparent text-[#F4F0E8]'
              }`}
            >
              <CustomLayersRenderer sectionTarget="global" />
              <Navbar />

              {(activeView === 'all' || activeView === 'home') && (
                <>
                  <Hero />
                  <HomeHighlights />
                </>
              )}

              {(activeView === 'all' || activeView === 'about') && (
                <>
                  <About />
                  <WorkExperienceCVSection />
                  <Experience />
                </>
              )}

              {(activeView === 'all' || activeView === 'videos') && (
                <>
                  <Portfolio mode="video" />
                  <VideoShowcase />
                  <CraftTimeline />
                  <LayerExplosionShowcase />
                </>
              )}

              {(activeView === 'all' || activeView === 'design') && (
                <>
                  <GraphicBestShowcase />
                  <Portfolio mode="graphic" />
                </>
              )}

              {(activeView === 'all' || activeView === 'skills') && (
                <>
                  <Services />
                  <Skills />
                  <ChannelLinks />
                </>
              )}

              {(activeView === 'all' || activeView === 'contact') && <Contact />}

              <Footer />
            </div>
          </div>
        </div>

        {/* Right: Inspector Side Panel */}
        <LiveEditSidePanel />
      </div>
    </div>
  );
};
