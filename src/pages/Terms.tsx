import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, FileText, AlertTriangle, CheckCircle2, ArrowLeft, Lock, Ban, CreditCard } from 'lucide-react';
import { LogoFull } from '../components/Logo';

export const Terms: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'terms' | 'privacy'>(() =>
    location.pathname.startsWith('/privacy') ? 'privacy' : 'terms'
  );

  useEffect(() => {
    setActiveTab(location.pathname.startsWith('/privacy') ? 'privacy' : 'terms');
  }, [location.pathname]);

  const handleTabChange = (tab: 'terms' | 'privacy') => {
    setActiveTab(tab);
    navigate(tab === 'privacy' ? '/privacy' : '/terms', { replace: true });
  };

  return (
    <div className="bg-background text-foreground py-10 md:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Top bar navigation */}
        <div className="flex items-center justify-between pb-6 mb-8 border-b border-border">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors bg-card px-3.5 py-2 rounded-xl border border-border shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Bosh sahifaga qaytish</span>
          </Link>
          <LogoFull size={24} showSub={false} />
        </div>

        {/* Segmented Tab Switcher */}
        <div className="flex p-1.5 bg-muted border border-border rounded-2xl max-w-md mx-auto mb-8">
          <button
            type="button"
            onClick={() => handleTabChange('terms')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'terms'
                ? 'bg-card text-[#1E263B] dark:text-[#DCE3EF] shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Foydalanish Shartlari</span>
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('privacy')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-card text-[#303D59] dark:text-[#DCE3EF] shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Maxfiylik Siyosati</span>
          </button>
        </div>

        {/* Highlight Banner */}
        <div className="mb-8 p-4 rounded-2xl saas-card-warm flex items-start gap-3.5">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#1E263B] dark:text-[#DCE3EF]" />
          <div className="text-xs space-y-1">
            <strong className="block text-foreground text-sm font-bold">
              MUHIM QOIDALAR: To'lovlar qaytarilmaydi & Zararli botlar taqiqlanadi!
            </strong>
            <p className="text-muted-foreground leading-relaxed">
              CloudBot platformasida har qanday obuna (Pro, VIP) yoki xizmatlar uchun to'langan mablag'lar{' '}
              <strong className="text-foreground">qat'iy va yakuniy bo'lib, to'lovlar qaytarib berilmaydi (No Refund Policy)</strong>.
              Saytni buzuvchi, exploit, fishing yoki o'g'irlik qiluvchi botlar qat'iyan taqiqlanadi va darhol bloklanadi.
            </p>
          </div>
        </div>

        {/* Content Container */}
        <div className="saas-card rounded-3xl p-6 sm:p-10">
          {activeTab === 'terms' ? (
            <div className="space-y-8 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <div>
                <div className="flex items-center gap-2.5 text-[#1E263B] dark:text-[#DCE3EF] font-bold text-base mb-2">
                  <FileText className="w-5 h-5" />
                  <h2>1. Umumiy Foydalanish Shartlari</h2>
                </div>
                <p>
                  Ushbu Foydalanish Shartlari (bundan buyon "Shartlar") CloudBot.uz platformasidan, uning veb-saytidan,
                  Botly AI xizmatlaridan hamda Telegram yordamchi botlaridan foydalanish qoidalarini belgilaydi.
                  Ro'yxatdan o'tish orqali siz ushbu shartlarni to'liq qabul qilgan hisoblanasiz.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm text-foreground">
                  <CreditCard className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <h3>2. To'lovlar va Qaytarib Berilmaslik Qoidasi (No Refund Policy)</h3>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed">
                  2.1. CloudBot.uz platformasida Pro, VIP va har qanday pullik tariflar yoki qo'shimcha xizmatlar uchun to'langan to'lovlar{' '}
                  <strong>QAT'IY VA YAKUNIY (FINAL & NON-REFUNDABLE)</strong> hisoblanadi.
                </p>
                <p className="text-xs text-foreground/90 leading-relaxed">
                  2.2. Xizmat yoqilgandan yoki to'lov amalga oshirilgandan so'ng hech qanday holatda mablag' qaytarib berilmaydi.
                  Foydalanuvchi obuna bo'lishdan oldin tarif shartlari, servis limiti (bot yoki web sayt) va xizmat ko'rsatish vaqti bilan to'liq tanishib chiqishi shart.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2.5 text-foreground font-bold text-base mb-2">
                  <Ban className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  <h2>3. Taqiqlangan Botlar va Xavfsizlik Talablari</h2>
                </div>
                <p className="mb-2">Quyidagi toifadagi botlarni yuklash, yaratish yoki ishga tushirish qat'iyan man etiladi:</p>
                <ul className="list-disc list-inside space-y-1.5 pl-2">
                  <li>Saytni yoki serverlarni buzuvchi, resurslarni o'g'irlovchi exploit va virusli skriptlar.</li>
                  <li>DDoS, phishing, parollarni o'g'irlash yoki ruxsatsiz shaxsiy ma'lumotlarni yig'ishga qaratilgan botlar.</li>
                  <li>Spam tarqatuvchi, noqonuniy mahsulotlar savdosi yoki firibgarlik botlari.</li>
                  <li>Sayt kodi yoki server arxitekturasini buzishga, o'g'irlashga urinuvchi har qanday jarayonlar.</li>
                </ul>
                <p className="mt-2 text-[#1E263B] dark:text-[#DCE3EF] font-medium">
                  Bunday noqonuniy harakatlar aniqlanganda, bot va foydalanuvchi hisobi ogohlantirishsiz darhol bloklanadi va to'lov qaytarilmaydi!
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2.5 text-[#303D59] dark:text-[#DCE3EF] font-bold text-base mb-2">
                  <ShieldCheck className="w-5 h-5" />
                  <h2>4. Server Resurslari va Kafolatlar</h2>
                </div>
                <p>
                  Platforma foydalanuvchilar botlarining barqaror va uzluksiz ishlashini ta'minlaydi. Har bir tarif (Free, Pro, VIP)
                  uchun belgilangan ish jadvali (O'zbekiston vaqti bo'yicha) va botlar limiti doirasida to'liq xizmat ko'rsatiladi.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2.5 text-[#303D59] dark:text-[#DCE3EF] font-bold text-base mb-2">
                  <Lock className="w-5 h-5" />
                  <h2>5. Xizmatni To'xtatish va O'zgartirish</h2>
                </div>
                <p>
                  CloudBot ma'muriyati shartlarni buzgan foydalanuvchilar hisobini vaqtincha yoki butunlay to'xtatish huquqini o'zida saqlab qoladi.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-8 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <div>
                <div className="flex items-center gap-2.5 text-[#303D59] dark:text-[#DCE3EF] font-bold text-base mb-2">
                  <ShieldCheck className="w-5 h-5" />
                  <h2>1. Shaxsiy Ma'lumotlarni Himoyalash</h2>
                </div>
                <p>
                  CloudBot.uz sizning shaxsiy ma'lumotlaringiz (email, profil nomi) va maxfiy konfiguratsiyalaringiz xavfsizligini ta'minlashni o'z burchi deb biladi.
                  Siz kiritgan ma'lumotlar zamonaviy shifrlash standartlari asosida saqlanadi.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2.5 text-[#303D59] dark:text-[#DCE3EF] font-bold text-base mb-2">
                  <Lock className="w-5 h-5" />
                  <h2>2. Bot Tokenlari va Maxfiy Kalitlar (Secrets) Maxfiyligi</h2>
                </div>
                <p>
                  Siz yuklagan botlarning tokenlari (BOT_TOKEN, API kalitlar, parollar) maxsus izolyatsiyalangan xavfsiz xotirada saqlanadi.
                  Ushbu ma'lumotlar hech qachon uchinchi shaxslarga berilmaydi, ommaga chiqarilmaydi yoki boshqa maqsadlarda foydalanilmaydi.
                </p>
              </div>

              <div className="p-4 rounded-2xl saas-card-violet space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm text-[#303D59] dark:text-[#DCE3EF]">
                  <ShieldCheck className="w-4 h-4" />
                  <h3>3. Server va Sayt Infratuzilmasi Maxfiyligi</h3>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed">
                  3.1. CloudBot serverlarining joylashuvi, ichki arxitekturasi, server qayerdan olingani va backend kodi xavfsizlik nuqtai nazaridan qat'iyan MAXFIY saqlanadi.
                </p>
                <p className="text-xs text-foreground/90 leading-relaxed">
                  3.2. Botly AI yoki Telegram yordamchi boti hech qachon saytning ichki kodlarini, server sirlarini yoki maxfiy fayllarni oshkor qilmaydi.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400 font-bold text-base mb-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <h2>4. Uchinchi Shaxslarga Oshkor Qilmaslik</h2>
                </div>
                <p>
                  Foydalanuvchining hisob qaydnomasi, bot kodlari yoki murojaatlari hech qanday reklama agentliklariga yoki uchinchi tomonlarga sotilmaydi va taqdim etilmaydi.
                </p>
              </div>
            </div>
          )}

          {/* Contact help footer in Terms */}
          <div className="mt-10 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
            <span>Savollaringiz bormi? Admin bilan bog'laning:</span>
            <a
              href="https://t.me/I_Shohjahon"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold transition-all"
            >
              <span>@I_Shohjahon</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
