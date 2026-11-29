import React, { useState, useEffect } from 'react';
import { Eye, ExternalLink, Gamepad2, ArrowUpRight } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { useNavigation } from '../context/NavigationContext';
import { ProjectItem, VideoShowcaseItem, CaseStudyItem } from '../types/portfolio';
import { resolveAssetUrl } from '../utils/assetUrl';
import { normalizeDirectImageUrl } from '../lib/imageUrlResolver';
import { Reveal3D } from './common/Reveal3D';
import { EditableElement } from './common/EditableElement';
import { StudioSectionShell } from './common/StudioSectionShell';
import { detectVideoType } from '../lib/videoUtils';
import { PersonalEditorialFlow } from './home/PersonalEditorialFlow';
import { FeaturedShowcaseStage } from './home/FeaturedShowcaseStage';
import { ReelsAndTrustSections } from './home/ReelsAndTrustSections';

interface HomeHighlightsProps {
  onOpenLightbox?: (project: ProjectItem, initialIndex?: number) => void;
  onOpenVideo?: (video: VideoShowcaseItem) => void;
}

export const HomeHighlights: React.FC<HomeHighlightsProps> = ({
  onOpenLightbox,
  onOpenVideo
}) => {
  const { portfolio, loc, language } = usePortfolio();
  const { navigateTo, focusMode } = useNavigation();

  const visibleVideos = [...(portfolio.videos || [])]
    .filter((v: any) => v.visible !== false && !v.hidden)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const visibleBestVideos = [...(portfolio.bestVideoWorks || [])]
    .filter((v: any) => v.visible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const visibleGraphicProjects = [...(portfolio.projects || [])]
    .filter((p: any) => p.category === 'graphic' && p.visible !== false && !p.hidden)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  // Case study local tab follows global focusMode when changed
  const [caseCategory, setCaseCategory] = useState<'all' | 'video' | 'graphic' | 'motion'>('all');

  useEffect(() => {
    if (focusMode === 'video') {
      setCaseCategory('video');
    } else if (focusMode === 'graphic') {
      setCaseCategory('graphic');
    } else {
      setCaseCategory('all');
    }
  }, [focusMode]);

  const rawCaseStudies: CaseStudyItem[] = [...(portfolio.caseStudies || [])]
    .filter((cs) => cs.visible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const filteredCaseStudies = rawCaseStudies.filter((item) => {
    if (caseCategory === 'all') {
      if (focusMode === 'video') return item.category === 'video' || item.category === 'motion';
      if (focusMode === 'graphic') return item.category === 'graphic';
      return true;
    }
    if (caseCategory === 'video') {
      return item.category === 'video' || item.category === 'motion';
    }
    return item.category === caseCategory;
  });

  const handleOpenCaseStudy = (cs: CaseStudyItem) => {
    const isVideoWork = cs.category === 'video' || cs.category === 'motion';
    if (isVideoWork) {
      if (cs.videoUrl) {
        const videoPayload: VideoShowcaseItem = {
          id: cs.id,
          title: cs.title,
          description: cs.result,
          videoUrl: cs.videoUrl,
          videoType: cs.videoType || detectVideoType(cs.videoUrl),
          thumbnailUrl: cs.thumbnail
        };
        onOpenVideo?.(videoPayload);
        return;
      }
      const fallbackVideo = visibleVideos[0] || visibleBestVideos[0];
      if (fallbackVideo) {
        onOpenVideo?.(fallbackVideo as VideoShowcaseItem);
      } else {
        navigateTo('videos');
      }
    } else {
      const images =
        cs.galleryImages && cs.galleryImages.length > 0
          ? cs.galleryImages
          : cs.thumbnail
          ? [cs.thumbnail]
          : [];
      const fallbackProj = visibleGraphicProjects[0];
      const projectPayload: ProjectItem = {
        id: cs.id,
        title: cs.title,
        groupName: cs.categoryLabel,
        category: 'graphic',
        description: cs.result,
        coverImage: cs.thumbnail || fallbackProj?.coverImage || '/assets/jabir_profile.png',
        galleryImages: images.length > 0 ? images : fallbackProj?.galleryImages || [],
        behanceUrl: cs.behanceUrl || fallbackProj?.behanceUrl || portfolio.contact?.behanceUrl
      };
      onOpenLightbox?.(projectPayload, 0);
    }
  };

  return (
    <div className="bg-transparent">
      {/* 1. PERSONAL STATEMENT + CHRONOLOGICAL JOURNEY + TABBED BIOGRAPHY (Calm Editorial Flow) */}
      <PersonalEditorialFlow />

      {/* 2. FEATURED VIDEO EDITING & GRAPHIC DESIGN STACKED SHOWCASE */}
      <FeaturedShowcaseStage onOpenVideo={onOpenVideo} onOpenLightbox={onOpenLightbox} />

      {/* 3. SELECTED CASE STUDIES (Decluttered — Single-Level Card with Crisp Hairline Rows) */}
      {portfolio.homeSectionVisibility?.caseStudies !== false &&
        portfolio.caseStudiesSection?.visible !== false && (
          <StudioSectionShell
            id="case-studies"
            sectionBgKey="case-studies"
            customLayerTarget="case-studies"
            className="py-20 sm:py-24 bg-[#121419]/85 border-t border-white/[0.07]"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
                <Reveal3D direction="left">
                  <EditableElement
                    id="caseStudies.tag"
                    label="Case Studies Tag"
                    as="span"
                    className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#E4583B] block mb-2"
                  >
                    {loc(portfolio.caseStudiesSection?.tag) ||
                      (language === 'bn' ? 'নির্বাচিত কেস স্টাডি' : 'Selected Case Studies')}
                  </EditableElement>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F0E8] tracking-tight leading-[1.1]">
                    <EditableElement
                      id="caseStudies.titlePrefix"
                      label="Case Studies Title"
                      as="span"
                    >
                      {loc(portfolio.caseStudiesSection?.titlePrefix) ||
                        (language === 'bn' ? 'প্রজেক্ট ও ফলাফল' : 'Work That Delivers')}
                    </EditableElement>{' '}
                    <EditableElement
                      id="caseStudies.titleItalic"
                      label="Case Studies Accent Title"
                      as="span"
                      className="font-editorial italic font-normal text-[#DDD1BE]"
                    >
                      {loc(portfolio.caseStudiesSection?.titleItalic) ||
                        (language === 'bn' ? 'কেস স্টাডি' : 'real results.')}
                    </EditableElement>
                  </h2>
                </Reveal3D>

                <Reveal3D direction="right" delay={80} className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: language === 'bn' ? 'সব কাজ' : 'All Works' },
                    { id: 'video', label: language === 'bn' ? 'ভিডিও এডিটিং' : 'Video Editing' },
                    { id: 'graphic', label: language === 'bn' ? 'গ্রাফিক ডিজাইন' : 'Graphic Design' },
                    { id: 'motion', label: language === 'bn' ? 'মোশন গ্রাফিক্স' : 'Motion Graphics' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCaseCategory(tab.id as any)}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        caseCategory === tab.id ? 'glass-pill-cta' : 'glass-pill-ghost'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </Reveal3D>
              </div>

              {filteredCaseStudies.length === 0 ? (
                <div className="p-10 rounded-[24px] editorial-card-surface text-center text-sm text-[#9A958C]">
                  {language === 'bn'
                    ? 'এই ক্যাটাগরিতে এখনো কোনো কেস স্টাডি যুক্ত করা হয়নি।'
                    : 'No case studies found in this category yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-7 sm:gap-8">
                  {filteredCaseStudies.map((cs, idx) => {
                    const isVideoWork = cs.category === 'video' || cs.category === 'motion';
                    const catText =
                      loc(cs.categoryLabel) ||
                      (cs.category === 'video'
                        ? language === 'bn'
                          ? 'ভিডিও এডিটিং'
                          : 'Video Editing'
                        : cs.category === 'motion'
                        ? language === 'bn'
                          ? 'মোশন গ্রাফিক্স'
                          : 'Motion Graphics'
                        : language === 'bn'
                        ? 'গ্রাফিক ডিজাইন'
                        : 'Graphic Design');

                    return (
                      <Reveal3D key={cs.id} direction={idx % 2 === 0 ? 'left' : 'right'} delay={idx * 70}>
                        <article
                          onClick={() => handleOpenCaseStudy(cs)}
                          className="h-full group rounded-[24px] editorial-card-surface overflow-hidden flex flex-col justify-between cursor-pointer hover:-translate-y-1 transition-all duration-300"
                        >
                          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0F14]">
                            <img
                              src={resolveAssetUrl(
                                normalizeDirectImageUrl(cs.thumbnail) || '/assets/jaber_hero.png'
                              )}
                              alt={loc(cs.title)}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                            <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2">
                              <span className="hero-media-overlay-sub text-xs font-medium">
                                {catText}
                              </span>
                              <span className="px-3.5 py-1.5 rounded-full bg-white text-[#14161A] text-xs font-semibold inline-flex items-center gap-1.5 shadow-md">
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.6} />
                                <span>
                                  {isVideoWork
                                    ? language === 'bn'
                                      ? 'ভিডিও দেখুন'
                                      : 'Watch Reel'
                                    : language === 'bn'
                                    ? 'ভিজ্যুয়াল দেখুন'
                                    : 'Inspect'}
                                </span>
                              </span>
                            </div>
                          </div>

                          <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                            <div>
                              <EditableElement
                                id={`caseStudy.${cs.id}.title`}
                                label={`Case Study: ${loc(cs.title)}`}
                                as="h3"
                                className="font-display text-lg sm:text-xl font-bold text-[#F4F0E8] mb-4"
                              >
                                {loc(cs.title)}
                              </EditableElement>

                              {/* Clean Hairline Rows (Zero Nested Cards-Inside-Cards) */}
                              <dl className="divide-y divide-white/[0.08] text-xs sm:text-sm">
                                <div className="py-2.5 first:pt-0">
                                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#E4583B] mb-1">
                                    {language === 'bn' ? 'সমস্যা · Problem' : 'Problem'}
                                  </dt>
                                  <EditableElement
                                    id={`caseStudy.${cs.id}.problem`}
                                    label={`${loc(cs.title)} Problem`}
                                    as="dd"
                                    className="text-[#DDD1BE] leading-relaxed"
                                  >
                                    {loc(cs.problem)}
                                  </EditableElement>
                                </div>

                                <div className="py-2.5">
                                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#9A958C] mb-1">
                                    {language === 'bn' ? 'প্রক্রিয়া · Process' : 'Process'}
                                  </dt>
                                  <EditableElement
                                    id={`caseStudy.${cs.id}.process`}
                                    label={`${loc(cs.title)} Process`}
                                    as="dd"
                                    className="text-[#9A958C] leading-relaxed"
                                  >
                                    {loc(cs.process)}
                                  </EditableElement>
                                </div>

                                <div className="py-2.5 last:pb-0">
                                  <dt className="font-mono text-[10px] uppercase tracking-wider text-emerald-500 mb-1">
                                    {language === 'bn' ? 'ফলাফল · Result' : 'Result'}
                                  </dt>
                                  <EditableElement
                                    id={`caseStudy.${cs.id}.result`}
                                    label={`${loc(cs.title)} Result`}
                                    as="dd"
                                    className="text-[#F4F0E8] leading-relaxed"
                                  >
                                    {loc(cs.result)}
                                  </EditableElement>
                                </div>
                              </dl>
                            </div>

                            {((isVideoWork && cs.videoUrl) || (!isVideoWork && cs.behanceUrl)) && (
                              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs">
                                <a
                                  href={isVideoWork ? cs.videoUrl : cs.behanceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center space-x-1.5 text-[#E4583B] hover:underline font-medium"
                                >
                                  <span>
                                    {isVideoWork
                                      ? language === 'bn'
                                        ? 'অরিজিনাল ভিডিও লিংক'
                                        : 'Open Source Video'
                                      : language === 'bn'
                                      ? 'Behance-এ দেখুন'
                                      : 'View on Behance'}
                                  </span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </div>
                        </article>
                      </Reveal3D>
                    );
                  })}
                </div>
              )}
            </div>
          </StudioSectionShell>
        )}

      {/* 4. VERTICAL REELS (GLOW), AFFILIATED INSTITUTIONS (GLOWS), CLIENT REVIEWS, FAQ & SINGLE CONTACT CTA */}
      <ReelsAndTrustSections onOpenVideo={onOpenVideo} />

      {/* 5. COMPACT CREATIVE QUIZ & GAME ZONE INVITATION STRIP (Full 24-Q Arena Lives on #/games) */}
      <section className="py-12 sm:py-16 editorial-sand-band border-t">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-[24px] editorial-card-surface p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <span className="w-11 h-11 rounded-2xl editorial-sand-band border flex items-center justify-center text-[#E4583B] shrink-0">
                <Gamepad2 className="w-5 h-5" strokeWidth={1.7} />
              </span>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E4583B] block">
                  {language === 'bn' ? 'ইন্টারেক্টিভ কুইজ ও গেম জোন' : 'INTERACTIVE QUIZ & GAME ZONE'}
                </span>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4F0E8] mt-0.5">
                  {language === 'bn'
                    ? 'ভিডিও এডিটিং ও ডিজাইন কুইজ খেলে নিজের দক্ষতা যাচাই করুন'
                    : 'Test Your Video Editing & Design Instincts'}
                </h3>
                <p className="text-xs sm:text-sm text-[#9A958C] mt-1">
                  {language === 'bn'
                    ? 'প্রতিবার নতুন এলোমেলো প্রশ্ন, তাৎক্ষণিক স্কোর ও লিডারবোর্ড—সম্পূর্ণ আলাদা গেম পেজে।'
                    : 'Auto-rotating quiz rounds with instant scoring—open the dedicated Game Zone page.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigateTo('games')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full glass-pill-cta text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{language === 'bn' ? 'কুইজ খেলুন' : 'Play Quiz'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
