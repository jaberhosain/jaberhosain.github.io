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
      en: 'Md. Jaber Hosain – Senior Video Editor & Graphic Designer',
      bn: 'মোঃ জাবের হোসাইন – সিনিয়র ভিডিও এডিটর ও গ্রাফিক ডিজাইনার',
      ar: 'محمد جابر حسين – محرر فيديو أول ومصمم جرافيك'
    },
    description: {
      en: 'Official portfolio of Md. Jaber Hosain — Senior Video Editor at Nugor Tech IT, Graphic Designer, Motion Artist & AI Workflow Specialist in Dhaka, Bangladesh.',
      bn: 'মোঃ জাবের হোসাইনের অফিশিয়াল পোর্টফোলিও — সিনিয়র ভিডিও এডিটর (নগর টেক আইটি), গ্রাফিক ডিজাইনার, মোশন গ্রাফিক্স, AI ওয়ার্কফ্লো ও আইটি স্পেশালিস্ট, ঢাকা।',
      ar: 'المعرض الرسمي لمحمد جابر حسين — محرر فيديو أول في Nugor Tech IT ومصمم جرافيك ومختص سير عمل الذكاء الاصطناعي في دكا، بنغلاديش.'
    }
  },
  about: {
    title: {
      en: 'About & CV – Md. Jaber Hosain | Nugor Tech IT, Dhaka',
      bn: 'পরিচিতি, শিক্ষা ও সিভি – মোঃ জাবের হোসাইন | নগর টেক আইটি',
      ar: 'نبذة عني والسيرة الذاتية – محمد جابر حسين'
    },
    description: {
      en: 'Learn about Md. Jaber Hosain: Senior Video Editor at Nugor Tech IT, Alim Batch 25 & Fazil (Hons) at Ta’mirul Millat, trained at As-Sunnah Skill Dev. Institute.',
      bn: 'মোঃ জাবের হোসাইনের পরিচিতি, সিভি ও শিক্ষাগত যোগ্যতা — নগর টেক আইটি, আস-সুন্নাহ স্কিল ডেভেলপমেন্ট ইনস্টিটিউট ও তা’মীরুল মিল্লাত কামিল মাদরাসা।',
      ar: 'تعرف على المسيرة المهنية والتعليمية لمحمد جابر حسين: محرر فيديو أول، مصمم جرافيك، وخبرة في إدارة البيانات وتقنية المعلومات.'
    }
  },
  videos: {
    title: {
      en: 'Video Editing & Reels Showreel – Md. Jaber Hosain',
      bn: 'ভিডিও এডিটিং ও রিলস শোকেস – মোঃ জাবের হোসাইন',
      ar: 'أعمال مونتاج الفيديو والريلز – محمد جابر حسين'
    },
    description: {
      en: 'Watch high-retention 9:16 Reels, YouTube edits, motion graphics, and brand commercials crafted in Adobe Premiere Pro and After Effects by Md. Jaber Hosain.',
      bn: 'Premiere Pro ও After Effects-এ তৈরি হাই-রিটেনশন ৯:১৬ রিলস, ইউটিউব ভিডিও এডিটিং, মোশন গ্রাফিক্স ও ব্র্যান্ড বিজ্ঞাপনের সেরা কাজ দেখুন।',
      ar: 'شاهد أبرز أعمال مونتاج الفيديو والريلز والموشن جرافيك باستخدام Premiere Pro و After Effects.'
    }
  },
  design: {
    title: {
      en: 'Graphic Design & Poster Portfolio – Md. Jaber Hosain',
      bn: 'গ্রাফিক ডিজাইন ও পোস্টার গ্যালারি – মোঃ জাবের হোসাইন',
      ar: 'معرض التصميم الجرافيكي والبوسترات – محمد جابر حسين'
    },
    description: {
      en: 'Explore brand posters, Meta Ads creatives, YouTube thumbnails, and social media visual designs crafted in Photoshop and Illustrator by Md. Jaber Hosain.',
      bn: 'Photoshop ও Illustrator-এ তৈরি ব্র্যান্ড পোস্টার, সোশ্যাল মিডিয়া ক্যাম্পেইন ডিজাইন, থাম্বনেইল এবং প্রফেশনাল গ্রাফিক ডিজাইন সংগ্রহ দেখুন।',
      ar: 'تصفح تصاميم البوسترات والهويات البصرية وإعلانات السوشيال ميديا المصممة باحترافية.'
    }
  },
  skills: {
    title: {
      en: 'Skills, AI Workflows & IT Services – Md. Jaber Hosain',
      bn: 'দক্ষতা, এআই ওয়ার্কফ্লো ও আইটি সেবা – মোঃ জাবের হোসাইন',
      ar: 'المهارات وسير عمل الذكاء الاصطناعي – محمد جابر حسين'
    },
    description: {
      en: 'Video Editing, Graphic Design, Meta Marketing, AI Workflow Automation, and Computer & IT Operations services by Md. Jaber Hosain in Dhaka, Bangladesh.',
      bn: 'ভিডিও এডিটিং, গ্রাফিক ডিজাইন, মেটা মার্কেটিং, AI অটোমেশন ও কম্পিউটার অপারেটর/আইটি সাপোর্ট দক্ষতা এবং ওয়ার্কফ্লো বিস্তারিত জানুন।',
      ar: 'خدمات مونتاج الفيديو، التصميم الجرافيكي، التسويق الرقمي، أتمتة الذكاء الاصطناعي وتشغيل الأنظمة التقنية.'
    }
  },
  games: {
    title: {
      en: 'Video Editing & Design Quiz Arena – Md. Jaber Hosain',
      bn: 'ভিডিও এডিটিং ও ডিজাইন কুইজ জোন – মোঃ জাবের হোসাইন',
      ar: 'تحدي المونتاج والتصميم التفاعلي – محمد جابر حسين'
    },
    description: {
      en: 'Test your video editing, color grading, sound design, and graphic design instincts in Md. Jaber Hosain’s interactive creative quiz arena.',
      bn: 'ভিডিও এডিটিং, কালার গ্রেডিং, সাউন্ড ডিজাইন ও গ্রাফিক ডিজাইনের ওপর ইন্টারেক্টিভ কুইজ খেলে নিজের দক্ষতা যাচাই করুন।',
      ar: 'اختبر مهاراتك في المونتاج وتصحيح الألوان والتصميم الجرافيكي عبر لعبة الأسئلة التفاعلية.'
    }
  },
  contact: {
    title: {
      en: 'Hire or Contact Md. Jaber Hosain – Video & Design Studio',
      bn: 'যোগাযোগ ও প্রজেক্ট আলোচনা – মোঃ জাবের হোসাইন',
      ar: 'تواصل للعمل معاً – محمد جابر حسين'
    },
    description: {
      en: 'Hire Md. Jaber Hosain for Video Editing, Reels, Motion Graphics, Graphic Design, or Creative IT Operations. Connect via Email, WhatsApp, Behance, or LinkedIn.',
      bn: 'ভিডিও এডিটিং, রিলস, গ্রাফিক ডিজাইন বা আইটি প্রজেক্টের জন্য মোঃ জাবের হোসাইনের সাথে সরাসরি ইমেইল, হোয়াটসঅ্যাপ বা বিহ্যান্সে যোগাযোগ করুন।',
      ar: 'تواصل مباشرة مع محمد جابر حسين لمشاريع المونتاج والتصميم الجرافيكي عبر البريد الإلكتروني أو واتساب.'
    }
  }
};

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

/**
 * Dynamic SEO Manager:
 * Synchronizes document title, meta description, OpenGraph/Twitter tags, canonical URL,
 * robots directives (noindex on /admin), and live Firestore Video/Project JSON-LD structured data.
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

    document.title = title;
    upsertMeta(
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertMeta(
      'name',
      'googlebot',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:locale', ogLocale);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertCanonical(canonicalUrl);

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

    const dynamicGraph = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: language === 'bn' ? 'bn-BD' : language === 'ar' ? 'ar' : 'en-US',
      about: {
        '@type': 'Person',
        name: 'Md. Jaber Hosain',
        alternateName: ['মোঃ জাবের হোসাইন', 'Jaber Hosain'],
        sameAs: dynamicSameAs
      },
      mainEntity: {
        '@type': 'ItemList',
        name: 'Featured Video Editing & Graphic Design Portfolio by Md. Jaber Hosain',
        numberOfItems: itemListElements.length,
        itemListElement: itemListElements
      }
    };

    let scriptEl = document.getElementById('dynamic-portfolio-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'dynamic-portfolio-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(dynamicGraph);
  }, [currentPage, isAdminRoute, language, portfolio.videos, portfolio.projects, portfolio.contact, portfolio.channelLinks, loc]);

  return null;
};
