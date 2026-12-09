import React, { useEffect } from 'react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useNavigation, PageId } from '../../context/NavigationContext';
import { Language } from '../../types/portfolio';

interface SeoManagerProps {
  isAdminRoute: boolean;
}

interface PageSeoCopy {
  title: Record<Language, string>;
  description: Record<Language, string>;
}

const PAGE_SEO: Record<PageId, PageSeoCopy> = {
  home: {
    title: {
      en: 'Md. Jaber Hosain – Graphic Designer & Video Editor, Dhaka',
      bn: 'মো. জাবির হোসেন – গ্রাফিক ডিজাইনার ও ভিডিও এডিটর, ঢাকা',
      ar: 'محمد جابر حسين – مصمم جرافيك ومحرر فيديو، بنغلاديش'
    },
    description: {
      en: 'Portfolio of Md. Jaber Hosain (Jabir Hossen) — Graphic Designer, Video Editor & Facebook Marketing specialist in Dhaka, Bangladesh. View work & hire today.',
      bn: 'মো. জাবির হোসেন (জাবের হোসেন)-এর পোর্টফোলিও — ঢাকা, বাংলাদেশে গ্রাফিক ডিজাইন, ভিডিও এডিটিং, মোশন গ্রাফিক্স ও ফেসবুক মার্কেটিং সেবা। কাজ দেখুন ও যোগাযোগ করুন।',
      ar: 'معرض أعمال محمد جابر حسين — مصمم جرافيك ومحرر فيديو أول ومختص تسويق فيسبوك وميتا في دكا، بنغلاديش. تصفح الأعمال وتواصل لبدء مشروعك.'
    }
  },
  about: {
    title: {
      en: 'About Md. Jaber Hosain – Graphic Designer, Dhaka, BD',
      bn: 'পরিচিতি ও সিভি – মো. জাবির হোসেন | গ্রাফিক ডিজাইনার, ঢাকা',
      ar: 'نبذة عن محمد جابر حسين – مصمم جرافيك ومحرر فيديو'
    },
    description: {
      en: 'Learn about Md. Jaber Hosain (Jabir Hossen): Senior Video Editor at Nugor Tech IT, Graphic Designer & Meta Marketer in Dhaka, Bangladesh with CV & training.',
      bn: 'মো. জাবির হোসেন (জাবের হোসেন)-এর পরিচিতি, শিক্ষা ও সিভি — নগর টেক আইটির সিনিয়র ভিডিও এডিটর, আস-সুন্নাহ স্কিল ডেভেলপমেন্ট ইনস্টিটিউট ও তা’মীরুল মিল্লাত।',
      ar: 'تعرف على المسيرة المهنية والتعليمية لمحمد جابر حسين: محرر فيديو أول في Nugor Tech IT ومصمم جرافيك ومسوق رقمي في دكا، بنغلاديش.'
    }
  },
  videos: {
    title: {
      en: 'Md. Jaber Hosain – Video Editing & Reels, Bangladesh',
      bn: 'মো. জাবির হোসেন – ভিডিও এডিটিং ও রিলস পোর্টফোলিও, ঢাকা',
      ar: 'محمد جابر حسين – أعمال مونتاج الفيديو والريلز'
    },
    description: {
      en: 'Watch high-retention 9:16 Reels, YouTube video edits, motion graphics & brand promos crafted in Premiere Pro and After Effects by Md. Jaber Hosain in Dhaka.',
      bn: 'Premiere Pro ও After Effects-এ তৈরি হাই-রিটেনশন ৯:১৬ রিলস, ইউটিউব ভিডিও এডিটিং, মোশন গ্রাফিক্স ও ব্র্যান্ড বিজ্ঞাপন দেখুন — মো. জাবির হোসেন, ঢাকা।',
      ar: 'شاهد أعمال مونتاج الفيديو والريلز والموشن جرافيك باستخدام Premiere Pro و After Effects من تنفيذ محمد جابر حسين في بنغلاديش.'
    }
  },
  design: {
    title: {
      en: 'Md. Jaber Hosain – Graphic & Poster Design, Bangladesh',
      bn: 'মো. জাবির হোসেন – গ্রাফিক ও পোস্টার ডিজাইন, বাংলাদেশ',
      ar: 'محمد جابر حسين – معرض التصميم الجرافيكي والبوسترات'
    },
    description: {
      en: 'Explore Graphic Design, brand identity, posters, YouTube thumbnails & Facebook ad visuals created in Photoshop and Illustrator by Md. Jaber Hosain, Dhaka.',
      bn: 'Photoshop ও Illustrator-এ তৈরি ব্র্যান্ড আইডেন্টিটি, পোস্টার, ইউটিউব থাম্বনেইল ও ফেসবুক মার্কেটিং ভিজ্যুয়াল ডিজাইন সংগ্রহ দেখুন — মো. জাবির হোসেন।',
      ar: 'تصفح تصاميم البوسترات والهويات البصرية والصور المصغرة وإعلانات فيسبوك المصممة عبر Photoshop و Illustrator بواسطة محمد جابر حسين.'
    }
  },
  skills: {
    title: {
      en: 'Md. Jaber Hosain – Design, Video & Facebook Marketing',
      bn: 'মো. জাবির হোসেন – ডিজাইন, ভিডিও ও ফেসবুক মার্কেটিং সেবা',
      ar: 'محمد جابر حسين – خدمات التصميم والمونتاج والتسويق'
    },
    description: {
      en: 'Graphic Design, Video Editing, Motion Graphics, Facebook & Meta Marketing, AI workflows, and IT operations services by Md. Jaber Hosain in Dhaka, Bangladesh.',
      bn: 'ঢাকা, বাংলাদেশে মো. জাবির হোসেনের গ্রাফিক ডিজাইন, ভিডিও এডিটিং, ফেসবুক ও মেটা মার্কেটিং, এআই ওয়ার্কফ্লো এবং আইটি ও অফিস অপারেশন দক্ষতা ও সেবা।',
      ar: 'خدمات التصميم الجرافيكي ومونتاج الفيديو وتسويق فيسبوك وميتا وسير عمل الذكاء الاصطناعي والعمليات التقنية من محمد جابر حسين في بنغلاديش.'
    }
  },
  games: {
    title: {
      en: 'Md. Jaber Hosain – Video & Design Quiz Zone, Dhaka',
      bn: 'মো. জাবির হোসেন – ভিডিও এডিটিং ও ডিজাইন কুইজ জোন',
      ar: 'محمد جابر حسين – تحدي المونتاج والتصميم الجرافيكي'
    },
    description: {
      en: 'Test your video editing, color grading, sound design, and graphic design instincts in Md. Jaber Hosain’s interactive creative MCQ quiz arena in Bangladesh.',
      bn: 'মো. জাবির হোসেনের ইন্টারেক্টিভ ক্রিয়েটিভ গেম জোনে ভিডিও এডিটিং, কালার গ্রেডিং, সাউন্ড ডিজাইন ও গ্রাফিক ডিজাইনের কুইজ খেলে নিজের দক্ষতা যাচাই করুন।',
      ar: 'اختبر مهاراتك في مونتاج الفيديو وتصحيح الألوان والتصميم الجرافيكي عبر لعبة الأسئلة التفاعلية في معرض أعمال محمد جابر حسين.'
    }
  },
  contact: {
    title: {
      en: 'Contact Md. Jaber Hosain – Hire Designer & Editor, BD',
      bn: 'যোগাযোগ করুন – মো. জাবির হোসেন | ডিজাইনার ও এডিটর, ঢাকা',
      ar: 'تواصل مع محمد جابر حسين – مصمم جرافيك ومحرر فيديو'
    },
    description: {
      en: 'Hire Md. Jaber Hosain (Jabir Hossen) in Dhaka, Bangladesh for Graphic Design, Video Editing & Facebook Marketing. Connect via Email, WhatsApp or Behance.',
      bn: 'গ্রাফিক ডিজাইন, ভিডিও এডিটিং ও ফেসবুক মার্কেটিং প্রজেক্টের জন্য মো. জাবির হোসেন (জাবের হোসেন)-এর সাথে ইমেইল, হোয়াটসঅ্যাপ বা টেলিগ্রামে যোগাযোগ করুন।',
      ar: 'تواصل مع محمد جابر حسين في بنغلاديش لمشاريع التصميم الجرافيكي ومونتاج الفيديو وتسويق فيسبوك عبر البريد الإلكتروني أو واتساب أو بيهانس.'
    }
  }
};

const PAGE_BREADCRUMB_LABELS: Record<PageId, Record<Language, string>> = {
  home: { en: 'Home', bn: 'হোম', ar: 'الرئيسية' },
  about: { en: 'About', bn: 'পরিচিতি', ar: 'نبذة عني' },
  videos: { en: 'Videos', bn: 'ভিডিও', ar: 'الفيديوهات' },
  design: { en: 'Design', bn: 'ডিজাইন', ar: 'التصميم' },
  skills: { en: 'Skills', bn: 'দক্ষতা', ar: 'المهارات' },
  games: { en: 'Games', bn: 'গেম জোন', ar: 'الألعاب' },
  contact: { en: 'Contact', bn: 'যোগাযোগ', ar: 'تواصل' }
};

const PERSON_ALTERNATE_NAMES = [
  'Md. Jabir Hossen',
  'Jabir Hossen',
  'Jaber Hossen',
  'Jabir Hossain',
  'Jaber Hossain',
  'Md Jabir Hossen',
  'MD. Jaber Hosain',
  'Jaber Hosain',
  'Md. Jaber Hossain',
  'জাবির হোসেন',
  'মো. জাবির হোসেন',
  'জাবের হোসেন',
  'মোঃ জাবের হোসাইন',
  'জাবের হোসাইন',
  'محمد جابر حسين'
];

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertHreflang(hreflang: string, href: string) {
  let link = document.querySelector<HTMLLinkElement>(
    `link[rel="alternate"][hreflang="${hreflang}"]`
  );
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', hreflang);
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Dynamic SEO Manager (100% invisible):
 * Synchronizes document title, meta description, OpenGraph/Twitter tags, canonical URL,
 * hreflang alternate tags, robots directives (noindex on /admin), BreadcrumbList,
 * and live Firestore Video/Project JSON-LD structured data.
 */
export const SeoManager: React.FC<SeoManagerProps> = ({ isAdminRoute }) => {
  const { portfolio, language, loc } = usePortfolio();
  const { currentPage } = useNavigation();

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const origin = window.location.origin;
    const pathname = window.location.pathname || '/';
    const baseUrl = `${origin}${pathname}`.replace(/\/index\.html$/i, '/');

    if (isAdminRoute) {
      document.title = 'Studio Admin Console – Md. Jaber Hosain';
      upsertMeta('name', 'robots', 'noindex, nofollow');
      upsertMeta('name', 'googlebot', 'noindex, nofollow');
      return;
    }

    const pageSeo = PAGE_SEO[currentPage] || PAGE_SEO.home;
    const title = pageSeo.title[language] || pageSeo.title.en;
    const description = pageSeo.description[language] || pageSeo.description.en;
    const ogLocale = language === 'bn' ? 'bn_BD' : language === 'ar' ? 'ar_AR' : 'en_US';
    const canonicalUrl =
      currentPage === 'home' ? baseUrl : `${baseUrl.replace(/\/$/, '')}/#/${currentPage}`;

    document.documentElement.lang = language;
    document.title = title;
    upsertMeta('name', 'robots', 'index, follow, max-image-preview:large');
    upsertMeta('name', 'googlebot', 'index, follow, max-image-preview:large');
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:locale', ogLocale);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertCanonical(canonicalUrl);

    // Sync hreflang alternates for all 3 site languages + x-default without altering URLs
    upsertHreflang('en', canonicalUrl);
    upsertHreflang('bn', canonicalUrl);
    upsertHreflang('ar', canonicalUrl);
    upsertHreflang('x-default', canonicalUrl);

    // Sync dynamic live Firestore creative works & verified social links into JSON-LD
    const visibleVideos = (portfolio.videos || [])
      .filter((v: any) => v.visible !== false && !v.hidden && v.videoUrl)
      .slice(0, 12);
    const visibleProjects = (portfolio.projects || [])
      .filter((p: any) => p.visible !== false && !p.hidden)
      .slice(0, 10);

    const dynamicSameAs = Array.from(
      new Set(
        [
          'https://www.behance.net/jaberhosain',
          'https://www.linkedin.com/in/jaberhosainbd',
          'https://www.facebook.com/sbmcjaberbd/',
          'https://t.me/jaberhosain',
          'https://t.me/sbmc3925',
          portfolio.contact?.behanceUrl,
          portfolio.contact?.youtubeUrl,
          portfolio.contact?.telegramUrl,
          portfolio.contact?.facebookUrl,
          ...(portfolio.socialLinks || []).filter((s) => s.enabled).map((s) => s.url),
          ...(portfolio.channelLinks || []).map((c) => c.url)
        ].filter((u): u is string => typeof u === 'string' && /^https?:\/\//i.test(u))
      )
    );

    const itemListElements = [
      ...visibleVideos.map((v, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'VideoObject',
          name: loc(v.title) || 'Video Editing Showcase by Md. Jaber Hosain',
          description:
            loc(v.description) ||
            'High-retention video editing and motion graphics project by Md. Jaber Hosain.',
          thumbnailUrl: v.customThumbnailUrl || v.thumbnailUrl || `${origin}/assets/jaber_hero.png`,
          contentUrl: v.videoUrl,
          uploadDate: '2026-01-01',
          creator: {
            '@type': 'Person',
            name: 'Md. Jaber Hosain'
          }
        }
      })),
      ...visibleProjects.map((p, idx) => ({
        '@type': 'ListItem',
        position: visibleVideos.length + idx + 1,
        item: {
          '@type': 'CreativeWork',
          name: loc(p.title) || 'Graphic Design Project by Md. Jaber Hosain',
          description:
            loc(p.description) ||
            'Brand poster and visual design showcase by Md. Jaber Hosain.',
          image: p.coverImage || `${origin}/assets/jaber_hero.png`,
          url: p.behanceUrl || canonicalUrl,
          creator: {
            '@type': 'Person',
            name: 'Md. Jaber Hosain'
          }
        }
      }))
    ];

    const breadcrumbItems: Array<Record<string, any>> = [
      {
        '@type': 'ListItem',
        position: 1,
        name: PAGE_BREADCRUMB_LABELS.home[language] || 'Home',
        item: baseUrl
      }
    ];
    if (currentPage !== 'home') {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 2,
        name: PAGE_BREADCRUMB_LABELS[currentPage]?.[language] || currentPage,
        item: canonicalUrl
      });
    }

    const dynamicGraph = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url: canonicalUrl,
          inLanguage: language === 'bn' ? 'bn-BD' : language === 'ar' ? 'ar' : 'en-US',
          about: {
            '@type': 'Person',
            name: 'Md. Jaber Hosain',
            alternateName: PERSON_ALTERNATE_NAMES,
            sameAs: dynamicSameAs
          },
          mainEntity: {
            '@type': 'ItemList',
            name: 'Featured Video Editing & Graphic Design Portfolio by Md. Jaber Hosain',
            numberOfItems: itemListElements.length,
            itemListElement: itemListElements
          }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems
        }
      ]
    };

    let scriptEl = document.getElementById('dynamic-portfolio-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'dynamic-portfolio-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(dynamicGraph);
  }, [currentPage, isAdminRoute, language, portfolio.videos, portfolio.projects, portfolio.contact, portfolio.socialLinks, portfolio.channelLinks, loc]);

  return null;
};
