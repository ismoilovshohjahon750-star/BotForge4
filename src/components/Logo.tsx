import React, { useEffect, useId, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface LogoProps {
  size?: number;
  className?: string;
  variant?: 'auto' | 'light' | 'dark' | 'teal' | 'gradient' | 'white';
  brand?: 'auto' | 'cloudbot' | 'samcorp';
  style?: React.CSSProperties;
}

type BrandKey = 'cloudbot' | 'samcorp';

// Global synchronized brand cycle so Navbar, Footer, and cards alternate in unison.
const CYCLE_INTERVAL_MS = 4500;
let currentSharedBrand: BrandKey = 'cloudbot';
let sharedIntervalId: number | null = null;
const subscribers = new Set<(b: BrandKey) => void>();

function useActiveBrand(forcedBrand: LogoProps['brand'] = 'auto'): BrandKey {
  const [brand, setBrand] = useState<BrandKey>(() =>
    forcedBrand && forcedBrand !== 'auto' ? forcedBrand : currentSharedBrand
  );

  useEffect(() => {
    if (forcedBrand && forcedBrand !== 'auto') {
      setBrand(forcedBrand);
      return;
    }

    const listener = (next: BrandKey) => setBrand(next);
    subscribers.add(listener);
    setBrand(currentSharedBrand);

    if (sharedIntervalId === null && typeof window !== 'undefined') {
      sharedIntervalId = window.setInterval(() => {
        currentSharedBrand = currentSharedBrand === 'cloudbot' ? 'samcorp' : 'cloudbot';
        subscribers.forEach((cb) => cb(currentSharedBrand));
      }, CYCLE_INTERVAL_MS);
    }

    return () => {
      subscribers.delete(listener);
      if (subscribers.size === 0 && sharedIntervalId !== null) {
        window.clearInterval(sharedIntervalId);
        sharedIntervalId = null;
      }
    };
  }, [forcedBrand]);

  return forcedBrand && forcedBrand !== 'auto' ? forcedBrand : brand;
}

/**
 * CloudBot.uz Official SVG Mark
 * Rounded royal-blue chat-bubble robot head with dual antennas, tail, and crisp round eyes.
 */
export const CloudBotSvg: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => {
  const uid = useId().replace(/:/g, '');
  const maskId = `cb-face-mask-${uid}`;

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="CloudBot.uz"
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="100" height="100" fill="white" />
          {/* Inner face cutout */}
          <rect x="27" y="42" width="46" height="20" rx="10" fill="black" />
        </mask>
      </defs>

      <g className="text-[#1D63ED] dark:text-[#2B73FF]" fill="currentColor">
        {/* Left Antenna */}
        <rect x="36.2" y="21" width="5.6" height="14" rx="2.8" />
        <circle cx="39" cy="18" r="7" />

        {/* Right Antenna */}
        <rect x="58.2" y="21" width="5.6" height="14" rx="2.8" />
        <circle cx="61" cy="18" r="7" />

        {/* Outer Chat-Bubble Pill Head + Speech Tail (with face cut out) */}
        <g mask={`url(#${maskId})`}>
          <rect x="15" y="31" width="70" height="42" rx="21" />
          <path d="M35.5 68 L35.5 87.5 L51.5 70 Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        </g>

        {/* Expressive Round Eyes */}
        <circle cx="40.5" cy="52" r="5.1" />
        <circle cx="59.5" cy="52" r="5.1" />
      </g>
    </svg>
  );
};

/**
 * SAM Corp Official SVG Monogram
 * Geometric cyan-to-cobalt ribbon "SAM" emblem recreated as crisp scalable vector geometry.
 */
export const SamCorpSvg: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => {
  const uid = useId().replace(/:/g, '');
  const gradMain = `sam-grad-main-${uid}`;
  const gradAccent = `sam-grad-accent-${uid}`;
  const gradDeep = `sam-grad-deep-${uid}`;

  return (
    <svg
      viewBox="0 0 224 92"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="SAM Corp"
    >
      <defs>
        <linearGradient id={gradMain} x1="8" y1="14" x2="216" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00E5FF" />
          <stop offset="32%" stopColor="#06B6D4" />
          <stop offset="68%" stopColor="#1D63ED" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={gradAccent} x1="0" y1="12" x2="96" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="60%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={gradDeep} x1="110" y1="12" x2="216" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="45%" stopColor="#1D63ED" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>

      {/* Geometric Faceted "S" */}
      <path
        d="M34 12 H102 L93 26 H43 L34 40 H72 L86 55 L70 80 H6 L15 66 H63 L72 52 H34 L20 37 Z"
        fill={`url(#${gradAccent})`}
      />
      <path
        d="M40 19 H91 L87 25 H44 L37 36 H29 Z"
        fill="#67E8F9"
        fillOpacity="0.45"
      />
      <path
        d="M27 59 H66 L61 67 H19 Z"
        fill="#38BDF8"
        fillOpacity="0.35"
      />

      {/* Geometric Slanted "A" */}
      <path
        d="M111 12 L145 80 H128 L120 63 H96 L87 80 H71 L104 12 Z M110 33 L101 51 H116 Z"
        fill={`url(#${gradMain})`}
        fillRule="evenodd"
      />
      <path
        d="M108 18 L113 28 L97 59 H87 Z"
        fill="#67E8F9"
        fillOpacity="0.3"
      />

      {/* Interlocked Double-Chevron "M" */}
      <polygon
        points="146,12 166,47 186,12 218,80 202,80 185,43 166,76 146,41 139,54 131,39"
        fill={`url(#${gradDeep})`}
      />
      <polygon
        points="135,59 144,44 162,80 146,80"
        fill="#0284C7"
      />
      <polygon
        points="174,72 184,54 197,80 179,80"
        fill="#1E40AF"
      />
    </svg>
  );
};

/**
 * Brand Icon Badge — smoothly alternates between the CloudBot.uz SVG logo and the SAM Corp SVG logo.
 */
export const LogoIcon: React.FC<LogoProps> = ({
  size = 32,
  className = '',
  brand = 'auto',
  style
}) => {
  const activeBrand = useActiveBrand(brand);

  return (
    <span
      style={{ width: size, height: size, ...style }}
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden rounded-[26%] bg-white dark:bg-[#F8FAFC] ring-1 ring-black/6 dark:ring-white/15 shadow-xs transition-transform duration-200 hover:scale-105 select-none ${className}`}
      aria-label={activeBrand === 'cloudbot' ? 'CloudBot.uz Logo' : 'SAM Corp Logo'}
    >
      <AnimatePresence mode="wait" initial={false}>
        {activeBrand === 'cloudbot' ? (
          <motion.span
            key="cloudbot-icon"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center justify-center w-full h-full p-[6%]"
          >
            <CloudBotSvg className="w-full h-full" />
          </motion.span>
        ) : (
          <motion.span
            key="samcorp-icon"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center justify-center w-full h-full px-[10%]"
          >
            <SamCorpSvg className="w-full h-auto" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

/**
 * Full Brand Lockup — smoothly alternates CloudBot.uz ↔ SAM Corp without layout shift.
 */
export const LogoFull: React.FC<LogoProps & { showSub?: boolean; vertical?: boolean }> = ({
  size = 32,
  showSub = false,
  vertical = false,
  brand = 'auto',
  className = ''
}) => {
  const activeBrand = useActiveBrand(brand);

  if (vertical) {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        <LogoIcon size={Math.round(size * 1.4)} brand={activeBrand} />
        <div className="mt-2.5 h-10 flex flex-col items-center justify-start">
          <AnimatePresence mode="wait" initial={false}>
            {activeBrand === 'cloudbot' ? (
              <motion.div
                key="cb-word-v"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center"
              >
                <span className="text-2xl font-extrabold text-foreground tracking-tight leading-none font-sans whitespace-nowrap">
                  Cloud<span className="text-[#1D63ED] dark:text-[#60A5FA]">Bot</span>
                </span>
                {showSub && (
                  <p className="text-[11px] text-muted-foreground tracking-wider mt-1 font-mono font-medium">
                    24/7 Cloud Hosting
                  </p>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="sam-word-v"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center"
              >
                <span className="text-2xl font-extrabold tracking-tight leading-none font-sans whitespace-nowrap text-[#0038A8] dark:text-[#60A5FA]">
                  SAM <span className="font-normal tracking-wide text-[#0038A8]/90 dark:text-[#93C5FD]">CORP</span>
                </span>
                {showSub && (
                  <p className="text-[11px] text-muted-foreground tracking-wider mt-1 font-mono font-medium">
                    Official Partner
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2.5 shrink-0 ${className}`}>
      <LogoIcon size={size} brand={activeBrand} />
      <div className="flex flex-col justify-center min-w-[106px]">
        <AnimatePresence mode="wait" initial={false}>
          {activeBrand === 'cloudbot' ? (
            <motion.div
              key="cb-word-h"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col"
            >
              <span className="text-xl font-extrabold text-foreground tracking-tight leading-none font-sans whitespace-nowrap">
                Cloud<span className="text-[#1D63ED] dark:text-[#60A5FA]">Bot</span>
              </span>
              {showSub && (
                <p className="text-[10px] text-muted-foreground tracking-wider mt-1 font-mono font-medium whitespace-nowrap">
                  24/7 Cloud Hosting
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="sam-word-h"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col"
            >
              <span className="text-xl font-extrabold tracking-tight leading-none font-sans whitespace-nowrap text-[#0038A8] dark:text-[#60A5FA]">
                SAM <span className="font-normal tracking-wide text-[#0038A8]/90 dark:text-[#93C5FD]">CORP</span>
              </span>
              {showSub && (
                <p className="text-[10px] text-muted-foreground tracking-wider mt-1 font-mono font-medium whitespace-nowrap">
                  Official Partner
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
