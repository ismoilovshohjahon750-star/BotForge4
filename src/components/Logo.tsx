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
 * Geometric cyan-to-royal-blue ribbon "SAM" emblem built on a unified 30° slant grid
 * with pure vector paths (no white mask overlays) so it renders cleanly on any surface.
 */
export const SamCorpSvg: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => {
  const uid = useId().replace(/:/g, '');
  const gradMain = `sam-grad-main-${uid}`;
  const gradSBevel = `sam-grad-s-bevel-${uid}`;
  const gradABevel = `sam-grad-a-bevel-${uid}`;
  const gradMDeep = `sam-grad-m-deep-${uid}`;
  const gradMTri = `sam-grad-m-tri-${uid}`;
  const clipS = `sam-clip-s-${uid}`;
  const clipA = `sam-clip-a-${uid}`;

  const dS =
    'M56 10 H162 L112 98 H5.8 L29.8 56 L40.9 75.6 L38.4 80 H100.1 L109.8 63 H48.6 L37.2 43 Z M67.7 28 L58 45 H120 L129.7 28 Z';
  const dA =
    'M175 10 L225 98 H203.5 L191.2 76.5 H158.8 L146.5 98 H125 Z M175 37 L162.8 59 H187.2 Z';

  return (
    <svg
      viewBox="0 0 326 108"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="SAM Corp"
    >
      <defs>
        <linearGradient id={gradMain} x1="6" y1="10" x2="162" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="48%" stopColor="#00B4F8" />
          <stop offset="100%" stopColor="#0A5CE0" />
        </linearGradient>
        <linearGradient id={gradSBevel} x1="18" y1="18" x2="148" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5CF8FF" />
          <stop offset="50%" stopColor="#0CD8FF" />
          <stop offset="100%" stopColor="#0077EC" />
        </linearGradient>
        <linearGradient id={gradABevel} x1="138" y1="10" x2="218" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2EEBFF" />
          <stop offset="48%" stopColor="#0082E6" />
          <stop offset="100%" stopColor="#003EB0" />
        </linearGradient>
        <linearGradient id={gradMDeep} x1="208" y1="10" x2="319" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00B8F5" />
          <stop offset="42%" stopColor="#0962DC" />
          <stop offset="100%" stopColor="#002A85" />
        </linearGradient>
        <linearGradient id={gradMTri} x1="253" y1="54" x2="294" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B62D6" />
          <stop offset="100%" stopColor="#002A85" />
        </linearGradient>
        <clipPath id={clipS}>
          <path d={dS} clipRule="evenodd" />
        </clipPath>
        <clipPath id={clipA}>
          <path d={dA} clipRule="evenodd" />
        </clipPath>
      </defs>

      {/* Letter "S" — pure evenodd geometric S with diagonal left bevel notch */}
      <path d={dS} fill={`url(#${gradMain})`} fillRule="evenodd" />
      <g clipPath={`url(#${clipS})`}>
        {/* Outer-edge depth shadow matching the folded 3D ribbon look */}
        <path
          d="M56 10 H162 L112 98 H5.8"
          fill="none"
          stroke="#0044B8"
          strokeWidth="6"
          strokeOpacity="0.28"
        />
        {/* Crisp bright-cyan inner bevel ribbon framing both counters */}
        <path
          d="M64.2 23 H138 L122.4 50.5 H48.6 Z"
          fill="none"
          stroke={`url(#${gradSBevel})`}
          strokeWidth="4.6"
          strokeLinejoin="miter"
        />
        <path
          d="M44.3 58 H118.2 L102.6 85.5 H28.7 Z"
          fill="none"
          stroke={`url(#${gradSBevel})`}
          strokeWidth="4.4"
          strokeLinejoin="miter"
        />
        {/* Bright diagonal ridge along left-top bevel */}
        <path
          d="M56 10 L37.2 43 L48.6 63"
          fill="none"
          stroke="#6AF9FF"
          strokeWidth="3.2"
          strokeOpacity="0.65"
        />
      </g>

      {/* Letter "A" — sharp equilateral geometric A with uniform diagonal channels */}
      <path d={dA} fill={`url(#${gradABevel})`} fillRule="evenodd" />
      <g clipPath={`url(#${clipA})`}>
        {/* Luminous cyan highlight along apex & left outer leg */}
        <path
          d="M175 10 L183 24 L147 88 L131 88 L170 19 Z"
          fill="#4EF5FF"
          fillOpacity="0.26"
        />
        {/* Deep royal-blue inner shadow along right leg */}
        <path
          d="M175 10 L225 98 H210 L175 36 Z"
          fill="#002D8A"
          fillOpacity="0.24"
        />
      </g>

      {/* Letter "M" — interlocked double-chevron ribbon (3 crisp non-overlapping pieces) */}
      {/* Piece 1: Continuous upper M wave */}
      <path
        d="M207.5 46 L228 10 L248.5 46 L269 10 L319.2 98 H303.7 L269 37 L248.5 73 L228 37 L215.5 59 Z"
        fill={`url(#${gradMDeep})`}
      />
      {/* Subtle cyan peak bevel sheen on upper M */}
      <path
        d="M207.5 46 L228 10 L236 24 L217 57 Z M248.5 46 L269 10 L277 24 L256.5 60 Z"
        fill="#44F2FF"
        fillOpacity="0.22"
      />
      {/* Piece 2: Lower-left parallel diagonal ribbon leg */}
      <path
        d="M219.8 67.5 L237.2 98 H253.2 L228 53.8 Z"
        fill={`url(#${gradMDeep})`}
      />
      {/* Subtle top-edge highlight on Piece 2 */}
      <path
        d="M219.8 67.5 L228 53.8 L233.5 63.4 L225.3 77.1 Z"
        fill="#2CD9FF"
        fillOpacity="0.24"
      />
      {/* Piece 3: Bold solid royal-blue nested peak under Peak 2 */}
      <path
        d="M269 54 L294.1 98 H262.2 L253 82 Z"
        fill={`url(#${gradMTri})`}
      />
      {/* Inner ridge highlight on nested triangle */}
      <path
        d="M269 54 L274.5 63.6 L259.6 89.6 L253 82 Z"
        fill="#38A8FF"
        fillOpacity="0.22"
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
            className="flex flex-col items-center justify-center w-full h-full px-[5%]"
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
