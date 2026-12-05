/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext';
import { DesignOverridesProvider } from './context/DesignOverridesContext';
import { NavigationProvider, useNavigation } from './context/NavigationContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './components/pages/HomePage';
import { WelcomeSalamToast } from './components/WelcomeSalamToast';
import { StudioCursor } from './components/common/StudioCursor';
import { SmoothScrollEngine } from './components/common/SmoothScrollEngine';
import { CustomLayersRenderer } from './components/common/CustomLayersRenderer';
import { AdminQuickBar } from './components/common/AdminQuickBar';
import { SeoManager } from './components/common/SeoManager';
import { VideoShowcaseItem, ProjectItem } from './types/portfolio';
import type { LivePageView } from './components/admin/liveEdit/ThemeLiveEditView';

// Code-split heavy Admin consoles, secondary pages, modals, AI widget, and 3D WebGL backdrop
// so the public homepage opens instantaneously without parsing 300KB+ of unused code.
const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const MobileAdminDashboard = lazy(() =>
  import('./components/admin/mobile/MobileAdminDashboard').then((m) => ({
    default: m.MobileAdminDashboard
  }))
);
const ThemeLiveEditView = lazy(() =>
  import('./components/admin/liveEdit/ThemeLiveEditView').then((m) => ({
    default: m.ThemeLiveEditView
  }))
);
const AboutPage = lazy(() =>
  import('./components/pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const VideosPage = lazy(() =>
  import('./components/pages/VideosPage').then((m) => ({ default: m.VideosPage }))
);
const DesignPage = lazy(() =>
  import('./components/pages/DesignPage').then((m) => ({ default: m.DesignPage }))
);
const SkillsPage = lazy(() =>
  import('./components/pages/SkillsPage').then((m) => ({ default: m.SkillsPage }))
);
const GameZonePage = lazy(() =>
  import('./components/pages/GameZonePage').then((m) => ({ default: m.GameZonePage }))
);
const ContactPage = lazy(() =>
  import('./components/pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const VideoModal = lazy(() =>
  import('./components/VideoModal').then((m) => ({ default: m.VideoModal }))
);
const LightboxModal = lazy(() =>
  import('./components/LightboxModal').then((m) => ({ default: m.LightboxModal }))
);
const PortfolioAIAgent = lazy(() =>
  import('./components/PortfolioAIAgent').then((m) => ({ default: m.PortfolioAIAgent }))
);
const StudioBackdrop3D = lazy(() =>
  import('./components/three/StudioBackdrop3D').then((m) => ({ default: m.StudioBackdrop3D }))
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[#E4583B]/30 border-t-[#E4583B] animate-spin" />
    </div>
  );
}

function AdminLoadingFallback() {
  return (
    <div className="min-h-screen bg-[#040406] text-white flex flex-col items-center justify-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
      <span className="text-xs text-white/55">Loading Studio Console...</span>
    </div>
  );
}

function NavigationWithFocusSync({ children }: { children: React.ReactNode }) {
  const { portfolio } = usePortfolio();
  return (
    <NavigationProvider initialFocusMode={portfolio.defaultFocusMode || 'all'}>
      {children}
    </NavigationProvider>
  );
}

function MainApp() {
  const { currentPage, navigateTo } = useNavigation();
  const { activeThemeId, isAdmin } = usePortfolio();

  const checkIsAdmin = (): boolean => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    return (
      path === '/admin' ||
      path.endsWith('/admin') ||
      path.endsWith('/admin/') ||
      hash === '#admin' ||
      hash.startsWith('#admin') ||
      search.includes('admin') ||
      search.includes('p=/admin')
    );
  };

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdmin);
  const [adminInitialTab, setAdminInitialTab] = useState<string>('overview');
  const [quickLiveEditOpen, setQuickLiveEditOpen] = useState<boolean>(false);

  const [isMobile, setIsMobile] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth <= 768 : false;
  });

  // Defer mounting non-critical 3D backdrop & floating assistant until after first paint
  const [deferredReady, setDeferredReady] = useState<boolean>(false);

  const [activeVideo, setActiveVideo] = useState<VideoShowcaseItem | null>(null);
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [activeLightboxIndex, setActiveLightboxIndex] = useState<number>(0);

  const handleOpenLightbox = (proj: ProjectItem, initialIndex = 0) => {
    setActiveLightboxIndex(initialIndex);
    setActiveProject(proj);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let timerId = 0;
    const idleCb = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof idleCb === 'function') {
      const handle = idleCb(() => setDeferredReady(true), { timeout: 650 });
      return () => {
        const cancelIdle = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
        if (typeof cancelIdle === 'function') cancelIdle(handle);
      };
    }
    timerId = window.setTimeout(() => setDeferredReady(true), 450);
    return () => window.clearTimeout(timerId);
  }, []);

  // Track responsive screen width for mobile admin breakpoint (<= 768px)
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Listen to URL routing for /admin, #admin, and query param changes
  useEffect(() => {
    const handleRoute = () => {
      setIsAdminRoute(checkIsAdmin());
    };

    window.addEventListener('popstate', handleRoute);
    window.addEventListener('hashchange', handleRoute);
    return () => {
      window.removeEventListener('popstate', handleRoute);
      window.removeEventListener('hashchange', handleRoute);
    };
  }, []);

  const navigateToHome = () => {
    const cleanPath = window.location.pathname.replace(/\/admin\/?$/, '/') || './';
    try {
      window.history.pushState({}, '', cleanPath);
    } catch {
      // fallback
    }
    setIsAdminRoute(false);
    navigateTo('home');
  };

  const mappedLivePage: LivePageView =
    currentPage === 'about' ||
    currentPage === 'videos' ||
    currentPage === 'design' ||
    currentPage === 'skills' ||
    currentPage === 'contact'
      ? currentPage
      : 'home';

  // Direct Live Visual Editor launched from the Public Website Owner Quick Bar
  if (quickLiveEditOpen && isAdmin) {
    return (
      <Suspense fallback={<AdminLoadingFallback />}>
        <ThemeLiveEditView
          initialPage={mappedLivePage}
          onExit={() => setQuickLiveEditOpen(false)}
        />
      </Suspense>
    );
  }

  // If visitor opens /admin:
  // On mobile screens (<= 768px), render dedicated MobileAdminDashboard
  // On desktop / tablet-landscape, render AdminDashboard
  if (isAdminRoute) {
    return (
      <>
        <SeoManager isAdminRoute={true} />
        <Suspense fallback={<AdminLoadingFallback />}>
          {isMobile ? (
            <MobileAdminDashboard
              initialTab={adminInitialTab}
              onBackToSite={navigateToHome}
            />
          ) : (
            <AdminDashboard
              initialTab={adminInitialTab}
              onBackToSite={navigateToHome}
            />
          )}
        </Suspense>
      </>
    );
  }

  const renderActivePage = () => {
    switch (currentPage) {
      case 'about':
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <AboutPage key="about" />
          </Suspense>
        );
      case 'videos':
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <VideosPage
              key="videos"
              onOpenVideo={(vid) => setActiveVideo(vid)}
              onOpenLightbox={handleOpenLightbox}
            />
          </Suspense>
        );
      case 'design':
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <DesignPage key="design" onOpenLightbox={handleOpenLightbox} />
          </Suspense>
        );
      case 'skills':
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <SkillsPage key="skills" />
          </Suspense>
        );
      case 'games':
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <GameZonePage key="games" />
          </Suspense>
        );
      case 'contact':
        return (
          <Suspense fallback={<RouteLoadingFallback />}>
            <ContactPage key="contact" />
          </Suspense>
        );
      case 'home':
      default:
        return (
          <HomePage
            key="home"
            onOpenLightbox={handleOpenLightbox}
            onOpenVideo={(vid) => setActiveVideo(vid)}
          />
        );
    }
  };

  // Mount WebGL 3D backdrop after first paint only on non-light themes (Light uses GPU-composited Daylight Gradient)
  const shouldMountWebGLBackdrop = deferredReady && activeThemeId !== 'light';

  // PUBLIC WEBSITE
  return (
    <div className="app-shell-canvas relative min-h-screen bg-[#121419] text-[#F4F0E8] flex flex-col font-sans selection:bg-[#E4583B] selection:text-white overflow-x-clip">
      <SeoManager isAdminRoute={false} />
      {/* Context-Aware Kinetic Studio Cursor (Desktop fine pointers only, idle-sleeping) */}
      <StudioCursor />

      {/* Native GPU Compositor Scroll Progress Hairline */}
      <SmoothScrollEngine />

      {/* Subtle Cinema Cut Transition Indicator on route switch */}
      <div
        key={`cut-${currentPage}`}
        aria-hidden="true"
        className="animate-route-cut fixed top-0 left-0 right-0 h-[2px] z-[60] pointer-events-none"
      />

      {/* Deferred Three.js Interactive 3D WebGL Backdrop (Dark/Accent Studio Themes) */}
      {shouldMountWebGLBackdrop && (
        <Suspense fallback={null}>
          <StudioBackdrop3D activePage={currentPage} />
        </Suspense>
      )}

      {/* Global Custom Studio Canvas Layers */}
      <CustomLayersRenderer sectionTarget="global" />

      {/* Automatic Salam Greeting Popup on Site Entry */}
      <WelcomeSalamToast />

      {/* Navbar with brand monogram, page links, theme & language switcher */}
      <Navbar />

      <main className="relative z-10 flex-1 flex flex-col">
        {renderActivePage()}
      </main>

      {/* Footer */}
      <div className="relative z-10">
        <Footer onOpenAdmin={() => setIsAdminRoute(true)} />
      </div>

      {/* Video Modal Player (Lazy-loaded on demand) */}
      {activeVideo && (
        <Suspense fallback={null}>
          <VideoModal
            video={activeVideo}
            onClose={() => setActiveVideo(null)}
          />
        </Suspense>
      )}

      {/* Creative Works / Graphics Lightbox Modal (Lazy-loaded on demand) */}
      {activeProject && (
        <Suspense fallback={null}>
          <LightboxModal
            project={activeProject}
            initialIndex={activeLightboxIndex}
            onClose={() => {
              setActiveProject(null);
              setActiveLightboxIndex(0);
            }}
          />
        </Suspense>
      )}

      {/* Owner-Only Quick Live Edit & Recycle Bin Dock (invisible to public visitors) */}
      <AdminQuickBar
        onOpenAdmin={(tab) => {
          setAdminInitialTab(tab || 'overview');
          setIsAdminRoute(true);
        }}
        onOpenLiveEdit={() => setQuickLiveEditOpen(true)}
      />

      {/* Floating Portfolio AI Agent (Deferred after first paint) */}
      {deferredReady && (
        <Suspense fallback={null}>
          <PortfolioAIAgent />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <PortfolioProvider>
      <DesignOverridesProvider>
        <NavigationWithFocusSync>
          <MainApp />
        </NavigationWithFocusSync>
      </DesignOverridesProvider>
    </PortfolioProvider>
  );
}
