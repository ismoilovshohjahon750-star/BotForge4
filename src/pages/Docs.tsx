import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Terminal,
  Rocket,
  Server,
  Shield,
  Code,
  Menu,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  FolderArchive,
  Sparkles
} from 'lucide-react';
import { Button } from '../components/ui/button';

export const Docs: React.FC = () => {
  const [activeSection, setActiveSection] = useState('uploading');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sections = [
    { id: 'about', title: "Platforma haqida", icon: <BookOpen className="w-4 h-4" /> },
    { id: 'how-it-works', title: "Qanday ishlaydi?", icon: <Server className="w-4 h-4" /> },
    { id: 'uploading', title: "Bot va .ZIP yuklash tartibi", icon: <Rocket className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF]" /> },
    { id: 'supported', title: "Qo'llab-quvvatlanadigan tillar", icon: <Code className="w-4 h-4" /> },
    { id: 'limits', title: "Tariflar va Limitlar", icon: <Server className="w-4 h-4" /> },
    { id: 'security', title: "Xavfsizlik", icon: <Shield className="w-4 h-4" /> },
    { id: 'support', title: "Yordam va Administrator", icon: <Send className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" /> },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col md:flex-row bg-background text-foreground">
      {/* Mobile Sidebar Toggle */}
      <div className="md:hidden border-b border-border p-4 flex items-center justify-between bg-card">
        <h2 className="font-bold text-base flex items-center gap-2 text-foreground">
          <BookOpen className="w-5 h-5 text-[#1E263B] dark:text-[#DCE3EF]" />
          {"Hujjatlar"}
        </h2>
        <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          <Menu className="w-5 h-5" />
        </Button>
      </div>

      {/* Sidebar */}
      <aside className={`w-full md:w-72 border-r border-border bg-card/70 flex-shrink-0 ${mobileMenuOpen ? 'block' : 'hidden md:block'}`}>
        <div className="p-6 sticky top-16">
          <h2 className="font-bold text-base mb-5 hidden md:flex items-center gap-2 text-foreground">
            <BookOpen className="w-5 h-5 text-[#1E263B] dark:text-[#DCE3EF]" />
            {"Hujjatlar"}
          </h2>
          <nav className="space-y-1">
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => {
                  setActiveSection(section.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-start gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                  activeSection === section.id
                    ? 'bg-[#DCE3EF] dark:bg-[#536684]/20 text-[#303D59] dark:text-foreground font-semibold border border-[#536684]/40'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {section.icon}
                <span className="truncate">{section.title}</span>
              </button>
            ))}
          </nav>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 p-6 md:p-12 lg:p-14 max-w-4xl mx-auto w-full">
        <motion.div
          key={activeSection}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-none text-foreground"
        >
          {activeSection === 'about' && (
            <div className="space-y-6">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">CloudBot platformasi haqida</h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                CloudBot — bu Telegram, Discord va boshqa platformalar uchun yaratilgan botlarni oson va tezkor yuklash,
                boshqarish hamda 24/7 rejimida uzluksiz ishlatish imkonini beruvchi zamonaviy cloud hosting platformasi.
              </p>
              <div className="grid sm:grid-cols-2 gap-6 mt-8">
                <div className="p-6 rounded-2xl saas-card-warm">
                  <Terminal className="w-8 h-8 text-[#1E263B] dark:text-[#DCE3EF] mb-4" />
                  <h3 className="text-lg font-bold text-foreground mb-2">Avtomatlashtirilgan muhit</h3>
                  <p className="text-sm text-muted-foreground">Bizning tizim kodingizni avtomatik tahlil qiladi va mos keluvchi muhitni (Node.js, Python va h.k.) o'rnatadi.</p>
                </div>
                <div className="p-6 rounded-2xl saas-card-violet">
                  <Server className="w-8 h-8 text-[#303D59] dark:text-[#DCE3EF] mb-4" />
                  <h3 className="text-lg font-bold text-foreground mb-2">24/7 Barqarorlik</h3>
                  <p className="text-sm text-muted-foreground">Botlaringiz alohida konteynerlarda ishlaydi va tizim orqali doimiy nazorat qilinib turiladi.</p>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'how-it-works' && (
            <div className="space-y-6">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">Platforma qanday ishlaydi?</h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                CloudBot orqali botingizni ishga tushirish jarayoni juda oddiy va 3 bosqichdan iborat:
              </p>

              <div className="space-y-6 mt-8">
                <div className="flex gap-4 p-5 rounded-2xl saas-card">
                  <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#98A9C4]/25 dark:bg-[#303D59]/60 text-[#1E263B] dark:text-[#DCE3EF] flex items-center justify-center font-bold text-base font-mono">1</div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-1">Kodni import qilish</h3>
                    <p className="text-sm text-muted-foreground">Siz o'z botingiz kodini zip formatida yuklashingiz yoki to'g'ridan-to'g'ri GitHub repozitoriyangizni ulashingiz mumkin.</p>
                  </div>
                </div>
                <div className="flex gap-4 p-5 rounded-2xl saas-card">
                  <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] flex items-center justify-center font-bold text-base font-mono">2</div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-1">Avtomatik sozlash</h3>
                    <p className="text-sm text-muted-foreground">CloudBot sizning <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">package.json</code>, <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">requirements.txt</code> kabi fayllaringizni aniqlaydi va kerakli kutubxonalarni avtomatik o'rnatadi.</p>
                  </div>
                </div>
                <div className="flex gap-4 p-5 rounded-2xl saas-card">
                  <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-base font-mono">3</div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-1">Ishga tushirish</h3>
                    <p className="text-sm text-muted-foreground">Tizim botni xavfsiz konteynerda ishga tushiradi va sizga real-time loglarni taqdim etadi.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'uploading' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
                  <FolderArchive className="w-8 h-8 text-[#1E263B] dark:text-[#DCE3EF] shrink-0" />
                  <span>Bot va .ZIP arxiv yuklash tartibi</span>
                </h1>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mt-2">
                  CloudBot platformasiga o'zingiz yozgan yoki <strong className="text-foreground">Claude AI, ChatGPT, DeepSeek</strong> orqali tayyorlangan bot loyihalarini to'liq xatosiz yuklash bo'yicha batafsil qo'llanma.
                </p>
              </div>

              <div className="space-y-6">
                <h2 className="text-xl font-bold text-foreground flex items-center gap-2.5 border-b border-border pb-3">
                  <span className="w-7 h-7 rounded-lg bg-[#DCE3EF] dark:bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] flex items-center justify-center text-sm font-bold font-mono">1</span>
                  <span>ZIP arxivini to'g'ri tayyorlash (Fayllar tuzilishi)</span>
                </h2>

                <div className="p-5 rounded-2xl saas-card space-y-4">
                  <p className="text-sm text-muted-foreground">
                    ZIP arxiv ichiga faqat botingizning asosiy kod fayllari kiritilishi kerak. Arxiv hajmini kichik va tezkor qilish uchun quyidagi papkalarni <strong className="text-foreground">arxivga qo'shmang</strong>:
                  </p>

                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                      <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>ZIP ichiga nimalar kirishi kerak:</span>
                      </p>
                      <ul className="space-y-1 text-foreground/90 font-mono">
                        <li>• <strong>index.js</strong> yoki <strong>bot.js</strong> (Node.js)</li>
                        <li>• <strong>main.py</strong> yoki <strong>bot.py</strong> (Python)</li>
                        <li>• <strong>package.json</strong> (mavjud bo'lsa)</li>
                        <li>• <strong>requirements.txt</strong> (mavjud bo'lsa)</li>
                        <li>• <strong>.env</strong> yoki <strong>.env.example</strong></li>
                      </ul>
                    </div>

                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
                      <p className="font-semibold text-rose-700 dark:text-rose-400 mb-1.5 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>ZIP ichiga QO'SHILMASLIGI kerak:</span>
                      </p>
                      <ul className="space-y-1 text-rose-700 dark:text-rose-300 font-mono">
                        <li>❌ <span className="line-through">node_modules/</span> (ortiqcha og'irlik)</li>
                        <li>❌ <span className="line-through">.venv/</span> yoki <span className="line-through">venv/</span></li>
                        <li>❌ <span className="line-through">__pycache__/</span></li>
                        <li>❌ <span className="line-through">.git/</span> papkasi</li>
                      </ul>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl saas-card-violet text-xs text-foreground/90 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#303D59] dark:text-[#DCE3EF]" />
                    <span><strong>Avtomatik o'rnatish imkoniyati:</strong> Agar sizda <code className="font-mono">package.json</code> yoki <code className="font-mono">requirements.txt</code> bo'lmasa ham xavotir olmang! CloudBot kodingizni skanerlab barcha kerakli kutubxonalarni (aiogram, telegraf, grammy, pyTelegramBotAPI) avtomatik o'rnatib beradi.</span>
                  </div>
                </div>

                <h2 className="text-xl font-bold text-foreground flex items-center gap-2.5 border-b border-border pb-3 pt-2">
                  <span className="w-7 h-7 rounded-lg bg-[#98A9C4]/25 dark:bg-[#303D59]/60 text-[#1E263B] dark:text-[#DCE3EF] flex items-center justify-center text-sm font-bold font-mono">2</span>
                  <span>Claude AI yoki ChatGPT'dan olingan botlarni sozlash</span>
                </h2>

                <div className="p-5 rounded-2xl saas-card space-y-4 text-sm text-muted-foreground">
                  <p>
                    AI yozgan botlar ishga tushganda eng ko'p uchraydigan holat — bu <strong className="text-foreground">tokenning namunaviy matn bo'lib qolishi</strong>. Masalan:
                  </p>

                  <div className="bg-[#111522] text-slate-200 p-4 rounded-xl border border-border font-mono text-xs space-y-1">
                    <p className="text-rose-400">// ❌ Xato holat:</p>
                    <p>const bot = new Telegraf('YOUR_BOT_TOKEN');</p>
                    <p className="text-emerald-400 mt-2">// ✅ To'g'ri xavfsiz holat:</p>
                    <p>const bot = new Telegraf(process.env.BOT_TOKEN);</p>
                  </div>

                  <div className="space-y-2">
                    <p className="font-semibold text-foreground">Buni qanday to'g'irlash kerak?</p>
                    <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm ml-2">
                      <li>Telegramda <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="text-[#303D59] dark:text-[#DCE3EF] font-semibold hover:underline">@BotFather</a> ga kiring.</li>
                      <li><code className="font-mono bg-muted px-1.5 py-0.5 rounded">/mybots</code> buyrug'ini yuboring va o'z botingizni tanlang.</li>
                      <li><strong className="text-foreground">API Token</strong> tugmasini bosib, maxsus kalitni nusxalang (masalan: <code className="font-mono bg-muted px-1.5 py-0.5 rounded">7123456789:AAH...</code>).</li>
                      <li>CloudBot boshqaruv panelidagi <strong className="text-foreground">"Muhit sirlari (.env)"</strong> bo'limiga o'ting va <code className="font-mono bg-muted px-1.5 py-0.5 rounded">BOT_TOKEN</code> maydoniga ushbu kalitni joylashtiring.</li>
                    </ol>
                  </div>
                </div>

                <h2 className="text-xl font-bold text-foreground flex items-center gap-2.5 border-b border-border pb-3 pt-2">
                  <span className="w-7 h-7 rounded-lg bg-[#DCE3EF] dark:bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] flex items-center justify-center text-sm font-bold font-mono">3</span>
                  <span>Dashboard orqali yuklash va ishga tushirish (Deploy)</span>
                </h2>

                <div className="p-5 rounded-2xl saas-card space-y-3 text-sm text-muted-foreground">
                  <ol className="list-decimal list-inside space-y-2.5 text-xs sm:text-sm">
                    <li><strong className="text-foreground">Boshqaruv (Dashboard)</strong> sahifasiga o'ting va <strong className="text-[#1E263B] dark:text-[#DCE3EF]">"Yangi Bot"</strong> tugmasini bosing.</li>
                    <li><strong className="text-foreground">"ZIP arxiv yuklash"</strong> maydonchasiga tayyorlangan <code className="font-mono bg-muted px-1.5 py-0.5 rounded">.zip</code> faylni sudrab tashlang yoki tanlang.</li>
                    <li>Tizim fayllarni ajratib oladi va asosiy ishga tushirish faylini (Entry Point) avtomatik aniqlaydi.</li>
                    <li>Bot nomi va tavsifini kiritib, <strong className="text-foreground">"Botni yaratish va ishga tushirish"</strong> tugmasini bosing.</li>
                    <li>Terminal loglar oynasida <code className="font-mono bg-muted px-1.5 py-0.5 rounded">Starting polling...</code> yoki <code className="font-mono bg-muted px-1.5 py-0.5 rounded">Bot muvaffaqiyatli ishga tushdi</code> xabarini ko'rishingiz bilan bot Telegramda ishlay boshlaydi!</li>
                  </ol>
                </div>

                <h2 className="text-xl font-bold text-foreground flex items-center gap-2.5 border-b border-border pb-3 pt-2">
                  <span className="w-7 h-7 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-400 flex items-center justify-center text-sm font-bold font-mono">4</span>
                  <span>Tez-tez uchraydigan xatolar va ularning oson yechimi</span>
                </h2>

                <div className="space-y-3">
                  <div className="p-4 rounded-2xl saas-card">
                    <h4 className="text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Xatolik: 401 Unauthorized / Invalid Token</span>
                    </h4>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
                      <strong className="text-foreground">Sababi:</strong> @BotFather dan olingan haqiqiy bot tokeni kiritilmagan yoki eskirgan. <br />
                      <strong className="text-foreground">Yechimi:</strong> Dashboard'dagi botingizning <i>"Muhit sirlari"</i> bo'limiga kirib, yangi tokenni yozing va botni qayta ishga tushiring.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl saas-card">
                    <h4 className="text-sm font-bold text-[#1E263B] dark:text-[#DCE3EF] flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Xatolik: Cannot find module / ModuleNotFoundError</span>
                    </h4>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
                      <strong className="text-foreground">Sababi:</strong> Kodda ishlatilgan tashqi kutubxona fayllar ro'yxatida yetishmayapti.<br />
                      <strong className="text-foreground">Yechimi:</strong> Terminal oynasining yuqori qismidagi <strong className="text-foreground">"Xatoliklarni tuzatish (Botly AI)"</strong> tugmasini bosing — sun'iy intellekt kodingizni to'liq tahlil qilib, 1 soniyada barcha paketlarni sozlab beradi.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'supported' && (
            <div className="space-y-6">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">Qo'llab-quvvatlanadigan texnologiyalar</h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed mb-6">
                CloudBot deyarli barcha mashhur dasturlash tillari va freymvorklarini qo'llab-quvvatlaydi.
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="saas-card-warm rounded-2xl p-5">
                  <h3 className="text-lg font-bold text-foreground mb-3 border-b border-border pb-2">Node.js (JavaScript/TypeScript)</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1.5 text-sm ml-1">
                    <li>Telegraf</li>
                    <li>node-telegram-bot-api</li>
                    <li>discord.js</li>
                    <li>grammY</li>
                  </ul>
                </div>
                <div className="saas-card-violet rounded-2xl p-5">
                  <h3 className="text-lg font-bold text-foreground mb-3 border-b border-border pb-2">Python</h3>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1.5 text-sm ml-1">
                    <li>aiogram (v2 va v3)</li>
                    <li>python-telegram-bot (v13 va v20+)</li>
                    <li>discord.py</li>
                    <li>pyTelegramBotAPI (telebot)</li>
                  </ul>
                </div>
              </div>
              <div className="saas-card rounded-2xl p-4 mt-4">
                <p className="text-sm text-muted-foreground">
                  Barcha loyihalaringiz <strong className="text-foreground">Linux (Ubuntu)</strong> izolyatsiyalangan muhitida ishlaydi.
                </p>
              </div>
            </div>
          )}

          {activeSection === 'limits' && (
            <div className="space-y-6">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">Tariflar va Limitlar</h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                CloudBot platformasida foydalanuvchilar o'zlarining obuna tariflariga qarab quyidagi imtiyozlarga ega bo'lishadi:
              </p>

              <div className="space-y-5 mt-8">
                <div className="saas-card rounded-2xl p-5">
                  <h3 className="text-xl font-bold text-foreground mb-2">
                    Bepul (Free) Obuna
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Bepul obunadagi foydalanuvchilar jami <strong className="text-foreground">2 ta servis</strong> (xoh web sayt, xoh Telegram/Discord bot) joylashtirishlari mumkin. 1 ta loyiha ichidagi 1 ta bot yoki web sayt = 1 ta servis. Limit to'lgach, yangi servis yuklash uchun <strong className="text-foreground">Pro/VIP tarifga o'tish</strong> yoki mavjud 2 ta servisdan bittasini o'chirish kerak. Server resurslarini tejash maqsadida servislar <strong className="text-foreground">ertalab soat 07:25 da yonadi</strong> va <strong className="text-foreground">kechki soat 21:00 da to'xtaydi</strong> (O'zbekiston vaqti bilan). Botly AI limiti: 45 token/kuniga.
                  </p>
                </div>

                <div className="saas-card-warm rounded-2xl p-5">
                  <h3 className="text-xl font-bold text-[#1E263B] dark:text-[#DCE3EF] mb-2">
                    Pro Obuna ($20 / 31 kun)
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Pro obunadagi foydalanuvchilar <strong className="text-foreground">5 ta loyiha</strong> va jami <strong className="text-foreground">10 tagacha servis</strong> (bot yoki web sayt) joylashtirishi mumkin. Obuna muddati <strong className="text-foreground">31 kun</strong> bo'lib, muddati tugagach avtomatik ravishda Bepul tarifga o'tkaziladi. Servislar <strong className="text-foreground">ertalab soat 06:30 da yonadi</strong> va <strong className="text-foreground">kechki soat 22:35 da o'chadi</strong> (O'zbekiston vaqti bilan). Botly AI limiti: 145 token/kuniga.
                  </p>
                </div>

                <div className="saas-card-violet rounded-2xl p-5">
                  <h3 className="text-xl font-bold text-[#303D59] dark:text-[#DCE3EF] mb-2">
                    VIP Obuna ($35 / 31 kun)
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    VIP obunadagi foydalanuvchilar <strong className="text-foreground">15 ta loyiha</strong> va jami <strong className="text-foreground">30 tagacha servis</strong> (bot yoki web sayt) joylashtirishi mumkin. Obuna muddati <strong className="text-foreground">31 kun</strong> bo'lib, muddati tugagach avtomatik ravishda Bepul tarifga o'tkaziladi. Servislar <strong className="text-foreground">ertalab soat 04:00 da yonadi</strong> va <strong className="text-foreground">kechki soat 00:00 (yarim kecha) gacha</strong> maksimal ustuvorlikda ishlaydi. Botly AI limiti: 500 token/kuniga.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'security' && (
            <div className="space-y-6">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">Xavfsizlik va Maxfiylik</h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                Botlaringiz kalitlari va foydalanuvchi ma'lumotlari xavfsizligi biz uchun eng ustuvor vazifadir.
              </p>

              <div className="space-y-5 mt-8">
                <div className="p-5 rounded-2xl saas-card">
                  <h3 className="text-lg font-bold text-foreground mb-2">Environment Variables (ENV)</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Sizning <code className="font-mono bg-muted px-1.5 py-0.5 rounded">BOT_TOKEN</code> kabi maxfiy kalitlaringiz ma'lumotlar bazasida kuchli shifrlangan holatda (AES-256) saqlanadi. Ular faqat botingiz ishga tushish vaqtida operativ xotiraga yuklanadi va hech qachon ochiq kodda ko'rinmaydi.
                  </p>
                </div>
                <div className="p-5 rounded-2xl saas-card">
                  <h3 className="text-lg font-bold text-foreground mb-2">Izolyatsiya qilingan muhit</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Har bir bot o'zining shaxsiy ajratilgan muhitida ishlaydi. Bu degani boshqa foydalanuvchilar sizning fayllaringizga kira olmaydi, shuningdek biror botdagi nosozlik boshqalariga ta'sir qilmaydi.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'support' && (
            <div className="space-y-6">
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">Texnik Yordam va Bog'lanish</h1>
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                Platforma bo'yicha savollaringiz, bot sozlamalari, maxsus tariflar yoki texnik muammolar bo'lsa, to'g'ridan-to'g'ri bosh administrator bilan bog'lanishingiz mumkin.
              </p>

              <div className="grid sm:grid-cols-2 gap-4 mt-6">
                <div className="p-6 rounded-2xl saas-card-violet flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-[#303D59] dark:text-[#DCE3EF] font-semibold text-sm mb-2">
                      <Send className="w-5 h-5" />
                      <span>Telegram Administrator</span>
                    </div>
                    <p className="text-2xl font-mono font-bold text-foreground mb-2">@I_Shohjahon</p>
                    <p className="text-xs text-muted-foreground">
                      Barcha texnik masalalar, to'lovlar va botlarni ko'chirish bo'yicha eng tezkor aloqa vositasi.
                    </p>
                  </div>
                  <a
                    href="https://t.me/I_Shohjahon"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold text-xs transition-colors shadow-sm"
                  >
                    <span>Telegramda yozish</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="p-6 rounded-2xl saas-card flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold text-sm mb-2">
                      <Shield className="w-5 h-5" />
                      <span>Telefon / Muloqot</span>
                    </div>
                    <p className="text-xl font-mono font-bold text-foreground mb-2 tabular-nums">+998 (77) 499-71-55</p>
                    <p className="text-xs text-muted-foreground">
                      Email: ismoilovshohjahon750@gmail.com
                    </p>
                  </div>
                  <a
                    href="tel:+998774997155"
                    className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground font-semibold text-xs transition-colors border border-border"
                  >
                    <span>Qo'ng'iroq qilish</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
};
