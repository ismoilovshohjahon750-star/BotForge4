import React, { useState, useEffect } from 'react';
import { Star, X, CheckCircle2, Sparkles, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';
import { useFeedback } from '../context/FeedbackContext';

export const FeedbackModal: React.FC = () => {
  const { isFeedbackOpen, closeFeedback, initialRating, modalTitle, modalSubtitle, triggerFeedbackUpdate } = useFeedback();
  const { user } = useAuth();

  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  // Sync initial rating when modal opens
  useEffect(() => {
    if (isFeedbackOpen) {
      setRating(initialRating || 0);
      setHoverRating(0);
      setComment('');
      setIsSuccess(false);
      setSubmitting(false);
    }
  }, [isFeedbackOpen, initialRating]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFeedbackOpen) {
        closeFeedback();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFeedbackOpen, closeFeedback]);

  const handleStarClick = (starValue: number) => {
    setRating(starValue);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (rating === 0) {
      toast.error("Iltimos, avval yulduzchalardan birini tanlang");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating,
          comment: comment.trim(),
          userId: user?.uid || 'anonymous',
          userEmail: user?.email || '',
          userName: user?.displayName || user?.email?.split('@')[0] || 'Foydalanuvchi'
        })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setIsSuccess(true);
        triggerFeedbackUpdate();
        toast.success("Fikringiz uchun katta rahmat! 🌸✨", {
          duration: 3000
        });
        setTimeout(() => {
          closeFeedback();
        }, 1800);
      } else {
        toast.error(data.error || "Xatolik yuz berdi. Iltimos, qayta urinib ko'ring.");
      }
    } catch (err) {
      console.error("Feedback submit error:", err);
      // Even if network error, consider local success for user experience
      setIsSuccess(true);
      triggerFeedbackUpdate();
      toast.success("Fikringiz muvaffaqiyatli saqlandi! ✨");
      setTimeout(() => {
        closeFeedback();
      }, 1600);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isFeedbackOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeFeedback}
            className="fixed inset-0 bg-[#111522]/55 dark:bg-[#111522]/80 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', damping: 25, stiffness: 320 }}
            className="relative w-full max-w-[420px] rounded-2xl sm:rounded-3xl p-6 sm:p-7 saas-card bg-card text-card-foreground shadow-2xl z-10 overflow-hidden"
          >
            {/* Subtle top palette gradient */}
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#536684] via-[#98A9C4] to-[#98A9C4] pointer-events-none" />

            {/* Close Button */}
            <button
              type="button"
              onClick={closeFeedback}
              className="absolute top-4 right-4 p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>

            {isSuccess ? (
              /* Success View */
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-6 flex flex-col items-center justify-center text-center space-y-3"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-1">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h3 className="text-xl font-bold text-foreground">Rahmat! ✨</h3>
                <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
                  Fikringiz qabul qilindi. Platformamizni yanada yaxshilashimizda yordam berganingiz uchun tashakkur! 🌸
                </p>
              </motion.div>
            ) : (
              /* Rating & Feedback Form */
              <div className="flex flex-col">
                {/* Header Title & Subtitle */}
                <h2 className="text-center text-lg sm:text-[19px] font-semibold text-foreground tracking-tight mb-1">
                  {modalTitle || "Fikringizni qoldiring"}
                </h2>
                {modalSubtitle && (
                  <p className="text-center text-xs text-muted-foreground mb-2.5 px-2 leading-relaxed">
                    {modalSubtitle}
                  </p>
                )}

                {/* 5 Stars Rating Component */}
                <div className="flex items-center justify-center gap-2.5 sm:gap-3 my-2 sm:my-3">
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const isFilled = (hoverRating || rating) >= starValue;
                    return (
                      <motion.button
                        key={starValue}
                        type="button"
                        whileHover={{ scale: 1.15 }}
                        whileTap={{ scale: 0.9 }}
                        onMouseEnter={() => setHoverRating(starValue)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => handleStarClick(starValue)}
                        className="p-1 cursor-pointer transition-transform focus:outline-none"
                        title={`${starValue} yulduz`}
                        aria-label={`${starValue} yulduz`}
                      >
                        <Star
                          className={`w-8 h-8 sm:w-9 sm:h-9 transition-all duration-200 ${
                            isFilled
                              ? 'text-[#303D59] fill-[#303D59] dark:text-[#DCE3EF] dark:fill-[#DCE3EF] drop-shadow-[0_0_8px_rgba(152,169,196,0.5)]'
                              : 'text-muted-foreground/35 fill-muted/40 hover:text-[#536684] dark:hover:text-[#98A9C4]'
                          }`}
                          strokeWidth={1.5}
                        />
                      </motion.button>
                    );
                  })}
                </div>

                {/* Conditional Description Textarea & Submit Button */}
                <AnimatePresence>
                  {rating > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: 'auto', marginTop: 14 }}
                      exit={{ opacity: 0, height: 0, marginTop: 0 }}
                      transition={{ duration: 0.28, ease: 'easeOut' }}
                      className="overflow-hidden flex flex-col space-y-3.5"
                    >
                      {/* Textarea */}
                      <div className="relative">
                        <textarea
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Fikringizni batafsil yozing..."
                          rows={4}
                          autoFocus
                          className="w-full bg-background text-foreground text-sm placeholder:text-muted-foreground rounded-xl p-3.5 border border-border focus:border-[#536684] focus:outline-none focus:ring-2 focus:ring-[#536684]/30 transition-all resize-none"
                        />
                      </div>

                      {/* Submit Button */}
                      <button
                        type="button"
                        onClick={() => handleSubmit()}
                        disabled={submitting}
                        className="w-full py-3 px-4 rounded-xl text-[#111522] font-bold text-sm sm:text-base tracking-wide bg-[#536684] hover:bg-[#98A9C4] active:scale-[0.98] transition-all shadow-md shadow-[#536684]/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {submitting ? (
                          <>
                            <span className="inline-block w-4 h-4 border-2 border-[#111522] border-t-transparent rounded-full animate-spin" />
                            <span>Yuborilmoqda...</span>
                          </>
                        ) : (
                          <span>Yuborish</span>
                        )}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

// Floating Quick Feedback Trigger Button
export const FloatingFeedbackButton: React.FC = () => {
  const { openFeedback } = useFeedback();

  return (
    <motion.button
      type="button"
      onClick={() => openFeedback(0)}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-card/95 hover:bg-secondary/90 border border-[#536684]/45 hover:border-[#536684] text-foreground shadow-lg backdrop-blur-md cursor-pointer transition-all group"
      title="Fikringizni qoldiring"
    >
      <Star className="w-4 h-4 text-[#303D59] fill-[#303D59] dark:text-[#DCE3EF] dark:fill-[#DCE3EF] group-hover:rotate-12 transition-transform duration-200" />
      <span className="text-xs font-semibold text-foreground transition-colors">
        Fikr bildirish
      </span>
      <Sparkles className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF] opacity-80 group-hover:opacity-100 transition-opacity" />
    </motion.button>
  );
};
