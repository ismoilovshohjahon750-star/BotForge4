import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogoFull } from './Logo';
import { useFeedback } from '../context/FeedbackContext';
import {
  Mail,
  Phone,
  Copy,
  Check,
  X,
  ShieldCheck,
  FileText,
  Send,
  ArrowUpRight,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';

export const Footer: React.FC = () => {
  const { openFeedback } = useFeedback();
  const [activeModal, setActiveModal] = useState<'shartlar' | 'maxfiylik' | 'kontakt' | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      toast.success(`${label} nusxalandi: ${text}`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error(`${label} nusxalab bo'lmadi`);
    }
  };

  const handleSendContactForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactMessage.trim()) {
      toast.error("Iltimos, xabaringizni yozing");
      return;
    }
    setSendingMsg(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          message: contactMessage,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Xabaringiz ismoilovshohjahon750@gmail.com manziliga muvaffaqiyatli yuborildi!`);
        setContactMessage('');
        setContactName('');
        setContactEmail('');
        setActiveModal(null);
      } else {
        toast.error(data.error || "Xabarni yuborishda xatolik yuz berdi");
      }
    } catch {
      toast.error("Tarmoq xatosi. Xabar yuborilmadi.");
    } finally {
      setSendingMsg(false);
    }
  };

  const linkClass =
    'inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-[#111522] dark:hover:text-[#DCE3EF] transition-colors cursor-pointer py-1';

  return (
    <>
      <footer className="mt-auto border-t border-border bg-card/85 backdrop-blur-sm transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 pb-10 border-b border-border">
            {/* Brand column */}
            <div className="space-y-3 sm:col-span-2 lg:col-span-1">
              <Link to="/" className="inline-flex items-center focus:outline-none">
                <LogoFull size={28} showSub={true} />
              </Link>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-xs">
                Telegram va Discord botlari hamda statik veb-saytlarni 24/7 bulutli serverlarda ishonchli boshqarish platformasi.
              </p>
            </div>

            {/* Platform navigation */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Platforma
              </h4>
              <nav className="flex flex-col items-start gap-1">
                <Link to="/" className={linkClass}>
                  Asosiy sahifa
                </Link>
                <Link to="/pricing" className={linkClass}>
                  Tariflar
                </Link>
                <Link to="/docs" className={linkClass}>
                  Qo'llanma
                </Link>
                <Link to="/dashboard" className={linkClass}>
                  Dashboard
                </Link>
                <Link to="/botly-ai" className={linkClass}>
                  Botly AI
                </Link>
              </nav>
            </div>

            {/* Legal / Documents */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Hujjatlar
              </h4>
              <div className="flex flex-col items-start gap-1">
                <Link to="/terms" className={linkClass}>
                  Foydalanish shartlari
                </Link>
                <Link to="/privacy" className={linkClass}>
                  Maxfiylik siyosati
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveModal('shartlar')}
                  className={linkClass}
                >
                  Qoidalarni tez ko'rish
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('maxfiylik')}
                  className={linkClass}
                >
                  Maxfiylikni tez ko'rish
                </button>
              </div>
            </div>

            {/* Support & Actions */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Aloqa va yordam
              </h4>
              <div className="flex flex-col gap-2.5 max-w-[240px]">
                <button
                  type="button"
                  onClick={() => setActiveModal('kontakt')}
                  className="w-full h-9 px-3.5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>Bog'lanish</span>
                </button>

                <a
                  href="https://t.me/I_Shohjahon"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-9 px-3.5 rounded-xl bg-secondary hover:bg-[#98A9C4]/35 dark:bg-[#303D59] dark:hover:bg-[#536684] border border-border text-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Send className="w-3.5 h-3.5 shrink-0 text-[#303D59] dark:text-[#DCE3EF]" />
                  <span>@I_Shohjahon</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
                </a>

                <button
                  type="button"
                  onClick={() => openFeedback(0)}
                  className="w-full h-9 px-3.5 rounded-xl bg-transparent hover:bg-secondary border border-border text-muted-foreground hover:text-foreground text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 shrink-0" />
                  <span>Fikr bildirish</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-xs text-muted-foreground font-mono text-center sm:text-left">
              © 2026-2027 CloudBot.uz. Barcha huquqlar himoyalangan.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveModal('shartlar')}
                className="h-8 px-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              >
                Shartlar
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('maxfiylik')}
                className="h-8 px-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              >
                Maxfiylik
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('kontakt')}
                className="h-8 px-3.5 rounded-lg bg-secondary hover:bg-[#98A9C4]/35 dark:bg-[#303D59] dark:hover:bg-[#536684] border border-border text-foreground font-semibold transition-colors cursor-pointer"
              >
                Kontakt
              </button>
            </div>
          </div>
        </div>
      </footer>

      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111522]/65 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setActiveModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto saas-card rounded-2xl text-foreground p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                {activeModal === 'shartlar' && (
                  <FileText className="w-5 h-5 text-[#303D59] dark:text-[#98A9C4]" />
                )}
                {activeModal === 'maxfiylik' && (
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                )}
                {activeModal === 'kontakt' && (
                  <Mail className="w-5 h-5 text-[#303D59] dark:text-[#DCE3EF]" />
                )}
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  {activeModal === 'shartlar' && "Foydalanish Shartlari"}
                  {activeModal === 'maxfiylik' && "Maxfiylik Siyosati"}
                  {activeModal === 'kontakt' && "Biz bilan bog'lanish"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Yopish"
                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal === 'shartlar' && (
              <div className="space-y-4 text-xs text-muted-foreground max-h-[60vh] overflow-y-auto pr-1 leading-relaxed">
                <div className="p-3.5 rounded-xl bg-[#DCE3EF] dark:bg-[#303D59]/60 border border-[#536684]/40 text-[#1E263B] dark:text-[#DCE3EF] space-y-1">
                  <strong className="block text-foreground font-bold">
                    QAT'IY QOIDA: To'lovlar Qaytarilmaydi!
                  </strong>
                  <p className="text-[11.5px] leading-relaxed">
                    CloudBot.uz platformasida obunalar (Pro, VIP) va xizmatlar uchun to'langan barcha mablag'lar qat'iy va yakuniy bo'lib, <strong>to'lovlar hech qanday holatda qaytarib berilmaydi (No Refund Policy)</strong>.
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-foreground mb-1">1. Umumiy qoidalar</p>
                  <p>
                    CloudBot platformasi Telegram va Discord botlarini hamda statik veb-saytlarni 24/7 bulutli serverlarda xavfsiz saqlash va ishga tushirish xizmatini taklif etadi.
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-foreground mb-1">2. Taqiqlangan botlar va javobgarlik</p>
                  <p>
                    Saytni buzuvchi, o'g'irlik qiluvchi, DDoS, fishing, virusli yoki ruxsatsiz ma'lumot yig'uvchi botlarni yuklash qat'iyan man etiladi. Bunday botlar ogohlantirishsiz o'chiriladi va akkaunt bloklanadi.
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-foreground mb-1">3. Server resurslaridan foydalanish</p>
                  <p>
                    Har bir servisga ajratilgan resurslar chegaralangan. Server tizimlariga zarar yetkazuvchi va cheksiz operatsiyalarni bajaruvchi botlar avtomatik to'xtatiladi.
                  </p>
                </div>

                <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="h-9 px-4 rounded-xl bg-secondary hover:bg-[#98A9C4]/35 dark:bg-[#303D59] dark:hover:bg-[#536684] border border-border text-foreground font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Yopish
                  </button>
                  <Link
                    to="/terms"
                    onClick={() => setActiveModal(null)}
                    className="h-9 px-4 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Batafsil sahifa</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {activeModal === 'maxfiylik' && (
              <div className="space-y-4 text-xs text-muted-foreground max-h-[60vh] overflow-y-auto pr-1 leading-relaxed">
                <div>
                  <p className="font-semibold text-foreground mb-1">1. Ma'lumotlarni muhofaza qilish</p>
                  <p>
                    Siz yuklagan fayllar, kodlar hamda `.env` konfiguratsiya fayllaridagi Bot Token va maxfiy kalitlar maxfiy va shifrlangan holda saqlanadi. Uchinchi shaxslarga berilmaydi.
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-foreground mb-1">2. Server va tizim maxfiyligi</p>
                  <p>
                    Server qayerdan olinganligi, ichki arxitektura, hosting parametrlari va sayt kodi qat'iyan MAXFIY saqlanadi. Botly AI va tizim bu ma'lumotlarni hech qachon oshkor qilmaydi.
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-foreground mb-1">3. Uchinchi shaxslarga berilmaslik kafolati</p>
                  <p>
                    Foydalanuvchining shaxsiy ma'lumotlari yoki bot kodlari uchinchi shaxslarga berilmaydi va tijorat maqsadida sotilmaydi.
                  </p>
                </div>

                <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="h-9 px-4 rounded-xl bg-secondary hover:bg-[#98A9C4]/35 dark:bg-[#303D59] dark:hover:bg-[#536684] border border-border text-foreground font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Yopish
                  </button>
                  <Link
                    to="/privacy"
                    onClick={() => setActiveModal(null)}
                    className="h-9 px-4 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Batafsil sahifa</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {activeModal === 'kontakt' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  {/* Telegram row */}
                  <div className="p-3.5 rounded-xl bg-secondary/60 dark:bg-[#111522]/45 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[#303D59] dark:text-[#98A9C4] text-[11px] font-semibold">
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>Telegram Admin</span>
                      </div>
                      <p className="text-xs sm:text-sm text-foreground font-mono font-bold mt-0.5 truncate">
                        @I_Shohjahon
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyToClipboard('@I_Shohjahon', 'Telegram')}
                        className="h-8 px-3 rounded-lg bg-card hover:bg-muted border border-border text-foreground text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {copiedField === 'Telegram' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedField === 'Telegram' ? 'Nusxalandi' : 'Nusxalash'}</span>
                      </button>
                      <a
                        href="https://t.me/I_Shohjahon"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3.5 rounded-lg bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:hover:text-[#111522] text-xs font-bold inline-flex items-center justify-center transition-colors"
                      >
                        Yozish
                      </a>
                    </div>
                  </div>

                  {/* Email row */}
                  <div className="p-3.5 rounded-xl bg-secondary/60 dark:bg-[#111522]/45 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[#1E263B] dark:text-[#98A9C4] text-[11px] font-semibold">
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>Email manzil</span>
                      </div>
                      <p className="text-xs text-foreground font-mono font-semibold mt-0.5 truncate">
                        ismoilovshohjahon750@gmail.com
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard('ismoilovshohjahon750@gmail.com', 'Email')
                        }
                        className="h-8 px-3 rounded-lg bg-card hover:bg-muted border border-border text-foreground text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {copiedField === 'Email' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedField === 'Email' ? 'Nusxalandi' : 'Nusxalash'}</span>
                      </button>
                      <a
                        href="mailto:ismoilovshohjahon750@gmail.com"
                        className="h-8 px-3.5 rounded-lg bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold inline-flex items-center justify-center transition-colors"
                      >
                        Yozish
                      </a>
                    </div>
                  </div>

                  {/* Phone row */}
                  <div className="p-3.5 rounded-xl bg-secondary/60 dark:bg-[#111522]/45 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>Telefon</span>
                      </div>
                      <p className="text-xs sm:text-sm text-foreground font-mono font-semibold mt-0.5 tabular-nums">
                        +998 (77) 499-71-55
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyToClipboard('+998774997155', 'Telefon')}
                        className="h-8 px-3 rounded-lg bg-card hover:bg-muted border border-border text-foreground text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {copiedField === 'Telefon' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedField === 'Telefon' ? 'Nusxalandi' : 'Nusxalash'}</span>
                      </button>
                      <a
                        href="tel:+998774997155"
                        className="h-8 px-3.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center justify-center transition-colors"
                      >
                        Qo'ng'iroq
                      </a>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleSendContactForm}
                  className="space-y-3 pt-4 border-t border-border"
                >
                  <p className="text-xs font-bold text-foreground">Tezkor xabar yuborish:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Ismingiz"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="h-9 px-3 rounded-xl bg-background border border-input text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#536684] dark:focus:border-[#98A9C4]"
                    />
                    <input
                      type="email"
                      placeholder="Email manzilingiz"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="h-9 px-3 rounded-xl bg-background border border-input text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#536684] dark:focus:border-[#98A9C4]"
                    />
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Savolingiz yoki taklifingizni kiriting..."
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-background border border-input text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#536684] dark:focus:border-[#98A9C4] resize-none"
                  />
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="h-10 px-4 rounded-xl bg-secondary hover:bg-[#98A9C4]/35 dark:bg-[#303D59] dark:hover:bg-[#536684] border border-border text-foreground font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                    <button
                      type="submit"
                      disabled={sendingMsg}
                      className="flex-1 h-10 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingMsg ? 'Yuborilmoqda...' : 'Xabarni yuborish'}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
