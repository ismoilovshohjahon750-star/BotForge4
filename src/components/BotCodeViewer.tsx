import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../hooks/useAuth';
import { db } from '../lib/firebase';
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { safeSetDoc } from '../lib/safeFirestore';
import { 
  FileText, 
  Check, 
  Copy, 
  Download, 
  Terminal, 
  Key, 
  Cpu, 
  Sparkles,
  Layers,
  ChevronRight,
  ArrowRight,
  Settings,
  Rocket,
  Info,
  Server,
  Cloud,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  Plus,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';

interface FileItem {
  filename: string;
  content: string;
}

interface SecretItem {
  key: string;
  description: string;
  placeholder?: string;
}

interface BotCodeViewerProps {
  files: FileItem[];
  secrets?: SecretItem[];
}

export const BotCodeViewer: React.FC<BotCodeViewerProps> = ({ files, secrets = [] }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>({});
  const [showAddCustom, setShowAddCustom] = useState<boolean>(false);
  const [newKeyName, setNewKeyName] = useState<string>('');
  const [newKeyVal, setNewKeyVal] = useState<string>('');

  // Sorting files logic: main files first, packaging profiles in the middle, envs at bottom
  const sortFiles = (fileList: FileItem[]): FileItem[] => {
    const order = ['main.py', 'index.js', 'app.js', 'server.ts'];
    const endsWithOrder = ['package.json', 'requirements.txt', '.env', '.env.example'];
    
    return [...fileList].sort((a, b) => {
      const aLower = a.filename.toLowerCase();
      const bLower = b.filename.toLowerCase();
      
      const aOrderIdx = order.indexOf(aLower);
      const bOrderIdx = order.indexOf(bLower);
      if (aOrderIdx !== -1 && bOrderIdx !== -1) return aOrderIdx - bOrderIdx;
      if (aOrderIdx !== -1) return -1;
      if (bOrderIdx !== -1) return 1;
      
      const aEndIdx = endsWithOrder.findIndex(end => aLower.endsWith(end));
      const bEndIdx = endsWithOrder.findIndex(end => bLower.endsWith(end));
      if (aEndIdx !== -1 && bEndIdx !== -1) return aEndIdx - bEndIdx;
      if (aEndIdx !== -1) return 1;
      if (bEndIdx !== -1) return -1;
      
      return a.filename.localeCompare(b.filename);
    });
  };

  const [localFiles, setLocalFiles] = useState<FileItem[]>(() => sortFiles(files));

  // Dynamic scanner to detect ALL environment variables used across generated code
  const detectedSecretsList = useMemo(() => {
    const detectedMap = new Map<string, { description: string; placeholder: string; required?: boolean; isSecret?: boolean; label?: string }>();

    // 1. First add secrets passed from AI response
    secrets.forEach(s => {
      if (s && s.key) {
        const k = s.key.trim().toUpperCase();
        detectedMap.set(k, {
          description: s.description || '',
          placeholder: s.placeholder || ''
        });
      }
    });

    // 2. Scan every local code file for process.env, os.getenv, os.environ, .env
    localFiles.forEach(f => {
      if (!f || !f.content) return;
      const code = f.content;
      const fname = f.filename.toLowerCase();

      // Scan .env or .env.example
      if (fname.includes('.env')) {
        code.split('\n').forEach(line => {
          let trimmed = line.trim();
          if (trimmed.startsWith('#')) trimmed = trimmed.substring(1).trim();
          if (trimmed.includes('=')) {
            const eqIdx = trimmed.indexOf('=');
            const k = trimmed.substring(0, eqIdx).trim().toUpperCase();
            const v = trimmed.substring(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
            if (k && /^[A-Z0-9_]+$/.test(k)) {
              if (!detectedMap.has(k)) {
                detectedMap.set(k, { description: '', placeholder: v });
              }
            }
          }
        });
      }

      // JS / TS regex
      const jsMatches = code.matchAll(/process\.env(?:\.([A-Za-z0-9_]+)|\[["']([A-Za-z0-9_]+)["']\])/g);
      for (const m of jsMatches) {
        const k = (m[1] || m[2] || '').trim().toUpperCase();
        if (k && /^[A-Z0-9_]+$/.test(k) && !detectedMap.has(k)) {
          detectedMap.set(k, { description: '', placeholder: '' });
        }
      }

      // Python regex
      const pyMatches = code.matchAll(/(?:os\.(?:getenv|environ\.get|environ\[)|getenv\()\s*["']([A-Za-z0-9_]+)["']/g);
      for (const m of pyMatches) {
        const k = (m[1] || '').trim().toUpperCase();
        if (k && /^[A-Z0-9_]+$/.test(k) && !detectedMap.has(k)) {
          detectedMap.set(k, { description: '', placeholder: '' });
        }
      }

      // Explicit variable assignments
      const varMatches = code.matchAll(/(BOT_TOKEN|TELEGRAM_TOKEN|TOKEN|ADMIN_ID|ADMIN_IDS|OWNER_ID|CHANNEL_ID|CHANNEL_USERNAME|CLICK_SERVICE_ID|CLICK_MERCHANT_ID|CLICK_SECRET_KEY|PAYME_MERCHANT_ID|PROVIDER_TOKEN|GEMINI_API_KEY|OPENAI_API_KEY|DATABASE_URL|MONGO_URI|WEATHER_API_KEY)\s*=/gi);
      for (const m of varMatches) {
        const k = (m[1] || '').trim().toUpperCase();
        if (k && !detectedMap.has(k)) {
          detectedMap.set(k, { description: '', placeholder: '' });
        }
      }
    });

    // Detect whether the generated project is actually a Telegram/Discord bot
    const combinedText = localFiles.map(f => `${f.filename}\n${f.content || ''}`).join('\n');
    const isBotProject = /\b(BOT_TOKEN|TELEGRAM_TOKEN|BOT_API_TOKEN|DISCORD_TOKEN|telegraf|grammy|node-telegram-bot-api|aiogram|telebot|python-telegram-bot|discord\.js|discord\.py|BotFather|pyTelegramBotAPI)\b/i.test(combinedText);

    // Default ensure BOT_TOKEN & ADMIN_ID only for actual bot projects
    if (isBotProject) {
      if (!detectedMap.has('BOT_TOKEN') && !Array.from(detectedMap.keys()).some(k => /TOKEN/i.test(k))) {
        detectedMap.set('BOT_TOKEN', { description: '', placeholder: '' });
      }
      if (!detectedMap.has('ADMIN_ID') && !Array.from(detectedMap.keys()).some(k => /ADMIN|OWNER/i.test(k))) {
        detectedMap.set('ADMIN_ID', { description: '', placeholder: '' });
      }
    }

    // Format metadata with rich labels & Uzbek descriptions
    return Array.from(detectedMap.entries()).map(([key, info]) => {
      let label = key;
      let description = info.description;
      let placeholder = info.placeholder;
      let required = false;
      let isSecret = false;

      if (/BOT_TOKEN|TELEGRAM_TOKEN|BOT_API_TOKEN/i.test(key)) {
        label = "Telegram Bot Token";
        description = description || "@BotFather orqali olingan asosiy bot tokeni";
        placeholder = placeholder || "1234567890:AAH_abcdef...";
        required = true;
        isSecret = true;
      } else if (/ADMIN_ID|ADMINS|ADMIN_IDS|OWNER_ID|SUDO_USERS/i.test(key)) {
        label = "Admin Telegram ID";
        description = description || "Boshqaruvchi administratorning raqamli Telegram ID raqami";
        placeholder = placeholder || "508129341";
        required = true;
      } else if (/CHANNEL_ID|CHANNEL_USERNAME|FORCE_SUB/i.test(key)) {
        label = "Telegram Kanal";
        description = description || "Majburiy obuna yoki bildirishnomalar yuboriladigan kanal (@username yoki -100xxx)";
        placeholder = placeholder || "@kanal_nomi yoki -1001234567890";
      } else if (/CLICK_SERVICE_ID/i.test(key)) {
        label = "Click Service ID";
        description = description || "Click to'lov tizimidagi xizmat raqami (Service ID)";
        placeholder = placeholder || "12345";
      } else if (/CLICK_MERCHANT_ID/i.test(key)) {
        label = "Click Merchant ID";
        description = description || "Click to'lov tizimidagi savdogar identifikatori";
        placeholder = placeholder || "54321";
      } else if (/CLICK_SECRET_KEY/i.test(key)) {
        label = "Click Secret Key";
        description = description || "Click to'lov tizimi taqdim etgan maxfiy kalit";
        placeholder = placeholder || "click_secret_key_...";
        isSecret = true;
      } else if (/PAYME_MERCHANT_ID/i.test(key)) {
        label = "Payme Merchant ID";
        description = description || "Payme to'lov tizimidagi savdogar ID kodi";
        placeholder = placeholder || "payme_merchant_id_...";
      } else if (/PROVIDER_TOKEN/i.test(key)) {
        label = "To'lov Provayder Tokeni";
        description = description || "Telegram Payments (@BotFather) to'lov provayder tokeni";
        placeholder = placeholder || "371317599:TEST:12345";
        isSecret = true;
      } else if (/GEMINI_API_KEY/i.test(key)) {
        label = "Google Gemini API Kaliti";
        description = description || "Google AI Studio'dan olingan Gemini API kaliti";
        placeholder = placeholder || "AIzaSy...";
        isSecret = true;
      } else if (/OPENAI_API_KEY/i.test(key)) {
        label = "OpenAI API Kaliti";
        description = description || "ChatGPT / OpenAI API maxfiy kaliti";
        placeholder = placeholder || "sk-...";
        isSecret = true;
      } else if (/DATABASE_URL|MONGO_URI|DB_URL|REDIS_URL/i.test(key)) {
        label = "Ma'lumotlar Bazasi URL";
        description = description || "PostgreSQL, SQLite yoki MongoDB ulanish havolasi";
        placeholder = placeholder || "mongodb://localhost:27017 yoki sqlite:///bot.db";
        isSecret = true;
      } else if (/^PORT$/i.test(key)) {
        label = "Server Porti (PORT)";
        description = description || "Backend server ishlaydigan port raqami";
        placeholder = placeholder || "3000";
      } else if (/CORS_ORIGIN|ALLOWED_ORIGIN|FRONTEND_URL|CLIENT_URL/i.test(key)) {
        label = "Frontend / CORS Manzili";
        description = description || "Statik web saytingiz domeni (backend CORS ulanishi uchun)";
        placeholder = placeholder || "https://saytingiz.cloudbot.uz";
      } else if (/API_BASE_URL|VITE_API_URL|BACKEND_URL|SERVER_URL/i.test(key)) {
        label = "Backend API Manzili";
        description = description || "Frontend murojaat qiladigan backend API URL manzili";
        placeholder = placeholder || "https://api.saytingiz.cloudbot.uz";
      } else if (/JWT_SECRET|SESSION_SECRET/i.test(key)) {
        label = "Autentifikatsiya Kaliti";
        description = description || "Foydalanuvchi sessiyasi va JWT tokenlarni imzolash maxfiy kaliti";
        placeholder = placeholder || "tasodifiy_uzun_maxfiy_satr";
        isSecret = true;
      } else if (/WEATHER_API_KEY/i.test(key)) {
        label = "Ob-havo API Kaliti";
        description = description || "Ob-havo ma'lumotlarini taqdim etuvchi xizmat API kaliti";
        placeholder = placeholder || "weather_api_key_...";
        isSecret = true;
      } else if (/API_KEY|SECRET|TOKEN|KEY/i.test(key)) {
        label = key;
        description = description || "Loyiha kodi talab qilayotgan tashqi xizmat yoki shifrlash kaliti";
        placeholder = placeholder || "Maxfiy qiymatni kiriting...";
        isSecret = true;
      } else {
        label = key;
        description = description || "Bot kodida ishlatiladigan atrof-muhit parametri";
        placeholder = placeholder || "Qiymatni kiriting...";
      }

      return {
        key,
        label,
        description,
        placeholder,
        required,
        isSecret
      };
    });
  }, [localFiles, secrets]);

  // State to hold secrets (prefilled from existing values in .env or secrets configuration)
  const [secretValues, setSecretValues] = useState<Record<string, string>>(() => {
    const initialSecrets: Record<string, string> = {};
    
    // Attempt to extract values from .env file if it already exists
    const envFile = files.find(f => f.filename === '.env');
    if (envFile) {
      envFile.content.split('\n').forEach(line => {
        const parts = line.split('=');
        if (parts.length >= 2) {
          initialSecrets[parts[0].trim()] = parts.slice(1).join('=').trim();
        }
      });
    }

    // Default missing critical values
    if (!initialSecrets['BOT_TOKEN']) initialSecrets['BOT_TOKEN'] = '';
    if (!initialSecrets['ADMIN_ID']) initialSecrets['ADMIN_ID'] = '';

    // Add other secrets defined in system
    secrets.forEach(s => {
      if (!initialSecrets[s.key]) {
        initialSecrets[s.key] = '';
      }
    });
    
    return initialSecrets;
  });

  // Re-sync localFiles state if files props change
  useEffect(() => {
    setLocalFiles(sortFiles(files));
  }, [files]);

  // Sync state variables back into the `.env` file content dynamically
  const updateSecret = (key: string, val: string) => {
    setSecretValues(prev => {
      const nextSecrets = { ...prev, [key]: val };
      
      // Update `.env` file inside localFiles state
      setLocalFiles(currentFiles => {
        const hasEnv = currentFiles.some(f => f.filename === '.env');
        const envEntries = Object.entries(nextSecrets).map(([k, v]) => `${k}=${v}`);
        const envContent = envEntries.join('\n');

        if (hasEnv) {
          return currentFiles.map(f => {
            if (f.filename === '.env') {
              return { ...f, content: envContent };
            }
            return f;
          });
        } else {
          // Prepend `.env` file to localFiles
          return [{ filename: '.env', content: envContent }, ...currentFiles];
        }
      });

      return nextSecrets;
    });
  };

  const removeSecret = (key: string) => {
    setSecretValues(prev => {
      const nextSecrets = { ...prev };
      delete nextSecrets[key];

      setLocalFiles(currentFiles => {
        const hasEnv = currentFiles.some(f => f.filename === '.env');
        const envEntries = Object.entries(nextSecrets).map(([k, v]) => `${k}=${v}`);
        const envContent = envEntries.join('\n');

        if (hasEnv) {
          return currentFiles.map(f => {
            if (f.filename === '.env') {
              return { ...f, content: envContent };
            }
            return f;
          });
        }
        return currentFiles;
      });

      return nextSecrets;
    });
    toast.success(`${key} o'zgaruvchisi olib tashlandi`);
  };

  const handleAddCustomSecret = (e: React.FormEvent) => {
    e.preventDefault();
    const formattedKey = newKeyName.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!formattedKey) {
      toast.error("O'zgaruvchi nomini kiriting!");
      return;
    }
    updateSecret(formattedKey, newKeyVal.trim());
    setNewKeyName('');
    setNewKeyVal('');
    setShowAddCustom(false);
    toast.success(`Yangi ${formattedKey} o'zgaruvchisi qo'shildi va .env ga kiritildi!`);
  };

  const toggleSecretVisibility = (key: string) => {
    setVisibleSecrets(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Deployment wizard modal states
  const [showDeployModal, setShowDeployModal] = useState<boolean>(false);
  const [botName, setBotName] = useState<string>('');
  const [deploymentStep, setDeploymentStep] = useState<number>(0);
  const [deploymentStepsStatus, setDeploymentStepsStatus] = useState<string[]>([]);
  const [isDeploying, setIsDeploying] = useState<boolean>(false);

  // Auto-detect bot metadata for deployment
  const detectBotMetadata = () => {
    const hasPython = localFiles.some(f => f.filename === 'requirements.txt' || f.filename === 'main.py');
    const language = hasPython ? 'python' : 'nodejs';
    const entryPoint = hasPython ? 'main.py' : 'index.js';
    return { language, entryPoint };
  };

  // Prefill default bot name based on the detected folder structure or prompt context
  useEffect(() => {
    const meta = detectBotMetadata();
    setBotName(meta.language === 'python' ? 'Python Aqlli Agent Bot' : 'CloudBot Node.js Bot');
  }, [localFiles]);

  if (!localFiles || localFiles.length === 0) return null;

  const activeFile = localFiles[activeTab] || localFiles[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      toast.success(`${activeFile.filename} kodi clipboardga saqlandi!`);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error("Nusxa olish bo'lmadi");
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const token = await user?.getIdToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/ai/download-zip', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          files: localFiles,
          envContent: localFiles.find(f => f.filename === '.env')?.content || ''
        })
      });

      if (!response.ok) {
        throw new Error("Zip faylini yuklashda xatolik yuz berdi.");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${botName.toLowerCase().replace(/\s+/g, '-') || 'cloudbot'}-code.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Loyiha to'liq ZIP arxivi yuklab olindi!");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "ZIP yuklashda xatolik");
    } finally {
      setDownloading(false);
    }
  };

  const executeLivePublish = async () => {
    if (!botName.trim()) {
      toast.error("Bot nomini kiritish majburiy!");
      return;
    }
    if (!secretValues['BOT_TOKEN']) {
      toast.error("Telegram BOT_TOKEN kodi kiritilishi shart!");
      return;
    }

    setIsDeploying(true);
    setDeploymentStep(1);
    setDeploymentStepsStatus(["Fayllar va token tekshirilmoqda..."]);

    try {
      const meta = detectBotMetadata();

      // Write bot details directly to Firestore and SQLite
      if (user) {
        const docRef = doc(collection(db, 'bots'));
        const botId = docRef.id;

        const token = await user.getIdToken();

        // 1. Save bot files inside SQLite first via create-from-files
        setDeploymentStep(2);
        setDeploymentStepsStatus(prev => [...prev, "Fayllar serverga yuklanmoqda..."]);
        const saveRes = await fetch('/api/bots/create-from-files', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            id: botId,
            name: botName,
            files: localFiles,
            language: meta.language,
            entryPoint: meta.entryPoint,
            clientBotCount: 0 // Will be counted server-side via Firestore/SQLite
          })
        });

        if (!saveRes.ok) {
          const errData = await saveRes.json().catch(() => ({}));
          throw new Error(errData.error || "Kodni serverga yuklab bo'lmadi.");
        }

        // 2. Save metadata to Firestore using safeSetDoc to match the ID
        setDeploymentStep(3);
        setDeploymentStepsStatus(prev => [...prev, "Konfiguratsiya saqlanmoqda..."]);
        await safeSetDoc(docRef, {
          userId: user.uid,
          userEmail: user.email || '',
          name: botName,
          language: meta.language,
          status: 'stopped', // start as stopped natively first
          entryPoint: meta.entryPoint,
          createdAt: serverTimestamp(),
          envData: secretValues
        });

        // 3. Instantly start the bot on the backend VPS environment
        setDeploymentStep(4);
        setDeploymentStepsStatus(prev => [...prev, "Bot ishga tushirilmoqda..."]);
        await fetch(`/api/bots/${botId}/action`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ action: 'start' })
        });
        setDeploymentStep(5);
        setDeploymentStepsStatus(prev => [...prev, "Bot muvaffaqiyatli ishga tushirildi."]);
      }

      toast.success(`Tabriklaymiz! "${botName}" muvaffaqiyatli bulutga ulandi va 24/7 rejimida ish boshladi!`);
      setTimeout(() => {
        setIsDeploying(false);
        setShowDeployModal(false);
      }, 600);
    } catch (err: any) {
      console.error(err);
      toast.error("Platformaga yuzlashda xatolik: " + err.message);
      setIsDeploying(false);
    }
  };

  return (
    <div id="bot-code-viewer" className="mt-4 w-full saas-card rounded-2xl overflow-hidden transition-all duration-300 relative group/viewer">
      
      {/* Top control bar */}
      <div className="px-5 py-4 bg-secondary/50 dark:bg-[#1E263B]/70 border-b border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#98A9C4]/15 text-[#1E263B] dark:text-[#DCE3EF] border border-[#536684]/30">
            <Terminal className="w-4.5 h-4.5" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-foreground tracking-wide flex items-center gap-1.5">
              <span>Mukammal Loyiha Kodlari</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] uppercase tracking-widest leading-none">
                {detectBotMetadata().language}
              </span>
            </h4>
            <p className="text-[10px] text-muted-foreground font-mono">Tuzilgan jami {localFiles.length} ta fayllarni mustaqil boshqaring</p>
          </div>
        </div>

        {/* Deploy & Download Actions */}
        <div className="flex items-center gap-2">
          {/* ZIP download */}
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border text-foreground text-xs font-semibold transition-all cursor-pointer shadow-xs select-none"
            title="Loyiha ZIP arxivini yuklash"
          >
            {downloading ? (
              <span className="w-3.5 h-3.5 border-2 border-muted-foreground border-t-foreground rounded-full animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
            )}
            <span>ZIP yuklash</span>
          </button>

          {/* Master Deploy & Hosting Button */}
          <button
            type="button"
            onClick={() => setShowDeployModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold transition-all cursor-pointer shadow-md shadow-[#536684]/20 select-none"
          >
            <Rocket className="w-4 h-4 text-[#111522]" />
            <span>Hostingga Joylash</span>
          </button>
        </div>
      </div>

      {/* Dynamic Code-Driven Secrets Configuration Section */}
      <div className="p-5 bg-muted/25 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-foreground uppercase tracking-wider flex flex-wrap items-center gap-2">
                <span>🔒 Loyiha Muhit Sirlari (.env konfiguratsiyasi)</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 normal-case">
                  {detectedSecretsList.length > 0
                    ? `Kodda ${detectedSecretsList.length} ta o'zgaruvchi aniqlandi`
                    : "Qo'shimcha .env talab qilinmaydi"}
                </span>
              </h5>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddCustom(!showAddCustom)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-card hover:bg-muted text-foreground text-[11px] font-medium transition-all cursor-pointer border border-border"
          >
            <Plus className="w-3 h-3 text-[#303D59] dark:text-[#DCE3EF]" />
            <span>O'zgaruvchi qo'shish</span>
          </button>
        </div>
        
        <p className="text-[11.5px] text-muted-foreground mb-4 leading-relaxed">
          {detectedSecretsList.length > 0
            ? <>Botly AI yozgan kodni to'liq tahlil qildi va aynan ushbu loyiha (bot, web sayt yoki backend) funksiyalariga kerak bo'ladigan barcha o'zgaruvchilarni chiqardi. Ularni to'ldirishingiz bilan <span className="font-mono text-emerald-700 dark:text-emerald-400 text-xs px-1.5 py-0.5 rounded bg-muted">.env</span> fayli hamda server konfiguratsiyasi avtomatik sinxronlanadi:</>
            : <>Ushbu statik sayt yoki loyiha maxfiy .env o'zgaruvchilarisiz ham ishlaydi. Agar backend API manzili yoki kalit qo'shmoqchi bo'lsangiz, yuqoridagi tugmadan foydalaning.</>}
        </p>

        {/* Inline Custom Variable Adder Form */}
        {showAddCustom && (
          <form onSubmit={handleAddCustomSecret} className="mb-4 p-3.5 rounded-xl bg-card border border-[#536684]/40 flex flex-wrap items-center gap-2.5 shadow-xs">
            <div className="flex-1 min-w-[140px]">
              <input
                type="text"
                value={newKeyName}
                onChange={e => setNewKeyName(e.target.value)}
                placeholder="O'ZGARUVCHI_NOMI (masalan: CHANNEL_ID)"
                className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-xs text-foreground uppercase font-mono focus:outline-none focus:border-[#536684]"
                required
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <input
                type="text"
                value={newKeyVal}
                onChange={e => setNewKeyVal(e.target.value)}
                placeholder="Qiymati..."
                className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-xs text-foreground font-mono focus:outline-none focus:border-[#536684]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold transition-all cursor-pointer"
            >
              Saqlash
            </button>
            <button
              type="button"
              onClick={() => setShowAddCustom(false)}
              className="px-2.5 py-1.5 rounded-lg bg-muted hover:bg-secondary text-muted-foreground hover:text-foreground text-xs transition-all cursor-pointer"
            >
              Bekor qilish
            </button>
          </form>
        )}

        {/* Dynamic Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {detectedSecretsList.map(item => {
            const val = secretValues[item.key] || '';
            const isVisible = visibleSecrets[item.key];
            const isCustom = !['BOT_TOKEN', 'ADMIN_ID'].includes(item.key) && !secrets.some(s => s.key === item.key);

            return (
              <div 
                key={item.key} 
                className="p-3.5 rounded-xl bg-card border border-border hover:border-[#536684]/50 transition-all flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[11px] font-semibold text-foreground truncate">{item.label}</span>
                      <span className="text-[9.5px] font-mono text-[#303D59] dark:text-[#DCE3EF] px-1.5 py-0.5 rounded bg-[#536684]/15 border border-[#536684]/30 shrink-0">
                        {item.key}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.required ? (
                        <span className="text-[9px] font-bold text-[#1E263B] dark:text-[#DCE3EF] bg-[#98A9C4]/15 border border-[#536684]/35 px-1.5 py-0.5 rounded">
                          Majburiy
                        </span>
                      ) : (
                        <span className="text-[9px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                          Konfiguratsiya
                        </span>
                      )}

                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => removeSecret(item.key)}
                          className="text-muted-foreground hover:text-destructive p-1 transition-colors cursor-pointer"
                          title="Olib tashlash"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-[10px] text-muted-foreground mb-2 leading-relaxed line-clamp-2" title={item.description}>
                    {item.description}
                  </p>
                </div>

                <div className="relative flex items-center">
                  <input
                    type={item.isSecret && !isVisible ? "password" : "text"}
                    value={val}
                    onChange={e => updateSecret(item.key, e.target.value)}
                    placeholder={item.placeholder}
                    className={`w-full bg-background border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-none transition-all font-mono ${
                      val ? 'border-emerald-500/50 focus:border-emerald-500' : 'border-border focus:border-[#536684]'
                    } ${item.isSecret ? 'pr-8' : ''}`}
                  />
                  
                  {item.isSecret && (
                    <button
                      type="button"
                      onClick={() => toggleSecretVisibility(item.key)}
                      className="absolute right-2.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      title={isVisible ? "Yashirish" : "Ko'rsatish"}
                    >
                      {isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Success confirmation note */}
        {secretValues['BOT_TOKEN'] && (
          <div className="mt-3.5 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Barcha parametrlar <span className="font-mono font-bold text-foreground">.env</span> konfiguratsiyasiga real vaqtda biriktirildi. ZIP yuklanganda yoki Hostingda ishga tushirilganda ushbu kalitlar to'liq ishlaydi.</span>
          </div>
        )}
      </div>

      {/* Main workspaces split workspace */}
      <div className="flex flex-col md:flex-row h-96">
        
        {/* Project directory-tree sidebar with sorting and visual indicators */}
        <div className="w-full md:w-52 bg-muted/40 dark:bg-[#1E263B] border-b md:border-b-0 md:border-r border-border flex flex-row md:flex-col overflow-x-auto md:overflow-y-auto p-2.5 gap-1.5 scrollbar-none shrink-0 select-none">
          <div className="hidden md:block px-2.5 py-1 text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-1">LOYIHA FAYLLARI</div>
          {localFiles.map((file, idx) => {
            const isEnv = file.filename.startsWith('.env');
            const isEntry = ['main.py', 'index.js', 'app.js', 'server.ts'].includes(file.filename);
            
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveTab(idx)}
                className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all select-none text-left shrink-0 md:w-full ${
                  activeTab === idx 
                    ? 'bg-[#DCE3EF] dark:bg-[#303D59] text-foreground border border-[#536684]/45 shadow-xs font-semibold' 
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <FileText className={`w-3.5 h-3.5 shrink-0 ${
                    activeTab === idx 
                      ? 'text-[#303D59] dark:text-[#DCE3EF]' 
                      : isEnv 
                        ? 'text-[#303D59] dark:text-[#98A9C4]' 
                        : isEntry 
                          ? 'text-emerald-600 dark:text-emerald-400' 
                          : 'text-muted-foreground'
                  }`} />
                  <span className="truncate max-w-[120px]" title={file.filename}>{file.filename}</span>
                </div>
                {isEntry && (
                  <span className="hidden md:inline-block text-[8px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded font-sans uppercase">Asosiy</span>
                )}
                {isEnv && (
                  <span className="hidden md:inline-block text-[8px] font-semibold bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF] px-1.5 py-0.5 rounded font-sans">Sirlar</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Code body editor window (Deep Plum terminal surface for crisp syntax legibility) */}
        <div className="flex-grow flex flex-col bg-[#111522] text-[#DCE3EF] overflow-hidden relative">
          
          {/* Code head bar */}
          <div className="px-4 py-2.5 bg-[#1E263B] border-b border-[#536684]/20 flex items-center justify-between">
            <span className="text-[10px] text-[#DCE3EF] font-mono tracking-wide flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#536684]" />
              {activeFile.filename}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#303D59] hover:bg-[#536684] border border-[#536684]/25 text-[10px] text-[#DCE3EF] transition-all cursor-pointer font-medium"
              title="Kodni nusxalash"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-[#98A9C4]" />}
              <span>{copied ? "Nusxalandi" : "Nusxalash"}</span>
            </button>
          </div>

          {/* Real code scroll area */}
          <div className="flex-grow overflow-auto p-5 font-mono text-[11.5px] text-[#DCE3EF] leading-6 bg-[#111522] select-text">
            <div className="min-w-full">
              {(() => {
                // Ensure double-escaped artificial raw backslash endings are converted to real linebreaks
                const cleanContent = (activeFile.content || '')
                  .replace(/\\n/g, '\n')
                  .replace(/\\t/g, '  ');
                const lines = cleanContent.split('\n');
                
                return lines.map((line, lIdx) => (
                  <div key={lIdx} className="flex hover:bg-[#303D59]/60 px-2 -mx-2 rounded transition-all duration-150">
                    <span className="w-9 inline-block text-[#98A9C4]/60 text-right select-none pr-4 border-r border-[#536684]/15 font-mono text-[10px] leading-6 shrink-0 tabular-nums">
                      {lIdx + 1}
                    </span>
                    <pre className="pl-4 whitespace-pre-wrap break-all min-w-0 flex-1 select-text font-mono text-[11.5px] leading-6 text-[#DCE3EF]">
                      {line || ' '}
                    </pre>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Deployment workflow wizard Overlay dialog block */}
      {showDeployModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <div className="fixed inset-0 bg-[#111522]/55 dark:bg-[#111522]/80 backdrop-blur-md" onClick={() => !isDeploying && setShowDeployModal(false)} />
            
            <div className="relative w-full max-w-lg saas-card bg-card border border-border text-card-foreground rounded-2xl overflow-hidden shadow-2xl p-6 text-left my-auto z-10 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center gap-3 border-b border-border pb-4 mb-5">
              <div className="p-2.5 rounded-xl bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] shadow-sm">
                <Rocket className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">CloudBot Hostingga Deploy Qilish</h4>
                <p className="text-[11px] text-muted-foreground">Bulutli yadro server munosibligida 24/7 ish stendi</p>
              </div>
            </div>

            {!isDeploying ? (
              <div className="space-y-4">
                <div className="space-y-1.5 animate-fade-in">
                  <label className="text-xs font-semibold text-foreground">🤖 Loyiha (Bot) Nomi:</label>
                  <input
                    type="text"
                    value={botName}
                    onChange={e => setBotName(e.target.value)}
                    placeholder="Mening kino yoki shop botim"
                    className="w-full bg-background border border-border rounded-xl px-4 py-3 text-xs text-foreground focus:outline-none focus:border-[#536684] focus:ring-2 focus:ring-[#536684]/25 transition-all font-sans"
                  />
                </div>

                <div className="p-4 rounded-xl bg-[#DCE3EF]/75 dark:bg-[#1E263B] border border-[#536684]/30 text-xs text-foreground space-y-2">
                  <div className="flex items-center justify-between font-bold text-foreground text-[11px] border-b border-border pb-2 uppercase tracking-wider">
                    <span>Deploy xususiyatlari:</span>
                    <span className="text-[#303D59] dark:text-[#DCE3EF]">Bepul (Host)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tanlangan til:</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400 uppercase font-mono">{detectBotMetadata().language}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Asosiy ishga tushiruvchi fayl:</span>
                    <span className="font-semibold text-[#303D59] dark:text-[#DCE3EF] font-mono">{detectBotMetadata().entryPoint}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Xavfsizlik (.env):</span>
                    <span className={secretValues['BOT_TOKEN'] ? "text-emerald-700 dark:text-emerald-400 font-semibold" : "text-[#1E263B] dark:text-[#DCE3EF] font-semibold"}>
                      {secretValues['BOT_TOKEN'] ? "O'rnatildi ✅" : "Yo'q ❌ (Siz to'liq ishga tushirolmaysiz)"}
                    </span>
                  </div>
                </div>

                {!secretValues['BOT_TOKEN'] && (
                  <div className="p-3.5 rounded-xl bg-[#98A9C4]/20 dark:bg-[#303D59]/55 border border-[#536684]/40 text-[10.5px] text-[#1E263B] dark:text-[#DCE3EF] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Diqqat! Telegram <strong className="font-mono">BOT_TOKEN</strong> muhit siri bo'sh. Deploy qilishdan avval orqaga qaytib ushbu sirlarni to'ldirishingiz tavsiya etiladi.</span>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDeployModal(false)}
                    className="flex-1 px-4 py-3 bg-muted hover:bg-secondary border border-border rounded-xl text-foreground text-xs font-semibold cursor-pointer text-center"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="button"
                    onClick={executeLivePublish}
                    className="flex-1 px-4 py-3 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold rounded-xl cursor-pointer text-center transition-all shadow-md shadow-[#536684]/20"
                  >
                    Deployni Boshlash
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5 text-center py-6">
                {/* Deployment Loading spinner */}
                <div className="relative w-20 h-20 mx-auto">
                  <div className="absolute inset-0 rounded-full border-4 border-[#536684]/20" />
                  <div className="absolute inset-0 rounded-full border-4 border-t-[#98A9C4] border-r-[#98A9C4] animate-spin" />
                  <div className="absolute inset-2 rounded-full border-4 border-[#536684]/15" />
                  <div className="absolute inset-2 rounded-full border-4 border-b-[#98A9C4] border-l-[#98A9C4] animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
                  <div className="absolute inset-0 flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF]">
                    <Server className="w-6 h-6 animate-pulse" />
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-bold text-foreground tracking-wide">Bulut resurslari barpo qilinmoqda...</p>
                  <p className="text-[10px] text-muted-foreground font-mono">Server ID: cloudbot-vps-container</p>
                </div>

                {/* Simulated build log */}
                <div className="mx-auto w-full max-w-sm rounded-xl bg-[#111522] border border-[#536684]/25 p-4 text-left font-mono text-[9.5px] text-[#DCE3EF] h-28 overflow-y-auto space-y-1.5">
                  {deploymentStepsStatus.map((stepMsg, stepIdx) => (
                    <div key={stepIdx} className="flex items-center gap-1.5">
                      <span className="text-emerald-400 font-bold">✔</span>
                      <span>{stepMsg}</span>
                    </div>
                  ))}
                  <div className="flex items-center gap-2 animate-pulse text-[#98A9C4]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#98A9C4] animate-ping" />
                    <span>Progressive loading...</span>
                  </div>
                </div>

                <div className="text-[10px] text-muted-foreground">
                  Ushbu jarayon taxminan bir necha soniya vaqt oladi. Iltimos oynani yopmang.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
