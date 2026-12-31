import React, { useState, useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { motion } from 'motion/react';
import { useFeedback } from '../context/FeedbackContext';

export interface FeedbackItem {
  id?: number | string;
  userId?: string;
  userName: string;
  userEmail?: string;
  rating: number;
  comment: string;
  createdAt?: string;
}

const AVATAR_GRADIENTS = [
  'from-[#536684] to-[#303D59]',
  'from-[#98A9C4] to-[#303D59]',
  'from-emerald-400 to-teal-600',
  'from-[#303D59] to-[#536684]',
  'from-[#1E263B] to-[#303D59]',
  'from-sky-400 to-blue-600'
];

function getInitials(name: string): string {
  if (!name) return 'F';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return 'Yaqinda';
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffHours = Math.round((now.getTime() - d.getTime()) / (1000 * 60 * 60));
    if (diffHours < 1) return 'Hozirgina';
    if (diffHours < 24) return `${diffHours} soat oldin`;
    const diffDays = Math.round(diffHours / 24);
    if (diffDays === 1) return 'Kecha';
    if (diffDays < 7) return `${diffDays} kun oldin`;
    return d.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' });
  } catch {
    return 'Yaqinda';
  }
}

const ReviewAvatar: React.FC<{ name: string; email?: string; gradient: string }> = ({
  name,
  email,
  gradient
}) => {
  const [hasError, setHasError] = useState(false);
  const cleanEmail = email?.trim().toLowerCase();
  const avatarUrl = cleanEmail && cleanEmail.includes('@') && !cleanEmail.includes('anonymous')
    ? `https://unavatar.io/${encodeURIComponent(cleanEmail)}`
    : null;

  if (avatarUrl && !hasError) {
    return (
      <div className="w-9 h-9 rounded-xl overflow-hidden bg-muted border border-border shadow-sm shrink-0 flex items-center justify-center">
        <img
          src={avatarUrl}
          alt={name}
          className="w-full h-full object-cover"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${gradient} flex items-center justify-center text-white font-bold text-xs shadow-sm shrink-0`}
    >
      {getInitials(name)}
    </div>
  );
};

let cachedFeedbacks: FeedbackItem[] | null = null;
let lastFetchTimestamp = 0;
const CACHE_TTL_MS = 60000;

export const CustomerReviews: React.FC = () => {
  const { feedbackUpdateTrigger } = useFeedback();
  const [reviews, setReviews] = useState<FeedbackItem[]>(() => cachedFeedbacks || []);
  const [loading, setLoading] = useState<boolean>(!cachedFeedbacks);
  const isFetchingRef = useRef(false);

  const fetchFeedbacks = async (force: boolean = false) => {
    const now = Date.now();
    if (!force && cachedFeedbacks && (now - lastFetchTimestamp < CACHE_TTL_MS)) {
      setReviews(cachedFeedbacks);
      setLoading(false);
      return;
    }

    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      if (!cachedFeedbacks) setLoading(true);
      const res = await fetch('/api/feedback');

      if (!res.ok) {
        if (res.status === 429) {
          console.warn('Feedback fetch rate-limited, using cached or empty state.');
        }
        if (cachedFeedbacks) setReviews(cachedFeedbacks);
        return;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return;
      }

      const data = await res.json();

      if (data && data.success && Array.isArray(data.feedbacks) && data.feedbacks.length > 0) {
        const realFeedbacks: FeedbackItem[] = data.feedbacks
          .map((f: any) => ({
            id: `db-${f.id}`,
            userId: f.userId,
            userName: f.userName || 'Foydalanuvchi',
            userEmail: f.userEmail,
            rating: Number(f.rating) || 5,
            comment: f.comment || '',
            createdAt: f.createdAt
          }))
          .filter((f: FeedbackItem) => f.comment && f.comment.trim().length > 0);

        cachedFeedbacks = realFeedbacks;
        lastFetchTimestamp = Date.now();
        setReviews(realFeedbacks);
      } else {
        if (!cachedFeedbacks) setReviews([]);
      }
    } catch {
      if (cachedFeedbacks) {
        setReviews(cachedFeedbacks);
      }
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  };

  useEffect(() => {
    fetchFeedbacks(feedbackUpdateTrigger > 0);
  }, [feedbackUpdateTrigger]);

  if (!loading && reviews.length === 0) {
    return null;
  }

  const avgRating = reviews.length > 0
    ? (reviews.reduce((acc, curr) => acc + (curr.rating || 5), 0) / reviews.length).toFixed(1)
    : '5.0';

  return (
    <section className="relative py-12 md:py-16 px-4 overflow-hidden border-t border-border bg-background">
      <div className="container mx-auto max-w-5xl relative z-10">
        {/* Section Header */}
        <div className="flex flex-col items-center text-center max-w-2xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground mb-2">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} className="w-3.5 h-3.5 fill-[#303D59] text-[#303D59] dark:fill-[#DCE3EF] dark:text-[#DCE3EF]" />
              ))}
            </div>
            <span className="font-bold text-[#1E263B] dark:text-[#DCE3EF] tabular-nums">{avgRating}/5.0</span>
            <span>·</span>
            <span>Mijozlar fikrlari</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            Mijozlarimiz fikrlari
          </h2>
        </div>

        {/* Reviews Grid */}
        <div className={`grid gap-4 ${reviews.length === 1 ? 'max-w-md mx-auto' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
          {reviews.map((item, index) => {
            const avatarGrad = AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length];

            return (
              <motion.div
                key={item.id || index}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(index * 0.05, 0.3) }}
                className="p-4 sm:p-5 rounded-2xl saas-card transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ReviewAvatar
                        name={item.userName}
                        email={item.userEmail}
                        gradient={avatarGrad}
                      />
                      <h4 className="text-sm font-semibold text-foreground truncate">
                        {item.userName}
                      </h4>
                    </div>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 mb-2.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${
                          star <= item.rating
                            ? 'fill-[#303D59] text-[#303D59] dark:fill-[#DCE3EF] dark:text-[#DCE3EF]'
                            : 'text-muted fill-muted'
                        }`}
                      />
                    ))}
                    <span className="text-xs font-semibold text-[#1E263B] dark:text-[#DCE3EF] ml-1 tabular-nums">
                      {item.rating}.0
                    </span>
                  </div>

                  <p className="text-sm text-foreground/90 leading-relaxed italic">
                    "{item.comment}"
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
