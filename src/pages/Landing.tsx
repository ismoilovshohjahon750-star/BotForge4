import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../components/ui/button';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Zap, Shield, Terminal, Cpu, Send, ExternalLink, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { NodeJsIcon, PythonIcon, GoIcon, RustIcon, RubyIcon, PhpIcon } from '../components/LanguageIcons';

export const Landing: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [phraseIndex, setPhraseIndex] = useState(0);

  const rotatingRaw = "Telegram Botlaringizni|Web-saytlaringizni|Discord Botlaringizni";

  const rotatingPhrases = useMemo(() => {
    const items = rotatingRaw
      .split('|')
      .map((item) => item.trim())
      .filter(Boolean);
    return items.length > 0
      ? items
      : ['Telegram Botlaringizni', 'Web-saytlaringizni', 'Discord Botlaringizni'];
  }, [rotatingRaw]);

  useEffect(() => {
    setPhraseIndex(0);
    if (rotatingPhrases.length <= 1) return;
    const interval = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % rotatingPhrases.length);
    }, 2800);
    return () => window.clearInterval(interval);
  }, [rotatingPhrases]);

  const activePhrase = rotatingPhrases[phraseIndex % rotatingPhrases.length];
  const heroSuffix = "bilan dunyoga taniting";

  const handleStart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/auth');
    }
  };

  const handleDocs = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/docs');
  };

  const features = [
    {
      num: '01',
      icon: <Terminal className="w-6 h-6" />,
      title: "Barcha dasturlash tillari",
      desc: "Node.js, Python, Go, Rust va boshqa tillarda yozilgan botlarni muammosiz qo'llab-quvvatlaymiz.",
      tone: 'warm' as const
    },
    {
      num: '02',
      icon: <Shield className="w-6 h-6" />,
      title: "Xavfsiz va Barqaror",
      desc: "Botlaringiz xavfsiz izolatsiyalangan muhitda ishlaydi va har doim onlayn bo'lishi kafolatlanadi.",
      tone: 'violet' as const
    },
    {
      num: '03',
      icon: <Cpu className="w-6 h-6" />,
      title: "Avtomatik Deploy",
      desc: ".zip faylini yuklang, biz qolganini o'zimiz bajaramiz: dependency-larni o'rnatamiz va ishga tushiramiz.",
      tone: 'warm' as const
    }
  ];

  const languages = [
    { name: 'Node.js', ext: 'JS / TS', icon: <NodeJsIcon className="w-8 h-8" /> },
    { name: 'Python', ext: 'v3.10+', icon: <PythonIcon className="w-8 h-8" /> },
    { name: 'Go', ext: 'Golang', icon: <GoIcon className="w-9 h-9" /> },
    { name: 'Rust', ext: 'Cargo', icon: <RustIcon className="w-8 h-8" /> },
    { name: 'Ruby', ext: 'Gems', icon: <RubyIcon className="w-8 h-8" /> },
    { name: 'PHP', ext: 'v8.2+', icon: <PhpIcon className="w-9 h-9" /> },
  ];

  return (
    <div className="flex flex-col bg-background text-foreground">
      {/* Hero Section */}
      <section className="relative pt-12 pb-16 md:pt-20 md:pb-24 px-4 overflow-hidden">
        {/* Ambient Soft Violet & Warm Amber glow */}
        <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] bg-[#536684]/18 dark:bg-[#536684]/12 blur-[120px] pointer-events-none rounded-full" />
        <div className="absolute top-12 right-1/5 w-[380px] h-[380px] bg-[#98A9C4]/20 dark:bg-[#98A9C4]/10 blur-[120px] pointer-events-none rounded-full" />

        <div className="relative z-10 container mx-auto max-w-4xl">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#1E263B] dark:text-[#DCE3EF] mb-5">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>{"Botlaringiz uchun 24/7 Cloud Hosting"}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight mb-5 text-foreground leading-[1.15]">
                <span className="block overflow-hidden pb-1">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={activePhrase}
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                      transition={{ duration: 0.35, ease: 'easeOut' }}
                      className="inline-block"
                    >
                      {activePhrase}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <span className="block">
                  <span className="text-[#1E263B] dark:text-[#DCE3EF] underline decoration-[#98A9C4] decoration-[3px] underline-offset-[5px]">
                    {"CloudBot"}
                  </span>
                  {heroSuffix ? ` ${heroSuffix}` : ''}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground mb-8 max-w-xl leading-relaxed">
                {"Telegram, Discord va boshqa botlarni soniyalar ichida yuklang, avtomatik tahlil qiling va 24/7 uzluksiz rejimda ishga tushiring."}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3.5 w-full sm:w-auto">
                <Button
                  size="lg"
                  onClick={handleStart}
                  className="h-12 px-7 text-sm sm:text-base font-bold bg-[#1E263B] hover:bg-[#303D59] active:bg-[#111522] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:active:bg-[#DCE3EF] dark:text-[#111522] rounded-xl shadow-md shadow-[#536684]/25 cursor-pointer transition-all"
                >
                  <span>{"Ishni Boshlash"}</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={handleDocs}
                  className="h-12 px-6 text-sm sm:text-base font-semibold border-border bg-card hover:bg-secondary text-foreground rounded-xl cursor-pointer transition-all"
                >
                  {"Qanday Ishlaydi?"}
                </Button>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                  <span>Tezkor .zip deploy</span>
                </span>
                <span className="text-border">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                  <span>Botly AI kod yordamchisi</span>
                </span>
                <span className="text-border">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                  <span>Real-time loglar</span>
                </span>
              </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-14 md:py-20 container mx-auto max-w-6xl px-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {features.map((feature) => (
            <div
              key={feature.num}
              className={`p-6 md:p-7 rounded-2xl transition-all duration-200 hover:-translate-y-0.5 ${
                feature.tone === 'warm' ? 'saas-card-warm' : 'saas-card-violet'
              }`}
            >
              <div className="flex items-center justify-between mb-5">
                <div
                  className={`p-3 rounded-xl inline-flex items-center justify-center ${
                    feature.tone === 'warm'
                      ? 'bg-[#DCE3EF] text-[#111522] dark:bg-[#98A9C4]/20 dark:text-[#DCE3EF]'
                      : 'bg-[#DCE3EF] text-[#303D59] dark:bg-[#536684]/20 dark:text-[#DCE3EF]'
                  }`}
                >
                  {feature.icon}
                </div>
                <span className="font-mono text-xs font-bold tabular-nums text-muted-foreground">
                  {feature.num}
                </span>
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">{feature.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Languages Section */}
      <section className="relative py-14 md:py-20 px-4">
        <div className="container mx-auto max-w-5xl text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-3 text-foreground tracking-tight">
            {"Barcha ommabop dasturlash tillari"}
          </h2>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto mb-10 leading-relaxed">
            Node.js, Python, Go, Rust, Ruby yoki PHP — istalgan backend va bot freymvorklarini avtomatik muhitda bir xil barqarorlik bilan ishga tushiring.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {languages.map((lang) => (
              <div
                key={lang.name}
                className="group p-5 rounded-2xl saas-card hover:border-[#536684]/60 dark:hover:border-[#536684]/50 transition-all duration-200 flex flex-col items-center justify-center text-center hover:-translate-y-1"
              >
                <div className="w-13 h-13 rounded-2xl bg-secondary/70 dark:bg-secondary flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-105">
                  {lang.icon}
                </div>
                <span className="font-mono font-bold text-sm text-foreground">
                  {lang.name}
                </span>
                <span className="text-xs text-muted-foreground mt-0.5 font-mono">
                  {lang.ext}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Admin Telegram Direct Support CTA */}
      <section className="py-12 md:py-16 px-4 pb-20">
        <div className="container mx-auto max-w-4xl">
          <div className="relative p-7 md:p-10 rounded-3xl saas-card overflow-hidden">
            <img
              src="/assets/cloudbot-brand-banner.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-25 dark:opacity-15 pointer-events-none select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-card/95 via-card/85 to-[#DCE3EF]/45 dark:from-card/95 dark:via-card/88 dark:to-[#303D59]/75 pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-[#303D59] dark:text-[#DCE3EF] text-xs font-bold uppercase tracking-wider">
                  <Send className="w-3.5 h-3.5" />
                  <span>{"24/7 Shaxsiy Telegram Yordam"}</span>
                </div>
                <h3 className="text-2xl font-bold text-foreground">
                  {"Bot sozlashda yordam kerakmi?"}
                </h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  {"Administrator bilan to'g'ridan-to'g'ri Telegram orqali bog'laning va 5 daqiqa ichida loyihangizni serverga joylashtiring."}
                </p>
              </div>
              <a
                href="https://t.me/I_Shohjahon"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold text-sm transition-all shadow-md shadow-[#536684]/20 shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>{"@I_Shohjahon ga yozish"}</span>
                <ExternalLink className="w-4 h-4 opacity-75" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
