import { toNewUzbekAlphabet } from './uzbekAlphabet';

export const TELEGRAM_ADMIN_URL = 'https://t.me/I_Shohjahon';
export const DEFAULT_USD_TO_UZS = 12800;

export type PaidPlanId = 'pro' | 'vip';

export interface SubscriptionPlanMeta {
  id: PaidPlanId;
  name: string;
  priceUsd: number;
  durationLabel: string;
  starsPrice: string;
}

export const PAID_PLAN_META: Record<PaidPlanId, SubscriptionPlanMeta> = {
  pro: {
    id: 'pro',
    name: 'Pro',
    priceUsd: 20,
    durationLabel: '31 kun',
    starsPrice: '1 550 ⭐️ Stars',
  },
  vip: {
    id: 'vip',
    name: 'VIP',
    priceUsd: 35,
    durationLabel: '31 kun',
    starsPrice: '2 700 ⭐️ Stars',
  },
};

let cachedRatePromise: Promise<number> | null = null;
let cachedRateValue: number = DEFAULT_USD_TO_UZS;
let cachedRateFetchedAt = 0;
const CLIENT_RATE_TTL_MS = 60 * 60 * 1000;

export function roundUzs(usd: number, rate: number): number {
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_USD_TO_UZS;
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.round((usd * safeRate) / 1000) * 1000;
}

export function formatUzs(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} sōm`;
}

export function getFormattedPlanUzs(priceUsd: number, rate: number): string {
  return formatUzs(roundUzs(priceUsd, rate));
}

export function fetchUsdToUzsRate(): Promise<number> {
  const now = Date.now();
  if (cachedRatePromise && now - cachedRateFetchedAt < CLIENT_RATE_TTL_MS) {
    return cachedRatePromise;
  }

  cachedRateFetchedAt = now;
  cachedRatePromise = fetch('/api/currency/usd-uzs')
    .then(async (res) => {
      if (!res.ok) return cachedRateValue;
      const data = await res.json();
      const parsed = Number(data?.rate);
      if (Number.isFinite(parsed) && parsed > 1000) {
        cachedRateValue = parsed;
      }
      return cachedRateValue;
    })
    .catch(() => cachedRateValue);

  return cachedRatePromise;
}

export function buildSubscriptionTelegramUrl(opts: {
  planName: string;
  priceUsd?: number;
  uzsFormatted?: string;
  starsPrice?: string;
  durationLabel?: string;
  currentPlan?: string;
  userEmail?: string | null;
  userName?: string | null;
}): string {
  const lines: string[] = [
    `Assalomu alaykum! CloudBot.uz platformasidagi ${opts.planName} tarifiga obuna bōlmoqçiman.`,
  ];

  if (opts.priceUsd && opts.priceUsd > 0) {
    const duration = opts.durationLabel ? ` / ${opts.durationLabel}` : '';
    const uzsPart = opts.uzsFormatted ? ` (taxminan ${opts.uzsFormatted})` : '';
    lines.push(`Narxi: $${opts.priceUsd}${duration}${uzsPart}`);
  }

  if (opts.starsPrice) {
    lines.push(`Stars: ${opts.starsPrice}`);
  }

  if (opts.currentPlan) {
    lines.push(`Joriy tarif: ${opts.currentPlan.toUpperCase()}`);
  }

  if (opts.userName) {
    lines.push(`Ism: ${toNewUzbekAlphabet(opts.userName)}`);
  }

  if (opts.userEmail) {
    lines.push(`Email: ${opts.userEmail}`);
  }

  lines.push("Iltimos, tōlov ma'lumotlarini yuborsangiz.");

  return `${TELEGRAM_ADMIN_URL}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildUpgradeTelegramUrl(opts: {
  currentPlan: string;
  rate: number;
  userEmail?: string | null;
  userName?: string | null;
}): string {
  const normalized = (opts.currentPlan || 'free').toLowerCase();
  const targetPlan: PaidPlanId = normalized === 'pro' ? 'vip' : 'pro';
  const meta = PAID_PLAN_META[targetPlan];

  return buildSubscriptionTelegramUrl({
    planName: meta.name,
    priceUsd: meta.priceUsd,
    uzsFormatted: getFormattedPlanUzs(meta.priceUsd, opts.rate),
    starsPrice: meta.starsPrice,
    durationLabel: meta.durationLabel,
    currentPlan: normalized,
    userEmail: opts.userEmail,
    userName: opts.userName,
  });
}

export interface SubscriptionRequestPayload {
  planId: 'pro' | 'vip' | string;
  planName: string;
  priceUsd: number;
  priceUzs: number;
  starsPrice?: string;
  durationLabel?: string;
  currentPlan?: string;
  source: 'pricing' | 'pricing-modal' | 'dashboard' | 'web-hosting';
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  phone?: string;
  message?: string;
}

export function notifySubscriptionRequest(payload: SubscriptionRequestPayload): Promise<boolean> {
  return fetch('/api/subscription-request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  })
    .then(async (res) => {
      if (!res.ok) return false;
      const data = await res.json().catch(() => null);
      return Boolean(data?.success);
    })
    .catch(() => false);
}
