import React from 'react';
import { resolveAssetUrl } from '../../utils/assetUrl';

interface EmblemProps {
  className?: string;
  variant?: 'card' | 'compact';
}

const ASSUNNAH_FOUNDATION_PNG = '/assets/aistudio/Screenshot_2026-11-16_203536_deb463f1.png';
const ASSUNNAH_SKILL_PNG = '/assets/aistudio/Screenshot_2026-11-14_193652_8e9962cd.png';
const TAMIRUL_MILLAT_PNG = '/assets/aistudio/14-hd_b9be36b4.png';
const NUGOR_TECH_IT_PNG = '/assets/aistudio/Nugor_Tach_IT__c19d1822.png';

/**
 * Official Nugor Tech IT Logo (User-provided official logo on clean white surface frame)
 */
export const NugorTechItLogo: React.FC<EmblemProps> = ({
  className = '',
  variant = 'card'
}) => {
  const isCompact = variant === 'compact';
  return (
    <div
      className={`inline-flex items-center justify-center bg-white border border-orange-400/50 shadow-[0_0_18px_-2px_rgba(255,115,29,0.52),0_0_12px_-3px_rgba(14,165,233,0.42)] overflow-hidden select-none shrink-0 ${
        isCompact ? 'h-9 px-2.5 py-1 rounded-lg' : 'h-14 px-3.5 py-2 rounded-xl'
      } ${className}`}
    >
      <img
        src={resolveAssetUrl(NUGOR_TECH_IT_PNG)}
        alt="Nugor Tech IT Official Logo"
        referrerPolicy="no-referrer"
        loading="lazy"
        className={`${isCompact ? 'h-7' : 'h-10'} w-auto max-w-full object-contain`}
      />
    </div>
  );
};

/**
 * Official As-Sunnah Foundation Logo (Crisp PNG inside matched deep forest green shield)
 */
export const AsSunnahFoundationLogo: React.FC<EmblemProps> = ({
  className = '',
  variant = 'card'
}) => {
  const isCompact = variant === 'compact';
  return (
    <div
      className={`inline-flex items-center justify-center bg-[#0F271D] border border-emerald-400/45 shadow-[0_0_18px_-3px_rgba(16,185,129,0.5)] overflow-hidden select-none shrink-0 ${
        isCompact ? 'h-8 px-2 rounded-lg' : 'h-14 px-3 py-1.5 rounded-xl'
      } ${className}`}
    >
      <img
        src={resolveAssetUrl(ASSUNNAH_FOUNDATION_PNG)}
        alt="As-Sunnah Foundation Official Logo"
        referrerPolicy="no-referrer"
        loading="lazy"
        className={`${isCompact ? 'h-6' : 'h-11'} w-auto max-w-full object-contain`}
        style={{ imageRendering: 'auto' }}
      />
    </div>
  );
};

/**
 * Official As-Sunnah Skill Development Institute Logo (Crisp PNG inside clean white surface frame)
 */
export const AsSunnahSkillInstituteLogo: React.FC<EmblemProps> = ({
  className = '',
  variant = 'card'
}) => {
  const isCompact = variant === 'compact';
  return (
    <div
      className={`inline-flex items-center justify-center bg-white border border-emerald-400/50 shadow-[0_0_18px_-2px_rgba(16,185,129,0.52),0_0_10px_-3px_rgba(52,211,153,0.38)] overflow-hidden select-none shrink-0 ${
        isCompact ? 'h-8 px-2 rounded-lg' : 'h-14 px-3.5 py-1.5 rounded-xl'
      } ${className}`}
    >
      <img
        src={resolveAssetUrl(ASSUNNAH_SKILL_PNG)}
        alt="As-Sunnah Skill Development Institute Official Logo"
        referrerPolicy="no-referrer"
        loading="lazy"
        className={`${isCompact ? 'h-6' : 'h-11'} w-auto max-w-full object-contain`}
        style={{ clipPath: 'inset(0 0 3px 0)' }}
      />
    </div>
  );
};

/**
 * Official Ta'mirul Millat Kamil Madrasah Logo (User-provided official emblem inside crisp white badge)
 */
export const TamirulMillatLogo: React.FC<EmblemProps> = ({
  className = '',
  variant = 'card'
}) => {
  const isCompact = variant === 'compact';
  return (
    <div
      className={`inline-flex items-center justify-center bg-white border border-emerald-500/45 shadow-[0_0_18px_-3px_rgba(34,197,94,0.48),0_0_10px_-3px_rgba(37,99,235,0.34)] overflow-hidden select-none shrink-0 ${
        isCompact ? 'w-9 h-9 p-1 rounded-lg' : 'w-14 h-14 p-1.5 rounded-xl'
      } ${className}`}
    >
      <img
        src={resolveAssetUrl(TAMIRUL_MILLAT_PNG)}
        alt="Ta'mirul Millat Kamil Madrasah Official Logo"
        referrerPolicy="no-referrer"
        loading="lazy"
        className="w-full h-full object-contain"
      />
    </div>
  );
};
