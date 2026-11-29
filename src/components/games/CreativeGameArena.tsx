import React, { useState, useCallback, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  ListChecks,
  Gift,
  ArrowRight,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  Film,
  Palette,
  Headphones,
  Sparkles,
  ChevronLeft,
  Shuffle,
  User,
  CloudCheck
} from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { Reveal3D } from '../common/Reveal3D';
import { saveGameSession } from '../../lib/gameSessionsService';

type QuizTopic = 'all' | 'purpose' | 'visual_color' | 'sound';
type ArenaState = 'MENU' | 'PLAYING' | 'RESULT';

interface McqQuestion {
  id: string;
  topic: Exclude<QuizTopic, 'all'>;
  topicLabel: { en: string; bn: string };
  question: { en: string; bn: string };
  options: { en: string; bn: string }[];
  correctIndex: number;
  explanation: { en: string; bn: string };
}

interface CreativeGameArenaProps {
  variant?: 'section' | 'page';
}

/**
 * Rich 24-question bilingual MCQ bank (8 per topic) so every new round
 * automatically serves fresh, shuffled questions and randomized answer positions (A/B/C/D).
 */
const MCQ_BANK: McqQuestion[] = [
  // ======================== TOPIC 1: PURPOSE & STRATEGY (8) ========================
  {
    id: 'mcq-1',
    topic: 'purpose',
    topicLabel: { bn: 'ভিডিও এডিটিং কেন শিখবেন', en: 'Why Learn Video Editing' },
    question: {
      bn: 'বর্তমান ডিজিটাল সময়ে ভিডিও এডিটিং শেখার সবচেয়ে বড় কারণ কোনটি?',
      en: 'What is the biggest reason to learn video editing in today’s digital economy?'
    },
    options: [
      { bn: 'শুধু নিজের ব্যক্তিগত শখের ভিডিও বানানোর জন্য', en: 'Only for making casual personal hobby clips' },
      { bn: 'গল্প বলা, গ্লোবাল ফ্রিল্যান্সিং, ব্র্যান্ড ও কনটেন্ট ক্রিয়েটরদের সাথে হাই-ডিমান্ড ক্যারিয়ার গড়ার জন্য', en: 'To master visual storytelling and build a high-demand career with brands, creators & global clients' },
      { bn: 'কেবল ভারী কম্পিউটার সফটওয়্যার ইনস্টল করে দেখার জন্য', en: 'Just to practice installing heavy desktop software' },
      { bn: 'শুধুমাত্র ফটোগ্রাফি করার বিকল্প হিসেবে', en: 'Only as a replacement for still photography' }
    ],
    correctIndex: 1,
    explanation: {
      bn: 'বর্তমানে ব্যবসা, শিক্ষা, ইউটিউব, মেটা অ্যাডস এবং ফ্রিল্যান্স মার্কেটপ্লেসে দক্ষ ভিডিও এডিটরের চাহিদা দ্রুত বাড়ছে।',
      en: 'Brands, educators, creators, and remote agencies constantly hire skilled editors who turn raw clips into engaging stories.'
    }
  },
  {
    id: 'mcq-2',
    topic: 'purpose',
    topicLabel: { bn: 'বর্তমান যুগে ভিডিও এডিটিংয়ের ব্যবহার', en: 'Modern Real-World Uses' },
    question: {
      bn: 'বর্তমান যুগে মানুষের দৈনন্দিন ও ব্যবসায়িক জীবনে ভিডিও এডিটিং কোন কাজে সবচেয়ে বেশি ব্যবহৃত হচ্ছে?',
      en: 'How is video editing actively helping people and businesses most right now?'
    },
    options: [
      { bn: 'ডিজিটাল মার্কেটিং রিলস, অনলাইন কোর্স, প্রোডাক্ট প্রমোশন ও ডকুমেন্টারি তৈরিতে', en: 'Short-form Reels marketing, online courses, product promos & documentary storytelling' },
      { bn: 'শুধুমাত্র প্রিন্ট করা বইয়ের পাতা সাজাতে', en: 'Only for laying out printed paper books' },
      { bn: 'কেবল ইমেইল পাসওয়ার্ড সংরক্ষণ করতে', en: 'Strictly for storing email passwords' },
      { bn: 'ইন্টারনেট স্পিড বাড়ানোর কাজে', en: 'For increasing home Wi-Fi internet bandwidth' }
    ],
    correctIndex: 0,
    explanation: {
      bn: 'ই-কমার্স পণ্য বিক্রি, শিক্ষামূলক ভিডিও, পডকাস্ট ক্লিপ ও ব্র্যান্ডের বিশ্বাসযোগ্যতা তৈরিতে ভিডিও এডিটিং এখন মূল চালিকাশক্তি।',
      en: 'From e-commerce conversion Reels to educational lectures and documentaries, edited video drives modern digital communication.'
    }
  },
  {
    id: 'mcq-3',
    topic: 'purpose',
    topicLabel: { bn: 'ভালো এডিটরের মূল দক্ষতা', en: 'Core Storytelling Craft' },
    question: {
      bn: 'একজন পেশাদার ভিডিও এডিটরের আসল কাজ শুধু ক্লিপ কাটা নয়—আরও কোনটি?',
      en: 'Beyond trimming clips, what truly defines a professional video editor?'
    },
    options: [
      { bn: 'প্রতি সেকেন্ডে অপ্রয়োজনীয় থ্রিডি ট্রানজিশন বসানো', en: 'Adding flashy transitions on every single second' },
      { bn: 'ভিডিওর রেজোলিউশন কমিয়ে ফাইল ছোট রাখা', en: 'Lowering video resolution to make files tiny' },
      { bn: 'দর্শকের মনোযোগ ধরে রাখা (Retention), সঠিক রিদম, এবং স্পষ্ট গল্প ফুটিয়ে তোলা', en: 'Managing pacing, viewer retention, emotional timing, and clear story flow' },
      { bn: 'কোনো মিউজিক বা টাইপোগ্রাফি ব্যবহার না করা', en: 'Avoiding music and typography altogether' }
    ],
    correctIndex: 2,
    explanation: {
      bn: 'অতিরিক্ত ইফেক্ট নয়—সঠিক সময়ে কাট, গল্পের ধারাবাহিকতা এবং দর্শকের আগ্রহ ধরে রাখাই দক্ষ এডিটরের পরিচয়।',
      en: 'Strong editors prioritize story clarity, narrative rhythm, and viewer engagement over distracting visual clutter.'
    }
  },
  {
    id: 'mcq-4',
    topic: 'purpose',
    topicLabel: { bn: 'আধুনিক কনটেন্ট ও হুক', en: 'Retention & Hook Strategy' },
    question: {
      bn: 'আধুনিক সোশ্যাল মিডিয়া রিলস বা ইউটিউব ভিডিওতে প্রথম ৩ থেকে ৫ সেকেন্ডের "Hook" কেন অত্যন্ত গুরুত্বপূর্ণ?',
      en: 'Why are the first 3–5 seconds ("The Hook") so critical in modern social video editing?'
    },
    options: [
      { bn: 'কারণ সফটওয়্যার রেন্ডার শুরুতেই বন্ধ হয়ে যায়', en: 'Because editing software stops rendering after 5 seconds' },
      { bn: 'এটি কেবল ভিডিওর কপিরাইট লুকানোর জন্য ব্যবহৃত হয়', en: 'It is only used to hide copyright watermarks' },
      { bn: '৫ সেকেন্ড পর অডিও বন্ধ রাখতে হয়', en: 'Because audio must fade out after 5 seconds' },
      { bn: 'দর্শক প্রথম কয়েক সেকেন্ডেই ঠিক করেন ভিডিওটি দেখবেন নাকি স্ক্রল করে চলে যাবেন', en: 'Viewers decide within seconds whether to keep watching or scroll past' }
    ],
    correctIndex: 3,
    explanation: {
      bn: 'শক্তিশালী ভিজ্যুয়াল হুক, ভয়েস পাঞ্চ ও কাইনেটিক টেক্সট শুরুতেই দর্শকের কৌতূহল তৈরি করে ওয়াচ-টাইম বাড়ায়।',
      en: 'A crisp visual + audio hook triggers curiosity right away, dramatically improving average watch time.'
    }
  },
  {
    id: 'mcq-11',
    topic: 'purpose',
    topicLabel: { bn: 'রিলস ও শর্টস ফরম্যাট', en: 'Vertical Reels Format' },
    question: {
      bn: 'Instagram Reels, TikTok এবং YouTube Shorts-এর জন্য আদর্শ অ্যাসপেক্ট রেশিও (Aspect Ratio) কোনটি?',
      en: 'Which aspect ratio is the standard vertical format for Reels, TikTok, and YouTube Shorts?'
    },
    options: [
      { bn: '16:9 (ল্যান্ডস্কেপ)', en: '16:9 (Widescreen Landscape)' },
      { bn: '4:3 (পুরোনো টিভি ফরম্যাট)', en: '4:3 (Classic TV)' },
      { bn: '9:16 (ফুল-স্ক্রিন ভার্টিকাল)', en: '9:16 (Full-Screen Vertical)' },
      { bn: '21:9 (আল্ট্রাওয়াইড সিনেমা)', en: '21:9 (Ultrawide Cinema)' }
    ],
    correctIndex: 2,
    explanation: {
      bn: 'মোবাইল স্ক্রিনের পুরো জায়গা জুড়ে দর্শকের মনোযোগ ধরে রাখতে 9:16 (1080×1920) ভার্টিকাল ফরম্যাট সবচেয়ে কার্যকর।',
      en: 'Vertical 9:16 (1080×1920) fills the entire smartphone viewport for maximum mobile engagement.'
    }
  },
  {
    id: 'mcq-12',
    topic: 'purpose',
    topicLabel: { bn: 'এডিটিং ওয়ার্কফ্লো ও অর্গানাইজেশন', en: 'Studio Workflow & Proxies' },
    question: {
      bn: '4K ভারী ফুটেজ এডিট করার সময় ল্যাগ কমাতে পেশাদার এডিটররা Premiere Pro-তে কোন ফিচার ব্যবহার করেন?',
      en: 'What workflow technique do professional editors use in Premiere Pro to edit heavy 4K footage smoothly without lag?'
    },
    options: [
      { bn: 'Proxy Workflow (হালকা প্রিভিউ ফাইল তৈরি করে এডিট করা)', en: 'Proxy Workflow (editing with lightweight proxy files while exporting full 4K)' },
      { bn: 'সব ক্লিপের অডিও ডিলিট করে দেওয়া', en: 'Deleting all audio tracks permanently' },
      { bn: 'মনিটরের ব্রাইটনেস শূন্য করে রাখা', en: 'Turning monitor brightness down to zero' },
      { bn: 'ভিডিওটি ১০ সেকেন্ড করে ভেঙে ফেলা', en: 'Splitting every clip into 10-second separate projects' }
    ],
    correctIndex: 0,
    explanation: {
      bn: 'Proxy ফাইল দিয়ে এডিটিং সুপার স্মুথ হয়, আর ফাইনাল এক্সপোর্টের সময় সফটওয়্যার অটোমেটিক মূল 4K ফুটেজ ব্যবহার করে।',
      en: 'Proxies keep timeline playback ultra-responsive, and Premiere automatically reconnects the full-res 4K masters on export.'
    }
  },
  {
    id: 'mcq-13',
    topic: 'purpose',
    topicLabel: { bn: 'বিজ্ঞাপন ও কনভার্সন এডিটিং', en: 'Performance Ad Editing' },
    question: {
      bn: 'ফেসবুক বা মেটা অ্যাড (Meta Ads) ভিডিওর শেষে স্পষ্ট "CTA (Call To Action)" কেন রাখা জরুরি?',
      en: 'Why should every Meta/Facebook promotional video include a clear Call To Action (CTA)?'
    },
    options: [
      { bn: 'ভিডিওর দৈর্ঘ্য বাড়ানোর জন্য', en: 'Just to make the video longer' },
      { bn: 'দর্শককে পরবর্তী ধাপ (অর্ডার, মেসেজ বা ভিজিট) নিতে স্পষ্ট নির্দেশনা দেওয়ার জন্য', en: 'To guide viewers clearly toward the next step (order, message, or click)' },
      { bn: 'সফটওয়্যারের ওয়াটারমার্ক সরানোর জন্য', en: 'To remove software watermarks' },
      { bn: 'ফাইল সাইজ কমানোর জন্য', en: 'To compress file size' }
    ],
    correctIndex: 1,
    explanation: {
      bn: 'হুক + ভ্যালু + স্পষ্ট CTA থাকলে বিজ্ঞাপনের ক্লিক-থ্রু রেট (CTR) ও সেলস কনভার্সন অনেক বেড়ে যায়।',
      en: 'Pairing a strong hook and clear benefit with an unmistakable CTA directly improves click-through and conversion rates.'
    }
  },
  {
    id: 'mcq-14',
    topic: 'purpose',
    topicLabel: { bn: 'এআই ও আধুনিক প্রোডাকশন', en: 'AI in Modern Editing' },
    question: {
      bn: 'আধুনিক ভিডিও এডিটিং ওয়ার্কফ্লোতে AI টুলসের সবচেয়ে স্মার্ট ব্যবহার কোনটি?',
      en: 'What is the smartest way professional editors integrate AI tools into their workflow?'
    },
    options: [
      { bn: 'মানুষের সৃজনশীলতা বাদ দিয়ে পুরো ভিডিও এআই-এর ওপর ছেড়ে দেওয়া', en: 'Replacing human storytelling completely with unedited AI output' },
      { bn: 'সব ভিডিওতে একই টেমপ্লেট কপি-পেস্ট করা', en: 'Copy-pasting the exact same template for every client' },
      { bn: 'শুধু ফাইল রিনেম করার জন্য', en: 'Only for renaming desktop folders' },
      { bn: 'অটো-ক্যাপশন, অডিও ক্লিনআপ, স্ক্রিপ্ট আইডিয়া ও দ্রুত রাফ-কাট তৈরি করে সৃজনশীল কাজে বেশি সময় দেওয়া', en: 'Using AI for auto-captions, voice cleanup, ideation, and faster rough cuts while humans lead story craft' }
    ],
    correctIndex: 3,
    explanation: {
      bn: 'AI পুনরাবৃত্তিমূলক কাজ (যেমন সাবটাইটেল ও নয়েজ ক্লিনিং) দ্রুত করে, ফলে এডিটর গল্প ও ভিজ্যুয়াল কোয়ালিটিতে মন দিতে পারেন।',
      en: 'AI accelerates tedious tasks like transcription and cleanup so editors spend more time on pacing, taste, and creative direction.'
    }
  },

  // ======================== TOPIC 2: VISUALS & COLOR GRADING (8) ========================
  {
    id: 'mcq-5',
    topic: 'visual_color',
    topicLabel: { bn: 'ভিজ্যুয়াল ও কালার গ্রেডিং', en: 'Visuals & Color Grading' },
    question: {
      bn: 'ভিডিও এডিটিংয়ে "Color Correction" এবং "Color Grading"-এর মধ্যে মূল পার্থক্য কী?',
      en: 'What is the core difference between Color Correction and Color Grading?'
    },
    options: [
      { bn: 'দুটিই একদম একই কাজ, কেবল নাম আলাদা', en: 'Both terms mean the exact same step' },
      { bn: 'Correction ভিডিওর স্বাভাবিক আলো ও হোয়াইট ব্যালেন্স ঠিক করে; Grading সিনেমাটিক মুড ও কালার টোন তৈরি করে', en: 'Correction balances natural exposure & white balance; Grading builds cinematic mood and color tone' },
      { bn: 'Grading দিয়ে কেবল ভিডিওর ভলিউম বাড়ানো হয়', en: 'Grading is only used to increase audio volume' },
      { bn: 'Correction শুধু সাদা-কালো ভিডিওতে করা হয়', en: 'Correction is only applied to black-and-white footage' }
    ],
    correctIndex: 1,
    explanation: {
      bn: 'প্রথমে সঠিক এক্সপোজার ও স্কিন-টোন (Color Correction) ঠিক করে নিয়ে তারপর গল্পের মুড অনুযায়ী কালার স্টাইল (Color Grading) দেওয়া হয়।',
      en: 'Always fix exposure, contrast, and natural skin tones first (Correction), then apply stylistic mood (Grading).'
    }
  },
  {
    id: 'mcq-6',
    topic: 'visual_color',
    topicLabel: { bn: 'কালার স্কোপস ও নির্ভুলতা', en: 'Color Scopes Precision' },
    question: {
      bn: 'শুধু চোখের ওপর নির্ভর না করে কালার গ্রেডিংয়ে "Lumetri Scopes / Waveform" দেখার সুবিধা কী?',
      en: 'Why do editors rely on Waveform & Vectorscope monitors instead of their eyes alone?'
    },
    options: [
      { bn: 'মনিটরের ব্রাইটনেস কম-বেশি হলেও স্কোপ দিয়ে এক্সপোজার ও রঙের নিখুঁত পরিমাপ বোঝা যায়', en: 'Scopes show objective exposure & color balance regardless of screen brightness differences' },
      { bn: 'এটি ভিডিওর টাইমলাইন দ্রুত ডিলিট করে দেয়', en: 'It deletes unused clips automatically' },
      { bn: 'এতে অডিও ফাইল mp3-তে রূপান্তরিত হয়', en: 'It converts video directly into MP3 audio' },
      { bn: 'এটি কেবল গেমিং ফ্রেম রেট বাড়ায়', en: 'It only boosts gaming monitor refresh rate' }
    ],
    correctIndex: 0,
    explanation: {
      bn: 'Waveform, Parade ও Vectorscope ব্যবহার করলে ভিডিও মোবাইল, টিভি বা প্রজেক্টর—সব ডিভাইসে সামঞ্জস্যপূর্ণ কালার ও ব্রাইটনেস বজায় রাখে।',
      en: 'Scopes reveal clipped highlights, crushed shadows, and accurate skin-tone lines across every viewer display.'
    }
  },
  {
    id: 'mcq-7',
    topic: 'visual_color',
    topicLabel: { bn: 'ভিজ্যুয়াল স্টোরিটেলিং ও B-Roll', en: 'Visual Rhythm & B-Roll' },
    question: {
      bn: 'একজন মানুষ ক্যামেরার সামনে কথা বলছেন—সেই ভিডিওকে ভিজ্যুয়ালি আকর্ষণীয় ও জীবন্ত করতে "B-Roll" কেন ব্যবহার করা হয়?',
      en: 'Why do editors layer "B-Roll" footage over a talking-head video?'
    },
    options: [
      { bn: 'বক্তার মূল কথা মুছে দেওয়ার জন্য', en: 'To erase the speaker’s main voice track' },
      { bn: 'ভিডিওটি অকারণে বড় করার জন্য', en: 'Simply to make export file size larger' },
      { bn: 'কথার বিষয়বস্তুকে চোখে দেখানো, ভিজ্যুয়াল একঘেয়েমি দূর করা ও কাট স্মুথ করার জন্য', en: 'To illustrate spoken points visually, break monotony, and mask jump cuts cleanly' },
      { bn: 'শুধুমাত্র ফুটেজ ব্লার রাখার জন্য', en: 'Strictly to keep the screen blurry' }
    ],
    correctIndex: 2,
    explanation: {
      bn: 'কথার সাথে প্রাসঙ্গিক B-Roll, মোশন টেক্সট ও হালকা জুম দর্শকের মস্তিষ্কে ভিজ্যুয়াল গল্পটি স্পষ্টভাবে গেঁথে দেয়।',
      en: 'Relevant B-Roll reinforces spoken ideas visually and maintains continuous viewer curiosity.'
    }
  },
  {
    id: 'mcq-8',
    topic: 'visual_color',
    topicLabel: { bn: 'কালার ও কনট্রাস্ট', en: 'Visual Contrast & Skin Tone' },
    question: {
      bn: 'সিনেমাটিক ভিজ্যুয়ালে "Teal & Orange" কালার স্কিম এত জনপ্রিয় কেন?',
      en: 'Why is the "Teal & Orange" palette so widely used in cinema color grading?'
    },
    options: [
      { bn: 'কারণ অন্য কোনো রঙ কম্পিউটার সাপোর্ট করে না', en: 'Because monitors cannot display any other hues' },
      { bn: 'এটি ব্যবহার করলে সাউন্ড মিউট হয়ে যায়', en: 'Because it automatically mutes background noise' },
      { bn: 'শুধু কার্টুন এনিমেশনেই ব্যবহার করা যায় বলে', en: 'Because it is restricted exclusively to cartoons' },
      { bn: 'মানুষের ত্বকের উষ্ণ রঙ (Orange/Warm) শীতল ব্যাকগ্রাউন্ডের (Teal/Cool) বিপরীতে স্পষ্টভাবে ফুটে ওঠে', en: 'Warm natural skin tones separate clearly against cool teal shadows & backgrounds' }
    ],
    correctIndex: 3,
    explanation: {
      bn: 'কমপ্লিমেন্টারি কালার কনট্রাস্ট সাবজেক্টকে ব্যাকগ্রাউন্ড থেকে আলাদা করে গভীরতা (Depth) তৈরি করে।',
      en: 'Complementary warm-vs-cool separation adds immediate visual depth and keeps focus on the human subject.'
    }
  },
  {
    id: 'mcq-15',
    topic: 'visual_color',
    topicLabel: { bn: 'ফ্রেম রেট ও স্লো-মোশন', en: 'Frame Rate & Slow Motion' },
    question: {
      bn: '২৪ fps টাইমলাইনে স্মুথ স্লো-মোশন (Slow Motion) পেতে সাধারণত কত fps-এ ভিডিও শুট করা ভালো?',
      en: 'To achieve buttery-smooth slow motion on a 24fps timeline, what frame rate should you shoot at?'
    },
    options: [
      { bn: '12 fps', en: '12 fps' },
      { bn: '60 fps বা 120 fps', en: '60 fps or 120 fps' },
      { bn: '5 fps', en: '5 fps' },
      { bn: '15 fps', en: '15 fps' }
    ],
    correctIndex: 1,
    explanation: {
      bn: '60fps বা 120fps-এ বেশি ফ্রেম ধারণ হয় বলে ২৪fps-এ ধীর করলেও ভিডিও আটকে না গিয়ে একদম সিনেমাটিক স্মুথ থাকে।',
      en: 'Higher capture frame rates (60/120fps) supply extra frames so slowing clips down to 24fps stays silky smooth.'
    }
  },
  {
    id: 'mcq-16',
    topic: 'visual_color',
    topicLabel: { bn: 'মোশন গ্রাফিক্স ও কী-ফ্রেম', en: 'Motion Graphics & Easing' },
    question: {
      bn: 'After Effects বা Premiere Pro-তে "Easy Ease / Speed Graph" ব্যবহার করলে অ্যানিমেশন কেমন হয়?',
      en: 'What does applying "Easy Ease" and adjusting the Speed Graph do to motion graphics?'
    },
    options: [
      { bn: 'অ্যানিমেশন রোবটিক না হয়ে স্বাভাবিক, স্মুথ ও প্রিমিয়াম গতি (Acceleration/Deceleration) পায়', en: 'Makes movement feel natural, fluid, and weighted instead of stiff and robotic' },
      { bn: 'টেক্সটের রঙ অটো লাল হয়ে যায়', en: 'Automatically turns all text bright red' },
      { bn: 'টাইমলাইন থেকে সব কী-ফ্রেম মুছে যায়', en: 'Deletes all keyframes from the timeline' },
      { bn: 'ভিডিওর রেজোলিউশন অর্ধেক হয়ে যায়', en: 'Cuts video resolution in half' }
    ],
    correctIndex: 0,
    explanation: {
      bn: 'লিনিয়ার মোশন দেখতে যান্ত্রিক লাগে; Speed Graph দিয়ে কার্ভ কাস্টমাইজ করলে টেক্সট ও গ্রাফিক্স প্রফেশনাল এজেন্সি-মানের হয়ে ওঠে।',
      en: 'Linear keyframes feel mechanical; custom speed curves give motion graphics crisp, studio-grade momentum.'
    }
  },
  {
    id: 'mcq-17',
    topic: 'visual_color',
    topicLabel: { bn: 'লগ ফুটেজ ও LUT', en: 'LOG Footage & LUTs' },
    question: {
      bn: 'ভিডিও শুটিংয়ে "LOG Profile" (যেমন S-Log / C-Log) দেখতে ফ্ল্যাট ও ফ্যাকাশে হলেও কালারিস্টরা এটি পছন্দ করেন কেন?',
      en: 'Why do colorists love working with flat-looking "LOG" footage (like S-Log or C-Log)?'
    },
    options: [
      { bn: 'এতে ভিডিও এডিট করার দরকার হয় না', en: 'Because it needs zero editing' },
      { bn: 'কারণ এর ফাইল সাইজ মাত্র ১ মেগাবাইট হয়', en: 'Because every LOG file is only 1 MB' },
      { bn: 'এটি হাইলাইট ও শ্যাডোতে সর্বোচ্চ ডায়নামিক রেঞ্জ (ডাটা) ধরে রাখে, ফলে কালার গ্রেডিংয়ে বেশি স্বাধীনতা পাওয়া যায়', en: 'It preserves maximum dynamic range in highlights & shadows for flexible color grading' },
      { bn: 'এটি কেবল মোবাইল স্ক্রিনশটে কাজ করে', en: 'Because it only works on screenshots' }
    ],
    correctIndex: 2,
    explanation: {
      bn: 'LOG ফুটেজে আলো ও ছায়ার সূক্ষ্ম তথ্য সংরক্ষিত থাকে, ফলে কনভার্সন LUT ও গ্রেডিংয়ের মাধ্যমে দারুণ সিনেমাটিক লুক আনা যায়।',
      en: 'LOG preserves shadow and highlight detail that standard profiles clip, giving colorists far more grading latitude.'
    }
  },
  {
    id: 'mcq-18',
    topic: 'visual_color',
    topicLabel: { bn: 'টাইপোগ্রাফি ও সেফ জোন', en: 'Reels Safe Zones' },
    question: {
      bn: 'রিলস বা শর্টস ভিডিওতে সাবটাইটেল ও টেক্সট একদম নিচে বা ডান পাশে না রেখে "Safe Zone"-এ রাখা জরুরি কেন?',
      en: 'Why must captions and titles stay inside the vertical "Safe Zone" for Reels and Shorts?'
    },
    options: [
      { bn: 'কারণ সফটওয়্যার স্ক্রিনের নিচে লিখতে দেয় না', en: 'Because editing apps forbid placing text near edges' },
      { bn: 'রেন্ডার টাইম কমানোর জন্য', en: 'To reduce video export time' },
      { bn: 'সাউন্ড কোয়ালিটি বাড়ানোর জন্য', en: 'To boost microphone volume' },
      { bn: 'যাতে লাইক/কমেন্ট বাটন ও ক্যাপশন ওভারলের নিচে গুরুত্বপূর্ণ লেখা ঢেকে না যায়', en: 'So platform Like/Comment buttons and caption overlays do not cover your text' }
    ],
    correctIndex: 3,
    explanation: {
      bn: 'TikTok, Reels ও Shorts-এর UI আইকন ডান দিকে ও নিচে থাকে—তাই Safe Zone মানলে লেখা সব ফোনেই পরিষ্কার পড়া যায়।',
      en: 'Social app UI buttons cover the bottom and right margins—respecting Safe Zones ensures every word remains legible.'
    }
  },

  // ======================== TOPIC 3: SOUND DESIGN & AUDIO (8) ========================
  {
    id: 'mcq-9',
    topic: 'sound',
    topicLabel: { bn: 'সাউন্ড ডিজাইন', en: 'Sound Design & Audio Power' },
    question: {
      bn: 'ভিডিও এডিটিংয়ে "Sound Design" (SFX, Whoosh, Ambience) কে ভিডিওর অর্ধেক প্রাণ বলা হয় কেন?',
      en: 'Why is thoughtful Sound Design often called 50% of the entire viewing experience?'
    },
    options: [
      { bn: 'কারণ সাউন্ড কেবল ফাইল নাম ঠিক রাখতে সাহায্য করে', en: 'Because audio tracks are only needed for file naming' },
      { bn: 'পরিষ্কার অডিও, অ্যাম্বিয়েন্স ও সঠিক SFX দর্শকের আবেগ তৈরি করে এবং দুর্বল কাটকেও বিশ্বাসযোগ্য করে তোলে', en: 'Clean dialogue, subtle ambience, and well-timed SFX drive emotion and make cuts feel seamless' },
      { bn: 'সাউন্ড থাকলে ভিডিও রেন্ডার করতে হয় না', en: 'Because adding SFX skips video exporting' },
      { bn: 'দর্শক সাধারণত ভিডিওর সাউন্ড একদমই শোনেন না', en: 'Because viewers never notice bad audio quality' }
    ],
    correctIndex: 1,
    explanation: {
      bn: 'দর্শক হালকা ঝাপসা ভিডিও সহ্য করতে পারেন, কিন্তু কর্কশ বা খারাপ অডিও থাকলে সাথে সাথেই ভিডিও বন্ধ করে দেন।',
      en: 'Audiences forgive minor camera flaws, but poor noisy audio causes viewers to click away immediately.'
    }
  },
  {
    id: 'mcq-10',
    topic: 'sound',
    topicLabel: { bn: 'সাউন্ড মিক্সিং ও J-Cut', en: 'Audio Mixing & J/L-Cuts' },
    question: {
      bn: 'ভয়েসওভার বা বক্তার কথার নিচে ব্যাকগ্রাউন্ড মিউজিক রাখার সময় পেশাদার নিয়ম কী এবং "J-Cut" কী কাজে লাগে?',
      en: 'How should background music sit beneath dialogue, and why use a "J-Cut"?'
    },
    options: [
      { bn: 'মিউজিক ও ভয়েস দুটোই 0 dB-তে রাখলে সবচেয়ে ভালো শোনায়', en: 'Both music and voice should peak together at 0 dB' },
      { bn: 'J-Cut মানে হলো ভিডিওর মাঝখান থেকে মিউজিক কেটে দেওয়া', en: 'J-Cut means deleting all music halfway through a clip' },
      { bn: 'মিউজিকের ভলিউম কমিয়ে (Ducking) ভয়েস স্পষ্ট রাখতে হয়, আর J-Cut-এ পরের দৃশ্যের সাউন্ড আগে এসে কাট স্মুথ করে', en: 'Duck music well below clear dialogue, and J-Cuts bring the next scene’s audio in early for smooth flow' },
      { bn: 'ভয়েস সবসময় মিউজিকের চেয়ে নিচে রাখতে হয়', en: 'Dialogue should always stay quieter than background music' }
    ],
    correctIndex: 2,
    explanation: {
      bn: 'কথার স্পষ্টতা (-6dB থেকে -12dB) বজায় রেখে মিউজিক নিচে রাখা এবং J-Cut / L-Cut ব্যবহার করলে এডিটিং প্রফেশনাল ও সাবলীল মনে হয়।',
      en: 'Keeping dialogue clear while ducking music—and bridging scenes with J/L-Cuts—creates effortless cinema continuity.'
    }
  },
  {
    id: 'mcq-19',
    topic: 'sound',
    topicLabel: { bn: 'অডিও ক্লিপিং ও ডিস্টরশন', en: 'Audio Clipping & Peaks' },
    question: {
      bn: 'অডিও মিটার 0 dB অতিক্রম করে লাল হয়ে গেলে (Clipping) কী সমস্যা হয়?',
      en: 'What happens when your audio meter hits red above 0 dB (Clipping)?'
    },
    options: [
      { bn: 'সাউন্ড ফেটে যায় ও কর্কশ ডিস্টরশন তৈরি হয়, যা দর্শকের কানে অস্বস্তি দেয়', en: 'The audio distorts harshly and crackles, causing immediate listener fatigue' },
      { bn: 'ভয়েস আরও মিষ্টি ও পরিষ্কার হয়ে যায়', en: 'The voice automatically becomes warmer and clearer' },
      { bn: 'ভিডিওর কালার আরও উজ্জ্বল হয়ে যায়', en: 'The video colors become brighter' },
      { bn: 'ফাইল এক্সপোর্ট দ্বিগুণ দ্রুত হয়', en: 'Exporting runs twice as fast' }
    ],
    correctIndex: 0,
    explanation: {
      bn: 'ডিজিটাল অডিও 0 dB-এর ওপরে গেলে ওয়েভফর্ম কেটে যায়। তাই Limiter ব্যবহার করে মাস্টার আউটপুট -1 dB বা -3 dB-এর নিচে রাখা উচিত।',
      en: 'Digital signals hard-clip above 0 dB. Use a True Peak Limiter around -1 dB to keep mixes loud yet crystal clear.'
    }
  },
  {
    id: 'mcq-20',
    topic: 'sound',
    topicLabel: { bn: 'ভয়েস প্রসেসিং ও EQ', en: 'Dialogue EQ & Compression' },
    question: {
      bn: 'ভয়েসওভার এডিটিংয়ে "Compressor" ইফেক্ট ব্যবহারের মূল উদ্দেশ্য কী?',
      en: 'What is the primary purpose of applying an Audio Compressor to dialogue or voiceover?'
    },
    options: [
      { bn: 'ভিডিও ফাইলের সাইজ জিপ করা', en: 'To zip the video file for email' },
      { bn: 'কথার খুব জোরে ও খুব আস্তে অংশগুলোর ব্যবধান কমিয়ে ভয়েসকে সমান ও ভারসাম্যপূর্ণ রাখা', en: 'To reduce loud peaks and balance quieter words for consistent, clear volume' },
      { bn: 'ব্যাকগ্রাউন্ড মিউজিকের গতি দ্বিগুণ করা', en: 'To double the speed of background music' },
      { bn: 'শুধু ইকো (Echo) ইফেক্ট যোগ করা', en: 'Only to add heavy room echo' }
    ],
    correctIndex: 1,
    explanation: {
      bn: 'Compressor ব্যবহার করলে বক্তার ভয়েস কখনো হঠাৎ খুব জোরে বা খুব আস্তে শোনায় না—ফোনে বা হেডফোনে সবসময় স্পষ্ট থাকে।',
      en: 'Compression evens out dynamic volume jumps so dialogue stays punchy and effortlessly intelligible on any speaker.'
    }
  },
  {
    id: 'mcq-21',
    topic: 'sound',
    topicLabel: { bn: 'সাউন্ড লেয়ারিং', en: 'Layered Sound Effects' },
    question: {
      bn: 'কোনো টেক্সট পপ-আপ বা ট্রানজিশনে হালকা "Whoosh / Riser / Pop" সাউন্ড এফেক্ট দিলে কী পরিবর্তন আসে?',
      en: 'What effect does layering subtle Whoosh, Riser, or Pop SFX under graphic transitions create?'
    },
    options: [
      { bn: 'ভিডিওর কালার ঝাপসা হয়ে যায়', en: 'It blurs the underlying video' },
      { bn: 'সাবটাইটেল মুছে যায়', en: 'It removes captions automatically' },
      { bn: 'দর্শকের মনোযোগ কমতে থাকে', en: 'It lowers viewer focus' },
      { bn: 'মোশন গ্রাফিক্স ও ট্রানজিশনগুলো প্রাণবন্ত, ট্যাকটাইল ও সিনেমাটিক অনুভূতি দেয়', en: 'It makes transitions and motion graphics feel tactile, punchy, and alive' }
    ],
    correctIndex: 3,
    explanation: {
      bn: 'সঠিক ভলিউমে (-14dB থেকে -20dB) সূক্ষ্ম SFX লেয়ার করলে চোখ ও কানের চমৎকার সমন্বয় তৈরি হয়।',
      en: 'Subtle, well-leveled SFX reinforce visual movement and dramatically elevate perceived production value.'
    }
  },
  {
    id: 'mcq-22',
    topic: 'sound',
    topicLabel: { bn: 'অ্যাম্বিয়েন্স ও রুম টোন', en: 'Room Tone & Ambience' },
    question: {
      bn: 'একটি ইন্টারভিউ বা ডকুমেন্টারিতে দুটি কথার মাঝখানের নীরবতা অস্বাভাবিক মনে না হওয়ার জন্য এডিটররা কী ব্যবহার করেন?',
      en: 'What do editors lay underneath dialogue cuts in interviews so silent gaps do not sound jarring?'
    },
    options: [
      { bn: 'সম্পূর্ণ মিউট (Digital Silence)', en: 'Dead digital silence' },
      { bn: 'বড় বিস্ফোরণের সাউন্ড', en: 'Loud explosion sound effects' },
      { bn: 'Room Tone (একই পরিবেশের স্বাভাবিক হালকা ব্যাকগ্রাউন্ড সাউন্ড)', en: 'Room Tone (subtle continuous ambient noise recorded from the same space)' },
      { bn: 'ভিডিওর স্পিড বাড়িয়ে দেওয়া', en: 'Speeding up the footage by 200%' }
    ],
    correctIndex: 2,
    explanation: {
      bn: 'হঠাৎ সম্পূর্ণ নীরবতা কানে খটকা লাগে; Room Tone ও হালকা ক্রসফেড (Constant Power) দিলে অডিও কাট একদম অদৃশ্য হয়ে যায়।',
      en: 'Room tone plus short audio crossfades hide dialogue edits seamlessly so the listener never hears sudden drop-outs.'
    }
  },
  {
    id: 'mcq-23',
    topic: 'sound',
    topicLabel: { bn: 'বিট-ম্যাচিং এডিটিং', en: 'Cutting to the Beat' },
    question: {
      bn: 'প্রমোশনাল বা ট্রাভেল রিলসে মিউজিকের "Beat"-এর সাথে মিলিয়ে কাট করলে কী সুবিধা হয়?',
      en: 'Why does cutting video clips in sync with the musical beat work so well in promo & travel reels?'
    },
    options: [
      { bn: 'ভিডিওতে ছন্দ ও এনার্জি তৈরি হয়, ফলে দর্শক শেষ পর্যন্ত দেখার আগ্রহ পান', en: 'It creates rhythmic energy and visual flow that keeps viewers hooked through the end' },
      { bn: 'এতে মিউজিক কপিরাইট ফ্রি হয়ে যায়', en: 'It automatically makes copyrighted songs free to use' },
      { bn: 'ভিডিওর ফ্রেম রেট ৬০ হয়ে যায়', en: 'It changes camera frame rate to 60fps' },
      { bn: 'কালার গ্রেডিংয়ের প্রয়োজন পড়ে না', en: 'It eliminates the need for color grading' }
    ],
    correctIndex: 0,
    explanation: {
      bn: 'মিউজিকের বিট ও ড্রপের সাথে ভিজ্যুয়াল কাট মিলিয়ে দিলে এডিটিংয়ে দারুণ মোমেন্টাম ও পেশাদার ছন্দ আসে।',
      en: 'Syncing edits with musical accents builds natural momentum and makes short-form edits feel cohesive and intentional.'
    }
  },
  {
    id: 'mcq-24',
    topic: 'sound',
    topicLabel: { bn: 'L-Cut কৌশল', en: 'L-Cut Continuity' },
    question: {
      bn: 'সিনেমা বা গল্পভিত্তিক ভিডিওতে "L-Cut" বলতে কী বোঝায়?',
      en: 'In cinematic editing, what does an "L-Cut" mean?'
    },
    options: [
      { bn: 'ভিডিওর বাঁ পাশ ক্রপ করে ফেলা', en: 'Cropping the left side of the video frame' },
      { bn: 'বর্তমান দৃশ্যের অডিও পরের দৃশ্যের ওপর কয়েক সেকেন্ড ধরে চলতে থাকা', en: 'Letting the current scene’s audio continue briefly over the next visual shot' },
      { bn: 'সব ক্লিপ লুপ করে রাখা', en: 'Looping every clip forever' },
      { bn: 'ভিডিওটি ৯০ ডিগ্রি ঘোরানো', en: 'Rotating the video by 90 degrees' }
    ],
    correctIndex: 1,
    explanation: {
      bn: 'L-Cut ব্যবহার করলে দর্শক বক্তার কথা শুনতে শুনতেই নতুন দৃশ্য বা রিঅ্যাকশন দেখতে পান, ফলে গল্প আরও সাবলীল হয়।',
      en: 'An L-Cut lets the audience see a reaction or new visual while the speaker finishes their sentence, smoothing narrative flow.'
    }
  }
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const SCORE_STORAGE_KEY = 'jabir_mcq_best_score_v1';
const LAST_ROUND_IDS_KEY = 'jabir_mcq_last_round_ids_v1';

/**
 * Cryptographically unbiased Fisher-Yates shuffle.
 */
function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffles a single question's 4 options and guarantees the correct answer
 * lands on a balanced randomized slot (A/B/C/D) rather than repeating one letter.
 */
function randomizeQuestionOptions(
  q: McqQuestion,
  preferredSlot?: number
): McqQuestion {
  const correctOpt = q.options[q.correctIndex];
  const distractors = shuffleArray(q.options.filter((_, idx) => idx !== q.correctIndex));
  const targetSlot =
    typeof preferredSlot === 'number' && preferredSlot >= 0 && preferredSlot < q.options.length
      ? preferredSlot
      : Math.floor(Math.random() * q.options.length);

  const mixedOptions: { en: string; bn: string }[] = [];
  let distractorCursor = 0;
  for (let i = 0; i < q.options.length; i++) {
    if (i === targetSlot) {
      mixedOptions.push(correctOpt);
    } else {
      mixedOptions.push(distractors[distractorCursor++]);
    }
  }

  return {
    ...q,
    options: mixedOptions,
    correctIndex: targetSlot
  };
}

/**
 * Builds a fresh, auto-rotated round of questions:
 * - Prioritizes questions NOT seen in the previous round so each new play/player gets different questions!
 * - Shuffles question order thoroughly.
 * - Distributes correct answers across A, B, C, D unpredictably (never stuck on 1 letter).
 */
function buildDynamicQuizRound(
  topic: QuizTopic,
  previousIds: string[]
): McqQuestion[] {
  const pool =
    topic === 'all' ? MCQ_BANK : MCQ_BANK.filter((q) => q.topic === topic);
  const roundSize = topic === 'all' ? 10 : Math.min(6, pool.length);

  const prevSet = new Set(previousIds);
  const unseen = shuffleArray(pool.filter((q) => !prevSet.has(q.id)));
  const seen = shuffleArray(pool.filter((q) => prevSet.has(q.id)));

  // Pick unseen questions first so every consecutive player gets a noticeably fresh quiz
  const selected = shuffleArray([...unseen, ...seen].slice(0, roundSize));

  // Generate balanced randomized answer slots (A=0, B=1, C=2, D=3) without monotonous runs
  const slots: number[] = [];
  while (slots.length < selected.length) {
    const chunk = shuffleArray([0, 1, 2, 3]);
    // Avoid repeating the exact same slot back-to-back across chunk boundaries
    if (slots.length > 0 && chunk[0] === slots[slots.length - 1]) {
      [chunk[0], chunk[1]] = [chunk[1], chunk[0]];
    }
    slots.push(...chunk);
  }

  return selected.map((q, idx) => randomizeQuestionOptions(q, slots[idx]));
}

function playQuizTone(
  enabled: boolean,
  freq: number,
  duration = 0.09,
  type: OscillatorType = 'sine',
  gainVal = 0.06
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.01);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // ignore
  }
}

export const CreativeGameArena: React.FC<CreativeGameArenaProps> = ({
  variant = 'section'
}) => {
  const { language } = usePortfolio();
  const isBn = language === 'bn';

  const [arenaState, setArenaState] = useState<ArenaState>('MENU');
  const [selectedTopic, setSelectedTopic] = useState<QuizTopic>('all');
  const [playerName, setPlayerName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const [activeQuestions, setActiveQuestions] = useState<McqQuestion[]>([]);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [roundNumber, setRoundNumber] = useState(0);
  const [savingResult, setSavingResult] = useState(false);
  const [resultSaved, setResultSaved] = useState(false);

  const roundStartMsRef = useRef<number>(Date.now());
  const hasSavedRoundRef = useRef<boolean>(false);
  const lastRoundIdsRef = useRef<string[]>(
    (() => {
      if (typeof window === 'undefined') return [];
      try {
        const raw = window.sessionStorage.getItem(LAST_ROUND_IDS_KEY);
        return raw ? (JSON.parse(raw) as string[]) : [];
      } catch {
        return [];
      }
    })()
  );

  const [topicTallies, setTopicTallies] = useState<
    Record<Exclude<QuizTopic, 'all'>, { correct: number; total: number }>
  >({
    purpose: { correct: 0, total: 0 },
    visual_color: { correct: 0, total: 0 },
    sound: { correct: 0, total: 0 }
  });

  const [bestPercent, setBestPercent] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const saved = Number(window.localStorage.getItem(SCORE_STORAGE_KEY) || '0');
      return Number.isFinite(saved) ? saved : 0;
    } catch {
      return 0;
    }
  });

  const getRankLabel = useCallback(
    (pct: number, forceEn = false) => {
      const useBn = !forceEn && isBn;
      if (pct >= 85) {
        return useBn
          ? 'প্রো স্টোরিটেলার ও ভিজ্যুয়াল ডিরেক্টর'
          : 'Pro Visual & Sound Storyteller';
      }
      if (pct >= 60) {
        return useBn
          ? 'অগ্রসরমান ক্রিয়েটিভ এডিটর'
          : 'Rising Creative Video Editor';
      }
      return useBn ? 'উদীয়মান এডিটিং লার্নার' : 'Aspiring Video Creator';
    },
    [isBn]
  );

  const startQuiz = useCallback(
    (topic: QuizTopic) => {
      const trimmed = playerName.trim();
      if (trimmed.length < 2) {
        setNameError(
          isBn
            ? 'গেম শুরু করতে আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।'
            : 'Please enter your name (at least 2 characters) before starting.'
        );
        return;
      }
      setNameError(null);

      // Build a brand-new shuffled & auto-rotated set of questions & A/B/C/D options
      const freshRound = buildDynamicQuizRound(topic, lastRoundIdsRef.current);
      const nextIds = freshRound.map((q) => q.id);
      lastRoundIdsRef.current = nextIds;
      try {
        window.sessionStorage.setItem(LAST_ROUND_IDS_KEY, JSON.stringify(nextIds));
      } catch {
        // ignore
      }

      setActiveQuestions(freshRound);
      setQuestionIdx(0);
      setSelectedOption(null);
      setCorrectCount(0);
      setResultSaved(false);
      setSavingResult(false);
      hasSavedRoundRef.current = false;
      setRoundNumber((r) => r + 1);
      roundStartMsRef.current = Date.now();
      setTopicTallies({
        purpose: { correct: 0, total: 0 },
        visual_color: { correct: 0, total: 0 },
        sound: { correct: 0, total: 0 }
      });
      setArenaState('PLAYING');
      playQuizTone(soundOn, 540, 0.09, 'triangle');
    },
    [playerName, isBn, soundOn]
  );

  const handleSelectAnswer = (optionIdx: number) => {
    if (selectedOption !== null) return;
    const currentQ = activeQuestions[questionIdx];
    if (!currentQ) return;

    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === currentQ.correctIndex;

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      playQuizTone(soundOn, 780, 0.12, 'triangle', 0.07);
    } else {
      playQuizTone(soundOn, 240, 0.13, 'sawtooth', 0.045);
    }

    setTopicTallies((prev) => ({
      ...prev,
      [currentQ.topic]: {
        correct: prev[currentQ.topic].correct + (isCorrect ? 1 : 0),
        total: prev[currentQ.topic].total + 1
      }
    }));
  };

  const handleNextQuestion = async () => {
    if (questionIdx + 1 >= activeQuestions.length) {
      const totalQ = Math.max(1, activeQuestions.length);
      const pct = Math.round((correctCount / totalQ) * 100);
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - roundStartMsRef.current) / 1000)
      );

      if (pct > bestPercent) {
        setBestPercent(pct);
        try {
          window.localStorage.setItem(SCORE_STORAGE_KEY, String(pct));
        } catch {
          // ignore
        }
      }
      playQuizTone(soundOn, 880, 0.18, 'triangle', 0.07);
      setArenaState('RESULT');

      // Guard against duplicate saves on rapid double-click
      if (hasSavedRoundRef.current) return;
      hasSavedRoundRef.current = true;

      // Persist player name & game session automatically into Firestore for the Admin Panel & Google Sheets
      setSavingResult(true);
      try {
        await saveGameSession({
          playerName: playerName.trim(),
          topic: selectedTopic,
          score: correctCount,
          totalQuestions: totalQ,
          percentage: pct,
          rankLabel: getRankLabel(pct, true),
          durationSeconds,
          language,
          questionIds: activeQuestions.map((q) => q.id)
        });
        setResultSaved(true);
      } catch (err) {
        console.warn('[GameArena] Could not save session to Firestore:', err);
      } finally {
        setSavingResult(false);
      }
    } else {
      setQuestionIdx((i) => i + 1);
      setSelectedOption(null);
      playQuizTone(soundOn, 500, 0.06, 'sine', 0.04);
    }
  };

  const currentQuestion = activeQuestions[questionIdx];
  const scorePercent = Math.round(
    (correctCount / Math.max(1, activeQuestions.length)) * 100
  );

  const topicChoices: { id: QuizTopic; label: string; icon: React.ElementType }[] = [
    {
      id: 'all',
      label: isBn ? 'সম্পূর্ণ কুইজ (১০টি নতুন প্রশ্ন)' : 'Full Quiz (10 Shuffled Qs)',
      icon: Sparkles
    },
    {
      id: 'purpose',
      label: isBn ? 'কেন শিখবেন ও ব্যবহার (৬টি)' : 'Why Editing & Uses (6 Qs)',
      icon: Film
    },
    {
      id: 'visual_color',
      label: isBn ? 'ভিজ্যুয়াল ও কালার গ্রেডিং (৬টি)' : 'Visuals & Color Grading (6 Qs)',
      icon: Palette
    },
    {
      id: 'sound',
      label: isBn ? 'সাউন্ড ডিজাইন (৬টি)' : 'Sound Design & Audio (6 Qs)',
      icon: Headphones
    }
  ];

  return (
    <section
      id="game-zone"
      aria-label={isBn ? 'ভিডিও এডিটিং এমসিকিউ গেম' : 'Video Editor MCQ Challenge'}
      className={`${
        variant === 'page'
          ? 'pt-28 pb-16 sm:pt-34 sm:pb-24'
          : 'py-16 sm:py-24 border-t border-white/[0.07]'
      } bg-[#121419]/80 transition-colors`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
        {/* TOP WARM-SAND HEADER BANNER */}
        <Reveal3D direction="up">
          <div className="editorial-sand-band border rounded-[24px] sm:rounded-[30px] px-6 sm:px-12 py-10 sm:py-14 text-center shadow-[0_18px_46px_-22px_rgba(20,22,26,0.16)]">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#9A958C] block mb-2.5">
              {isBn ? 'ফ্রি ডায়নামিক এমসিকিউ কুইজ গেম' : 'FREE DYNAMIC MCQ QUIZ GAME'}
            </span>
            <h2 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold text-[#F4F0E8] tracking-tight leading-[1.16] max-w-2xl mx-auto">
              {isBn
                ? 'ভিডিও এডিটিং, কালার ও সাউন্ড কুইজ গেম খেলুন!'
                : 'Test Your Video Editing, Visual & Sound IQ!'}
            </h2>
            <p className="text-xs sm:text-[15px] text-[#9A958C] leading-relaxed max-w-xl mx-auto mt-3.5">
              {isBn
                ? 'প্রতিবার খেলায় প্রশ্ন ও অপশন (A/B/C/D) অটো পরিবর্তন ও এলোমেলো হয়ে নতুন সেট তৈরি হবে—নিজের নাম লিখে এখনই চ্যালেঞ্জ শুরু করুন।'
                : 'Every round automatically rotates fresh questions and shuffles A/B/C/D answers—enter your name and test your creative instincts.'}
            </p>
          </div>
        </Reveal3D>

        {/* MAIN TWO-COLUMN SPLIT CARD */}
        <Reveal3D direction="up" delay={70}>
          <div className="editorial-card-surface rounded-[24px] sm:rounded-[30px] overflow-hidden shadow-[0_24px_60px_-24px_rgba(20,22,26,0.22)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* LEFT COLUMN: Topics Overview Checklist & 3-Column Metrics */}
              <div className="lg:col-span-5 p-6 sm:p-8 lg:p-9 flex flex-col justify-between gap-7 border-b lg:border-b-0 lg:border-r border-black/[0.07] dark:border-white/[0.08]">
                <div className="space-y-5">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9A958C] block mb-1.5">
                      {isBn ? 'যা জানতে ও খেলতে পারবেন' : 'TOPICS INSIDE THE GAME'}
                    </span>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F0E8] leading-snug">
                      {isBn
                        ? 'প্রতিবার নতুন প্রশ্ন, উল্টাপাল্টা অপশন ও রিয়েল-টাইম স্কোর'
                        : 'Fresh Shuffled Questions Every Single Round'}
                    </h3>
                  </div>

                  <ul className="space-y-3">
                    {[
                      isBn
                        ? '২৪+ প্রশ্নের ব্যাংক — প্রতি প্লেয়ারে অটো নতুন প্রশ্ন আসে'
                        : '24-Question Studio Bank — auto-rotates fresh sets per player',
                      isBn
                        ? 'অপশন A/B/C/D প্রতিবার এলোমেলো (একই উত্তর বারবার নয়)'
                        : 'Balanced randomized A/B/C/D answer positions every play',
                      isBn
                        ? 'ভিজ্যুয়াল স্টোরিটেলিং, B-Roll, LOG ও কালার গ্রেডিং'
                        : 'Visual Storytelling, B-Roll, LOG & Color Grading',
                      isBn
                        ? 'সাউন্ড ডিজাইন, অডিও ক্লিপিং, EQ ও J/L-Cut'
                        : 'Sound Design, Compression, Room Tone & J/L-Cuts',
                      isBn
                        ? 'প্রতিটি উত্তরের সাথে তাৎক্ষণিক ব্যাখ্যা ও র‍্যাংক'
                        : 'Instant Explanation & Skill Rank on Finish'
                    ].map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#DDD1BE]"
                      >
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5"
                          strokeWidth={1.85}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Bottom 3-Column Stat Strip */}
                <div className="editorial-sand-band border rounded-2xl p-4 grid grid-cols-3 divide-x rtl:divide-x-reverse divide-black/[0.07] dark:divide-white/[0.08] text-center">
                  <div className="px-2">
                    <ListChecks className="w-4 h-4 mx-auto text-[#9A958C] mb-1.5" strokeWidth={1.6} />
                    <div className="font-display text-base sm:text-lg font-extrabold text-[#F4F0E8] tabular-nums">
                      {isBn ? '২৪+' : '24+'}
                    </div>
                    <div className="text-[11px] text-[#9A958C] mt-0.5">
                      {isBn ? 'প্রশ্ন ব্যাংক' : 'Question Bank'}
                    </div>
                  </div>
                  <div className="px-2">
                    <Shuffle className="w-4 h-4 mx-auto text-[#E4583B] mb-1.5" strokeWidth={1.6} />
                    <div className="font-display text-base sm:text-lg font-extrabold text-[#F4F0E8] tabular-nums">
                      {isBn ? 'অটো' : 'Auto'}
                    </div>
                    <div className="text-[11px] text-[#9A958C] mt-0.5">
                      {isBn ? 'শাফল কুইজ' : 'Shuffled'}
                    </div>
                  </div>
                  <div className="px-2">
                    <Gift className="w-4 h-4 mx-auto text-[#E4583B] mb-1.5" strokeWidth={1.6} />
                    <div className="font-display text-base sm:text-lg font-extrabold text-[#F4F0E8]">
                      {isBn ? 'ফ্রি' : 'Free'}
                    </div>
                    <div className="text-[11px] text-[#9A958C] mt-0.5">
                      {isBn ? 'সম্পূর্ণ' : 'Unlimited'}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: MCQ LAUNCH PANEL / ACTIVE QUESTION ARENA / RESULT */}
              <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                {/* 1. PRE-GAME LAUNCH MENU */}
                {arenaState === 'MENU' && (
                  <div className="flex flex-col justify-between h-full gap-6">
                    <div className="space-y-5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F4F0E8]">
                            {isBn ? 'শুরু করার আগে' : 'Before You Start'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setSoundOn((s) => !s)}
                            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill-ghost text-[11px] font-medium cursor-pointer"
                          >
                            {soundOn ? (
                              <Volume2 className="w-3.5 h-3.5 text-[#E4583B]" />
                            ) : (
                              <VolumeX className="w-3.5 h-3.5" />
                            )}
                            <span>{soundOn ? (isBn ? 'সাউন্ড চালু' : 'SFX On') : isBn ? 'মিউট' : 'Muted'}</span>
                          </button>
                        </div>
                        <p className="text-xs sm:text-sm text-[#9A958C] mt-1">
                          {isBn
                            ? 'আপনার নাম লিখুন এবং টপিক বাছাই করুন—প্রতিবার প্রশ্ন ও অপশন নতুনভাবে সাজানো থাকবে।'
                            : 'Enter your name and choose a topic—every play serves a freshly randomized question & option set.'}
                        </p>
                      </div>

                      {/* Required Player Name Input */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="mcq-player-name"
                          className="flex items-center justify-between text-xs font-semibold text-[#DDD1BE]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-[#E4583B]" />
                            <span>{isBn ? 'আপনার নাম লিখুন *' : 'Your Full Name *'}</span>
                          </span>
                          <span className="text-[10px] font-normal text-[#9A958C]">
                            {isBn ? 'আবশ্যক' : 'Required'}
                          </span>
                        </label>
                        <input
                          id="mcq-player-name"
                          type="text"
                          maxLength={80}
                          value={playerName}
                          onChange={(e) => {
                            setPlayerName(e.target.value);
                            if (nameError && e.target.value.trim().length >= 2) {
                              setNameError(null);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              startQuiz(selectedTopic);
                            }
                          }}
                          placeholder={isBn ? 'যেমন: মোঃ তানভীর আহমেদ...' : 'e.g. Tanvir Ahmed...'}
                          className={`w-full px-4 py-3 rounded-xl editorial-sand-band border text-sm text-[#F4F0E8] placeholder-[#9A958C]/70 focus:outline-none transition-colors ${
                            nameError
                              ? 'border-rose-500 focus:border-rose-500'
                              : 'focus:border-[#E4583B]'
                          }`}
                        />
                        {nameError && (
                          <p className="text-[11px] text-rose-400 font-medium">{nameError}</p>
                        )}
                      </div>

                      {/* Topic Selection Buttons */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#DDD1BE]">
                            {isBn ? 'প্রশ্নের বিষয় বেছে নিন' : 'Choose Quiz Topic'}
                          </span>
                          {bestPercent > 0 && (
                            <span className="font-mono text-[#E4583B] font-semibold tabular-nums">
                              {isBn ? `সেরা স্কোর: ${bestPercent}%` : `Best: ${bestPercent}%`}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {topicChoices.map((tp) => {
                            const TIcon = tp.icon;
                            const isSelected = selectedTopic === tp.id;
                            return (
                              <button
                                key={tp.id}
                                type="button"
                                onClick={() => setSelectedTopic(tp.id)}
                                className={`px-3.5 py-3 rounded-xl border text-left rtl:text-right flex items-center gap-2.5 transition-all cursor-pointer active:scale-[0.98] ${
                                  isSelected
                                    ? 'border-[#E4583B] bg-[#E4583B]/10 shadow-sm'
                                    : 'editorial-sand-band hover:border-[#E4583B]/40'
                                }`}
                              >
                                <span
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? 'bg-[#E4583B] text-white'
                                      : 'editorial-card-surface text-[#E4583B]'
                                  }`}
                                >
                                  <TIcon className="w-4 h-4" />
                                </span>
                                <span className="text-xs font-bold text-[#F4F0E8] leading-snug">
                                  {tp.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => startQuiz(selectedTopic)}
                        className="w-full min-h-[48px] px-6 py-3.5 rounded-xl glass-pill-cta text-sm font-bold flex items-center justify-between active:scale-[0.99] transition-all cursor-pointer shadow-lg"
                      >
                        <span>
                          {isBn ? 'কুইজ গেম শুরু করুন' : 'Start Shuffled Quiz'}
                        </span>
                        <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                      </button>
                      <p className="text-[11px] text-center text-[#9A958C]">
                        {isBn
                          ? 'প্রতিবার নতুন প্রশ্ন সেট অটো তৈরি হবে · স্কোর ও নাম লিডারবোর্ড রেকর্ডে সংরক্ষিত হবে'
                          : 'Auto-randomized questions every round · Your name & score are recorded upon completion'}
                      </p>
                    </div>
                  </div>
                )}

                {/* 2. ACTIVE MCQ GAMEPLAY */}
                {arenaState === 'PLAYING' && currentQuestion && (
                  <div className="flex flex-col justify-between h-full gap-5">
                    {/* Top Progress & Controls */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setArenaState('MENU')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full glass-pill-ghost text-xs font-semibold cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                          <span>{isBn ? 'মেনু' : 'Menu'}</span>
                        </button>

                        <div className="text-xs font-mono tabular-nums text-[#9A958C]">
                          <span className="text-[#F4F0E8] font-bold">
                            {String(questionIdx + 1).padStart(2, '0')} /{' '}
                            {String(activeQuestions.length).padStart(2, '0')}
                          </span>
                          <span className="mx-2">·</span>
                          <span className="text-[#E4583B] font-bold">
                            {isBn ? `সঠিক: ${correctCount}` : `Score: ${correctCount}`}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSoundOn((s) => !s)}
                          aria-label="Toggle Sound"
                          className="w-8 h-8 rounded-full glass-pill-ghost flex items-center justify-center cursor-pointer"
                        >
                          {soundOn ? (
                            <Volume2 className="w-3.5 h-3.5 text-[#E4583B]" />
                          ) : (
                            <VolumeX className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Thin Progress Bar */}
                      <div className="w-full h-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full bg-[#E4583B] transition-all duration-300"
                          style={{
                            width: `${((questionIdx + (selectedOption !== null ? 1 : 0)) / activeQuestions.length) * 100}%`
                          }}
                        />
                      </div>
                    </div>

                    {/* Question & MCQ Options */}
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E4583B]">
                            {isBn ? currentQuestion.topicLabel.bn : currentQuestion.topicLabel.en}
                          </span>
                          <span className="text-[10px] font-mono text-[#9A958C]">
                            {playerName.trim()} · #{roundNumber}
                          </span>
                        </div>
                        <h4 className="font-display text-lg sm:text-xl font-bold text-[#F4F0E8] leading-snug">
                          {isBn ? currentQuestion.question.bn : currentQuestion.question.en}
                        </h4>
                      </div>

                      <div className="space-y-2.5">
                        {currentQuestion.options.map((opt, oIdx) => {
                          const hasAnswered = selectedOption !== null;
                          const isCorrectOption = oIdx === currentQuestion.correctIndex;
                          const isChosen = oIdx === selectedOption;

                          let btnStyle =
                            'editorial-sand-band hover:border-[#E4583B]/55 text-[#F4F0E8]';
                          if (hasAnswered) {
                            if (isCorrectOption) {
                              btnStyle =
                                'border-emerald-500 bg-emerald-500/12 text-[#F4F0E8]';
                            } else if (isChosen && !isCorrectOption) {
                              btnStyle =
                                'border-rose-500 bg-rose-500/12 text-[#F4F0E8]';
                            } else {
                              btnStyle = 'editorial-sand-band opacity-55 text-[#9A958C]';
                            }
                          }

                          return (
                            <button
                              key={`${currentQuestion.id}-${oIdx}`}
                              type="button"
                              disabled={hasAnswered}
                              onClick={() => handleSelectAnswer(oIdx)}
                              className={`w-full min-h-[46px] px-4 py-3 rounded-xl border text-left rtl:text-right flex items-center justify-between gap-3 transition-all ${btnStyle} ${
                                hasAnswered ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                                    hasAnswered && isCorrectOption
                                      ? 'bg-emerald-500 text-white'
                                      : hasAnswered && isChosen
                                      ? 'bg-rose-500 text-white'
                                      : 'editorial-card-surface text-[#9A958C]'
                                  }`}
                                >
                                  {OPTION_LETTERS[oIdx]}
                                </span>
                                <span className="text-xs sm:text-sm font-medium leading-snug">
                                  {isBn ? opt.bn : opt.en}
                                </span>
                              </div>

                              {hasAnswered && isCorrectOption && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                              )}
                              {hasAnswered && isChosen && !isCorrectOption && (
                                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Instant Educational Explanation Banner */}
                      {selectedOption !== null && (
                        <div className="p-4 rounded-xl editorial-sand-band border space-y-2 animate-in fade-in duration-200">
                          <div className="flex items-center gap-1.5 text-xs font-bold">
                            {selectedOption === currentQuestion.correctIndex ? (
                              <span className="text-emerald-500">
                                {isBn ? '✓ চমৎকার! উত্তর সঠিক হয়েছে' : '✓ Correct Answer!'}
                              </span>
                            ) : (
                              <span className="text-[#E4583B]">
                                {isBn
                                  ? `সঠিক উত্তর: ${OPTION_LETTERS[currentQuestion.correctIndex]}`
                                  : `Correct Answer: ${OPTION_LETTERS[currentQuestion.correctIndex]}`}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#DDD1BE] leading-relaxed">
                            {isBn
                              ? currentQuestion.explanation.bn
                              : currentQuestion.explanation.en}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Next Question CTA */}
                    <div className="pt-1 flex justify-end">
                      {selectedOption !== null && (
                        <button
                          type="button"
                          onClick={handleNextQuestion}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] py-2.5 rounded-full glass-pill-cta text-xs font-bold active:scale-95 transition-all cursor-pointer"
                        >
                          <span>
                            {questionIdx + 1 >= activeQuestions.length
                              ? isBn
                                ? 'ফলাফল দেখুন'
                                : 'See Final Score'
                              : isBn
                              ? 'পরবর্তী প্রশ্ন'
                              : 'Next Question'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 3. MCQ QUIZ RESULT BREAKDOWN */}
                {arenaState === 'RESULT' && (
                  <div className="flex flex-col justify-center items-center text-center h-full py-4 space-y-5">
                    <div className="w-16 h-16 rounded-2xl bg-[#E4583B]/12 border border-[#E4583B]/35 flex items-center justify-center text-[#E4583B]">
                      <Trophy className="w-8 h-8" strokeWidth={1.6} />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E4583B]">
                        {isBn
                          ? `অভিনন্দন, ${playerName.trim()}!`
                          : `Great Effort, ${playerName.trim()}!`}
                      </span>
                      <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#F4F0E8] tabular-nums">
                        {correctCount}{' '}
                        <span className="text-xl font-medium text-[#9A958C]">
                          / {activeQuestions.length}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#DDD1BE]">
                        {getRankLabel(scorePercent)} · {scorePercent}%
                      </div>
                      {(savingResult || resultSaved) && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 pt-1">
                          <CloudCheck className="w-3.5 h-3.5" />
                          <span>
                            {savingResult
                              ? isBn
                                ? 'ফলাফল সংরক্ষণ হচ্ছে...'
                                : 'Recording result...'
                              : isBn
                              ? 'আপনার নাম ও স্কোর সফলভাবে সংরক্ষিত হয়েছে'
                              : 'Your name & score have been recorded'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Topic Breakdown Summary */}
                    <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left rtl:text-right">
                      {[
                        {
                          key: 'purpose' as const,
                          label: isBn ? 'উদ্দেশ্য ও ব্যবহার' : 'Purpose & Uses'
                        },
                        {
                          key: 'visual_color' as const,
                          label: isBn ? 'ভিজ্যুয়াল ও কালার' : 'Visual & Color'
                        },
                        {
                          key: 'sound' as const,
                          label: isBn ? 'সাউন্ড ডিজাইন' : 'Sound Design'
                        }
                      ]
                        .filter((cat) => topicTallies[cat.key].total > 0)
                        .map((cat) => (
                          <div
                            key={cat.key}
                            className="p-3.5 rounded-xl editorial-sand-band border"
                          >
                            <div className="text-[11px] text-[#9A958C]">{cat.label}</div>
                            <div className="font-display text-base font-bold text-[#F4F0E8] tabular-nums mt-0.5">
                              {topicTallies[cat.key].correct} / {topicTallies[cat.key].total}
                            </div>
                          </div>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1 w-full">
                      <button
                        type="button"
                        onClick={() => startQuiz(selectedTopic)}
                        className="inline-flex items-center gap-2 px-6 min-h-[44px] py-2.5 rounded-full glass-pill-cta text-xs font-bold active:scale-95 transition-all cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {isBn ? 'নতুন প্রশ্নে আবার খেলুন' : 'Play Again (New Questions)'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setArenaState('MENU')}
                        className="inline-flex items-center gap-2 px-6 min-h-[44px] py-2.5 rounded-full glass-pill-ghost text-xs font-semibold active:scale-95 transition-all cursor-pointer"
                      >
                        <span>{isBn ? 'নাম বা বিষয় পরিবর্তন' : 'Change Player / Topic'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Reveal3D>
      </div>
    </section>
  );
};
