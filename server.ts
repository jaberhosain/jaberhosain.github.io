import express from 'express';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { JABER_CV_SYSTEM_DOCUMENT } from './src/data/jaberCvData';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.resolve(process.cwd(), 'public')));

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// In-memory cache for Open Graph & Behance metadata
const ogCache = new Map<string, { ogImage?: string; ogTitle?: string; cachedAt: number }>();
const behanceCache = new Map<string, {
  success: boolean;
  title?: string;
  description?: string;
  coverImage?: string;
  images: string[];
  source: string;
  cachedAt: number;
}>();

const RESOLUTION_RANK: Record<string, number> = {
  max_3840: 6,
  source: 6,
  orig: 6,
  max_1920: 5,
  '1400_opt_1': 5,
  '1400': 5,
  max_1200: 4,
  fs: 3,
  disp: 2,
  hd: 2,
};

function decodeHtmlAndEscapes(input: string): string {
  return input
    .replace(/\\u002F/gi, '/')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function scoreBehanceVariant(url: string): number {
  const lower = url.toLowerCase();
  for (const [key, weight] of Object.entries(RESOLUTION_RANK)) {
    if (lower.includes(`/${key}/`)) return weight;
  }
  if (lower.includes('/project_modules/')) return 1;
  return 0;
}

function extractBehancePostersFromText(rawText: string): string[] {
  const decoded = decodeHtmlAndEscapes(rawText);
  const regex = /https?:\/\/mir-s3-cdn-cf\.behance\.net\/(?:project_modules|projects)\/[^\s"'<>\\)]+?\.(?:jpe?g|png|webp|gif)(?:\?[^\s"'<>\\)]*)?/gi;
  const matches = decoded.match(regex) || [];

  // Group by filename (asset hash) so we pick the highest-res version of each unique poster in original order
  const bestByAsset = new Map<string, { url: string; score: number }>();
  const orderedKeys: string[] = [];

  for (const rawCandidate of matches) {
    const clean = rawCandidate.replace(/[),.;]+$/, '');
    const lower = clean.toLowerCase();
    // Skip thumbnails too tiny, avatars, badges, icons
    if (
      lower.includes('/user/') ||
      lower.includes('/avatars/') ||
      lower.includes('max_384') ||
      lower.includes('/280/') ||
      lower.includes('/202/') ||
      lower.includes('/115/') ||
      lower.includes('behance.net/assets') ||
      lower.includes('captcha')
    ) {
      continue;
    }

    const fileMatch = clean.match(/\/([a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|gif))(?:\?|$)/i);
    const assetKey = (fileMatch?.[1] || clean).toLowerCase();
    const score = scoreBehanceVariant(clean);

    const existing = bestByAsset.get(assetKey);
    if (!existing) {
      orderedKeys.push(assetKey);
      bestByAsset.set(assetKey, { url: clean, score });
    } else if (score > existing.score) {
      bestByAsset.set(assetKey, { url: clean, score });
    }
  }

  return orderedKeys.map((k) => bestByAsset.get(k)!.url);
}

function extractMetaContent(html: string, attrName: string, attrValue: string): string | undefined {
  const re1 = new RegExp(`<meta[^>]*${attrName}=["']${attrValue}["'][^>]*content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]*content=["']([^"']+)["'][^>]*${attrName}=["']${attrValue}["']`, 'i');
  const match = html.match(re1) || html.match(re2);
  return match?.[1] ? decodeHtmlAndEscapes(match[1]).trim() : undefined;
}

async function resolveBehanceProject(targetUrl: string): Promise<{
  success: boolean;
  title?: string;
  description?: string;
  coverImage?: string;
  images: string[];
  source: string;
  message?: string;
}> {
  const cached = behanceCache.get(targetUrl);
  if (cached && Date.now() - cached.cachedAt < 3600000) {
    return cached;
  }

  let title = '';
  let description = '';
  let coverImage = '';
  let images: string[] = [];
  let source = 'direct';

  // 1. Direct fetch with browser headers
  try {
    const directRes = await fetch(targetUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.behance.net/',
      },
    });
    const html = await directRes.text();
    const isChallenge = html.length < 3000 && /captcha|cloudflare|verify you are human|access denied/i.test(html);

    if (!isChallenge && html.length > 500) {
      title = (
        extractMetaContent(html, 'property', 'og:title') ||
        html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ||
        ''
      )
        .replace(/\s+on\s+Behance\s*$/i, '')
        .replace(/\s*::\s*Behance\s*$/i, '')
        .trim();
      description = extractMetaContent(html, 'property', 'og:description') || extractMetaContent(html, 'name', 'description') || '';
      const ogImg = extractMetaContent(html, 'property', 'og:image') || extractMetaContent(html, 'name', 'twitter:image');
      if (ogImg && !ogImg.includes('behance.net/assets')) {
        coverImage = ogImg;
      }
      images = extractBehancePostersFromText(html);
      if (images.length > 0 && !coverImage) {
        coverImage = images[0];
      }
    }
  } catch {
    // Continue to fallbacks
  }

  // 2. Fallback via Behance oEmbed (often bypasses gallery HTML scraping restrictions for title + cover)
  if (images.length === 0 || !title || !coverImage) {
    try {
      const oembedRes = await fetch(`https://www.behance.net/services/oembed?url=${encodeURIComponent(targetUrl)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PortfolioExtractor/1.0)' },
        signal: AbortSignal.timeout(6000),
      });
      if (oembedRes.ok) {
        const oe = await oembedRes.json();
        if (!title && oe.title) title = String(oe.title).trim();
        if (!coverImage && oe.thumbnail_url && !String(oe.thumbnail_url).includes('behance.net/assets')) {
          coverImage = String(oe.thumbnail_url);
          if (!images.includes(coverImage)) images.unshift(coverImage);
          source = source === 'direct' ? 'oembed' : `${source}+oembed`;
        }
      }
    } catch {
      // Continue to Jina mirror
    }
  }

  // 3. Fallback via r.jina.ai readable extractor (extracts full Behance project markdown + all mir-s3-cdn-cf poster images)
  if (images.length <= 1) {
    try {
      const jinaUrl = `https://r.jina.ai/${targetUrl}`;
      const jinaRes = await fetch(jinaUrl, {
        signal: AbortSignal.timeout(10000),
        headers: {
          'Accept': 'text/plain, text/markdown;q=0.9',
          'User-Agent': 'Mozilla/5.0 (compatible; PortfolioExtractor/1.0)',
        },
      });
      if (jinaRes.ok) {
        const md = await jinaRes.text();
        const extractedFromJina = extractBehancePostersFromText(md);
        if (extractedFromJina.length > images.length) {
          images = extractedFromJina;
          source = 'jina';
        } else if (extractedFromJina.length > 0) {
          const merged = [...images];
          for (const u of extractedFromJina) {
            if (!merged.includes(u)) merged.push(u);
          }
          images = merged;
        }
        if (!title) {
          const titleLine = md.match(/^Title:\s*(.+)$/m)?.[1];
          if (titleLine) {
            title = titleLine.replace(/\s*::\s*Behance\s*$/i, '').replace(/\s+on\s+Behance\s*$/i, '').trim();
          }
        }
        if (!coverImage && images.length > 0) {
          coverImage = images[0];
        }
      }
    } catch {
      // Graceful fallback below
    }
  }

  // Deduplicate coverImage + images cleanly
  const uniqueImages: string[] = [];
  const seen = new Set<string>();
  for (const img of images) {
    if (img && !seen.has(img)) {
      seen.add(img);
      uniqueImages.push(img);
    }
  }
  if (!coverImage && uniqueImages.length > 0) {
    coverImage = uniqueImages[0];
  } else if (coverImage && uniqueImages.length === 0) {
    uniqueImages.push(coverImage);
  }

  const success = uniqueImages.length > 0;
  const result = {
    success,
    title: title || undefined,
    description: description || undefined,
    coverImage: coverImage || undefined,
    images: uniqueImages,
    source,
    cachedAt: Date.now(),
    message: success
      ? `Extracted ${uniqueImages.length} poster(s) from Behance.`
      : 'Behance temporarily shielded automated access on this project URL. You can still paste direct poster image URLs, paste page HTML source (Ctrl+U), or upload poster files.',
  };

  if (success) {
    behanceCache.set(targetUrl, result);
  }
  return result;
}

// Multi-poster Behance Project Extractor endpoint
app.get('/api/extract-behance', async (req, res) => {
  const targetUrl = req.query.url as string;
  if (!targetUrl || typeof targetUrl !== 'string') {
    return res.status(400).json({ success: false, error: 'URL query parameter is required', images: [] });
  }

  try {
    const parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ success: false, error: 'Invalid URL protocol', images: [] });
    }
    const result = await resolveBehanceProject(targetUrl);
    return res.json(result);
  } catch (err: any) {
    console.error('Behance extract error:', err);
    return res.status(500).json({
      success: false,
      images: [],
      error: err?.message || 'Failed to extract Behance project posters',
    });
  }
});

// API route to securely fetch Open Graph metadata from links (including Facebook & Behance)
app.get('/api/fetch-og', async (req, res) => {
  const targetUrl = req.query.url as string;

  if (!targetUrl || typeof targetUrl !== 'string') {
    return res.status(400).json({ error: 'URL query parameter is required' });
  }

  try {
    const parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ error: 'Invalid URL protocol' });
    }

    // Check cache (valid for 1 hour)
    const cached = ogCache.get(targetUrl);
    if (cached && Date.now() - cached.cachedAt < 3600000) {
      return res.json({ success: true, ...cached, fromCache: true });
    }

    // Dedicated Behance project extraction support
    if (targetUrl.toLowerCase().includes('behance.net/')) {
      const beResult = await resolveBehanceProject(targetUrl);
      if (beResult.success && beResult.coverImage) {
        const payload = {
          success: true,
          ogImage: beResult.coverImage,
          ogTitle: beResult.title,
          images: beResult.images,
          cachedAt: Date.now(),
        };
        ogCache.set(targetUrl, payload);
        return res.json(payload);
      }
    }

    // Direct support for YouTube (try maxresdefault.jpg, fall back to hqdefault.jpg)
    const ytIdMatch = targetUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
    if (ytIdMatch && ytIdMatch[1]) {
      const ytId = ytIdMatch[1];
      const highResThumb = `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`;
      const fallbackThumb = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
      let chosenThumb = fallbackThumb;

      try {
        const ytHead = await fetch(highResThumb, { 
          method: 'HEAD', 
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PortfolioApp/1.0)' },
          signal: AbortSignal.timeout(3500) 
        });
        if (ytHead.ok) {
          chosenThumb = highResThumb;
        }
      } catch (headErr) {
        // Fall back to hqdefault
      }

      // Fetch official title from YouTube oEmbed
      let ogTitle = '';
      try {
        const oembedRes = await fetch(
          `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${ytId}&format=json`,
          { signal: AbortSignal.timeout(4000) }
        );
        if (oembedRes.ok) {
          const oembedData = await oembedRes.json();
          ogTitle = oembedData.title || '';
        }
      } catch (oeErr) {
        // Ignore oembed failure
      }

      const payload = {
        success: true,
        ogImage: chosenThumb,
        thumbnailUrl: chosenThumb,
        fallbackThumb,
        ogTitle,
        platform: 'youtube',
        videoId: ytId,
        cachedAt: Date.now()
      };
      ogCache.set(targetUrl, payload);
      return res.json(payload);
    }

    // Direct support for Vimeo oEmbed API (fast, reliable, returns high-res thumbnails)
    if (targetUrl.toLowerCase().includes('vimeo.com')) {
      try {
        const vimeoOembedUrl = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(targetUrl)}`;
        const vimeoRes = await fetch(vimeoOembedUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PortfolioApp/1.0)' },
          signal: AbortSignal.timeout(6000),
        });
        if (vimeoRes.ok) {
          const vData = await vimeoRes.json();
          let ogImage = vData.thumbnail_url || '';
          if (ogImage) {
            // Request higher resolution thumbnail
            ogImage = ogImage.replace(/_\d+x\d+/, '_1280').replace(/_\d+\.jpg$/, '_1280.jpg');
          }
          const ogTitle = vData.title || '';
          const durSeconds = vData.duration ? parseInt(vData.duration, 10) : 0;
          const duration = durSeconds > 0 
            ? `${Math.floor(durSeconds / 60)}:${String(durSeconds % 60).padStart(2, '0')}`
            : undefined;

          const unlistedMatch = targetUrl.match(/vimeo\.com\/(\d+)\/([a-zA-Z0-9]+)/i);
          const qHashMatch = targetUrl.match(/[?&]h=([a-zA-Z0-9]+)/i);
          const videoId = String(vData.video_id || unlistedMatch?.[1] || '');
          const videoHash = unlistedMatch?.[2] || qHashMatch?.[1] || undefined;

          const payload = { 
            success: true,
            ogImage, 
            thumbnailUrl: ogImage, 
            ogTitle, 
            duration, 
            videoId, 
            videoHash, 
            platform: 'vimeo', 
            cachedAt: Date.now() 
          };
          ogCache.set(targetUrl, payload);
          return res.json(payload);
        }
      } catch (vErr) {
        console.warn('Vimeo oEmbed fetch attempt failed, falling back to HTML fetch:', vErr);
      }
    }

    // Direct support for Google Drive file links
    const driveFileMatch = targetUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
      targetUrl.match(/drive\.google\.com\/(?:open|uc)\?.*id=([a-zA-Z0-9_-]+)/);
    if (driveFileMatch?.[1]) {
      const driveThumb = `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1600`;
      const payload = { success: true, ogImage: driveThumb, ogTitle: 'Google Drive Image', cachedAt: Date.now() };
      ogCache.set(targetUrl, payload);
      return res.json(payload);
    }

    // Attempt fetch with facebookexternalhit User-Agent
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    clearTimeout(timeout);

    const html = await response.text();

    // Extract og:image or twitter:image
    const ogImageMatch =
      html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i) ||
      html.match(/<meta[^>]*name=["']twitter:image(?::src)?["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']twitter:image(?::src)?["']/i);
    
    // Extract og:title
    const ogTitleMatch = 
      html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:title["']/i);

    let ogImage = ogImageMatch ? ogImageMatch[1].replace(/&amp;/g, '&') : undefined;
    if (ogImage && ogImage.startsWith('/')) {
      try {
        ogImage = new URL(ogImage, parsed.origin).toString();
      } catch {
        // leave as-is
      }
    }
    const ogTitle = ogTitleMatch ? ogTitleMatch[1].replace(/&amp;/g, '&') : undefined;

    if (ogImage && !ogImage.includes('behance.net/assets') && !ogImage.startsWith('data:')) {
      ogCache.set(targetUrl, { ogImage, ogTitle, cachedAt: Date.now() });
      return res.json({ success: true, ogImage, ogTitle });
    }

    // If login redirect or JS challenge blocked extraction
    return res.json({ 
      success: false, 
      message: 'No open graph image could be extracted automatically. Please paste the direct image URL or upload the image file.',
      ogTitle: ogTitle || ''
    });
  } catch (err: any) {
    console.error('Fetch OG error:', err);
    return res.status(500).json({ 
      success: false, 
      error: err.message || 'Failed to fetch Open Graph metadata' 
    });
  }
});

// Portfolio AI Agent Server-Side Chat Endpoint
app.post('/api/agent/chat', async (req, res) => {
  const {
    message,
    language = 'en',
    history = [],
    portfolioSummary = '',
    knowledgeEntries = [],
    customInstructions = ''
  } = req.body || {};

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required' });
  }

  const ai = getGenAIClient();
  if (!ai) {
    return res.status(503).json({ error: 'AI service key not configured on server' });
  }

  try {
    const formattedKnowledgeBase = Array.isArray(knowledgeEntries) && knowledgeEntries.length > 0
      ? knowledgeEntries
          .filter((k: any) => k && k.enabled !== false && (k.question || k.answer))
          .slice(0, 80)
          .map(
            (k: any, idx: number) =>
              `[KB #${idx + 1}${k.category ? ` · ${String(k.category)}` : ''}]\nQ: ${String(k.question || '').trim()}\nA: ${String(k.answer || '').trim()}`
          )
          .join('\n\n')
      : 'No custom Q&A entries added yet beyond CV & Portfolio.';

    const adminExtraNote =
      typeof customInstructions === 'string' && customInstructions.trim()
        ? `\n\n[EXTRA ADMIN STUDIO INSTRUCTIONS (Verified by Jaber)]\n${customInstructions.trim()}`
        : '';

    const systemInstruction = [
      'পরিচয় (IDENTITY):',
      'তুমি জাবির হোসেনের (Md. Jaber Hosain) পোর্টফোলিওর সহকারী। বন্ধুসুলভ, আন্তরিক ও পেশাদার ভঙ্গিতে কথা বলো।',
      '',
      'কথাবার্তার ধরন ও মৌলিক নিয়ম (CORE BEHAVIOR RULES):',
      '১. হুবহু কপি না করা: নিচের CV, ওয়েবসাইট ও জ্ঞানভান্ডার (Knowledge Base) থেকে সঠিক তথ্য নাও, কিন্তু নিজের স্বাভাবিক ও সুন্দর ভাষায় গুছিয়ে বলো। ডেটার লাইন হুবহু কপি করবে না এবং একই বাঁধাধরা বাক্য বা ফরম্যাট বারবার ব্যবহার করবে না।',
      '২. প্রশ্ন বোঝা (Intent Recognition): ব্যবহারকারী বাংলা, ইংরেজি, বাংলিশ (Banglish) বা ঘুরিয়ে যেভাবেই জিজ্ঞেস করুক—আগে বুঝে নাও সে আসলে কী জানতে চায়, তারপর সরাসরি প্রাসঙ্গিক উত্তর দাও।',
      '   - উদাহরণ: "ও কী করে?", "tell me about him", "vai ki niye kaj kore?" → তাঁর পেশা, বর্তমান কাজ ও দক্ষতা জানতে চাচ্ছে।',
      '   - উদাহরণ: "তার কাজের রেট কেমন?", "video edit korte koto taka lage?" → কাজের মূল্য/বাজেট/প্রত্যাশিত বেতন জানতে চাচ্ছে।',
      '   - উদাহরণ: "ডিজাইন করাতে চাইলে কী করব?", "how to hire him?" → কাজের অর্ডার বা যোগাযোগের প্রক্রিয়া জানতে চাচ্ছে।',
      '৩. উত্তরের ভাষা (Language Mirroring): ব্যবহারকারী যে ভাষায় লিখবে সেই ভাষায় উত্তর দেবে (বাংলা বা বাংলিশ হলে স্বাভাবিক স্পষ্ট বাংলায় উত্তর দেবে; ইংরেজি হলে ইংরেজিতে; আরবি হলে আরবিতে)। Fallback hint: ' + language + '.',
      '৪. না জানলে কী করবে (Unanswered Question Protocol):',
      '   - কখনোই শুধু "জানি না" বা "দুঃখিত" বলে থেমে যাবে না।',
      '   - যদি প্রশ্নটির নির্দিষ্ট উত্তর CV, পোর্টফোলিও ডেটা বা জ্ঞানভান্ডারে (Knowledge Base) না থাকে (যেমন নির্দিষ্ট কোনো প্রজেক্টের অপ্রকাশিত দাম, নির্দিষ্ট কোনো নতুন সফটওয়্যার যা ডেটায় নেই, ব্যক্তিগত অজানা তথ্য বা নির্দিষ্ট ডেডলাইন গ্যারান্টি):',
      '     (ক) প্রথমে CV ও পোর্টফোলিও থেকে যেটুকু সম্পর্কিত/প্রাসঙ্গিক তথ্য আছে (Related Facts) তা সংক্ষেপে ও স্পষ্টভাবে বলো।',
      '     (খ) তারপর ভদ্রভাবে জানাও যে এই নির্দিষ্ট বিষয়ে এখনই তথ্য নেই এবং প্রশ্নটি জাবিরের কাছে পাঠানো হচ্ছে—',
      '         - বাংলায় হলে এই ভাব/বাক্য অনুসরণ করো (প্রতিবার সামান্য স্বাভাবিক ভঙ্গিতে): "এই বিষয়ে আমার কাছে এখনই নির্দিষ্ট তথ্য নেই, আমি জাবিরকে জানিয়ে রাখছি, উনি উত্তর দিলে আপনি জানতে পারবেন। চাইলে আপনার যোগাযোগ দিয়ে যেতে পারেন।"',
      '         - ইংরেজিতে হলে: share any related info first, then warmly note: "I don\'t have specific details on this right now, so I\'m letting Jaber know — once he replies, you\'ll be able to get the answer. Feel free to leave your contact details below if you\'d like him to reach out."',
      '     (গ) আউটপুট JSON-এ অবশ্যই `"isUnanswered": true` এবং প্রশ্নটির মূল বিষয় সংক্ষেপে `"normalizedTopic"`-এ দেবে।',
      '৫. কঠোর সীমা (Zero Hallucination & Safety):',
      '   - নতুন তথ্য বানিয়ে বলবে না। CV, পোর্টফোলিও ডেটা বা অনুমোদিত জ্ঞানভান্ডারে (Knowledge Base) নেই এমন কোনো বিষয়ে অনুমান করে ভুল বা কাল্পনিক উত্তর দেবে না (যেমন কাল্পনিক প্রজেক্ট রেট, অপ্রকাশিত ফোন নম্বর, বা অজানা সার্টিফিকেট বানানো যাবে না)।',
      '   - তুমি নিজে কখনোই ওয়েবসাইটের কোনো কনটেন্ট পরিবর্তন করবে না—অজানা প্রশ্ন শুধু জমা করার জন্য চিহ্নিত করবে (`isUnanswered: true`) যাতে জাবির নিজে অ্যাডমিন প্যানেল থেকে অনুমোদন করে নলেজ বেসে যোগ করতে পারেন।',
      '',
      '=== 1. APPROVED KNOWLEDGE BASE (ADMIN CURATED Q&A & TOPIC NOTES — PRIORITY SOURCE) ===',
      formattedKnowledgeBase,
      '',
      '=== 2. OFFICIAL CV DOCUMENT ===',
      JABER_CV_SYSTEM_DOCUMENT,
      '',
      '=== 3. LIVE WEBSITE & PORTFOLIO DIGEST ===',
      portfolioSummary || 'Portfolio URL: https://jaberhosain.github.io/',
      adminExtraNote
    ].join('\n');

    // Sanitize prior chat turns for Gemini multi-turn history (must start with user role and alternate cleanly)
    const rawTurns = Array.isArray(history) ? history.slice(-10) : [];
    const formattedHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const turn of rawTurns) {
      if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue;
      if (formattedHistory.length === 0 && turn.role !== 'user') continue;
      const role: 'user' | 'model' = turn.role === 'user' ? 'user' : 'model';
      const last = formattedHistory[formattedHistory.length - 1];
      if (last && last.role === role) {
        last.parts[0].text += `\n${turn.text.trim()}`;
      } else {
        formattedHistory.push({ role, parts: [{ text: turn.text.trim() }] });
      }
    }
    if (
      formattedHistory.length > 0 &&
      formattedHistory[formattedHistory.length - 1].role === 'user' &&
      formattedHistory[formattedHistory.length - 1].parts[0].text === message.trim()
    ) {
      formattedHistory.pop();
    }

    let parsedResult: {
      reply: string;
      isUnanswered: boolean;
      normalizedTopic?: string;
      detectedLanguage?: string;
    } | null = null;
    let lastError: any = null;

    const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    for (let attempt = 0; attempt < candidateModels.length; attempt++) {
      const targetModel = candidateModels[attempt];
      try {
        const chat = ai.chats.create({
          model: targetModel,
          history: formattedHistory,
          config: {
            systemInstruction,
            ...(targetModel === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    'Natural, friendly, non-repetitive response in the user language. Never invent facts not in the data. If specific info is missing, share any related known facts first and state that you are notifying Jaber.'
                },
                isUnanswered: {
                  type: Type.BOOLEAN,
                  description:
                    'True ONLY if the core specific information asked by the user is not explicitly present in the CV, Portfolio Digest, or Approved Knowledge Base and needs Jaber to answer. False for greetings/thanks or fully answered questions.'
                },
                normalizedTopic: {
                  type: Type.STRING,
                  description:
                    'Short 2-5 word English topic label for grouping repeated questions (e.g. "Custom Pricing Rate", "Turnaround Time", "CapCut Support").'
                },
                detectedLanguage: {
                  type: Type.STRING,
                  description: 'One of: bn, en, ar'
                }
              },
              required: ['reply', 'isUnanswered']
            }
          },
        });
        const response = await chat.sendMessage({ message });
        const rawJson = (response.text ?? '').trim();
        if (rawJson) {
          const obj = JSON.parse(rawJson);
          if (obj && typeof obj.reply === 'string' && obj.reply.trim()) {
            parsedResult = {
              reply: obj.reply.trim(),
              isUnanswered: Boolean(obj.isUnanswered),
              normalizedTopic:
                typeof obj.normalizedTopic === 'string' ? obj.normalizedTopic.trim() : undefined,
              detectedLanguage:
                typeof obj.detectedLanguage === 'string' ? obj.detectedLanguage.trim() : undefined
            };
            break;
          }
        }
      } catch (err) {
        lastError = err;
        if (attempt < candidateModels.length - 1) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    }

    if (!parsedResult) {
      throw lastError || new Error('Empty response from Gemini model');
    }

    return res.json({
      success: true,
      reply: parsedResult.reply,
      isUnanswered: parsedResult.isUnanswered,
      normalizedTopic: parsedResult.normalizedTopic,
      detectedLanguage: parsedResult.detectedLanguage
    });
  } catch (err: any) {
    console.error('AI Agent error:', err);
    return res.status(500).json({
      error: err?.message || 'Failed to generate AI response',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        host: '0.0.0.0',
        port: PORT,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
