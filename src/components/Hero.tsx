import React, { useState, useRef, useEffect, Suspense, lazy } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Box,
  User,
  Video,
  Palette,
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
import { StudioSkillMarquee3D } from './common/StudioSkillMarquee3D';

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

  // Default to the signature Director Portrait + Live Work Peek composition
  const [stageMode, setStageMode] = useState<'portrait' | 'deck' | 'sculpture'>('portrait');

  // Subtle rAF-throttled 3D perspective parallax for the right editorial stage
  const stageRef = useRef<HTMLDivElement>(null);
  const moveRafRef = useRef<number>(0);
  const pendingCoordsRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const [cardTransform, setCardTransform] = useState({
    rotX: 0,
    rotY: 0,
    isHovered: false
  });

  useEffect(() => {
    return () => {
      if (moveRafRef.current) cancelAnimationFrame(moveRafRef.current);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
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

      const x = coords.clientX - rect.left;
      const y = coords.clientY - rect.top;
      const normX = (x / rect.width) * 2 - 1;
      const normY = (y / rect.height) * 2 - 1;

      const maxTilt = 5.5;
      setCardTransform({
        rotX: -normY * maxTilt,
        rotY: normX * maxTilt,
        isHovered: true
      });
    });
  };

  const handleMouseLeave = () => {
    if (moveRafRef.current) {
      cancelAnimationFrame(moveRafRef.current);
      moveRafRef.current = 0;
    }
    pendingCoordsRef.current = null;
    setCardTransform({ rotX: 0, rotY: 0, isHovered: false });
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
      ? 'ক্রিয়েটিভ ডিরেকশন · ভিডিও ও গ্রাফিক · এআই ওয়ার্কফ্লো'
      : language === 'ar'
      ? 'إخراج إبداعي · مونتاج فيديو · تصميم جرافيك'
      : 'Available for Creative Projects');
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

  // Dynamic real portfolio assets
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

  // Active spotlight peek work adapts with focusMode
  const isGraphicSpotlight = focusMode === 'graphic';
  const spotlightThumb = isGraphicSpotlight ? graphicThumbSrc : videoThumbSrc;
  const spotlightLabel = isGraphicSpotlight
    ? language === 'bn'
      ? 'গ্রাফিক ও পোস্টার আর্কাইভ'
      : 'Featured Poster Series'
    : language === 'bn'
    ? 'নির্বাচিত ভিডিও শোরিল'
    : 'Featured Video Reel';
  const spotlightTitle = isGraphicSpotlight
    ? loc(featuredProject?.title) || 'Brand & Poster Collection'
    : loc(featuredVideo?.title) || 'High-Retention Showreel';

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
    const el = document.getElementById('case-studies');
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
    <>
      <StudioSectionShell
        id="home"
        sectionBgKey="hero"
        customLayerTarget="hero"
        className="relative pt-24 sm:pt-28 pb-6 sm:pb-8 px-4 sm:px-6 lg:px-8 bg-transparent overflow-x-clip"
      >
        <div className="hero-editorial-shell relative max-w-[1320px] mx-auto rounded-[28px] sm:rounded-[34px] px-5 sm:px-9 lg:px-12 py-7 sm:py-10 lg:py-12">
          {/* TOP EDITORIAL MASTHEAD STRIP (Clean Unboxed Metadata — Zero Pills, Zero Pulsing Dots) */}
          <div className="hero-editorial-divider pb-5 mb-7 sm:mb-9 border-b flex flex-wrap items-center justify-between gap-3">
            <EditableElement id="hero.badge" label="Hero Studio Kicker" as="div">
              <p className="hero-editorial-kicker text-xs sm:text-[13px] font-medium tracking-[0.04em]">
                {refinedBadge}
              </p>
            </EditableElement>

            <div className="hero-editorial-kicker hidden sm:flex items-center gap-2.5 text-xs tabular-nums">
              <span>{language === 'bn' ? 'ভিডিও · গ্রাফিক · এআই স্টুডিও' : 'Video · Brand Design · AI Studio'}</span>
              <span aria-hidden="true">·</span>
              <span>{language === 'bn' ? 'ঢাকা, বাংলাদেশ' : 'Dhaka, Bangladesh'}</span>
            </div>
          </div>

          {/* MAIN 12-COLUMN ASYMMETRIC EDITORIAL SPLIT */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 lg:gap-12 items-stretch">
            {/* LEFT COLUMN (7 cols): Editorial Director Identity, Craft Statement & Discipline Filter */}
            <div className="lg:col-span-7 flex flex-col justify-between min-w-0">
              <div className="flex flex-col items-start text-left rtl:text-right">
                {/* Sculptural Two-Tone Editorial Name */}
                <EditableElement id="hero.name" label="Hero Headline Name" as="div" className="w-full">
                  <h1 className="hero-editorial-title text-[2.7rem] sm:text-[3.85rem] lg:text-[4.65rem] text-balance">
                    <span className="block">{line1Name}</span>
                    {line2Name && (
                      <span className="block mt-0.5">
                        <span className="hero-editorial-title-italic">{line2Name}</span>
                        <span className="text-[#E4583B]" aria-hidden="true">.</span>
                      </span>
                    )}
                  </h1>
                </EditableElement>

                {/* Refined Editorial Tagline */}
                <EditableElement
                  id="hero.tagline"
                  label="Hero Role & Branding"
                  as="div"
                  className="mt-5 max-w-xl"
                >
                  <p className="hero-editorial-tagline font-editorial italic text-[1.35rem] sm:text-[1.7rem] lg:text-[1.95rem] leading-[1.24] text-balance">
                    {refinedTagline}
                  </p>
                </EditableElement>

                {/* Clean Lead Statement */}
                <EditableElement
                  id="hero.subtitle"
                  label="Hero Supporting Copy"
                  as="div"
                  className="mt-4 max-w-[54ch]"
                >
                  <p className="hero-editorial-body hero-subtitle-font text-[14.5px] sm:text-[15.5px] leading-[1.68]">
                    {loc(hero.subtitle) ||
                      (language === 'bn'
                        ? 'ভিডিও এডিটিং, মোশন গ্রাফিক্স, ব্র্যান্ড ডিজাইন, সোশ্যাল মিডিয়া ক্যাম্পেইন, এআই ওয়ার্কফ্লো এবং দক্ষ কম্পিউটার অপারেটর ও আইটি সাপোর্টে সম্পূর্ণ সমাধান।'
                        : language === 'ar'
                        ? 'مونتاج فيديو، تصميم جرافيك، حملات سوشيال ميديا، أدوات ذكاء اصطناعي وتشغيل أنظمة تقنية باحترافية عالية.'
                        : 'Delivering high-retention Video Editing, Graphic Design, AI Workflows, Social Media Growth, and Computer & IT Operations under one organized studio workflow.')}
                  </p>
                </EditableElement>

                {/* Primary & Secondary Action Row + Calligraphic Signature */}
                <div className="mt-8 flex flex-wrap items-center gap-3 w-full">
                  {hero.showCtaWork !== false && (
                    <a
                      href="#case-studies"
                      onClick={(e) => {
                        const el = document.getElementById('case-studies');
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
                            ? 'একসাথে কাজ করুন'
                            : language === 'ar'
                            ? 'تواصل للعمل معاً'
                            : "Let's Work Together")}
                      </EditableElement>
                    </a>
                  )}

                  {/* Refined Calligraphic Director Signature */}
                  <div
                    aria-hidden="true"
                    className="hero-editorial-kicker hidden sm:flex items-center pl-2 opacity-70 select-none pointer-events-none"
                  >
                    <svg
                      viewBox="0 0 132 42"
                      className="w-24 h-8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M18 10c-2 11-5 21-10 25-3 2-6 0-5-3 1-3 7-6 15-7 7-1 10-7 13-13-3 7-5 13-3 14 2 1 6-5 10-10-2 5-3 9-1 10 3 1 8-6 13-14 0 0-3 10-1 11 3 1 9-5 14-9-2 4-2 8 1 8 4 0 10-5 16-8 14-6 28-8 38-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Discipline Focus Switcher (Anchored cleanly at bottom of Left Column) */}
              {portfolio.showFocusSwitcher !== false && (
                <EditableElement
                  id="hero.focusSwitcher"
                  label="Discipline Switcher"
                  as="div"
                  className="mt-8 pt-6 hero-editorial-divider border-t flex flex-col gap-2.5 w-full"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="hero-editorial-rail inline-flex flex-wrap items-center gap-1 p-1 rounded-xl">
                      {(
                        [
                          {
                            id: 'all' as StudioFocusMode,
                            label: language === 'bn' ? 'সব পোর্টফোলিও' : 'All Portfolio',
                            icon: Layers
                          },
                          {
                            id: 'video' as StudioFocusMode,
                            label: language === 'bn' ? 'ভিডিও ও মোশন' : 'Video & Motion',
                            icon: Video
                          },
                          {
                            id: 'graphic' as StudioFocusMode,
                            label: language === 'bn' ? 'গ্রাফিক ডিজাইন' : 'Graphic Design',
                            icon: Palette
                          }
                        ]
                      ).map((item) => {
                        const ModeIcon = item.icon;
                        const active = focusMode === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setFocusMode(item.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'hero-editorial-rail-btn-active font-semibold'
                                : 'hero-editorial-rail-btn'
                            }`}
                          >
                            <ModeIcon className="w-3.5 h-3.5" strokeWidth={1.7} />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Clean Unboxed Contextual Quick Links */}
                    {focusMode === 'video' && (
                      <div className="hero-editorial-kicker flex flex-wrap items-center gap-2.5 text-xs">
                        {youtubeChannelUrl && (
                          <>
                            <a
                              href={youtubeChannelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#E4583B] hover:underline"
                            >
                              <Youtube className="w-3.5 h-3.5" />
                              <span>YouTube</span>
                              <ExternalLink className="w-3 h-3 opacity-70" />
                            </a>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => navigateTo('videos')}
                          className="inline-flex items-center gap-1 font-medium hover:text-[#E4583B] transition-colors cursor-pointer"
                        >
                          <span>{language === 'bn' ? 'সব ভিডিও দেখুন' : 'All Reels'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {focusMode === 'graphic' && (
                      <div className="hero-editorial-kicker flex flex-wrap items-center gap-2.5 text-xs">
                        {behanceChannelUrl && (
                          <>
                            <a
                              href={behanceChannelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#E4583B] hover:underline"
                            >
                              <span className="font-bold">Bē</span>
                              <span>Behance</span>
                              <ExternalLink className="w-3 h-3 opacity-70" />
                            </a>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => navigateTo('design')}
                          className="inline-flex items-center gap-1 font-medium hover:text-[#E4583B] transition-colors cursor-pointer"
                        >
                          <span>{language === 'bn' ? 'পোস্টার আর্কাইভ' : 'Poster Archive'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </EditableElement>
              )}
            </div>

            {/* RIGHT COLUMN (5 cols): Editorial Director Portrait + Interactive Showreel Folio */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-3.5">
              <EditableElement
                id="hero.portrait"
                label="Hero Editorial Portrait & Showreel Stage"
                as="div"
                className="flex-1 flex flex-col"
              >
                <div
                  ref={stageRef}
                  onMouseMove={handleMouseMove}
                  onMouseLeave={handleMouseLeave}
                  className="hero-editorial-portrait-frame relative flex-1 min-h-[380px] sm:min-h-[450px] lg:min-h-[480px] rounded-[24px] p-2.5 flex flex-col overflow-hidden transition-transform duration-300 ease-out"
                  style={{
                    transform:
                      stageMode !== 'sculpture'
                        ? `perspective(1200px) rotateX(${cardTransform.rotX}deg) rotateY(${cardTransform.rotY}deg)`
                        : undefined
                  }}
                >
                  {/* MODE 1 (DEFAULT): SIGNATURE EDITORIAL PORTRAIT + LIVE FEATURED WORK PEEK */}
                  {stageMode === 'portrait' && (
                    <div className="relative flex-1 rounded-[16px] overflow-hidden bg-[#13151B]">
                      <img
                        src={portraitSrc}
                        alt={formattedName}
                        referrerPolicy="no-referrer"
                        loading="eager"
                        className="w-full h-full object-cover object-top transition-transform duration-700 ease-out"
                        style={{
                          transform: cardTransform.isHovered ? 'scale(1.035)' : 'scale(1)'
                        }}
                        onError={(e) => {
                          const img = e.currentTarget as HTMLImageElement;
                          const fallback = resolveAssetUrl('/assets/jaber_about.png');
                          if (img.dataset.fallbackStage === '1') return;
                          img.dataset.fallbackStage = '1';
                          img.src = fallback;
                        }}
                      />

                      {/* Measured Editorial Contrast Scrim for Overlays */}
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/18 to-black/10 pointer-events-none"
                        aria-hidden="true"
                      />

                      {/* Subtle Top Editorial Folio Index */}
                      <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between text-[11px] font-medium tracking-wide pointer-events-none">
                        <span className="hero-media-overlay-sub">
                          {loc(hero.floatingBadgeText) ||
                            (language === 'bn' ? 'ক্রিয়েটিভ ডিরেক্টর' : 'Creative Director')}
                        </span>
                        <span className="hero-media-overlay-sub font-mono tabular-nums opacity-80">
                          01 / {new Date().getFullYear()}
                        </span>
                      </div>

                      {/* Interactive Docked Featured Showreel / Poster Peek Card */}
                      <div className="absolute bottom-3 left-3 right-3">
                        <button
                          type="button"
                          onClick={handleFocalWorkAction}
                          className="hero-editorial-peek-card group w-full p-2.5 rounded-[14px] flex items-center gap-3 text-left rtl:text-right transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                        >
                          {/* Crisp 16:10 Live Work Thumbnail */}
                          <div className="relative w-20 sm:w-24 aspect-[16/10] rounded-[9px] overflow-hidden bg-[#101218] shrink-0">
                            <img
                              src={spotlightThumb}
                              alt={spotlightTitle}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              onError={(e) => {
                                const img = e.currentTarget as HTMLImageElement;
                                const fallback = resolveAssetUrl('/assets/jaber_hero.png');
                                if (img.dataset.fallbackStage === '1') return;
                                img.dataset.fallbackStage = '1';
                                img.src = fallback;
                              }}
                            />
                            <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <span className="hero-media-overlay-title w-7 h-7 rounded-full bg-[#E4583B] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                                {isGraphicSpotlight ? (
                                  <Images className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3 h-3 fill-current ml-0.5" />
                                )}
                              </span>
                            </div>
                          </div>

                          {/* Work Metadata & Action */}
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold text-[#E4583B] truncate">
                              {spotlightLabel}
                            </div>
                            <div className="text-xs sm:text-[13px] font-semibold truncate mt-0.5">
                              {spotlightTitle}
                            </div>
                            <div className="text-[11px] opacity-65 truncate mt-0.5">
                              {isGraphicSpotlight
                                ? language === 'bn'
                                  ? 'পোস্টার প্রিভিউ দেখতে ক্লিক করুন'
                                  : 'Click to inspect full poster deck'
                                : language === 'bn'
                                ? 'ভিডিও শোরিল প্লে করতে ক্লিক করুন'
                                : 'Click to play featured showreel'}
                            </div>
                          </div>

                          <ArrowUpRight className="w-4 h-4 opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 mr-1" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* MODE 2: INTERACTIVE DUAL SHOWREEL & POSTER FOLIO STACK */}
                  {stageMode === 'deck' && (
                    <div className="relative flex-1 rounded-[16px] overflow-hidden grid grid-rows-2 gap-2.5">
                      {/* Top Card: Featured Video Reel */}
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
                          alt="Featured video editing showreel"
                          referrerPolicy="no-referrer"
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

                      {/* Bottom Card: Featured Graphic Design Archive */}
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
                          alt="Featured graphic poster campaign"
                          referrerPolicy="no-referrer"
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

                  {/* MODE 3: ON-DEMAND INTERACTIVE 3D OPTICS SCULPTURE */}
                  {stageMode === 'sculpture' && (
                    <div className="relative flex-1 rounded-[16px] overflow-hidden bg-[#0E1015]">
                      <Suspense
                        fallback={
                          <div className="w-full h-full flex items-center justify-center">
                            <div className="w-7 h-7 rounded-full border-2 border-white/20 border-t-[#E4583B] animate-spin" />
                          </div>
                        }
                      >
                        <HeroSpatialSculpture className="w-full h-full" />
                      </Suspense>
                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] pointer-events-none">
                        <span className="hero-media-overlay-sub">
                          {language === 'bn'
                            ? 'ড্র্যাগ করে ৩D অপটিক্স ঘোরান'
                            : 'Drag to orbit interactive 3D studio sculpture'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </EditableElement>

              {/* Quiet Neutral Stage View Switcher (No competing second red accent rail) */}
              <div className="flex items-center justify-center lg:justify-between gap-3">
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
                    <Box className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{language === 'bn' ? '৩D অপটিক্স' : '3D Optics'}</span>
                  </button>
                </div>

                <span className="hero-editorial-kicker hidden xl:inline text-[11px] tabular-nums">
                  {stageMode === 'portrait'
                    ? '01 / Profile'
                    : stageMode === 'deck'
                    ? '02 / Folio'
                    : '03 / 3D Rig'}
                </span>
              </div>
            </div>
          </div>

          {/* FULL-WIDTH BOTTOM PROOF LEDGER & SCROLL ANCHOR ROW */}
          <div className="hero-editorial-divider mt-9 pt-6 border-t grid grid-cols-2 lg:grid-cols-4 gap-6 items-end">
            {editorialMetrics.map((metric) => (
              <div key={metric.id} className="min-w-0">
                <div className="hero-editorial-metric-value text-2xl sm:text-[1.75rem] font-semibold font-display tabular-nums leading-none">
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
                  const target = document.getElementById('featured-stage');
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

      {/* Discipline & Tool Marquee Ribbon Directly Beneath Hero */}
      <StudioSkillMarquee3D />
    </>
  );
};
