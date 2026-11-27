import React, { useEffect, useRef } from 'react';

/**
 * Pure GPU-Composited Scroll Progress Hairline:
 * - Preserves 100% native browser compositor-thread scrolling (zero wheel hijacking,
 *   zero non-passive wheel listeners, zero main-thread scroll stutter on mouse, trackpad, or touch).
 * - Updates a single GPU `scaleX` transform using a passive scroll listener.
 */
export const SmoothScrollEngine: React.FC = () => {
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let progressRaf = 0;

    const updateProgressBar = () => {
      progressRaf = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
      bar.style.opacity = window.scrollY > 12 ? '1' : '0';
    };

    const scheduleProgress = () => {
      if (!progressRaf) {
        progressRaf = window.requestAnimationFrame(updateProgressBar);
      }
    };

    updateProgressBar();

    window.addEventListener('scroll', scheduleProgress, { passive: true });
    window.addEventListener('resize', scheduleProgress, { passive: true });

    return () => {
      window.removeEventListener('scroll', scheduleProgress);
      window.removeEventListener('resize', scheduleProgress);
      if (progressRaf) window.cancelAnimationFrame(progressRaf);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[65] pointer-events-none"
    >
      <div
        ref={progressBarRef}
        className="w-full h-full origin-left opacity-0 transition-opacity duration-300"
        style={{
          transform: 'scaleX(0)',
          background:
            'linear-gradient(90deg, var(--brand-orange, #E4583B) 0%, var(--brand-orange-light, #F07C63) 65%, #F4F0E8 100%)',
          willChange: 'transform, opacity'
        }}
      />
    </div>
  );
};
