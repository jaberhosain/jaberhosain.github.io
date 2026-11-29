import React, { useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  GraduationCap,
  Layers,
  User,
  Video,
  Palette,
  Cpu,
  MonitorCheck,
  Calendar,
  MapPin
} from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useNavigation } from '../../context/NavigationContext';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { normalizeDirectImageUrl } from '../../lib/imageUrlResolver';
import { EditableElement } from '../common/EditableElement';
import { StudioSectionShell } from '../common/StudioSectionShell';
import { Reveal3D } from '../common/Reveal3D';
import {
  AsSunnahFoundationLogo,
  AsSunnahSkillInstituteLogo,
  NugorTechItLogo,
  TamirulMillatLogo
} from '../common/OrganizationLogos';

type BioTabId = 'overview' | 'experience' | 'education' | 'priorities';

/**
 * Calm Personal Website Editorial Flow:
 * 1) Mission Statement Band (serene single-focus philosophy pause)
 * 2) Chronological Journey Timeline ("জীবনের পথচলা")
 * 3) Interactive Tabbed Biography, Experience, Education & Core Priorities ("পরিচিতি ও জীবনী")
 */
export const PersonalEditorialFlow: React.FC = () => {
  const { portfolio, loc, language } = usePortfolio();
  const { navigateTo } = useNavigation();
  const isBn = language === 'bn';
  const isAr = language === 'ar';

  const [activeBioTab, setActiveBioTab] = useState<BioTabId>('overview');

  const visibleStats = [...(portfolio.homeStats || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );

  const homeTools =
    portfolio.homeTools && portfolio.homeTools.length > 0
      ? portfolio.homeTools
      : [
          'Adobe Premiere Pro',
          'Adobe After Effects',
          'Adobe Photoshop',
          'Adobe Illustrator',
          'AI Tools & Workflows',
          'Computer & IT Operations'
        ];

  const journeyMilestones = [
    {
      year: isBn ? '২০২৩' : '2023',
      step: '01',
      tag: isBn ? 'ভিত্তি ও আইটি' : isAr ? 'التأسيس التقني' : 'Foundation',
      title: isBn
        ? 'দাখিল ও কম্পিউটার দক্ষতার সূচনা'
        : isAr
        ? 'الشهادة الثانوية والتأسيس التقني'
        : 'Dakhil & IT Foundations',
      summary: isBn
        ? 'শিক্ষাজীবনের পাশাপাশি Windows, MS Office, বাংলা-ইংরেজি দ্রুত টাইপিং ও কম্পিউটার অপারেশনের দৃঢ় ভিত্তি তৈরি।'
        : isAr
        ? 'بناء أساس قوي في تشغيل الحاسوب والبرمجيات المكتبية وإدارة الملفات الرقمية.'
        : 'Completed Dakhil while building practical fluency in Windows, Office suites, fast bilingual typing, and file operations.'
    },
    {
      year: isBn ? '২০২৫' : '2025',
      step: '02',
      tag: isBn ? 'আলিম · ব্যাচ ২৫' : isAr ? 'عالم ٢٠٢٥' : 'Alim Batch 25',
      title: isBn
        ? "তা'মীরুল মিল্লাত ও আল-মানার হোস্টেল"
        : isAr
        ? 'معهد تعمير الملة وإدارة البيانات'
        : "Ta'mirul Millat & Al-Manar Hostel",
      summary: isBn
        ? "তা'মীরুল মিল্লাত কামিল মাদরাসা থেকে আলিম (ব্যাচ ২৫) সম্পন্ন এবং আল-মানার প্রাইভেট হোস্টেলে ডেটা এন্ট্রি, অফিস ও হিসাব ব্যবস্থাপনা।"
        : isAr
        ? 'إتمام مرحلة العالم مع خبرة عملية في إدخال البيانات وإدارة السجلات والمحاسبة.'
        : "Completed Alim (Batch 25) at Ta'mirul Millat Kamil Madrasah alongside Data Entry, Accounts & Office Operations at Al-Manar Private Hostel."
    },
    {
      year: isBn ? '২০২৬' : '2026',
      step: '03',
      tag: isBn ? 'দক্ষতা ও উচ্চশিক্ষা' : isAr ? 'التدريب والجامعة' : 'Skill & Honours',
      title: isBn
        ? 'আস-সুন্নাহ স্কিল ও ফাজিল (অনার্স)'
        : isAr
        ? 'معهد السنة للتطوير المهني والبكالوريوس'
        : 'As-Sunnah Skill & Fazil (Hons)',
      summary: isBn
        ? 'আস-সুন্নাহ স্কিল ডেভেলপমেন্ট ইনস্টিটিউটে ভিডিও এডিটিং, গ্রাফিক ডিজাইন, মেটা মার্কেটিং ও AI প্রশিক্ষণ; পাশাপাশি ফাজিল (অনার্স) অধ্যয়নরত।'
        : isAr
        ? 'تدريب عملي متقدم في المونتاج والتصميم والذكاء الاصطناعي بالتوازي مع دراسة الفاضل.'
        : 'Completed intensive training in Video Editing, Graphic Design, Meta Marketing & AI at As-Sunnah Skill Dev. Institute while pursuing Fazil (Honours).'
    },
    {
      year: isBn ? 'বর্তমান' : isAr ? 'الحاضر' : 'Present',
      step: '04',
      tag: isBn ? 'বর্তমান দায়িত্ব' : isAr ? 'الدور الحالي' : 'Current Role',
      title: isBn
        ? 'সিনিয়র ভিডিও এডিটর · নগর টেক আইটি'
        : isAr
        ? 'محرر فيديو أول · نوجور تك آي تي'
        : 'Senior Video Editor · Nugor Tech IT',
      summary: isBn
        ? 'নগর টেক আইটি-তে সিনিয়র ভিডিও এডিটর হিসেবে হাই-রিটেনশন রিলস, বিজ্ঞাপন ও ব্র্যান্ড ভিজ্যুয়াল প্রোডাকশন পরিচালনা।'
        : isAr
        ? 'قيادة المونتاج الإبداعي والريلز والحملات البصرية في شركة نوجور تك آي تي.'
        : 'Leading high-retention video editing, Reels production, and creative visual storytelling at Nugor Tech IT (Mohammadpur, Dhaka).'
    }
  ];

  const bioTabs: { id: BioTabId; num: string; label: string; icon: React.ElementType }[] = [
    {
      id: 'overview',
      num: '০১',
      label: isBn ? 'সংক্ষিপ্ত পরিচিতি' : isAr ? 'نبذة شخصية' : 'Profile Overview',
      icon: User
    },
    {
      id: 'experience',
      num: '০২',
      label: isBn ? 'কর্মঅভিজ্ঞতা' : isAr ? 'الخبرة العملية' : 'Work Experience',
      icon: Briefcase
    },
    {
      id: 'education',
      num: '০৩',
      label: isBn ? 'শিক্ষা ও প্রশিক্ষণ' : isAr ? 'التعليم والتدريب' : 'Education & Training',
      icon: GraduationCap
    },
    {
      id: 'priorities',
      num: '০৪',
      label: isBn ? 'কাজের অগ্রাধিকার' : isAr ? 'مجالات التركيز' : 'Core Priorities',
      icon: Layers
    }
  ];

  const corePriorities = [
    {
      icon: Video,
      num: '01',
      title: isBn ? 'ভিডিও এডিটিং ও স্টোরিটেলিং' : 'Video Editing & Storytelling',
      desc: isBn
        ? 'প্রথম ৩ সেকেন্ডের শক্তিশালী হুক, ছন্দময় কাট, কাইনেটিক ক্যাপশন ও পরিচ্ছন্ন সাউন্ড ডিজাইন দিয়ে দর্শক ধরে রাখা।'
        : 'Retention-focused editing for Reels, YouTube, and brand films with rhythmic cuts, kinetic captions, and clean sound.'
    },
    {
      icon: Palette,
      num: '02',
      title: isBn ? 'ব্র্যান্ড ও পোস্টার ডিজাইন' : 'Brand & Poster Visuals',
      desc: isBn
        ? 'স্পষ্ট টাইপোগ্রাফি, ভারসাম্যপূর্ণ স্পেসিং এবং আধুনিক কালার সিস্টেমে ব্র্যান্ডের স্বতন্ত্র ভিজ্যুয়াল পরিচয়।'
        : 'High-clarity campaign posters, thumbnails, and social identity systems built with clean typographic hierarchy.'
    },
    {
      icon: Cpu,
      num: '03',
      title: isBn ? 'আধুনিক AI ওয়ার্কফ্লো' : 'Modern AI Workflows',
      desc: isBn
        ? 'অডিও ক্লিনআপ, সাবটাইটেলিং, স্ক্রিপ্ট রিসার্চ ও দ্রুত ভ্যারিয়েশনে AI ব্যবহার করে মানসম্মত ও দ্রুত ডেলিভারি।'
        : 'Integrating AI audio cleanup, research synthesis, and workflow automation without sacrificing human craft.'
    },
    {
      icon: MonitorCheck,
      num: '04',
      title: isBn ? 'আইটি ও অফিস অপারেশনস' : 'IT & Computer Operations',
      desc: isBn
        ? 'সুশৃঙ্খল ফাইল-ব্যাকআপ সিস্টেম, Excel/Google Sheets ডেটা ম্যানেজমেন্ট ও নির্ভরযোগ্য টেকনিক্যাল সাপোর্ট।'
        : 'Disciplined multi-OS operations, structured project archives, spreadsheet reporting, and dependable IT hygiene.'
    }
  ];

  return (
    <div className="bg-transparent">
      {/* =====================================================================
          1. PERSONAL STATEMENT BAND (Calm Visual Pause — Inspired by home-mission)
          ===================================================================== */}
      <section
        aria-label={isBn ? 'ব্যক্তিগত লক্ষ্য ও দৃষ্টিভঙ্গি' : 'Personal Philosophy'}
        className="personal-mission-band py-20 sm:py-28 border-y"
      >
        <div className="max-w-4xl mx-auto px-5 sm:px-8 text-center">
          <Reveal3D direction="up">
            <span className="text-[11px] font-mono uppercase tracking-[0.24em] text-[#E4583B] block mb-5">
              {isBn ? 'কাজের দর্শন · PERSONAL STATEMENT' : 'PERSONAL STATEMENT'}
            </span>
            <h2 className="font-display text-2xl sm:text-4xl lg:text-[46px] font-bold tracking-tight leading-[1.2] text-[#F4F0E8] text-balance">
              {isBn
                ? 'প্রতিটি ফ্রেম, গল্প ও ডিজাইনে—সৃজনশীলতা, নির্ভুলতা এবং ব্র্যান্ডের বিশ্বাসযোগ্যতার প্রতিফলন।'
                : isAr
                ? 'في كل إطار وقصة وتصميم—إبداع متقن، دقة عالية، وثقة راسخة للعلامة التجارية.'
                : 'Every frame, cut, and visual system—crafted for clarity, emotion, and lasting brand trust.'}
            </h2>
            <p className="mt-6 text-xs sm:text-sm text-[#9A958C] max-w-2xl mx-auto leading-relaxed">
              {isBn
                ? 'সিনিয়র ভিডিও এডিটর, নগর টেক আইটি · আস-সুন্নাহ স্কিল ডেভেলপমেন্ট ইনস্টিটিউট · ফাজিল (অনার্স), ঢাকা'
                : 'Senior Video Editor at Nugor Tech IT · As-Sunnah Skill Dev. Institute · Fazil (Honours), Dhaka'}
            </p>
          </Reveal3D>
        </div>
      </section>

      {/* =====================================================================
          2. CHRONOLOGICAL JOURNEY TIMELINE ("জীবনের পথচলা" — Inspired by home-journey)
          ===================================================================== */}
      <section
        id="personal-journey"
        aria-label={isBn ? 'জীবনের পথচলা' : 'Personal & Career Journey'}
        className="py-20 sm:py-28 bg-[#121419]/85 border-b border-white/[0.07]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12 sm:mb-16">
            <Reveal3D direction="left">
              <span className="text-[11px] font-mono uppercase tracking-[0.24em] text-[#E4583B] block mb-2">
                {isBn ? 'ধারাবাহিক অগ্রযাত্রা · JOURNEY' : 'CHRONOLOGICAL JOURNEY'}
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#F4F0E8] tracking-tight leading-[1.08]">
                {isBn ? 'জীবনের পথচলা' : isAr ? 'مسيرة النمو والتعلم' : 'The Journey So Far'}
              </h2>
            </Reveal3D>
            <Reveal3D direction="right" delay={60}>
              <p className="text-xs sm:text-sm text-[#9A958C] max-w-md leading-relaxed">
                {isBn
                  ? 'মাদরাসা শিক্ষা ও শৃঙ্খলাবদ্ধ অফিস অভিজ্ঞতা থেকে আধুনিক ভিডিও এডিটিং, ডিজাইন ও এজেন্সি প্রোডাকশনে উত্তরণ।'
                  : 'From disciplined academic foundations and office operations to creative agency production in Dhaka.'}
              </p>
            </Reveal3D>
          </div>

          {/* Clean 4-Column Horizontal Timeline with Crisp Hairline Spine */}
          <div className="relative">
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-[22px] left-0 right-0 h-px bg-white/[0.12] personal-timeline-line"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
              {journeyMilestones.map((item, idx) => {
                const isPresent = idx === journeyMilestones.length - 1;
                return (
                  <Reveal3D key={item.step} direction="up" delay={idx * 70}>
                    <div className="relative pt-1 lg:pt-0 h-full flex flex-col">
                      {/* Year & Node Header */}
                      <div className="flex items-center gap-3 mb-5">
                        <span
                          className={`relative z-10 w-11 h-11 rounded-full border flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                            isPresent
                              ? 'bg-[#E4583B] border-[#E4583B] text-white shadow-[0_0_24px_-4px_rgba(228,88,59,0.65)]'
                              : 'editorial-card-surface text-[#F4F0E8]'
                          }`}
                        >
                          {item.step}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-lg font-bold text-[#F4F0E8] leading-none tabular-nums">
                            {item.year}
                          </div>
                          <div className="text-[11px] text-[#E4583B] font-medium mt-1 truncate">
                            {item.tag}
                          </div>
                        </div>
                      </div>

                      {/* Clean Single-Level Card */}
                      <div className="flex-1 p-5 sm:p-6 rounded-2xl editorial-card-surface flex flex-col justify-between">
                        <div>
                          <h3 className="font-display text-base sm:text-[17px] font-bold text-[#F4F0E8] leading-snug mb-2.5">
                            {item.title}
                          </h3>
                          <p className="text-xs sm:text-[13px] text-[#9A958C] leading-relaxed">
                            {item.summary}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Reveal3D>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. INTERACTIVE TABBED BIOGRAPHY & CREDENTIALS ("পরিচিতি ও জীবনী" — home-biography)
          ===================================================================== */}
      {portfolio.homeSectionVisibility?.aboutPreview !== false && (
        <StudioSectionShell
          id="about-preview"
          sectionBgKey="about-preview"
          customLayerTarget="about-preview"
          className="py-20 sm:py-28 editorial-sand-band border-b"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
              <EditableElement
                id="aboutPreview.tag"
                label="About Tag"
                as="span"
                className="text-[11px] font-mono uppercase tracking-[0.24em] text-[#E4583B] block mb-2"
              >
                {isBn ? 'জীবনী ও পরিচিতি · BIOGRAPHY' : 'BIOGRAPHY & CREDENTIALS'}
              </EditableElement>
              <EditableElement
                id="aboutPreview.heading"
                label="About Headline"
                as="h2"
                className="font-display text-3xl sm:text-5xl font-bold text-[#F4F0E8] tracking-tight"
              >
                {isBn ? 'মোঃ জাবের হোসাইন' : 'Md. Jaber Hosain'}
              </EditableElement>
              <p className="text-xs sm:text-sm text-[#9A958C] mt-2.5">
                {isBn
                  ? 'ভিডিও এডিটর · গ্রাফিক ডিজাইনার · AI ওয়ার্কফ্লো · কম্পিউটার ও আইটি স্পেশালিস্ট'
                  : 'Senior Video Editor · Graphic Designer · AI Workflows · Computer & IT Operations'}
              </p>
            </div>

            {/* Clean Left-Rail Tabs + Spacious Right Reading Stage (Matching nurulislamsaddam.info) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-start">
              {/* Left Navigation Rail */}
              <div
                role="tablist"
                aria-label={isBn ? 'জীবনী বিভাগ' : 'Biography sections'}
                className="lg:col-span-4 lg:sticky lg:top-28 grid grid-cols-2 lg:grid-cols-1 gap-2 p-2.5 rounded-2xl editorial-card-surface"
              >
                {bioTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeBioTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveBioTab(tab.id)}
                      className={`personal-bio-tab w-full px-4 py-3.5 rounded-xl text-left rtl:text-right flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        active ? 'personal-bio-tab-active' : ''
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#E4583B]' : 'opacity-65'
                          }`}
                          strokeWidth={1.7}
                        />
                        <span className="text-xs sm:text-sm font-semibold truncate">
                          {tab.label}
                        </span>
                      </span>
                      <span className="hidden sm:inline font-mono text-[11px] opacity-55 shrink-0">
                        {tab.num}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Active Content Panel */}
              <div className="lg:col-span-8 rounded-[24px] editorial-card-surface p-6 sm:p-9 lg:p-10">
                {/* TAB 1: PROFILE OVERVIEW */}
                {activeBioTab === 'overview' && (
                  <div className="space-y-7">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 sm:gap-8 items-center">
                      <EditableElement
                        id="aboutPreview.portrait"
                        label="About Preview Portrait"
                        as="div"
                        className="sm:col-span-5"
                      >
                        <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-[#121419] border border-white/[0.08]">
                          <img
                            src={resolveAssetUrl(
                              normalizeDirectImageUrl(portfolio.about?.avatarUrl) ||
                                '/assets/jabir_profile.png'
                            )}
                            alt="Md. Jaber Hosain — Senior Video Editor & Creative Specialist"
                            loading="lazy"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      </EditableElement>

                      <div className="sm:col-span-7 space-y-4">
                        <blockquote className="pl-4 border-l-2 border-[#E4583B] font-editorial italic text-base sm:text-lg font-medium text-[#F4F0E8] leading-relaxed">
                          {isBn
                            ? '“ভালো ভিজ্যুয়াল শুধু সফটওয়্যার নয়—এটি সঠিক গল্প, আধুনিক AI গতি এবং সুশৃঙ্খল কাজের সম্মিলিত ফল।”'
                            : '“Compelling visuals are built on disciplined pacing, thoughtful design systems, and clean technical execution.”'}
                        </blockquote>

                        <EditableElement
                          id="aboutPreview.bio"
                          label="About Biography"
                          as="p"
                          className="text-xs sm:text-[14.5px] text-[#DDD1BE] leading-[1.75]"
                        >
                          {loc(portfolio.about?.bio)}
                        </EditableElement>

                        {/* Clean Unboxed Core Toolkit Line (Zero Pill Clutter) */}
                        <div className="pt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9A958C]">
                          {homeTools.map((tool, idx) => (
                            <React.Fragment key={`${tool}-${idx}`}>
                              <EditableElement
                                id={`homeTools.${idx}`}
                                label={`Tool: ${tool}`}
                                as="span"
                                className="font-semibold text-[#F4F0E8]"
                              >
                                {tool}
                              </EditableElement>
                              {idx < homeTools.length - 1 && (
                                <span aria-hidden="true" className="opacity-45">
                                  ·
                                </span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Clean Bottom Stats + Full Profile Action */}
                    <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                      {portfolio.showHomeStats !== false && visibleStats.length > 0 && (
                        <div className="grid grid-cols-3 gap-6 flex-1">
                          {visibleStats.map((stat, idx) => (
                            <div key={stat.id || idx}>
                              <EditableElement
                                id={`homeStat.${stat.id}.value`}
                                label={`Stat Value: ${stat.value}`}
                                as="div"
                                className="font-display text-2xl sm:text-3xl font-bold text-[#F4F0E8] tabular-nums leading-none"
                              >
                                {stat.value}
                              </EditableElement>
                              <EditableElement
                                id={`homeStat.${stat.id}.label`}
                                label={`Stat Label: ${loc(stat.label)}`}
                                as="div"
                                className="text-[11px] text-[#9A958C] mt-1.5 leading-snug"
                              >
                                {loc(stat.label)}
                              </EditableElement>
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => navigateTo('about')}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full glass-pill-cta text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>
                          {isBn ? 'সম্পূর্ণ প্রোফাইল ও সিভি' : 'Full Biography & CV'}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 2: WORK EXPERIENCE */}
                {activeBioTab === 'experience' && (
                  <div className="space-y-6">
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E4583B]">
                        {isBn ? 'পেশাগত অভিজ্ঞতা' : 'PROFESSIONAL EXPERIENCE'}
                      </span>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F0E8] mt-1">
                        {isBn ? 'বর্তমান দায়িত্ব ও পূর্ববর্তী অভিজ্ঞতা' : 'Current Role & Practical Track Record'}
                      </h3>
                    </div>

                    <div className="space-y-4">
                      {/* Nugor Tech IT */}
                      <div className="glow-card-nugor p-5 sm:p-6 rounded-2xl editorial-sand-band border relative overflow-hidden space-y-3.5">
                        <div
                          aria-hidden="true"
                          className="glow-ambient-halo pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br from-orange-500/25 via-sky-500/15 to-transparent blur-2xl"
                        />
                        <div className="relative flex flex-wrap items-center justify-between gap-3">
                          <NugorTechItLogo variant="card" />
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4583B]">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{isBn ? 'বর্তমান (রানিং)' : 'Present'}</span>
                          </span>
                        </div>
                        <div className="relative">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-lg font-bold text-[#F4F0E8]">
                              {isBn ? 'সিনিয়র ভিডিও এডিটর — নগর টেক আইটি' : 'Senior Video Editor — Nugor Tech IT'}
                            </h4>
                            <a
                              href="https://nugortechit.com/"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#E4583B] hover:opacity-80 shrink-0"
                              title="Visit nugortechit.com"
                            >
                              <ArrowUpRight className="w-4 h-4" />
                            </a>
                          </div>
                          <p className="text-xs sm:text-sm text-[#9A958C] mt-1.5 leading-relaxed">
                            {isBn
                              ? 'মোহাম্মদপুর, ঢাকা ভিত্তিক ডিজিটাল মার্কেটিং ও আইটি এজেন্সি Nugor Tech IT-তে ক্লায়েন্ট রিলস, বিজ্ঞাপন ভিডিও, মোশন গ্রাফিক্স ও ব্র্যান্ড ভিজ্যুয়াল এডিটিং পরিচালনা।'
                              : 'Leading creative video editing, short-form Reels, promotional edits, and brand visuals at Nugor Tech IT (Mohammadpur, Dhaka).'}
                          </p>
                        </div>
                      </div>

                      {/* Al-Manar Private Hostel */}
                      <div className="p-5 sm:p-6 rounded-2xl editorial-sand-band border space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-base sm:text-lg font-bold text-[#F4F0E8]">
                            {isBn
                              ? 'ডেটা এন্ট্রি, হিসাব ও অফিস ব্যবস্থাপনা — আল-মানার প্রাইভেট হোস্টেল'
                              : 'Data Entry, Accounts & Office Operations — Al-Manar Private Hostel'}
                          </h4>
                          <span className="inline-flex items-center gap-1 text-xs text-[#9A958C]">
                            <MapPin className="w-3.5 h-3.5 text-[#E4583B]" />
                            <span>{isBn ? 'টঙ্গী, গাজীপুর' : 'Tongi, Gazipur'}</span>
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#9A958C] leading-relaxed">
                          {isBn
                            ? 'আলিম অধ্যয়নকালে শিক্ষার্থী ডেটা এন্ট্রি, মাসিক হিসাব-নিকাশ, MS Excel/Google Sheets রিপোর্টিং ও দৈনন্দিন অফিস ফাইল ম্যানেজমেন্টের বাস্তব অভিজ্ঞতা।'
                            : 'Managed student records, Excel/Sheets accounting logs, daily office documentation, and organized administrative files alongside Alim studies.'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: EDUCATION & TRAINING */}
                {activeBioTab === 'education' && (
                  <div className="space-y-6">
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E4583B]">
                        {isBn ? 'শিক্ষা ও দক্ষতা উন্নয়ন' : 'ACADEMIC & SKILL FOUNDATIONS'}
                      </span>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F0E8] mt-1">
                        {isBn ? 'প্রাতিষ্ঠানিক শিক্ষা ও প্র্যাকটিক্যাল ট্রেনিং' : 'Institutions & Practical Training'}
                      </h3>
                    </div>

                    <div className="space-y-4">
                      {/* Ta'mirul Millat */}
                      <div className="glow-card-tamirul p-5 rounded-2xl editorial-sand-band border flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="shrink-0">
                          <TamirulMillatLogo variant="card" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-emerald-400 font-semibold">
                            {isBn ? 'আলিম ব্যাচ ২৫ · ফাজিল (অনার্স) রানিং' : 'Alim Batch 25 · Fazil (Hons) Running'}
                          </div>
                          <h4 className="text-base sm:text-lg font-bold text-[#F4F0E8] mt-0.5">
                            {isBn ? "তা'মীরুল মিল্লাত কামিল মাদরাসা" : "Ta'mirul Millat Kamil Madrasah"}
                          </h4>
                          <p className="text-xs sm:text-sm text-[#9A958C] mt-1 leading-relaxed">
                            {isBn
                              ? 'আলিম (ব্যাচ ২৫) সম্পন্ন এবং বর্তমানে ফাজিল (অনার্স)-এ অধ্যয়নরত।'
                              : 'Completed Alim (Batch 25) and currently pursuing Fazil (Honours).'}
                          </p>
                        </div>
                      </div>

                      {/* As-Sunnah Skill Dev. Institute */}
                      <div className="glow-card-assunnah p-5 rounded-2xl editorial-sand-band border flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="shrink-0">
                          <AsSunnahSkillInstituteLogo variant="card" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-emerald-400 font-semibold">
                            {isBn ? 'প্র্যাকটিক্যাল ট্রেনিং · সাতারকুল, ঢাকা' : 'Practical Training · Satarkul, Dhaka'}
                          </div>
                          <h4 className="text-base sm:text-lg font-bold text-[#F4F0E8] mt-0.5">
                            {isBn
                              ? 'আস-সুন্নাহ স্কিল ডেভেলপমেন্ট ইনস্টিটিউট'
                              : 'As-Sunnah Skill Development Institute'}
                          </h4>
                          <p className="text-xs sm:text-sm text-[#9A958C] mt-1 leading-relaxed">
                            {isBn
                              ? 'ভিডিও এডিটিং, গ্রাফিক ডিজাইন, মেটা মার্কেটিং ও AI টুলস-এর হাতে-কলমে প্রশিক্ষণ।'
                              : 'Hands-on training in Video Editing, Graphic Design, Meta Marketing & AI Tools.'}
                          </p>
                        </div>
                      </div>

                      {/* As-Sunnah Foundation */}
                      <div className="p-5 rounded-2xl editorial-sand-band border flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="shrink-0">
                          <AsSunnahFoundationLogo variant="card" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-[#9A958C] font-semibold">
                            {isBn ? 'আফতাবনগর, ঢাকা' : 'Aftabnagar, Dhaka'}
                          </div>
                          <h4 className="text-base sm:text-lg font-bold text-[#F4F0E8] mt-0.5">
                            {isBn ? 'আস-সুন্নাহ ফাউন্ডেশন' : 'As-Sunnah Foundation'}
                          </h4>
                          <p className="text-xs sm:text-sm text-[#9A958C] mt-1 leading-relaxed">
                            {isBn
                              ? 'দক্ষতা উন্নয়ন ও নৈতিক কমিউনিটি উদ্যোগের মূল ফাউন্ডেশন।'
                              : 'Umbrella foundation dedicated to ethical youth empowerment and practical skill development.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: CORE PRIORITIES (Inspired by home-priorities) */}
                {activeBioTab === 'priorities' && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E4583B]">
                          {isBn ? 'অগ্রাধিকার ও বিশেষত্ব' : 'CORE PRIORITIES'}
                        </span>
                        <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F0E8] mt-1">
                          {isBn ? 'যে ৪টি ক্ষেত্রে আমার মূল ফোকাস' : 'Four Disciplines I Focus On'}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('skills')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4583B] hover:underline cursor-pointer self-start sm:self-auto"
                      >
                        <span>{isBn ? 'বিস্তারিত স্কিল ও এআই রোডম্যাপ' : 'Full Skills & AI Lab'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {corePriorities.map((pillar) => {
                        const PIcon = pillar.icon;
                        return (
                          <div
                            key={pillar.num}
                            className="p-5 rounded-2xl editorial-sand-band border space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <PIcon className="w-4 h-4 text-[#E4583B]" strokeWidth={1.7} />
                              <span className="font-mono text-[11px] text-[#9A958C]">
                                {pillar.num}
                              </span>
                            </div>
                            <h4 className="font-display text-base font-bold text-[#F4F0E8]">
                              {pillar.title}
                            </h4>
                            <p className="text-xs text-[#9A958C] leading-relaxed">
                              {pillar.desc}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </StudioSectionShell>
      )}
    </div>
  );
};
