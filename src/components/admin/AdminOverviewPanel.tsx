import React from 'react';
import {
  Sparkles,
  Film,
  Image as ImageIcon,
  Briefcase,
  Wrench,
  Trash2,
  Eye,
  EyeOff,
  ArrowUpRight,
  RotateCcw,
  Download,
  Undo2,
  Redo2,
  Sliders,
  Mail,
  User as UserIcon,
  GraduationCap,
  Palette,
  Gamepad2,
  Bot
} from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import { useDesignOverrides } from '../../context/DesignOverridesContext';
import { HomeSectionId } from '../../types/portfolio';
import { LivePageView } from './liveEdit/ThemeLiveEditView';

interface AdminOverviewPanelProps {
  onNavigateTab: (tab: string) => void;
  onOpenLiveEdit: (page?: LivePageView) => void;
  leadsCount: number;
}

const HOME_SECTION_LABELS: { id: HomeSectionId; label: string; bn: string; tab: string; livePage: LivePageView }[] = [
  { id: 'caseStudies', label: 'Case Studies & Real Results', bn: 'কেস স্টাডি সেকশন', tab: 'case-studies', livePage: 'home' },
  { id: 'videoShowcase', label: 'Video & Motion Showcase', bn: 'ভিডিও এডিটিং শোকেস', tab: 'videos', livePage: 'videos' },
  { id: 'graphicShowcase', label: 'Graphic Poster Showcase', bn: 'গ্রাফিক ডিজাইন শোকেস', tab: 'projects', livePage: 'design' },
  { id: 'aboutPreview', label: 'About & Editing Toolkit', bn: 'অ্যাবাউট ও টুলকিট', tab: 'about', livePage: 'about' },
  { id: 'trustTestimonials', label: 'Stats & Client Reviews', bn: 'ক্লায়েন্ট রিভিউ ও স্ট্যাটস', tab: 'stats-testimonials', livePage: 'home' },
  { id: 'overviewDirectory', label: 'Portfolio Directory & Links', bn: 'পোর্টফোলিও ডিরেক্টরি', tab: 'channels', livePage: 'home' }
];

export const AdminOverviewPanel: React.FC<AdminOverviewPanelProps> = ({
  onNavigateTab,
  onOpenLiveEdit,
  leadsCount
}) => {
  const {
    draftPortfolio,
    updateDraft,
    trashBin,
    canUndoDraft,
    canRedoDraft,
    undoDraft,
    redoDraft,
    revertDraftToPublished,
    exportPortfolioBackup,
    cloudSyncStatus
  } = usePortfolio();

  const { overrides, domOverrides, deletedLayers } = useDesignOverrides();

  const hiddenElementsCount = Object.values(overrides).filter((o) => o.hidden).length;
  const hiddenDomCount = Object.values(domOverrides).filter((o) => o.hidden).length;
  const totalTrashCount = trashBin.length + hiddenElementsCount + hiddenDomCount + deletedLayers.length;

  const totalLiveEdits = Object.keys(overrides).length + Object.keys(domOverrides).length;

  const stats = [
    {
      label: 'Graphic Projects',
      bn: 'গ্রাফিক প্রজেক্ট',
      value: draftPortfolio.projects?.length || 0,
      icon: ImageIcon,
      tab: 'projects'
    },
    {
      label: 'Video Showcase',
      bn: 'ভিডিও প্রজেক্ট',
      value: draftPortfolio.videos?.length || 0,
      icon: Film,
      tab: 'videos'
    },
    {
      label: 'Case Studies',
      bn: 'কেস স্টাডি',
      value: draftPortfolio.caseStudies?.length || 0,
      icon: Briefcase,
      tab: 'case-studies'
    },
    {
      label: 'Skills & Services',
      bn: 'স্কিল ও সার্ভিস',
      value: (draftPortfolio.skills?.length || 0) + (draftPortfolio.services?.length || 0),
      icon: Wrench,
      tab: 'skills'
    },
    {
      label: 'Client Leads',
      bn: 'ক্লায়েন্ট মেসেজ',
      value: leadsCount,
      icon: Mail,
      tab: 'leads'
    },
    {
      label: 'Recycle Bin',
      bn: 'রিসাইকেল বিন',
      value: totalTrashCount,
      icon: Trash2,
      tab: 'trash',
      highlight: totalTrashCount > 0
    }
  ];

  const allSectionShortcuts: {
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    tab: string;
    livePage: LivePageView;
  }[] = [
    { title: 'Hero & Identity', desc: 'Name, headline, avatar, counters & CTA buttons', icon: UserIcon, tab: 'hero', livePage: 'home' },
    { title: 'About & Biography', desc: 'Story, multilingual bio & portrait image', icon: UserIcon, tab: 'about', livePage: 'about' },
    { title: 'Education & Training', desc: 'Academic records & professional institutes', icon: GraduationCap, tab: 'education', livePage: 'about' },
    { title: 'Theme, Colors & Fonts', desc: 'Brand palette, Bangla/English fonts & visitor modes', icon: Palette, tab: 'theme', livePage: 'home' },
    { title: 'AI Chatbot & Knowledge', desc: 'Pending unanswered questions, clusters & knowledge base editor', icon: Bot, tab: 'ai-chatbot', livePage: 'home' },
    { title: 'Game Data & Google Sheet', desc: 'All quiz players, scores, ranks & live Google Sheet sync', icon: Gamepad2, tab: 'game-data', livePage: 'home' },
    { title: 'Contact, Socials & Footer', desc: 'Email, Telegram, links, inquiry form & copyright', icon: Mail, tab: 'contact', livePage: 'contact' },
    { title: 'Site Title & Security', desc: 'Browser title, monogram & password settings', icon: Sliders, tab: 'branding', livePage: 'home' }
  ];

  return (
    <div className="space-y-8">
      {/* Studio Command Header */}
      <div className="pb-6 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[#A7A298]">
            Studio Command Center &middot; {cloudSyncStatus}
          </p>
          <h2 className="text-2xl font-semibold text-white tracking-tight">
            Manage &amp; Live Edit Your Website
          </h2>
          <p className="text-xs text-[#A7A298] max-w-2xl leading-relaxed">
            এখান থেকে আপনার ওয়েবসাইটের প্রতিটি লেখা, অক্ষর, কলাম, ছবি, ভিডিও এবং সেকশন সহজেই লাইভ এডিট করতে পারবেন। ভুল করে কিছু ডিলিট হয়ে গেলে Recycle Bin থেকে যেকোনো সময় ফিরিয়ে আনা যাবে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenLiveEdit('home')}
            className="px-4 py-2.5 rounded-xl bg-[#E4583B] hover:bg-[#D0492D] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Open Live Visual Editor</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('trash')}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              totalTrashCount > 0
                ? 'bg-rose-500/10 border-rose-500/35 text-rose-300 hover:bg-rose-500/20'
                : 'bg-[#171A21] border-white/[0.09] text-[#D7D2C8] hover:text-white'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Recycle Bin ({totalTrashCount})</span>
          </button>
        </div>
      </div>

      {/* Real Inventory Metrics Grid (Every tile navigates to its section) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={() => onNavigateTab(stat.tab)}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer group ${
                stat.highlight
                  ? 'bg-rose-500/[0.06] border-rose-500/30 hover:border-rose-400/50'
                  : 'bg-[#0B0C10] border-white/[0.08] hover:border-white/[0.2]'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Icon
                  className={`w-4 h-4 ${
                    stat.highlight ? 'text-rose-400' : 'text-[#A7A298] group-hover:text-white'
                  }`}
                />
                <ArrowUpRight className="w-3.5 h-3.5 text-white/25 group-hover:text-white/75 transition-colors" />
              </div>
              <div className="text-2xl font-semibold text-white tabular-nums">{stat.value}</div>
              <div className="text-xs font-medium text-[#D7D2C8] mt-0.5 truncate">{stat.label}</div>
              <div className="text-[11px] text-[#8E8A82] truncate">{stat.bn}</div>
            </button>
          );
        })}
      </div>

      {/* Direct Live Edit Page Launcher */}
      <div className="p-5 rounded-xl bg-[#0B0C10] border border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Direct Live Edit by Page &middot; {totalLiveEdits} Active Visual Edits
            </h3>
            <p className="text-xs text-[#8E8A82]">
              যেকোনো পেজ সিলেক্ট করে সরাসরি ওয়েবসাইটের ওপর ক্লিক করে অক্ষর, শব্দ, কলাম ও সেকশন এডিট করুন
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenLiveEdit('all')}
            className="text-xs font-medium text-[#E4583B] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span>Edit All Sections Together</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {(
            [
              { id: 'home', label: 'Home Page', bn: 'হোম পেজ' },
              { id: 'about', label: 'About & CV', bn: 'অ্যাবাউট ও সিভি' },
              { id: 'videos', label: 'Videos', bn: 'ভিডিও সেকশন' },
              { id: 'design', label: 'Design & Posters', bn: 'গ্রাফিক ডিজাইন' },
              { id: 'skills', label: 'Skills & Services', bn: 'স্কিল ও সার্ভিস' },
              { id: 'contact', label: 'Contact & Footer', bn: 'কন্টাক্ট ও ফুটার' }
            ] as { id: LivePageView; label: string; bn: string }[]
          ).map((pg) => (
            <button
              key={pg.id}
              type="button"
              onClick={() => onOpenLiveEdit(pg.id)}
              className="px-3 py-2.5 rounded-lg bg-[#14171E] hover:bg-[#1C202A] border border-white/[0.08] hover:border-[#E4583B]/50 text-left transition-colors cursor-pointer"
            >
              <div className="text-xs font-semibold text-[#F4F0E8] truncate">{pg.label}</div>
              <div className="text-[11px] text-[#8E8A82] truncate">{pg.bn}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Home Sections Live Control Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Homepage Sections Control</h3>
            <p className="text-xs text-[#8E8A82]">
              Toggle any section visible/hidden or jump straight to its content editor
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] divide-y divide-white/[0.06] overflow-hidden">
          {HOME_SECTION_LABELS.map((sec) => {
            const isVisible =
              (draftPortfolio.homeSectionVisibility as Record<string, boolean> | undefined)?.[sec.id] !== false;
            return (
              <div
                key={sec.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F4F0E8] flex items-center gap-2">
                    <span>{sec.label}</span>
                    <span className="text-[11px] font-normal text-[#8E8A82]">
                      &middot; {isVisible ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8E8A82]">{sec.bn}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((prev) => ({
                        ...prev,
                        homeSectionVisibility: {
                          ...(prev.homeSectionVisibility || {}),
                          [sec.id]: !isVisible
                        }
                      }))
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isVisible
                        ? 'bg-[#14171E] border-white/[0.08] text-emerald-300 hover:border-white/20'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{isVisible ? 'Visible' : 'Hidden'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateTab(sec.tab)}
                    className="px-3 py-1.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#EAE5DC] whitespace-nowrap cursor-pointer"
                  >
                    Edit Form
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenLiveEdit(sec.livePage)}
                    className="px-3 py-1.5 rounded-lg bg-[#E4583B]/15 hover:bg-[#E4583B]/25 border border-[#E4583B]/35 text-xs font-medium text-[#F4F0E8] whitespace-nowrap cursor-pointer"
                  >
                    Live Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* All Other Sections Quick Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-white">All Content &amp; Configuration Modules</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {allSectionShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-4 rounded-xl bg-[#0B0C10] border border-white/[0.08] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-[#171A21] border border-white/[0.07] text-[#E4583B] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">{item.title}</div>
                    <p className="text-[11px] text-[#8E8A82] mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => onNavigateTab(item.tab)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs font-medium text-[#F4F0E8] cursor-pointer"
                  >
                    Open Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLiveEdit(item.livePage)}
                    className="py-1.5 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-[#D7D2C8] cursor-pointer"
                  >
                    Live
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Safety Net & Recovery Controls */}
      <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-semibold text-white">Safety Net &amp; History</h3>
          <p className="text-[11px] text-[#8E8A82]">
            Undo recent edits, recover from Recycle Bin, or revert draft back to currently live version.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={undoDraft}
            disabled={!canUndoDraft}
            className="px-3 py-1.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs text-[#F4F0E8] inline-flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={redoDraft}
            disabled={!canRedoDraft}
            className="px-3 py-1.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs text-[#F4F0E8] inline-flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>
          <button
            type="button"
            onClick={revertDraftToPublished}
            className="px-3 py-1.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs text-amber-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Revert to Live</span>
          </button>
          <button
            type="button"
            onClick={exportPortfolioBackup}
            className="px-3 py-1.5 rounded-lg bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs text-[#D7D2C8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Backup</span>
          </button>
        </div>
      </div>
    </div>
  );
};
