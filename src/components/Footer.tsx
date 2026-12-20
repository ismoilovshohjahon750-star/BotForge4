import React, { useState } from 'react';
import { LogoFull } from './Logo';
import { Mail, Phone, Copy, Check, X, ShieldCheck, FileText, Send } from 'lucide-react';
import { toast } from 'sonner';

export const Footer: React.FC = () => {
  const [activeModal, setActiveModal] = useState<'shartlar' | 'maxfiylik' | 'kontakt' | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    toast.success(`${label} nusxalandi: ${text}`);
    setTimeout(() => setCopiedField(null), 2000);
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
          message: contactMessage
        })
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

  return (
    <>
      <footer className="py-10 border-t border-border bg-card/70 mt-auto transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-3">
            <LogoFull size={24} showSub={false} />
          </div>

          <p className="text-xs text-muted-foreground font-mono text-center">
            © 2026-2027 CloudBot.uz Barcha huquqlar himoyalangan.
          </p>

          <div className="flex items-center gap-5 text-xs text-muted-foreground font-medium">
            <button
              type="button"
              onClick={() => setActiveModal('shartlar')}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Shartlar
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('maxfiylik')}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Maxfiylik
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('kontakt')}
              className="hover:text-foreground transition-colors cursor-pointer px-3.5 py-2 rounded-xl bg-secondary border border-border text-foreground font-semibold hover:bg-[#FFF2D9] dark:hover:bg-[#2A2240]"
            >
              Kontakt
            </button>
          </div>
        </div>
      </footer>

      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg saas-card rounded-2xl overflow-hidden text-foreground p-6">
            <div className="flex items-center justify-between border-b border-border pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                {activeModal === 'shartlar' && <FileText className="w-5 h-5 text-[#7C5CFA] dark:text-[#B79AFF]" />}
                {activeModal === 'maxfiylik' && <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
                {activeModal === 'kontakt' && <Mail className="w-5 h-5 text-[#D97706] dark:text-[#FFB347]" />}
                <h3 className="text-lg font-bold text-foreground">
                  {activeModal === 'shartlar' && "Foydalanish Shartlari"}
                  {activeModal === 'maxfiylik' && "Maxfiylik Siyosati"}
                  {activeModal === 'kontakt' && "Biz bilan bog'lanish"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeModal === 'shartlar' && (
              <div className="space-y-4 text-xs text-muted-foreground max-h-[60vh] overflow-y-auto pr-2 leading-relaxed">
                <div className="p-3.5 rounded-xl bg-[#FFF2D9] dark:bg-[#FFB347]/10 border border-[#FFB347]/40 text-[#92400E] dark:text-[#FFD895] space-y-1">
                  <strong className="block text-foreground font-bold">QAT'IY QOIDA: To'lovlar Qaytarilmaydi!</strong>
                  <p className="text-[11px] leading-relaxed">
                    CloudBot.uz platformasida obunalar (Pro, VIP) va xizmatlar uchun to'langan barcha mablag'lar qat'iy va yakuniy bo'lib, <strong>to'lovlar hech qanday holatda qaytarib berilmaydi (No Refund Policy)</strong>.
                  </p>
                </div>

                <p className="font-semibold text-foreground">1. Umumiy qoidalar</p>
                <p>
                  CloudBot platformasi Telegram va Discord botlarini 24/7 cloud serverlarda xavfsiz saqlash va ishga tushirish xizmatini taklif etadi.
                </p>

                <p className="font-semibold text-foreground">2. Taqiqlangan botlar va javobgarlik</p>
                <p>
                  Saytni buzuvchi, o'g'irlik qiluvchi, DDoS, fishing, virusli yoki ruxsatsiz ma'lumot yig'uvchi botlarni yuklash qat'iyan man etiladi. Bunday botlar ogohlantirishsiz o'chiriladi va akkaunt bloklanadi.
                </p>

                <p className="font-semibold text-foreground">3. Server resurslaridan foydalanish</p>
                <p>
                  Har bir botga ajratilgan resurslar chegaralangan. Server tizimlariga zarar yetkazuvchi va cheksiz operatsiyalarni bajaruvchi botlar avtomatik to'xtatiladi.
                </p>

                <div className="pt-2 border-t border-border flex justify-end">
                  <a
                    href="/terms"
                    className="text-[#5B3CC4] dark:text-[#B79AFF] font-semibold underline text-xs"
                  >
                    Batafsil shartlar sahifasi →
                  </a>
                </div>
              </div>
            )}

            {activeModal === 'maxfiylik' && (
              <div className="space-y-4 text-xs text-muted-foreground max-h-[60vh] overflow-y-auto pr-2 leading-relaxed">
                <p className="font-semibold text-foreground">1. Ma'lumotlarni muhofaza qilish</p>
                <p>
                  Siz yuklagan fayllar, kodlar hamda `.env` konfiguratsiya fayllaridagi Bot Token va maxfiy kalitlar maxfiy va shifrlangan holda saqlanadi. Uchinchi shaxslarga berilmaydi.
                </p>

                <p className="font-semibold text-foreground">2. Server va tizim maxfiyligi</p>
                <p>
                  Server qayerdan olinganligi, ichki arxitektura, hosting parametrlari va sayt kodi qat'iyan MAXFIY saqlanadi. Botly AI va tizim bu ma'lumotlarni hech qachon oshkor qilmaydi.
                </p>

                <p className="font-semibold text-foreground">3. Uchinchi shaxslarga berilmaslik kafolati</p>
                <p>
                  Foydalanuvchining shaxsiy ma'lumotlari yoki bot kodlari uchinchi shaxslarga berilmaydi va tijorat maqsadida sotilmaydi.
                </p>

                <div className="pt-2 border-t border-border flex justify-end">
                  <a
                    href="/privacy"
                    className="text-[#5B3CC4] dark:text-[#B79AFF] font-semibold underline text-xs"
                  >
                    Batafsil maxfiylik siyosati →
                  </a>
                </div>
              </div>
            )}

            {activeModal === 'kontakt' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-secondary/60 border border-border flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-[#5B3CC4] dark:text-[#B79AFF] text-xs font-semibold mb-1">
                        <Send className="w-3.5 h-3.5" />
                        <span>Telegram Admin</span>
                      </div>
                      <p className="text-xs text-foreground font-mono font-bold">
                        @I_Shohjahon
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => copyToClipboard('@I_Shohjahon', 'Telegram')}
                        className="text-[10px] px-2 py-1 rounded bg-card border border-border text-foreground flex items-center gap-1 cursor-pointer"
                      >
                        {copiedField === 'Telegram' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedField === 'Telegram' ? "Nusxalandi" : "Nusxalash"}</span>
                      </button>
                      <a
                        href="https://t.me/I_Shohjahon"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] px-2.5 py-1 rounded bg-[#B79AFF] text-[#1A1523] font-bold"
                      >
                        Yozish
                      </a>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-secondary/60 border border-border flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-[#B45309] dark:text-[#FFB347] text-xs font-semibold mb-1">
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email manzil</span>
                      </div>
                      <p className="text-[11px] text-foreground font-mono break-all font-medium">
                        ismoilovshohjahon750@gmail.com
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => copyToClipboard('ismoilovshohjahon750@gmail.com', 'Email')}
                        className="text-[10px] px-2 py-1 rounded bg-card border border-border text-foreground flex items-center gap-1 cursor-pointer"
                      >
                        {copiedField === 'Email' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedField === 'Email' ? "Nusxalandi" : "Nusxalash"}</span>
                      </button>
                      <a
                        href="mailto:ismoilovshohjahon750@gmail.com"
                        className="text-[10px] px-2.5 py-1 rounded bg-[#FFB347] text-[#1A1523] font-bold"
                      >
                        Yozish
                      </a>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-secondary/60 border border-border flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-1">
                        <Phone className="w-3.5 h-3.5" />
                        <span>Telefon</span>
                      </div>
                      <p className="text-xs text-foreground font-mono font-medium">
                        +998(77)-499-71-55
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => copyToClipboard('+998774997155', 'Telefon')}
                        className="text-[10px] px-2 py-1 rounded bg-card border border-border text-foreground flex items-center gap-1 cursor-pointer"
                      >
                        {copiedField === 'Telefon' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedField === 'Telefon' ? "Nusxalandi" : "Nusxalash"}</span>
                      </button>
                      <a
                        href="tel:+998774997155"
                        className="text-[10px] px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                      >
                        Qo'ng'iroq
                      </a>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSendContactForm} className="space-y-3 pt-2 border-t border-border">
                  <p className="text-xs font-semibold text-foreground">Tezkor xabar yuborish:</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Ismingiz"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-background border border-input text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#B79AFF]"
                    />
                    <input
                      type="email"
                      placeholder="Email manzilingiz"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-background border border-input text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#B79AFF]"
                    />
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Savolingiz yoki taklifingizni kiriting..."
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-background border border-input text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#B79AFF] resize-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg}
                    className="w-full py-2.5 rounded-xl bg-[#FFB347] hover:bg-[#FFC76B] text-[#1A1523] font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingMsg ? "Yuborilmoqda..." : "Xabarni yuborish"}</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
