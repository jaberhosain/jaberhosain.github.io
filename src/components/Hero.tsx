import React, { useState, useRef, useEffect, Suspense, lazy } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Camera,
  User,
  Layers,
  Youtube,
  ExternalLink,
  Play,
  Images
} from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { useNavigation } from '../context/NavigationContext';
import { ProjectItem, StudioFocusMode, VideoShowcaseItem } from '../types/portfolio';
import { resolveAssetUrl } from '../utils/assetUrl';
import { normalizeDirectImageUrl } from '../lib/imageUrlResolver';
import { EditableElement } from './common/EditableElement';
import { StudioSectionShell } from './common/StudioSectionShell';

const HeroSpatialSculpture = lazy(() =>
  import('./three/HeroSpatialSculpture').then((m) => ({ default: m.HeroSpatialSculpture }))
);

interface HeroProps {
  onOpenLightbox?: (project: ProjectItem, initialIndex?: number) => void;
  onOpenVideo?: (video: VideoShowcaseItem) => void;
}

/** Converts harsh ALL-CAPS strings into refined editorial title case while leaving mixed-case or Bangla/Arabic intact */
function refineEditorialCase(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasLower = /[a-z]/.test(trimmed);
  const hasUpper = /[A-Z]/.test(trimmed);
  if (hasUpper && !hasLower) {
    return trimmed
      .toLowerCase()
      .replace(/(^|[\s\-–—·/])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase())
      .replace(/\bMd\./g, 'MD.')
      .replace(/\bAi\b/g, 'AI')
      .replace(/\bIt\b/g, 'IT');
  }
  return trimmed;
}

export const Hero: React.FC<HeroProps> = ({ onOpenLightbox, onOpenVideo }) => {
  const { portfolio, ui, loc, language } = usePortfolio();
  const { navigateTo, isMultiPageEnabled, focusMode, setFocusMode } = useNavigation();
  const { hero } = portfolio;

  // Interactive right-stage view: 3D Tiltable Portrait | Dual Showreel Deck | Rotatable 3D Camera Optics
  const [stageMode, setStageMode] = useState<'portrait' | 'deck' | 'sculpture'>('portrait');

  // Smooth rAF-throttled 3D perspective tilt & specular sheen for the profile portrait & showreel stage
  const stageRef = useRef<HTMLDivElement>(null);
  const moveRafRef = useRef<number>(0);
  const pendingCoordsRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const [cardTransform, setCardTransform] = useState({
    rotX: 0,
    rotY: 0,
    glareX: 50,
    glareY: 50,
    isHovered: false
  });

  useEffect(() => {
    return () => {
      if (moveRafRef.current) cancelAnimationFrame(moveRafRef.current);
    };
  }, []);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stageMode === 'sculpture' || !stageRef.current) return;
    pendingCoordsRef.current = { clientX: e.clientX, clientY: e.clientY };
    if (moveRafRef.current) return;

    moveRafRef.current = requestAnimationFrame(() => {
      moveRafRef.current = 0;
      const coords = pendingCoordsRef.current;
      const el = stageRef.current;
      if (!coords || !el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const x = Math.max(0, Math.min(rect.width, coords.clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, coords.clientY - rect.top));
      const normX = (x / rect.width) * 2 - 1;
      const normY = (y / rect.height) * 2 - 1;

      const maxTilt = 9.5;
      setCardTransform({
        rotX: -normY * maxTilt,
        rotY: normX * maxTilt,
        glareX: (x / rect.width) * 100,
        glareY: (y / rect.height) * 100,
        isHovered: true
      });
    });
  };

  const handleStagePointerLeave = () => {
    if (moveRafRef.current) {
      cancelAnimationFrame(moveRafRef.current);
      moveRafRef.current = 0;
    }
    pendingCoordsRef.current = null;
    setCardTransform({ rotX: 0, rotY: 0, glareX: 50, glareY: 50, isHovered: false });
  };

  // Sculptural two-line name split in English (Title Case + Italic Surname)
  const rawName = (loc(hero.name) || 'MD. Jaber Hosain').trim();
  const formattedName = language === 'en' ? refineEditorialCase(rawName) : rawName;
  const nameParts = formattedName.split(/\s+/);
  const line1Name =
    language === 'en' && nameParts.length >= 2
      ? nameParts.slice(0, -1).join(' ')
      : formattedName;
  const line2Name =
    language === 'en' && nameParts.length >= 2 ? nameParts[nameParts.length - 1] : '';

  const rawBadge =
    loc(hero.badge) ||
    (language === 'bn'
      ? 'সিনিয়র ভিডিও এডিটর · নগর টেক আইটি · ঢাকা'
      : language === 'ar'
      ? 'محرر فيديو أول · مصمم جرافيك · دكا'
      : 'Senior Video Editor · Nugor Tech IT · Dhaka');
  const refinedBadge = language === 'en' ? refineEditorialCase(rawBadge) : rawBadge;

  const rawTagline =
    loc(hero.tagline) ||
    (language === 'bn'
      ? 'আইডিয়া তৈরি, গল্প সম্পাদনা ও শক্তিশালী ব্র্যান্ড নির্মাণ।'
      : language === 'ar'
      ? 'حيث يلتقي الإبداع البصري بالمونتاج وبناء العلامات التجارية.'
      : 'Creating Ideas, Editing Stories & Building Brands');
  const refinedTagline = language === 'en' ? refineEditorialCase(rawTagline) : rawTagline;

  const youtubeChannelUrl =
    portfolio.contact?.youtubeUrl ||
    portfolio.channelLinks?.find((c) => c.id === 'ch-youtube')?.url;
  const behanceChannelUrl =
    portfolio.contact?.behanceUrl ||
    portfolio.channelLinks?.find((c) => c.id === 'ch-behance')?.url;

  const featuredVideo = portfolio.videos?.[0] || null;
  const featuredProject = portfolio.projects?.[0] || null;

  const portraitSrc = resolveAssetUrl(
    normalizeDirectImageUrl(hero.avatarUrl) || '/assets/jabir_profile.png'
  );
  const videoThumbSrc = resolveAssetUrl(
    normalizeDirectImageUrl(
      featuredVideo?.customThumbnailUrl || featuredVideo?.thumbnailUrl
    ) || '/assets/jaber_hero.png'
  );
  const graphicThumbSrc = resolveAssetUrl(
    normalizeDirectImageUrl(
      featuredProject?.coverImage || featuredProject?.galleryImages?.[0]
    ) || '/assets/jaber_about.png'
  );

  const isGraphicSpotlight = focusMode === 'graphic';

  const handleFocalWorkAction = () => {
    if (isGraphicSpotlight && featuredProject) {
      if (onOpenLightbox) {
        onOpenLightbox(featuredProject, 0);
      } else {
        navigateTo('design');
      }
      return;
    }
    if (featuredVideo) {
      if (onOpenVideo) {
        onOpenVideo(featuredVideo);
      } else {
        navigateTo('videos');
      }
      return;
    }
    if (featuredProject && onOpenLightbox) {
      onOpenLightbox(featuredProject, 0);
      return;
    }
    const el = document.getElementById('featured-stage');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // Full-width bottom editorial proof metrics (real portfolio data or custom hero counters)
  const editorialMetrics =
    hero.showCounters !== false && hero.counters && hero.counters.length > 0
      ? hero.counters.slice(0, 3).map((c) => ({
          id: c.id,
          value: c.value,
          label: loc(c.label)
        }))
      : [
          {
            id: 'metric-videos',
            value: `${Math.max(portfolio.videos?.length || 0, 12)}+`,
            label: language === 'bn' ? 'ভিডিও ও মোশন প্রজেক্ট' : 'Video & Motion Reels'
          },
          {
            id: 'metric-designs',
            value: `${Math.max(portfolio.projects?.length || 0, 18)}+`,
            label: language === 'bn' ? 'ব্র্যান্ড ও পোস্টার ডিজাইন' : 'Brand & Poster Campaigns'
          },
          {
            id: 'metric-services',
            value: `${Math.max(portfolio.services?.length || 0, 5)}`,
            label: language === 'bn' ? 'সমন্বিত স্টুডিও দক্ষতা' : 'Integrated Disciplines'
          }
        ];

  return (
    <StudioSectionShell
      id="home"
      sectionBgKey="hero"
      customLayerTarget="hero"
      className="relative pt-24 sm:pt-32 pb-14 sm:pb-20 px-4 sm:px-6 lg:px-8 bg-transparent overflow-x-clip"
    >
      <div className="max-w-6xl mx-auto">
        {/* MAIN 12-COLUMN CALM PERSONAL EDITORIAL SPLIT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* LEFT COLUMN (7 cols): Clear Personal Identity & Focused Actions */}
          <div className="lg:col-span-7 flex flex-col items-start text-left rtl:text-right min-w-0">
            {/* Quiet Unboxed Identity Kicker */}
            <EditableElement id="hero.badge" label="Hero Studio Kicker" as="div" className="mb-4">
              <p className="text-xs sm:text-[13px] font-medium tracking-[0.06em] text-[#E4583B]">
                {refinedBadge}
              </p>
            </EditableElement>

            {/* Sculptural Personal Name */}
            <EditableElement id="hero.name" label="Hero Headline Name" as="div" className="w-full">
              <h1 className="hero-editorial-title text-[2.75rem] sm:text-[4rem] lg:text-[4.85rem] leading-[1.02] tracking-tight text-balance">
                <span className="block">{line1Name}</span>
                {line2Name && (
                  <span className="block mt-1">
                    <span className="hero-editorial-title-italic">{line2Name}</span>
                    <span className="text-[#E4583B]" aria-hidden="true">.</span>
                  </span>
                )}
              </h1>
            </EditableElement>

            {/* Expressive One-Line Personal Role / Tagline */}
            <EditableElement
              id="hero.tagline"
              label="Hero Role & Branding"
              as="div"
              className="mt-5 max-w-xl"
            >
              <p className="hero-editorial-tagline font-editorial italic text-[1.3rem] sm:text-[1.65rem] lg:text-[1.85rem] leading-[1.28] text-balance">
                {refinedTagline}
              </p>
            </EditableElement>

            {/* Concise Supporting Bio Line */}
            <EditableElement
              id="hero.subtitle"
              label="Hero Supporting Copy"
              as="div"
              className="mt-4 max-w-[52ch]"
            >
              <p className="hero-editorial-body hero-subtitle-font text-[14.5px] sm:text-[15.5px] leading-[1.75]">
                {loc(hero.subtitle) ||
                  (language === 'bn'
                    ? 'ভিডিও এডিটিং, মোশন গ্রাফিক্স, ব্র্যান্ড ডিজাইন, সোশ্যাল মিডিয়া ক্যাম্পেইন এবং আধুনিক AI ও আইটি ওয়ার্কফ্লোতে সুশৃঙ্খল সৃজনশীল সমাধান।'
                    : language === 'ar'
                    ? 'مونتاج فيديو، تصميم جرافيك، حملات سوشيال ميديا، وأدوات ذكاء اصطناعي وتشغيل تقني باحترافية عالية.'
                    : 'Delivering high-retention Video Editing, Graphic Design, AI Workflows, and organized IT operations under one clean personal studio.')}
              </p>
            </EditableElement>

            {/* Clean Primary & Secondary Action Pair */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              {hero.showCtaWork !== false && (
                <a
                  href="#featured-stage"
                  onClick={(e) => {
                    const el = document.getElementById('featured-stage');
                    if (el) {
                      e.preventDefault();
                      el.scrollIntoView({ behavior: 'smooth' });
                    } else if (isMultiPageEnabled) {
                      e.preventDefault();
                      navigateTo(hero.ctaWorkUrl || 'videos');
                    }
                  }}
                  className="hero-editorial-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-full text-[13px] font-semibold active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E4583B]"
                >
                  <EditableElement id="hero.ctaWork" label="Work Button Text" as="span">
                    {loc(hero.ctaWork) || (language === 'bn' ? 'আমার কাজ দেখুন' : 'View My Work')}
                  </EditableElement>
                  <ArrowUpRight className="w-4 h-4" strokeWidth={1.8} />
                </a>
              )}

              {hero.showCtaContact !== false && (
                <a
                  href="#contact-cta"
                  onClick={(e) => {
                    const el = document.getElementById('contact-cta');
                    if (el) {
                      e.preventDefault();
                      el.scrollIntoView({ behavior: 'smooth' });
                    } else if (isMultiPageEnabled) {
                      e.preventDefault();
                      navigateTo('contact');
                    }
                  }}
                  className="hero-editorial-btn-secondary inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-full text-[13px] font-semibold active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E4583B]"
                >
                  <EditableElement id="hero.ctaContact" label="Contact Button Text" as="span">
                    {loc(hero.ctaContact) ||
                      (language === 'bn'
                        ? 'যোগাযোগ করুন'
                        : language === 'ar'
                        ? 'تواصل معي'
                        : "Let's Work Together")}
                  </EditableElement>
                </a>
              )}
            </div>

            {/* Quiet Unboxed Focus Switcher (Zero Heavy Rail Clutter) */}
            {portfolio.showFocusSwitcher !== false && (
              <EditableElement
                id="hero.focusSwitcher"
                label="Discipline Switcher"
                as="div"
                className="mt-9 pt-6 hero-editorial-divider border-t w-full flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex flex-wrap items-center gap-5 text-xs">
                  {(
                    [
                      {
                        id: 'all' as StudioFocusMode,
                        label: language === 'bn' ? 'সব কাজ' : 'All Work'
                      },
                      {
                        id: 'video' as StudioFocusMode,
                        label: language === 'bn' ? 'ভিডিও এডিটিং' : 'Video & Motion'
                      },
                      {
                        id: 'graphic' as StudioFocusMode,
                        label: language === 'bn' ? 'গ্রাফিক ডিজাইন' : 'Graphic Design'
                      }
                    ]
                  ).map((item) => {
                    const active = focusMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFocusMode(item.id)}
                        className={`pb-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-[#E4583B] hero-editorial-metric-value font-semibold'
                            : 'border-transparent hero-editorial-kicker hover:text-[#E4583B]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Contextual Channel Link */}
                <div className="hero-editorial-kicker flex items-center gap-3 text-xs">
                  {focusMode !== 'graphic' && youtubeChannelUrl && (
                    <a
                      href={youtubeChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium hover:text-[#E4583B] transition-colors"
                    >
                      <Youtube className="w-3.5 h-3.5 text-[#E4583B]" />
                      <span>YouTube</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  )}
                  {focusMode !== 'video' && behanceChannelUrl && (
                    <a
                      href={behanceChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium hover:text-[#E4583B] transition-colors"
                    >
                      <span className="font-bold text-[#E4583B]">Bē</span>
                      <span>Behance</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  )}
                </div>
              </EditableElement>
            )}
          </div>

          {/* RIGHT COLUMN (5 cols): 3D Interactive Portrait + Showreel Deck + Rotatable 3D Camera Rig */}
          <div className="lg:col-span-5 flex flex-col gap-3.5">
            <EditableElement
              id="hero.portrait"
              label="Hero Editorial Portrait & 3D Camera Stage"
              as="div"
              className="w-full max-w-[440px] mx-auto lg:ml-auto lg:mr-0"
            >
              <div
                ref={stageRef}
                onPointerMove={handleStagePointerMove}
                onPointerLeave={handleStagePointerLeave}
                className="hero-editorial-portrait-frame relative aspect-[4/5] min-h-[400px] rounded-[26px] p-2.5 flex flex-col overflow-hidden transition-transform duration-200 ease-out will-change-transform"
                style={{
                  transform:
                    stageMode !== 'sculpture'
                      ? `perspective(1100px) rotateX(${cardTransform.rotX.toFixed(2)}deg) rotateY(${cardTransform.rotY.toFixed(2)}deg)`
                      : undefined
                }}
              >
                {/* MODE 1 (DEFAULT): 3D TILTABLE PROFILE PORTRAIT */}
                {stageMode === 'portrait' && (
                  <div className="relative flex-1 rounded-[18px] overflow-hidden bg-[#13151B]">
                    <img
                      src={portraitSrc}
                      alt={`${formattedName} — Graphic Designer, Video Editor & Motion Designer in Bangladesh`}
                      referrerPolicy="no-referrer"
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover object-top transition-transform duration-500 ease-out"
                      style={{
                        transform: cardTransform.isHovered
                          ? `scale(1.045) translate3d(${(-cardTransform.rotY * 0.45).toFixed(1)}px, ${(cardTransform.rotX * 0.45).toFixed(1)}px, 0)`
                          : 'scale(1)'
                      }}
                      onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        const fallback = resolveAssetUrl('/assets/jaber_about.png');
                        if (img.dataset.fallbackStage === '1') return;
                        img.dataset.fallbackStage = '1';
                        img.src = fallback;
                      }}
                    />

                    {/* Dynamic 3D Specular Light Sheen following pointer */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                      style={{
                        opacity: cardTransform.isHovered ? 0.28 : 0,
                        background: `radial-gradient(circle 220px at ${cardTransform.glareX}% ${cardTransform.glareY}%, rgba(255,255,255,0.45), transparent 70%)`
                      }}
                    />

                    {/* Subtle Bottom Contrast Scrim */}
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/12 to-transparent pointer-events-none"
                      aria-hidden="true"
                    />

                    {/* Minimal Bottom Caption + Single Clean Showreel Action */}
                    <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <div className="hero-media-overlay-sub text-[11px] font-medium tracking-wide">
                          {loc(hero.floatingBadgeText) ||
                            (language === 'bn'
                              ? 'সিনিয়র ভিডিও এডিটর · ঢাকা'
                              : 'Senior Video Editor · Dhaka')}
                        </div>
                        <div className="hero-media-overlay-title font-display text-sm sm:text-base font-semibold truncate mt-0.5">
                          {formattedName}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleFocalWorkAction}
                        aria-label={
                          isGraphicSpotlight
                            ? language === 'bn'
                              ? 'পোস্টার দেখুন'
                              : 'Inspect featured poster'
                            : language === 'bn'
                            ? 'শোরিল প্লে করুন'
                            : 'Play featured showreel'
                        }
                        title={
                          isGraphicSpotlight
                            ? language === 'bn'
                              ? 'পোস্টার প্রিভিউ'
                              : 'Inspect Poster'
                            : language === 'bn'
                            ? 'শোরিল দেখুন'
                            : 'Watch Showreel'
                        }
                        className="hero-media-overlay-title w-11 h-11 rounded-full bg-[#E4583B] hover:bg-[#D0492D] flex items-center justify-center shadow-lg transition-transform hover:scale-105 shrink-0 cursor-pointer"
                      >
                        {isGraphicSpotlight ? (
                          <Images className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* MODE 2: 3D TILTABLE DUAL SHOWREEL & POSTER DECK */}
                {stageMode === 'deck' && (
                  <div className="relative flex-1 rounded-[18px] overflow-hidden grid grid-rows-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (featuredVideo && onOpenVideo) {
                          onOpenVideo(featuredVideo);
                        } else {
                          navigateTo('videos');
                        }
                      }}
                      className="group relative rounded-[14px] overflow-hidden bg-[#12141A] text-left cursor-pointer"
                    >
                      <img
                        src={videoThumbSrc}
                        alt="Featured video editing showreel by Md. Jaber Hosain"
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/25 to-black/10" />
                      <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <span className="hero-media-overlay-sub text-[11px] font-medium block">
                            {language === 'bn' ? '০১ · ভিডিও এডিটিং' : '01 · Video & Motion'}
                          </span>
                          <span className="hero-media-overlay-title text-sm font-semibold truncate block mt-0.5">
                            {loc(featuredVideo?.title) || 'Watch Featured Showreel'}
                          </span>
                        </div>
                        <span className="hero-media-overlay-title w-9 h-9 rounded-full bg-[#E4583B] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (featuredProject && onOpenLightbox) {
                          onOpenLightbox(featuredProject, 0);
                        } else {
                          navigateTo('design');
                        }
                      }}
                      className="group relative rounded-[14px] overflow-hidden bg-[#12141A] text-left cursor-pointer"
                    >
                      <img
                        src={graphicThumbSrc}
                        alt="Featured graphic design poster campaign by Md. Jaber Hosain"
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/25 to-black/10" />
                      <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <span className="hero-media-overlay-sub text-[11px] font-medium block">
                            {language === 'bn' ? '০২ · গ্রাফিক ডিজাইন' : '02 · Graphic & Posters'}
                          </span>
                          <span className="hero-media-overlay-title text-sm font-semibold truncate block mt-0.5">
                            {loc(featuredProject?.title) || 'Explore Poster Series'}
                          </span>
                        </div>
                        <span className="hero-media-overlay-title w-9 h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 group-hover:bg-[#E4583B] group-hover:border-[#E4583B] transition-colors">
                          <ArrowUpRight className="w-4 h-4" />
                        </span>
                      </div>
                    </button>
                  </div>
                )}

                {/* MODE 3: INTERACTIVE ROTATABLE 3D CINEMA CAMERA & OPTICS SCULPTURE */}
                {stageMode === 'sculpture' && (
                  <div className="relative flex-1 rounded-[18px] overflow-hidden bg-[#0E1015]">
                    <Suspense
                      fallback={
                        <div className="w-full h-full flex items-center justify-center">
                          <div className="w-7 h-7 rounded-full border-2 border-white/20 border-t-[#E4583B] animate-spin" />
                        </div>
                      }
                    >
                      <HeroSpatialSculpture className="w-full h-full" />
                    </Suspense>
                    <div className="absolute top-3 left-4 right-4 flex items-center justify-between text-[11px] pointer-events-none">
                      <span className="hero-media-overlay-sub">
                        {language === 'bn'
                          ? 'ড্র্যাগ করে ৩D ক্যামেরা ঘোরান'
                          : 'Drag to rotate 3D camera rig'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </EditableElement>

            {/* Clean Stage Mode Switcher directly under the Portrait Frame */}
            <div className="w-full max-w-[440px] mx-auto lg:ml-auto lg:mr-0 flex items-center justify-between gap-3">
              <div className="hero-editorial-rail inline-flex items-center gap-1 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setStageMode('portrait')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    stageMode === 'portrait'
                      ? 'hero-editorial-stage-btn-active font-semibold'
                      : 'hero-editorial-rail-btn'
                  }`}
                >
                  <User className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{language === 'bn' ? 'পোর্ট্রেট' : 'Portrait'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStageMode('deck')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    stageMode === 'deck'
                      ? 'hero-editorial-stage-btn-active font-semibold'
                      : 'hero-editorial-rail-btn'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{language === 'bn' ? 'শোরিল ডেক' : 'Showreel'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStageMode('sculpture')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    stageMode === 'sculpture'
                      ? 'hero-editorial-stage-btn-active font-semibold'
                      : 'hero-editorial-rail-btn'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{language === 'bn' ? '৩D ক্যামেরা' : '3D Camera'}</span>
                </button>
              </div>

              <span className="hero-editorial-kicker hidden sm:inline text-[11px] tabular-nums">
                {stageMode === 'portrait'
                  ? language === 'bn'
                    ? '০১ / ৩D ছবি'
                    : '01 / 3D Portrait'
                  : stageMode === 'deck'
                  ? language === 'bn'
                    ? '০২ / শোরিল'
                    : '02 / Folio'
                  : language === 'bn'
                  ? '০৩ / ৩D ক্যামেরা'
                  : '03 / 3D Camera'}
              </span>
            </div>
          </div>
        </div>

        {/* FULL-WIDTH CALM PROOF METRICS ROW BELOW SPLIT */}
        <div className="hero-editorial-divider mt-12 sm:mt-14 pt-7 border-t grid grid-cols-2 lg:grid-cols-4 gap-6 items-end">
          {editorialMetrics.map((metric) => (
            <div key={metric.id} className="min-w-0">
              <div className="hero-editorial-metric-value text-2xl sm:text-[1.85rem] font-semibold font-display tabular-nums leading-none">
                {metric.value}
              </div>
              <div className="hero-editorial-metric-label text-xs mt-1.5 truncate">
                {metric.label}
              </div>
            </div>
          ))}

          <div className="col-span-2 lg:col-span-1 flex items-center justify-start lg:justify-end">
            <button
              type="button"
              onClick={() => {
                const target = document.getElementById('personal-journey');
                if (target) {
                  target.scrollIntoView({ behavior: 'smooth' });
                } else {
                  window.scrollBy({ top: window.innerHeight * 0.85, behavior: 'smooth' });
                }
              }}
              className="hero-editorial-kicker group inline-flex items-center gap-2 text-xs font-medium hover:text-[#E4583B] transition-colors cursor-pointer py-1"
              aria-label={ui.hero.scrollDown}
            >
              <span>{ui.hero.scrollDown}</span>
              <ArrowDown
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-y-0.5"
                strokeWidth={1.7}
              />
            </button>
          </div>
        </div>
      </div>
    </StudioSectionShell>
  );
};
