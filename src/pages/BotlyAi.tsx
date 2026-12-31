import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, onSnapshot, serverTimestamp, doc } from 'firebase/firestore';
import { safeAddDoc, safeDeleteDoc, safeUpdateDoc } from '../lib/safeFirestore';
import type { ChatHistory } from '../types';
import { useAuth } from '../hooks/useAuth';
import { LogoIcon } from '../components/Logo';
import {
  Bot,
  Sparkles,
  Plus,
  ChevronDown,
  Send,
  Check,
  Code,
  Globe,
  SlidersHorizontal,
  X,
  History,
  Trash2,
  Copy,
  Pin,
  PinOff,
  MessageSquare,
  RotateCcw,
  Save,
  Loader2,
  Layers,
  Terminal,
} from 'lucide-react';
import { toast } from 'sonner';
import { BotCodeViewer } from '../components/BotCodeViewer';

type Persona = 'Agent' | 'Coding';

interface FileItem {
  filename: string;
  content: string;
}

interface SecretItem {
  key: string;
  description: string;
  placeholder?: string;
}

interface ProjectMeta {
  projectType?: string;
  stack?: string;
  label?: string;
}

interface Message {
  role: 'user' | 'model';
  content: string;
  isCustomMarkdown?: boolean;
  files?: FileItem[];
  secrets?: SecretItem[];
  projectMeta?: ProjectMeta;
}

interface BotlyMemory {
  preferredStack: string;
  preferredLanguage: string;
  experienceLevel: string;
  responseStyle: string;
  projectTypes: string[];
  recentTopics: string[];
  customNotes: string;
  interactionCount: number;
}

const DEFAULT_MEMORY: BotlyMemory = {
  preferredStack: '',
  preferredLanguage: 'uz-new',
  experienceLevel: 'auto',
  responseStyle: 'balanced',
  projectTypes: [],
  recentTopics: [],
  customNotes: '',
  interactionCount: 0,
};

function normalizePersona(raw?: string): Persona {
  if (raw === 'Coding' || raw === 'Code Expert' || raw === 'code' || raw === 'coding') {
    return 'Coding';
  }
  return 'Agent';
}

const QUICK_PROMPTS: Record<Persona, { label: string; prompt: string }[]> = {
  Coding: [
    {
      label: 'Statik sayt + Backend',
      prompt: "Zamonaviy portfolio/biznes statik sayt (HTML/CSS/JS) va uni Node.js Express + SQLite backend API ga to'liq ulab ber: aloqa formasi va ma'lumotlarni bazaga saqlash ham bo'lsin.",
    },
    {
      label: 'Telegram do‘kon bot',
      prompt: "Python (aiogram 3) da mahsulotlar katalogi, savatcha, buyurtma yuborish va admin panelga ega Telegram do'kon botini to'liq yaratib ber.",
    },
    {
      label: 'Discord moderatsiya bot',
      prompt: "Node.js (discord.js v14) da slash buyruqli moderatsiya va xush kelibsiz xabarli Discord botini yaratib ber.",
    },
    {
      label: 'Landing + Aloqa API',
      prompt: "Mahsulot uchun chiroyli responsive landing page va Python FastAPI backend API yaratib, frontenddagi formani backendga fetch() bilan ulab ber.",
    },
  ],
  Agent: [
    {
      label: 'Saytni backendga ulash',
      prompt: "CloudBot.uz da joylashtirilgan statik HTML/React saytni backend API bilan qanday to'g'ri ulash va CORS ni sozlash kerak?",
    },
    {
      label: 'Loyiha arxitekturasi',
      prompt: "Telegram bot + web boshqaruv paneli + ma'lumotlar bazasini birgalikda qanday qulay arxitekturada qurishni maslahat ber?",
    },
    {
      label: 'SAM Corp va CloudBot',
      prompt: "CloudBot.uz va Botly AI ni kim yaratgan, qanday xizmatlar (bot, web sayt, backend) va tariflar mavjud?",
    },
    {
      label: 'Xatoni tahlil qilish',
      prompt: "Bot yoki backend serverim ishga tushmayapti. Xatolikni tez topish va tuzatish bo'yicha bosqichma-bosqich tekshiruv rejasini ber.",
    },
  ],
};

const CodeBlock: React.FC<{ language?: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-border bg-[#111522] text-[#DCE3EF]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1E263B] border-b border-white/10 text-[11px] font-mono text-[#98A9C4]">
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] text-[#DCE3EF]/80 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Nusxalandi' : 'Nusxalash'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed whitespace-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const MessageContent: React.FC<{ content: string }> = ({ content }) => {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="select-text space-y-1.5">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={segIdx} language={lang} code={code.trimEnd()} />;
        }

        const lines = segment.split('\n');
        return (
          <div key={segIdx} className="whitespace-pre-wrap space-y-1.5">
            {lines.map((line, lIdx) => {
              if (!line.trim()) return <div key={lIdx} className="h-1" />;
              if (line.startsWith('## ')) {
                return <h3 key={lIdx} className="text-base font-bold text-foreground pt-2">{line.replace('## ', '')}</h3>;
              }
              if (line.startsWith('### ')) {
                return <h4 key={lIdx} className="text-xs font-bold uppercase tracking-wider text-[#303D59] dark:text-[#DCE3EF] pt-2">{line.replace('### ', '')}</h4>;
              }
              if (line.startsWith('• ') || line.startsWith('* ') || line.startsWith('- ')) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 text-foreground/90 ml-1">
                    <span className="text-[#1E263B] dark:text-[#DCE3EF] py-0.5">•</span>
                    <span>{renderInlineBold(line.substring(2))}</span>
                  </div>
                );
              }
              const stepMatch = line.match(/^(\d+)[\)\]\.]\s+(.*)/);
              if (stepMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2.5 text-foreground/90 ml-0.5 py-0.5">
                    <span className="font-mono text-[#303D59] dark:text-[#DCE3EF] font-bold bg-[#DCE3EF] dark:bg-[#536684]/15 px-1.5 py-0.5 rounded text-xs shrink-0">{stepMatch[1]}</span>
                    <span>{renderInlineBold(stepMatch[2])}</span>
                  </div>
                );
              }
              return <p key={lIdx} className="text-foreground/90 text-sm leading-6">{renderInlineBold(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

function renderInlineBold(text: string): React.ReactNode {
  if (!text.includes('**') && !text.includes('`')) return text;
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, idx) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return <strong key={idx} className="text-foreground font-semibold">{p.slice(2, -2)}</strong>;
    }
    if (p.startsWith('`') && p.endsWith('`')) {
      return <code key={idx} className="px-1.5 py-0.5 rounded bg-muted text-[#303D59] dark:text-[#DCE3EF] font-mono text-xs">{p.slice(1, -1)}</code>;
    }
    return p;
  });
}

export const BotlyAi: React.FC = () => {
  const { user } = useAuth();

  // States
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);
  const [activePersona, setActivePersona] = useState<Persona>('Agent');
  const [showPersonaDropdown, setShowPersonaDropdown] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showPersonalize, setShowPersonalize] = useState(false);
  const [chatHistoryList, setChatHistoryList] = useState<ChatHistory[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [clearingHistory, setClearingHistory] = useState(false);

  // Per-user adaptive memory state
  const [memory, setMemory] = useState<BotlyMemory>(DEFAULT_MEMORY);
  const [memorySaving, setMemorySaving] = useState(false);
  const [accountPlan, setAccountPlan] = useState<string>('free');
  const [accountServices, setAccountServices] = useState<{ botCount: number; siteCount: number }>({ botCount: 0, siteCount: 0 });

  // Load adaptive personalization profile from server
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/ai/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data?.success && data.memory) {
          setMemory({ ...DEFAULT_MEMORY, ...data.memory });
          if (data.plan) setAccountPlan(data.plan);
          if (data.account) {
            setAccountServices({
              botCount: Number(data.account.botCount) || 0,
              siteCount: Number(data.account.siteCount) || 0,
            });
          }
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Load local cache immediately, then sync with Firestore
  useEffect(() => {
    if (!user) return;

    try {
      const cached = localStorage.getItem(`botly_chats_${user.uid}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setChatHistoryList(parsed.map((item: any) => ({ ...item, persona: normalizePersona(item.persona) })));
        }
      }
    } catch {}

    const q = query(
      collection(db, 'chat_history'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc')
    );
    let unsubscribe = () => {};
    unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(d => {
        const raw = d.data() as any;
        return {
          id: d.id,
          ...raw,
          persona: normalizePersona(raw.persona),
        } as ChatHistory;
      });
      setChatHistoryList(items);
      try {
        localStorage.setItem(`botly_chats_${user.uid}`, JSON.stringify(items));
      } catch {}
    }, (error: any) => {
      console.warn("Chat tarixi obunasida ogohlantirish (quota or offline):", error?.message || error);
      if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') {
        unsubscribe();
      }
      try {
        const cached = localStorage.getItem(`botly_chats_${user.uid}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          setChatHistoryList(parsed.map((item: any) => ({ ...item, persona: normalizePersona(item.persona) })));
        }
      } catch {}
    });
    return () => unsubscribe();
  }, [user]);

  const persistChatSession = async (
    allMessages: Message[],
    persona: Persona,
    promptText: string,
    existingChatId?: string | null
  ) => {
    if (!user) return;
    try {
      const cleanMessages = allMessages.map(m => ({
        role: m.role,
        content: m.content || '',
        files: m.files ? m.files.map(f => ({ filename: f.filename, content: f.content })) : [],
        secrets: m.secrets ? m.secrets.map(s => ({ key: s.key, description: s.description, placeholder: s.placeholder || '' })) : [],
        ...(m.projectMeta ? { projectMeta: m.projectMeta } : {}),
      }));

      if (existingChatId && !existingChatId.startsWith('local_')) {
        await safeUpdateDoc(doc(db, 'chat_history', existingChatId), {
          userId: user.uid,
          persona,
          text: promptText,
          messages: cleanMessages,
          timestamp: serverTimestamp()
        });

        setChatHistoryList(prev => {
          const updated = prev.map(item => item.id === existingChatId ? {
            ...item,
            persona,
            text: promptText,
            messages: cleanMessages as any
          } : item);
          try {
            localStorage.setItem(`botly_chats_${user.uid}`, JSON.stringify(updated));
          } catch {}
          return updated;
        });
      } else {
        const newDoc = await safeAddDoc(collection(db, 'chat_history'), {
          userId: user.uid,
          persona,
          text: promptText,
          messages: cleanMessages,
          timestamp: serverTimestamp(),
          pinned: false
        });
        const assignedId = newDoc?.id || `local_${Date.now()}`;
        setCurrentChatId(assignedId);

        const newEntry: ChatHistory = {
          id: assignedId,
          userId: user.uid,
          persona,
          text: promptText,
          messages: cleanMessages as any,
          timestamp: new Date(),
          pinned: false
        };

        setChatHistoryList(prev => {
          const updated = [newEntry, ...prev.filter(p => p.id !== assignedId)];
          try {
            localStorage.setItem(`botly_chats_${user.uid}`, JSON.stringify(updated));
          } catch {}
          return updated;
        });
      }
    } catch (err) {
      console.error("Chat tarixini saqlashda xatolik:", err);
    }
  };

  const deleteChat = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!id.startsWith('local_')) {
      await safeDeleteDoc(doc(db, 'chat_history', id));
    }
    if (currentChatId === id) {
      setCurrentChatId(null);
      setMessages([]);
    }
    setChatHistoryList(prev => {
      const updated = prev.filter(c => c.id !== id);
      if (user) {
        try {
          localStorage.setItem(`botly_chats_${user.uid}`, JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });
    toast.success("Chat tarixi o'chirildi");
  };

  const handleClearAllHistory = async () => {
    if (!user || chatHistoryList.length === 0) return;
    setClearingHistory(true);
    try {
      const idsToDelete = chatHistoryList.map(c => c.id).filter(id => !id.startsWith('local_'));
      await Promise.allSettled(idsToDelete.map(id => safeDeleteDoc(doc(db, 'chat_history', id))));
      setChatHistoryList([]);
      setCurrentChatId(null);
      try {
        localStorage.removeItem(`botly_chats_${user.uid}`);
        localStorage.removeItem('botly_chat_history');
      } catch {}
      toast.success("Barcha tarixingiz muvaffaqiyatli o'chirildi!");
    } catch {
      toast.error("Tarixni tozalashda xatolik yuz berdi");
    } finally {
      setClearingHistory(false);
    }
  };

  const togglePin = async (e: React.MouseEvent, chat: ChatHistory) => {
    e.stopPropagation();
    const pinnedCount = chatHistoryList.filter(c => c.pinned).length;

    if (!chat.pinned && pinnedCount >= 5) {
      toast.error("Maksimal 5 ta chatni pin qilishingiz mumkin");
      return;
    }

    if (!chat.id.startsWith('local_')) {
      await safeUpdateDoc(doc(db, 'chat_history', chat.id), {
        pinned: !chat.pinned
      });
    }
    setChatHistoryList(prev => {
      const updated = prev.map(c => c.id === chat.id ? { ...c, pinned: !c.pinned } : c);
      if (user) {
        try {
          localStorage.setItem(`botly_chats_${user.uid}`, JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });
    toast.success(chat.pinned ? "Pin olib tashlandi" : "Pin qilindi");
  };

  const loadChatSession = (item: ChatHistory) => {
    const normalized = normalizePersona(item.persona);
    setActivePersona(normalized);
    setCurrentChatId(item.id);
    setInputVal('');
    setShowHistory(false);

    if (item.messages && Array.isArray(item.messages) && item.messages.length > 0) {
      setMessages(item.messages as Message[]);
    } else {
      setMessages([
        { role: 'user', content: item.text },
        {
          role: 'model',
          content: `Ushbu suhbat saqlangan: "${item.text}".`
        }
      ]);
    }
    toast.success(`Muloqot ochildi (${normalized})`);
  };

  const savePersonalization = async (resetLearned = false) => {
    if (!user) {
      toast.error("Sozlamalarni saqlash uchun tizimga kiring");
      return;
    }
    setMemorySaving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/ai/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          preferredStack: memory.preferredStack,
          experienceLevel: memory.experienceLevel,
          responseStyle: memory.responseStyle,
          customNotes: memory.customNotes,
          resetLearned,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.memory) {
        setMemory({ ...DEFAULT_MEMORY, ...data.memory });
        toast.success(resetLearned ? "O'rganilgan mavzular tozalandi" : "Moslashuv sozlamalari saqlandi!");
        if (!resetLearned) setShowPersonalize(false);
      } else {
        toast.error(data?.error || "Saqlashda xatolik");
      }
    } catch {
      toast.error("Tarmoq xatosi");
    } finally {
      setMemorySaving(false);
    }
  };

  // References
  const chatEndRef = useRef<HTMLDivElement>(null);

  const userFirstName = user?.displayName
    ? user.displayName.split(' ')[0]
    : (user?.email ? user.email.split('@')[0] : 'Foydalanuvchi');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textToSend?: string) => {
    const finalPrompt = (textToSend ?? inputVal).trim();
    if (!finalPrompt) return;

    if (!user) {
      toast.error("Iltimos, chatdan foydalanish uchun tizimga kiring!");
      return;
    }

    if (!textToSend) {
      setInputVal('');
    }

    const updatedMessages: Message[] = [...messages, { role: 'user', content: finalPrompt }];
    setMessages(updatedMessages);
    setLoading(true);

    try {
      const token = await user.getIdToken();
      const targetMode = activePersona === 'Coding' ? 'coding' : 'agent';

      const historyPayload = messages.slice(-10).map(m => {
        if (m.files && m.files.length > 0) {
          const filesSummary = m.files
            .map(f => `[Fayl: ${f.filename}]\n${f.content.slice(0, 1200)}`)
            .join('\n\n');
          return {
            role: m.role,
            content: `${m.content}\n\n${filesSummary}`.slice(0, 3500),
          };
        }
        return {
          role: m.role,
          content: m.content,
        };
      });

      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: targetMode,
          prompt: finalPrompt,
          chatHistory: historyPayload,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || "AI xizmatidan javob olishda xatolik yuz berdi");
      }

      const data = await response.json();

      if (data.memory) {
        setMemory({ ...DEFAULT_MEMORY, ...data.memory });
      }

      let aiMessage: Message;
      if (targetMode === 'coding') {
        aiMessage = {
          role: 'model',
          content: data.explanation || "Botly AI loyihangiz uchun kodlarni muvaffaqiyatli yaratdi.",
          files: data.files || [],
          secrets: data.secrets || [],
          projectMeta: data.projectMeta,
        };
      } else {
        aiMessage = {
          role: 'model',
          content: data.explanation || "Botly AI javob qaytardi.",
        };
      }

      const finalConvo = [...updatedMessages, aiMessage];
      setMessages(finalConvo);
      await persistChatSession(finalConvo, activePersona, finalPrompt, currentChatId);
    } catch (error: any) {
      console.error("Chat error:", error);
      const errorMsg = error.message || "Xatolik yuz berdi.";
      const fallbackMessage: Message = {
        role: 'model',
        content: `⚠️ Xatolik yuz berdi: ${errorMsg}\n\nIltimos, qayta urinib ko'ring.`
      };
      const finalConvo = [...updatedMessages, fallbackMessage];
      setMessages(finalConvo);
      await persistChatSession(finalConvo, activePersona, finalPrompt, currentChatId);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (inputVal.trim() && !loading) {
        sendMessage();
      }
    }
  };

  const handleRestart = () => {
    setMessages([]);
    setInputVal('');
    setCurrentChatId(null);
    toast.success("Yangi muloqot boshlandi!");
  };

  return (
    <div className="relative flex-1 bg-background text-foreground flex flex-col justify-between overflow-hidden">
      {/* Subtle radial glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -bottom-40 left-1/2 -translate-x-1/2 w-[560px] h-[560px] bg-[#536684]/14 dark:bg-[#536684]/10 rounded-full blur-[140px]" />
        <div className="absolute top-1/4 left-10 w-[300px] h-[300px] bg-[#98A9C4]/14 dark:bg-[#98A9C4]/8 rounded-full blur-[120px]" />
      </div>

      {/* Top Bar / Header */}
      <header className="relative z-30 flex items-center justify-between px-4 sm:px-6 py-3 border-b border-border bg-card/85 backdrop-blur-md gap-2">
        <div className="flex items-center gap-2 min-w-[76px]">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleRestart}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-semibold transition-all shadow-xs cursor-pointer"
              title="Yangi suhbat boshlash"
            >
              <Plus className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
              <span className="hidden sm:inline">Yangi</span>
            </button>
          )}
        </div>

        {/* Center: Persona Selector */}
        <div className="flex items-center gap-2 select-none">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPersonaDropdown(!showPersonaDropdown)}
              className="flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl text-sm font-semibold bg-card hover:bg-secondary border border-border text-foreground transition-all cursor-pointer shadow-xs outline-none select-none"
            >
              {activePersona === 'Coding' ? (
                <Code className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF]" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" />
              )}
              <span>{activePersona}</span>
              <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${showPersonaDropdown ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {showPersonaDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute left-1/2 -translate-x-1/2 mt-2 w-60 bg-popover border border-border rounded-2xl overflow-hidden py-1 shadow-xl z-50 text-xs"
                >
                  <div className="px-3 py-2 text-muted-foreground font-semibold text-center border-b border-border select-none">
                    Rejimni Tanlang
                  </div>
                  {([
                    { id: 'Agent' as Persona, desc: "Arxitektura, savol va yechimlar" },
                    { id: 'Coding' as Persona, desc: "Bot, web sayt va backend kodi" },
                  ]).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActivePersona(item.id);
                        setShowPersonaDropdown(false);
                        toast.info(`Faol rejim: ${item.id}`);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-secondary flex items-center justify-between gap-2 transition-colors text-foreground cursor-pointer select-none"
                    >
                      <div className="flex flex-col">
                        <span className="font-semibold text-sm flex items-center gap-1.5">
                          {item.id === 'Coding' ? (
                            <Code className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                          ) : (
                            <Bot className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                          )}
                          <span>{item.id}</span>
                        </span>
                        <span className="text-[11px] text-muted-foreground mt-0.5">{item.desc}</span>
                      </div>
                      {activePersona === item.id && <Check className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF] shrink-0" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Side: Personalize + History */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowPersonalize(true)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-card hover:bg-secondary border border-border text-foreground transition-all cursor-pointer shadow-xs outline-none text-xs font-semibold"
            title="Moslashuv sozlamalari"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF]" />
            <span className="hidden sm:inline">Moslashuv</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-card hover:bg-secondary border border-border text-foreground transition-all cursor-pointer shadow-xs outline-none text-xs font-semibold"
            title="Chat tarixi"
          >
            <History className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" />
            <span className="hidden sm:inline">Tarix</span>
            {chatHistoryList.length > 0 && (
              <span className="font-mono tabular-nums text-[11px] font-bold text-[#1E263B] dark:text-[#DCE3EF]">
                {chatHistoryList.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-grow flex flex-col justify-between overflow-y-auto z-10 px-4 md:px-0 py-6 max-w-3xl w-full mx-auto">
        <AnimatePresence mode="wait">
          {messages.length === 0 ? (
            <motion.div
              key="intro"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35 }}
              className="flex-grow flex flex-col items-center justify-center text-center px-2 sm:px-4"
            >
              <div className="relative mb-5 mt-2 flex items-center justify-center">
                <div className="absolute inset-0 bg-gradient-to-tr from-[#536684] to-[#98A9C4] rounded-full blur-2xl opacity-30 scale-125 pointer-events-none" />
                <LogoIcon size={84} className="relative z-10 shadow-lg" />
              </div>

              <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold leading-tight tracking-tight text-foreground max-w-lg mx-auto">
                {"Botly AI dan bemalol so'rayvering,"}{' '}
                <span className="text-[#303D59] dark:text-[#DCE3EF] font-extrabold">
                  {userFirstName}!
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-3 max-w-lg leading-relaxed">
                {activePersona === 'Coding'
                  ? "Coding rejimi faol: Telegram/Discord botlari, statik web saytlar va ularni backend API bilan to'liq ulab beruvchi kodlar yaratadi."
                  : "Agent rejimi faol: arxitektura, xato tahlili, full-stack maslahatlar va CloudBot.uz bo'yicha sizga moslashib javob beradi."}
              </p>
              <p className="text-[11px] font-medium text-muted-foreground/80 mt-2">
                SAM Corp tomonidan CloudBot.uz uchun yaratilgan
                {memory.preferredStack ? ` · Stek: ${memory.preferredStack}` : ''}
                {memory.interactionCount > 0 ? ` · ${memory.interactionCount} ta muloqotdan moslashgan` : ''}
              </p>

              {/* Quick Starter Prompts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-7 w-full max-w-xl">
                {QUICK_PROMPTS[activePersona].map((item, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => sendMessage(item.prompt)}
                    className="text-left p-3.5 rounded-2xl saas-card hover:border-[#536684] transition-all cursor-pointer flex items-start gap-2.5 group whitespace-normal"
                  >
                    <div className="p-1.5 rounded-lg bg-[#DCE3EF] dark:bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF] shrink-0 mt-0.5">
                      {activePersona === 'Coding' ? (
                        i === 0 || i === 3 ? <Globe className="w-3.5 h-3.5" /> : <Terminal className="w-3.5 h-3.5" />
                      ) : (
                        <Layers className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground group-hover:text-[#303D59] dark:group-hover:text-[#DCE3EF] transition-colors">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5 leading-snug">
                        {item.prompt}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="chat"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-grow flex flex-col space-y-6 overflow-y-auto px-1 sm:px-4 pb-20 pt-2"
            >
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} w-full items-start gap-3`}
                >
                  {m.role === 'model' && (
                    <div className="w-8 h-8 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/15 border border-[#536684]/30 flex items-center justify-center flex-shrink-0 mt-1">
                      <Sparkles className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" />
                    </div>
                  )}

                  <div className={`flex flex-col max-w-[88%] ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {m.role === 'model' && m.projectMeta?.label && (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#98A9C4]/25 dark:bg-[#303D59]/60 border border-[#536684]/40 text-[11px] font-bold text-[#1E263B] dark:text-[#DCE3EF]">
                        {m.projectMeta.projectType?.includes('web') ? (
                          <Globe className="w-3 h-3" />
                        ) : (
                          <Code className="w-3 h-3" />
                        )}
                        <span>{m.projectMeta.label}</span>
                        {m.projectMeta.stack && (
                          <span className="opacity-75 font-mono">· {m.projectMeta.stack}</span>
                        )}
                      </div>
                    )}

                    <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed w-full ${
                      m.role === 'user'
                        ? 'bg-[#DCE3EF] dark:bg-[#303D59] text-foreground rounded-tr-sm border border-[#536684]/40 dark:border-border shadow-xs'
                        : 'bg-card border border-border text-foreground shadow-xs'
                    }`}>
                      <MessageContent content={m.content} />
                    </div>
                    {m.files && m.files.length > 0 && (
                      <BotCodeViewer files={m.files} secrets={m.secrets} />
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start w-full items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/15 border border-[#536684]/30 flex items-center justify-center flex-shrink-0 mt-1 animate-spin">
                    <Sparkles className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" />
                  </div>
                  <div className="bg-card border border-border px-4 py-3 rounded-2xl flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#536684] animate-bounce [animation-delay:-0.3s]" />
                    <div className="w-1.5 h-1.5 rounded-full bg-[#536684] animate-bounce [animation-delay:-0.15s]" />
                    <div className="w-1.5 h-1.5 rounded-full bg-[#536684] animate-bounce" />
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Floating Bottom Input Bar */}
      <footer className="relative z-10 w-full px-4 md:px-0 pb-6 pt-2">
        <form
          onSubmit={handleSubmit}
          className="relative max-w-2xl w-full mx-auto"
        >
          <div className="saas-card rounded-2xl px-4 py-2.5 flex items-end justify-between gap-3">
            <textarea
              rows={1}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                activePersona === 'Coding'
                  ? "Bot, statik sayt yoki backend API haqida yozing..."
                  : "Savolingizni yozing..."
              }
              className="flex-grow bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-foreground placeholder:text-muted-foreground text-sm tracking-wide resize-none max-h-32 py-1.5"
              disabled={loading}
            />

            <button
              type="submit"
              disabled={!inputVal.trim() || loading}
              className="px-4 sm:px-5 py-2.5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold flex items-center gap-2 disabled:opacity-50 transition-all shadow-sm text-xs sm:text-sm flex-shrink-0 cursor-pointer"
              title="Yuborish"
            >
              <span>Yuborish</span>
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </footer>

      {/* Personalization / Adaptive Memory Modal */}
      <AnimatePresence>
        {showPersonalize && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden my-8"
            >
              <div className="p-5 border-b border-border flex items-center justify-between bg-muted/40">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#98A9C4]/25 dark:bg-[#303D59]/60 text-[#1E263B] dark:text-[#DCE3EF]">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground">Botly AI Moslashuvi</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Har bir foydalanuvchi uchun alohida xotira ({accountPlan.toUpperCase()} · {accountServices.botCount} bot, {accountServices.siteCount} sayt)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPersonalize(false)}
                  className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                    Afzal texnologiya / stek
                  </label>
                  <select
                    value={memory.preferredStack}
                    onChange={(e) => setMemory(prev => ({ ...prev, preferredStack: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Avtomatik (suhbatdan o'rganadi)</option>
                    <option value="Python">Python (aiogram / FastAPI / Flask)</option>
                    <option value="Node.js">Node.js (Express / telegraf / discord.js)</option>
                    <option value="React + Vite">React + Vite + Backend API</option>
                    <option value="HTML / CSS / JS">HTML / CSS / JS (statik sayt)</option>
                    <option value="Full-Stack">Full-Stack (Web + Backend + DB)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                      Tajriba darajasi
                    </label>
                    <select
                      value={memory.experienceLevel}
                      onChange={(e) => setMemory(prev => ({ ...prev, experienceLevel: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="auto">Avtomatik</option>
                      <option value="beginner">Boshlang'ich</option>
                      <option value="intermediate">O'rta daraja</option>
                      <option value="advanced">Tajribali</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                      Javob uslubi
                    </label>
                    <select
                      value={memory.responseStyle}
                      onChange={(e) => setMemory(prev => ({ ...prev, responseStyle: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="concise">Qisqa va lo'nda</option>
                      <option value="balanced">Muvozanatli</option>
                      <option value="detailed">Batafsil</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                    Shaxsiy ko'rsatma (ixtiyoriy)
                  </label>
                  <textarea
                    rows={3}
                    value={memory.customNotes}
                    onChange={(e) => setMemory(prev => ({ ...prev, customNotes: e.target.value }))}
                    placeholder="Masalan: Har doim kommentlarni sodda yoz, SQLite ishlat, TypeScript afzal..."
                    maxLength={600}
                    className="w-full p-3 rounded-xl border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                </div>

                {(memory.projectTypes.length > 0 || memory.interactionCount > 0) && (
                  <div className="p-3.5 rounded-xl bg-secondary/60 border border-border space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-foreground">O'rganilgan profil</span>
                      <span className="font-mono text-muted-foreground">{memory.interactionCount} ta muloqot</span>
                    </div>
                    {memory.projectTypes.length > 0 && (
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-foreground">Loyihalar:</span> {memory.projectTypes.join(', ')}
                      </p>
                    )}
                    {memory.recentTopics.length > 0 && (
                      <p className="text-muted-foreground line-clamp-2">
                        <span className="font-semibold text-foreground">Oxirgi mavzular:</span> {memory.recentTopics.slice(0, 3).join(' · ')}
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={memorySaving}
                    onClick={() => savePersonalization(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-muted transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Xotirani tozalash</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPersonalize(false)}
                      className="px-4 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                    <button
                      type="button"
                      disabled={memorySaving}
                      onClick={() => savePersonalization(false)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {memorySaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Saqlash</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Side-panel: Chat History List */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.45 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistory(false)}
              className="fixed inset-0 bg-black z-50 cursor-pointer"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-card border-l border-border shadow-2xl z-50 flex flex-col justify-between"
            >
              <div className="p-5 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF]">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Chat tarixi</h3>
                    <p className="text-[11px] text-muted-foreground">Agent va Coding muloqotlari</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleRestart();
                      setShowHistory(false);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-xs font-bold shadow-xs transition-all cursor-pointer"
                    title="Yangi suhbat boshlash"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Yangi chat</span>
                  </button>

                  {chatHistoryList.length > 0 && (
                    <button
                      type="button"
                      disabled={clearingHistory}
                      onClick={handleClearAllHistory}
                      className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-destructive transition-colors cursor-pointer disabled:opacity-50"
                      title="Tarixni tozalash"
                    >
                      {clearingHistory ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowHistory(false)}
                    className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-grow overflow-y-auto p-5 space-y-3">
                {chatHistoryList.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground py-10">
                    <History className="w-10 h-10 mb-3 opacity-40" />
                    <p className="text-sm font-medium">Hozircha muloqot tarixi mavjud emas</p>
                    <p className="text-xs mt-1 opacity-75">Savol yozganingizda u shu yerda to'liq saqlanadi.</p>
                  </div>
                ) : (
                  (() => {
                    const sorted = [...chatHistoryList].sort((a, b) => {
                      const pinA = a.pinned ? 1 : 0;
                      const pinB = b.pinned ? 1 : 0;
                      if (pinB - pinA !== 0) return pinB - pinA;
                      return (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0);
                    });
                    return sorted.map((item) => {
                      const normalized = normalizePersona(item.persona);
                      const isCurrent = currentChatId === item.id;
                      const msgCount = item.messages?.length || 1;
                      const hasFiles = item.messages?.some(m => m.files && m.files.length > 0);

                      return (
                        <div
                          key={item.id}
                          onClick={() => loadChatSession(item)}
                          className={`group flex flex-col gap-2.5 p-4 rounded-2xl border transition-all text-left cursor-pointer ${
                            isCurrent
                              ? 'saas-card-violet border-[#536684]'
                              : item.pinned
                                ? 'saas-card-warm'
                                : 'bg-background border-border hover:bg-muted/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {normalized === 'Coding' ? (
                                <Code className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                              ) : (
                                <Bot className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                              )}
                              <span className={`text-[11px] font-bold uppercase tracking-wider ${
                                normalized === 'Coding' ? 'text-[#1E263B] dark:text-[#DCE3EF]' : 'text-[#303D59] dark:text-[#DCE3EF]'
                              }`}>
                                {normalized}
                              </span>

                              {isCurrent && (
                                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                  · Faol
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => togglePin(e, item)}
                                className={`p-1 rounded hover:bg-secondary ${item.pinned ? 'text-[#1E263B] dark:text-[#DCE3EF]' : 'text-muted-foreground'}`}
                                title={item.pinned ? "Pinni olish" : "Pin qilish"}
                              >
                                {item.pinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                              </button>
                              <button
                                onClick={(e) => deleteChat(e, item.id)}
                                className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-destructive"
                                title="O'chirish"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                              <span className="text-[10px] text-muted-foreground font-mono tabular-nums pl-1">
                                {item.timestamp?.toDate ? item.timestamp.toDate().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) : ''}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-foreground line-clamp-2 leading-relaxed font-medium">
                            {item.text}
                          </p>

                          <div className="flex items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1 tabular-nums">
                              <MessageSquare className="w-3 h-3 text-[#303D59] dark:text-[#DCE3EF]" />
                              <span>{msgCount} ta xabar</span>
                            </span>

                            {hasFiles && (
                              <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <Code className="w-3 h-3" />
                                <span>Kod loyihasi</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()
                )}
              </div>

              <div className="p-4 border-t border-border bg-muted/40 text-center">
                <p className="text-[11px] text-muted-foreground">
                  Tarixdagi har qanday suhbatni tanlasangiz, savollaringiz va AI javoblari to'liq ochiladi.
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
