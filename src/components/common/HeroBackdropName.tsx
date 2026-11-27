import React, { useEffect, useMemo, useRef } from 'react';
import { usePortfolio } from '../../context/PortfolioContext';

/**
 * Interactive cursor-tracked architectural outline wordmark for the Hero backdrop.
 * Performance-optimized:
 * - Zero idle CPU/GPU cost: sleeps automatically when pointer settles or Hero is scrolled off-screen.
 * - Zero forced reflows on pointermove: caches element bounds on resize/scroll only.
 */
export const HeroBackdropName: React.FC = () => {
  const { portfolio, loc, language } = usePortfolio();
  const containerRef = useRef<HTMLDivElement>(null);

  const lines = useMemo(() => {
    const raw = (loc(portfolio.hero?.name) || 'MD. JABER HOSAIN').trim();
    if (language !== 'en') {
      return [raw];
    }
    const clean = raw.replace(/^md\.?\s+/i, '').trim() || raw;
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return [parts.slice(0, -1).join(' ').toUpperCase(), parts[parts.length - 1].toUpperCase()];
    }
    return [clean.toUpperCase()];
  }, [loc, portfolio.hero?.name, language]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isTouchOnly =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)').matches &&
      !window.matchMedia?.('(hover: hover)').matches;

    let rect = el.getBoundingClientRect();
    let targetX = rect.width * 0.56;
    let targetY = rect.height * 0.45;
    let currentX = targetX;
    let currentY = targetY;
    let currentOpacity = 0.65;
    let targetOpacity = 0.65;
    let isInView = true;
    let rafId = 0;

    const updateRect = () => {
      if (!containerRef.current) return;
      rect = containerRef.current.getBoundingClientRect();
    };

    const applyVars = () => {
      el.style.setProperty('--spot-x', `${currentX.toFixed(1)}px`);
      el.style.setProperty('--spot-y', `${currentY.toFixed(1)}px`);
      el.style.setProperty('--spot-opacity', currentOpacity.toFixed(3));

      if (rect.width > 0 && rect.height > 0) {
        const nx = (currentX / rect.width - 0.5) * 2;
        const ny = (currentY / rect.height - 0.5) * 2;
        el.style.setProperty('--px', `${(-nx * 8).toFixed(2)}px`);
        el.style.setProperty('--py', `${(-ny * 5).toFixed(2)}px`);
        el.style.setProperty('--ry', `${(nx * 1.2).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${(-ny * 1.0).toFixed(2)}deg`);
      }
    };

    applyVars();

    if (prefersReduced || isTouchOnly) {
      window.addEventListener('resize', updateRect, { passive: true });
      return () => window.removeEventListener('resize', updateRect);
    }

    const animate = () => {
      rafId = 0;
      if (!isInView) return;

      const dx = targetX - currentX;
      const dy = targetY - currentY;
      const dOp = targetOpacity - currentOpacity;

      currentX += dx * 0.16;
      currentY += dy * 0.16;
      currentOpacity += dOp * 0.1;

      applyVars();

      // Sleep cleanly once cursor spotlight has settled (0% idle GPU mask repaint!)
      if (Math.abs(dx) > 0.6 || Math.abs(dy) > 0.6 || Math.abs(dOp) > 0.008) {
        rafId = requestAnimationFrame(animate);
      }
    };

    const wake = () => {
      if (!rafId && isInView) {
        rafId = requestAnimationFrame(animate);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isInView || e.pointerType === 'touch') return;
      if (rect.width === 0 || rect.height === 0) return;

      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;

      if (relY >= -90 && relY <= rect.height + 120) {
        targetX = relX;
        targetY = relY;
        targetOpacity = 1;
        wake();
      } else if (targetOpacity !== 0.6) {
        targetOpacity = 0.6;
        wake();
      }
    };

    const onPointerLeave = () => {
      targetOpacity = 0.6;
      wake();
    };

    let io: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isInView = Boolean(entry?.isIntersecting);
          if (isInView) {
            updateRect();
          } else if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        },
        { threshold: 0.01 }
      );
      io.observe(el);
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('resize', updateRect, { passive: true });
    window.addEventListener('scroll', updateRect, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect);
    };
  }, []);

  const isSingleLine = lines.length === 1;
  const wordmarkTypography: React.CSSProperties = {
    fontFamily:
      language === 'bn'
        ? 'var(--font-bangla)'
        : "'Plus Jakarta Sans', 'Space Grotesk', system-ui, sans-serif",
    fontSize: isSingleLine
      ? 'clamp(4.1rem, 16vw, 14.5rem)'
      : 'clamp(4.15rem, 15.8vw, 13.8rem)',
    fontWeight: 800,
    lineHeight: language === 'bn' ? 1.05 : 0.86,
    letterSpacing: language === 'en' ? '-0.048em' : '-0.01em',
    transform:
      'perspective(1400px) translate3d(var(--px, 0px), var(--py, 0px), 0) rotateY(var(--ry, 0deg)) rotateX(var(--rx, 0deg))'
  };

  const renderLines = (prefix: string) =>
    lines.map((line, i) => (
      <span key={`${prefix}-${i}`} className="block">
        {line}
      </span>
    ));

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="hero-backdrop-wordmark pointer-events-none absolute inset-0 z-[3] overflow-hidden select-none"
      style={
        {
          '--spot-x': '56%',
          '--spot-y': '45%',
          '--spot-opacity': '0.65',
          '--px': '0px',
          '--py': '0px',
          '--rx': '0deg',
          '--ry': '0deg'
        } as React.CSSProperties
      }
    >
      {/* Ambient Subtle Spotlight Halo */}
      <div
        className="hero-backdrop-aura absolute inset-0 pointer-events-none"
        style={{
          opacity: 'var(--spot-opacity)' as unknown as number,
          background:
            'radial-gradient(500px circle at var(--spot-x) var(--spot-y), rgba(255, 255, 255, 0.035) 0%, rgba(228, 88, 59, 0.024) 38%, transparent 74%)'
        }}
      />

      {/* Layer 1: Always-on Subtle Architectural Etched Outline */}
      <div className="absolute inset-0 flex items-center justify-center px-2 sm:px-6">
        <div
          className="hero-stroke-base flex flex-col items-center justify-center text-center whitespace-nowrap"
          style={wordmarkTypography}
        >
          {renderLines('base')}
        </div>
      </div>

      {/* Layer 2: Precision Cursor Spotlight Crisp Chrome Hairline Outline */}
      <div
        className="absolute inset-0 flex items-center justify-center px-2 sm:px-6"
        style={{
          opacity: 'var(--spot-opacity)' as unknown as number,
          WebkitMaskImage:
            'radial-gradient(400px circle at var(--spot-x) var(--spot-y), #000 0%, rgba(0,0,0,0.72) 38%, rgba(0,0,0,0.16) 62%, transparent 78%)',
          maskImage:
            'radial-gradient(400px circle at var(--spot-x) var(--spot-y), #000 0%, rgba(0,0,0,0.72) 38%, rgba(0,0,0,0.16) 62%, transparent 78%)'
        }}
      >
        <div
          className="hero-stroke-spot flex flex-col items-center justify-center text-center whitespace-nowrap"
          style={wordmarkTypography}
        >
          {renderLines('spot')}
        </div>
      </div>

      {/* Layer 3: Inner Studio Accent Rim Trace */}
      <div
        className="absolute inset-0 flex items-center justify-center px-2 sm:px-6"
        style={{
          opacity: 'var(--spot-opacity)' as unknown as number,
          WebkitMaskImage:
            'radial-gradient(210px circle at var(--spot-x) var(--spot-y), #000 0%, rgba(0,0,0,0.5) 44%, transparent 78%)',
          maskImage:
            'radial-gradient(210px circle at var(--spot-x) var(--spot-y), #000 0%, rgba(0,0,0,0.5) 44%, transparent 78%)'
        }}
      >
        <div
          className="hero-stroke-accent flex flex-col items-center justify-center text-center whitespace-nowrap"
          style={wordmarkTypography}
        >
          {renderLines('accent')}
        </div>
      </div>
    </div>
  );
};
