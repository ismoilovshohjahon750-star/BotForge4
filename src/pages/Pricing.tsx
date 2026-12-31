import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/card';
import {
  Check,
  Send,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Zap,
  HelpCircle,
  ExternalLink,
  Clock,
  Cpu
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeGetDoc } from '../lib/safeFirestore';
import { toast } from 'sonner';
import { CustomerReviews } from '../components/CustomerReviews';
import {
  DEFAULT_USD_TO_UZS,
  buildSubscriptionTelegramUrl,
  fetchUsdToUzsRate,
  getFormattedPlanUzs,
  notifySubscriptionRequest,
  roundUzs,
} from '../lib/subscription';

interface Plan {
  id: 'free' | 'pro' | 'vip';
  name: string;
  price: string;
  priceUsd: number;
  desc: string;
  features: string[];
  button: string;
  popular?: boolean;
}

export const Pricing: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [userTier, setUserTier] = useState<string>('free');
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [usdToUzs, setUsdToUzs] = useState<number>(DEFAULT_USD_TO_UZS);

  useEffect(() => {
    fetchUsdToUzsRate().then(rate => setUsdToUzs(rate));
  }, []);

  const plans: Plan[] = [
    {
      id: 'free',
      name: "Bepul",
      price: "$0",
      priceUsd: 0,
      desc: "Boshlash va sinov uchun — jami 2 ta bepul servis",
      features: [
        "Jami 2 ta servis (bot yoki web sayt)",
        "1 ta loyiha ichidagi 1 ta bot yoki sayt = 1 ta servis",
        "Limit to'lgach: Pro/VIP ga o'tish yoki 1 servisni o'chirish",
        "Ish vaqti: 07:25 dan 21:00 gacha (O'zb vaqti)",
        "Botly AI limiti: 45 token/kuniga",
        "ZIP yuklash, GitHub import va Web Hosting",
        "Real-time loglar va .env muhit sirlari"
      ],
      button: "Hozir boshlang",
      popular: false
    },
    {
      id: 'pro',
      name: "Pro",
      price: "$20",
      priceUsd: 20,
      desc: "Faol botlar va web saytlar uchun — 31 kunlik obuna",
      features: [
        "Jami 10 tagacha servis (bot yoki web sayt)",
        "5 tagacha loyiha (har birida 2 tagacha servis)",
        "Muddati: 31 kun (tugagach avtomatik Bepulga o'tadi)",
        "Ish vaqti: 06:30 dan 22:35 gacha (O'zb vaqti)",
        "Botly AI limiti: 145 token/kuniga",
        "Web Hosting (HTML, CSS, JS, React, Vite, Vue)",
        "ZIP yuklash, GitHub import va .env muhit sirlari",
        "Batafsil terminal loglari va ustuvor yordam"
      ],
      button: "Obuna bo'lish",
      popular: true
    },
    {
      id: 'vip',
      name: "VIP",
      price: "$35",
      priceUsd: 35,
      desc: "Yirik loyihalar va maksimal tezlik — 31 kunlik obuna",
      features: [
        "Jami 30 tagacha servis (bot yoki web sayt)",
        "15 tagacha loyiha (har birida 2 tagacha servis)",
        "Muddati: 31 kun (tugagach avtomatik Bepulga o'tadi)",
        "Ish vaqti: 04:00 dan 00:00 (yarim kecha) gacha",
        "Botly AI limiti: 500 token/kuniga",
        "Web Hosting (HTML, CSS, JS, React, Vite, Vue)",
        "Kengaytirilgan terminal loglari tarixi",
        "Shaxsiy Telegram yordam (@I_Shohjahon)",
        "Maksimal server resurslari va ustuvorlik"
      ],
      button: "Obuna bo'lish",
      popular: false
    }
  ];

  const faqs = [
    {
      q: "Bepul tarifdagi 2 ta servis qanday hisoblanadi?",
      a: "Bepul tarifda jami 2 ta servis taqdim etiladi — xoh web sayt, xoh Telegram/Discord bot bo'lsin. 1 ta loyiha ichiga joylangan har bir bot yoki web sayt 1 ta servisga teng. Masalan, bitta loyihaga 2 ta servis yuklasangiz bepul limit tugaydi; yangi servis qo'shish uchun Pro/VIP tarifga o'tish yoki mavjud 2 ta servisdan bittasini o'chirish kerak bo'ladi."
    },
    {
      q: "Pro yoki VIP obuna muddati tugagach nima bo'ladi?",
      a: "Pro va VIP obunalar 31 kun davomida amal qiladi. 31 kundan keyin hisobingiz avtomatik ravishda Bepul (Free) tarifga o'tkaziladi va agar faol servislaringiz 2 tadan ko'p bo'lsa, ortiqchalari to'xtatiladi."
    },
    {
      q: "Pro yoki VIP tarifga qanday to'lov qilinadi?",
      a: "Tarif ostidagi 'Obuna bo'lish' tugmasini bosishingiz bilan so'rovingiz avtomatik tarzda adminga Telegram orqali yuboriladi va to'g'ridan-to'g'ri @I_Shohjahon chatiga o'tasiz. Barcha to'lovlar qat'iy va qaytarilmaydi (No Refund Policy)."
    },
    {
      q: "Qaysi dasturlash tillari va saytlar qo'llab-quvvatlanadi?",
      a: "Botlar uchun Node.js, Python (Aiogram, Telebot, Python-Telegram-Bot), Go, Rust, Ruby va PHP. Web Hosting uchun esa HTML/CSS/JS, React, Vite va Vue loyihalarini .zip yoki .html ko'rinishida yuklash mumkin."
    },
    {
      q: "Botly AI tokenlari nima uchun kerak?",
      a: "Botly AI — bot kodlarini generatsiya qilib beruvchi, loglardagi xatoliklarni tahlil qilib tuzatuvchi va texnik savollaringizga javob beruvchi yordamchidir (Bepul: 45, Pro: 145, VIP: 500 token/kuniga)."
    }
  ];

  useEffect(() => {
    if (user) {
      const loadProfile = async () => {
        try {
          const profileDoc = await safeGetDoc(doc(db, 'profiles', user.uid));
          if (profileDoc && profileDoc.exists()) {
            const data = profileDoc.data();
            if (data.tier) setUserTier(data.tier.toLowerCase());
          }
        } catch (e) {
          console.warn("Profile tier fetch error:", e);
        }
      };
      loadProfile();
    }
  }, [user]);

  const getPlanTelegramUrl = (plan: Plan) =>
    buildSubscriptionTelegramUrl({
      planName: plan.name,
      priceUsd: plan.priceUsd,
      uzsFormatted: getFormattedPlanUzs(plan.priceUsd, usdToUzs),
      durationLabel: '31 kun',
      currentPlan: userTier,
      userEmail: user?.email,
      userName: user?.displayName,
    });

  const handleSubscribeClick = (plan: Plan) => {
    const priceUzs = roundUzs(plan.priceUsd, usdToUzs);
    const uzsFormatted = getFormattedPlanUzs(plan.priceUsd, usdToUzs);

    void notifySubscriptionRequest({
      planId: plan.id,
      planName: plan.name,
      priceUsd: plan.priceUsd,
      priceUzs,
      durationLabel: '31 kun',
      currentPlan: userTier,
      source: 'pricing',
      userId: user?.uid,
      userEmail: user?.email,
      userName: user?.displayName,
    });

    toast.success(`${plan.name} (${plan.price} / ${uzsFormatted}) so'rovi Telegramga yuborildi. @I_Shohjahon ochilmoqda...`);
  };

  const handleFreePlanClick = () => {
    if (!user) {
      toast.info("Dashboardga kirish uchun tizimga kiring");
      login().then(() => {
        navigate('/dashboard');
      }).catch(() => {
        navigate('/dashboard');
      });
    } else {
      toast.success("Dashboardga o'tilmoqda...");
      navigate('/dashboard');
    }
  };

  return (
    <div className="bg-background text-foreground">
      <div className="container mx-auto px-4 py-14 md:py-20 relative max-w-7xl">
        {/* Header Banner */}
        <div className="text-center mb-12 max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 text-[#303D59] dark:text-[#DCE3EF] text-xs font-bold uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5" />
            <span>{"Shaffof va moslashuvchan tariflar"}</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">
            {"Sizga mos tarif rejasini tanlang"}
          </h1>
          <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
            {"Bepul boshlang yoki loyihangiz ko'lamiga qarab yuqori quvvatli server va kengaytirilgan Botly AI imkoniyatlarini faollashtiring."}
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid md:grid-cols-3 gap-7 max-w-6xl mx-auto items-stretch pt-4">
          {plans.map((plan) => {
            const isCurrentPlan = user && userTier === plan.id;
            const isFree = plan.id === 'free';
            const isVip = plan.id === 'vip';

            return (
              <Card
                key={plan.id}
                className={`relative flex flex-col transition-all duration-200 rounded-2xl overflow-visible ${
                  plan.popular
                    ? 'saas-card-warm border-2 border-[#536684] md:-translate-y-2 z-10'
                    : isVip
                      ? 'saas-card-violet'
                      : 'saas-card'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1 bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] text-xs font-bold rounded-lg shadow-md flex items-center gap-1.5 whitespace-nowrap z-30">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{"ENG OMMABOP"}</span>
                  </div>
                )}

                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-2xl font-bold text-foreground">
                      {plan.name}
                    </CardTitle>
                    {isCurrentPlan && (
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        {"Joriy Tarif"}
                      </span>
                    )}
                  </div>
                  <CardDescription className="text-xs text-muted-foreground min-h-[32px] pt-1">
                    {plan.desc}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex-1 space-y-6">
                  <div className="border-b border-border pb-6">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl md:text-5xl font-extrabold text-foreground tabular-nums font-mono">
                        {plan.price}
                      </span>
                      <span className="text-muted-foreground text-sm">
                        {isFree ? "/abadiy" : "/31 kun"}
                      </span>
                    </div>
                    {!isFree && (
                      <p className="mt-1.5 text-sm font-semibold text-foreground/85 tabular-nums font-mono">
                        ≈ {getFormattedPlanUzs(plan.priceUsd, usdToUzs)}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      {"Tarif imkoniyatlari"}
                    </p>
                    <ul className="space-y-2.5">
                      {plan.features.map((f, j) => (
                        <li key={j} className="flex items-start gap-2.5 text-xs md:text-sm text-foreground/90 leading-snug">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              plan.popular
                                ? 'text-[#303D59] dark:text-[#98A9C4]'
                                : isVip
                                  ? 'text-[#303D59] dark:text-[#DCE3EF]'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>

                <CardFooter className="pt-2 pb-6 flex flex-col gap-2.5">
                  {isFree ? (
                    <Button
                      className="w-full h-11 rounded-xl flex items-center justify-center gap-2 font-bold text-sm cursor-pointer transition-all bg-secondary hover:bg-secondary/80 text-secondary-foreground border border-border"
                      onClick={handleFreePlanClick}
                    >
                      <span>{plan.button}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  ) : (
                    <a
                      href={getPlanTelegramUrl(plan)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleSubscribeClick(plan)}
                      className={`w-full h-11 rounded-xl flex items-center justify-center gap-2 font-bold text-sm cursor-pointer transition-all ${
                        plan.popular
                          ? 'bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] shadow-md shadow-[#536684]/20'
                          : 'bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] shadow-md shadow-[#536684]/20'
                      }`}
                    >
                      <Send className="w-4 h-4" />
                      <span>{plan.button}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                    </a>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>

        {/* Trust & Guarantee Badges */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-4xl mx-auto">
          <div className="p-4 rounded-2xl saas-card flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF]">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground">{"24/7 Ishonchli Uptime"}</h4>
              <p className="text-xs text-muted-foreground">{"Botlaringiz doim barqaror ishlaydi"}</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl saas-card flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground">{"Kafolatlangan Xavfsizlik"}</h4>
              <p className="text-xs text-muted-foreground">{"Ma'lumotlar va maxfiy kalitlar himoyasi"}</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl saas-card flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-[#98A9C4]/25 dark:bg-[#303D59]/60 text-[#1E263B] dark:text-[#DCE3EF]">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground">{"Botly AI Integratsiyasi"}</h4>
              <p className="text-xs text-muted-foreground">{"Kod tuzatish va generatsiya yordamchisi"}</p>
            </div>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="mt-20 max-w-3xl mx-auto">
          <div className="text-center mb-8 space-y-2">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">{"Ko'p beriladigan savollar"}</h2>
            <p className="text-xs md:text-sm text-muted-foreground">{"Tariflar va platforma bo'yicha eng muhim ma'lumotlar"}</p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl saas-card overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setActiveFaq(isOpen ? null : idx)}
                    className="w-full p-4 text-left flex items-center justify-between gap-4 text-sm font-semibold text-foreground hover:text-[#111522] dark:hover:text-[#DCE3EF] cursor-pointer whitespace-normal"
                  >
                    <span className="flex items-center gap-2.5">
                      <HelpCircle className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF] shrink-0" />
                      <span>{faq.q}</span>
                    </span>
                    <span className="text-muted-foreground text-lg font-light shrink-0">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 text-xs md:text-sm text-muted-foreground leading-relaxed border-t border-border">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Real Customer Reviews Section */}
      <CustomerReviews />

      {/* Direct Telegram Support Banner */}
      <div className="container mx-auto px-4 pb-20">
        <div className="mt-12 p-6 md:p-8 rounded-3xl saas-card-violet max-w-3xl mx-auto text-center space-y-4">
          <div className="space-y-1">
            <h4 className="text-lg font-bold text-foreground">{"Bot sozlashda yordam kerakmi?"}</h4>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {"Administrator bilan to'g'ridan-to'g'ri Telegram orqali bog'laning va 5 daqiqa ichida loyihangizni serverga joylashtiring."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="https://t.me/I_Shohjahon"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold transition-colors shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{"@I_Shohjahon ga yozish"}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-75" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
