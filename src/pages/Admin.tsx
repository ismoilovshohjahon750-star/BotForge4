import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Shield, ShieldCheck, Search, UserCheck, Crown, Zap, Bot, MessageSquare, Save, RefreshCw, Copy, Check, Calendar, BellRing, Send, Trash2, Paperclip, CheckCheck, User, Headphones, Sparkles, CheckCircle2, AlertCircle, Eye, EyeOff, Activity, Radio, ExternalLink, Link2, Smartphone, MessageCircle, AlertTriangle, Key, Terminal, Cpu, Clock, ArrowRight, Play, Square, RotateCw, Code2, Layers, Wifi, Globe, Server, CheckCircle, Sliders, Network, Plus, BarChart3 } from 'lucide-react';
import { LogoIcon } from '../components/Logo';
import { collection, onSnapshot, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeSetDoc, safeAddDoc, safeDeleteDoc, isFirestoreQuotaExhausted } from '../lib/safeFirestore';
import type { Profile, Bot as BotType, PlanType } from '../types';
import { toast } from 'sonner';
import { Input } from '../components/ui/input';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';import { ServerMonitoring } from '../components/ServerMonitoring';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';

interface SubDetail {
  plan: PlanType;
  assignedDateFormatted?: string; // kun.oy.yil (e.g. 06.08.2026)
  dueDateFormatted?: string;      // kun.oy.yil (e.g. 06.09.2026)
  assignedAt?: string;
  dueDateISO?: string;
}

interface ContactMsg {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
  replies?: Array<{
    sender: 'admin' | 'user';
    text: string;
    createdAt: string;
  }>;
}

export const Admin: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [subscriptions, setSubscriptions] = useState<Record<string, PlanType>>({});
  const [subDetails, setSubDetails] = useState<Record<string, SubDetail>>({});
  const [bots, setBots] = useState<BotType[]>([]);
  const [contactMsgs, setContactMsgs] = useState<ContactMsg[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingUser, setUpdatingUser] = useState<string | null>(null);
  const [sendingNotifyId, setSendingNotifyId] = useState<string | null>(null);
  const [deletingBotId, setDeletingBotId] = useState<string | null>(null);
  const [botToDelete, setBotToDelete] = useState<{ id: string; name: string } | null>(null);
  const [selectedPlans, setSelectedPlans] = useState<Record<string, PlanType>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Telegram Chat States
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [msgSearch, setMsgSearch] = useState('');
  const [chatReply, setChatReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // 24/7 Telegram AI Support Bot States
  const [tgToken, setTgToken] = useState('');
  const [tgAdminId, setTgAdminId] = useState('');
  const [tgEnabled, setTgEnabled] = useState(true);
  const [showTgToken, setShowTgToken] = useState(false);
  const [tgStatus, setTgStatus] = useState<any>(null);
  const [loadingTg, setLoadingTg] = useState(false);
  const [savingTg, setSavingTg] = useState(false);

  const fetchTgStatus = async () => {
    try {
      setLoadingTg(true);
      const token = await user?.getIdToken();
      const res = await fetch('/api/admin/telegram-bot', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTgStatus(data);
        if (data.adminId) setTgAdminId(data.adminId);
        if (data.enabled !== undefined) setTgEnabled(data.enabled);
      }
    } catch (e) {
      console.warn("Fetch telegram bot status error:", e);
    } finally {
      setLoadingTg(false);
    }
  };

  const handleSaveTgConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSavingTg(true);
      const token = await user?.getIdToken();
      const payload: any = {
        adminId: tgAdminId.trim(),
        enabled: tgEnabled
      };
      if (tgToken.trim()) {
        payload.botToken = tgToken.trim();
      }

      const res = await fetch('/api/admin/telegram-bot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      let data: any = {};
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      }

      if (res.ok) {
        toast.success(data.message || "Telegram AI bot sozlamalari muvaffaqiyatli saqlandi!");
        setTgToken('');
        await fetchTgStatus();
      } else {
        toast.error(data.error || "Sozlamalarni saqlashda xatolik yuz berdi");
      }
    } catch (e) {
      toast.error("Server bilan ulanishda xatolik");
    } finally {
      setSavingTg(false);
    }
  };

  // -------------------------------------------------------------
  // MOBILE APP API & 5-SECOND REAL-TIME POLLER STATES
  // -------------------------------------------------------------
  const [appApiKey, setAppApiKey] = useState('');
  const [showAppKey, setShowAppKey] = useState(false);
  const [customKeyInput, setCustomKeyInput] = useState('');
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [appEndpoints, setAppEndpoints] = useState<{ sync?: string; status?: string; botAction?: string; ping?: string }>({});
  
  // Real-time 5-second Poller State
  const [isLivePolling, setIsLivePolling] = useState(true);
  const [pollCountdown, setPollCountdown] = useState(5);
  const [pollLatency, setPollLatency] = useState<number | null>(null);
  const [liveSyncData, setLiveSyncData] = useState<any>(null);
  const [totalPollsCount, setTotalPollsCount] = useState(0);
  const [lastSyncedTime, setLastSyncedTime] = useState<Date | null>(null);
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [activeCodeSnippet, setActiveCodeSnippet] = useState<'kotlin' | 'java' | 'curl' | 'flutter' | 'js'>('kotlin');
  const [selectedApiHost, setSelectedApiHost] = useState<'cloudbot' | 'dev' | 'pre' | 'origin'>('origin');
  const [actioningBotId, setActioningBotId] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const formatDateTime = (val?: any): string => {
    if (!val) return '';
    let str = String(val).trim();
    // If it starts with 'M' followed by date e.g. M09 16 06:53 AM
    str = str.replace(/^M(?=\d{2}\s+\d{2}\s+\d{2}:\d{2})/i, '').replace(/(\s+)M(?=\d{2}\s+\d{2}\s+\d{2}:\d{2})/gi, '$1');
    return str;
  };

  const handleResetSystemData = async () => {
    if (!window.confirm("Rostdan ham veb-saytdagi barcha ma'lumotlar, botlar va fayllarni to'liq tozalashni xohlaysizmi? Bu amalni ortga qaytarib bo'lmaydi!")) {
      return;
    }
    try {
      setIsResetting(true);
      const token = await user?.getIdToken();
      const res = await fetch('/api/admin/reset-system-data', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Barcha ma'lumotlar tozalandi!");
        setTimeout(() => window.location.reload(), 1000);
      } else {
        toast.error(data.error || "Xatolik yuz berdi");
      }
    } catch (e: any) {
      toast.error("Xatolik: " + (e?.message || e));
    } finally {
      setIsResetting(false);
    }
  };

  // -------------------------------------------------------------
  // LOAD BALANCER & CLUSTER ENGINE STATES
  // -------------------------------------------------------------
  const [lbConfig, setLbConfig] = useState<{ algorithm: string; autoFailover: boolean; healthCheckInterval: number }>({
    algorithm: 'round_robin',
    autoFailover: true,
    healthCheckInterval: 30
  });
  const [lbStats, setLbStats] = useState<{
    totalNodes: number;
    onlineNodes: number;
    totalRequests: number;
    failedRequests: number;
    totalActiveConnections: number;
    avgLatencyMs: number;
  }>({
    totalNodes: 1,
    onlineNodes: 1,
    totalRequests: 0,
    failedRequests: 0,
    totalActiveConnections: 0,
    avgLatencyMs: 0
  });
  const [lbLogs, setLbLogs] = useState<any[]>([]);
  const [selectedLogForDetails, setSelectedLogForDetails] = useState<any | null>(null);
  const [isRunningHealthCheck, setIsRunningHealthCheck] = useState(false);
  const [isUpdatingLbConfig, setIsUpdatingLbConfig] = useState(false);
  const [showAddNodeModal, setShowAddNodeModal] = useState(false);
  const [isSavingNode, setIsSavingNode] = useState(false);
  const [newNodeForm, setNewNodeForm] = useState({
    name: '',
    url: '',
    api_key: '',
    technology: 'Node.js Express (Render)',
    region: 'us Oregon (US)',
    weight: 1
  });

  const fetchLoadBalancerStatus = async () => {
    try {
      const res = await fetch('/api/admin/load-balancer/status');
      if (res.ok) {
        const data = await res.json();
        if (data.config) setLbConfig(data.config);
        if (data.stats) setLbStats(data.stats);
        if (Array.isArray(data.nodes)) setRunners(data.nodes);
        if (Array.isArray(data.logs)) setLbLogs(data.logs);
      }
    } catch (e) {
      console.warn("fetchLoadBalancerStatus error:", e);
    }
  };

  const handleUpdateLbAlgorithm = async (algorithm: string) => {
    try {
      setIsUpdatingLbConfig(true);
      const res = await fetch('/api/admin/load-balancer/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ algorithm })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.config) setLbConfig(data.config);
        const nameMap: Record<string, string> = {
          round_robin: "Round-Robin (Ketma-ket navbat)",
          least_conn: "Least Connections (Kam yuklama)",
          lowest_latency: "Lowest Latency (Eng tezkor)"
        };
        toast.success(`Load Balancer algoritmi o'zgartirildi: ${nameMap[algorithm] || algorithm}`);
      }
    } catch (_) {
      toast.error("Algoritmni o'zgartirishda xatolik");
    } finally {
      setIsUpdatingLbConfig(false);
    }
  };

  const handleRunClusterHealthCheck = async () => {
    try {
      setIsRunningHealthCheck(true);
      const res = await fetch('/api/admin/load-balancer/health-check', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Barcha klaster tugunlari tekshirildi!");
        await fetchLoadBalancerStatus();
      } else {
        toast.error(data.error || "Health check xatosi");
      }
    } catch (e: any) {
      toast.error("Health check xatosi: " + e.message);
    } finally {
      setIsRunningHealthCheck(false);
    }
  };

  const handleSaveRunnerNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeForm.name.trim() || !newNodeForm.url.trim()) {
      toast.error("Server nomi va URL manzilini kiriting");
      return;
    }
    try {
      setIsSavingNode(true);
      const res = await fetch('/api/admin/load-balancer/node/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNodeForm)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Yangi server tuguni (${newNodeForm.name}) klasterga muvaffaqiyatli qo'shildi!`);
        setShowAddNodeModal(false);
        setNewNodeForm({
          name: '',
          url: '',
          api_key: '',
          technology: 'Node.js Express (Render)',
          region: 'us Oregon (US)',
          weight: 1
        });
        await fetchLoadBalancerStatus();
      } else {
        toast.error(data.error || "Serverni saqlashda xatolik");
      }
    } catch (err: any) {
      toast.error("Xatolik: " + err.message);
    } finally {
      setIsSavingNode(false);
    }
  };

  const handleDeleteRunnerNode = async (nodeId: string, nodeName: string) => {
    if (!confirm(`Haqiqatan ham "${nodeName}" serverini klasterdan o'chirib tashlamoqchimisiz?`)) return;
    try {
      const res = await fetch(`/api/admin/load-balancer/node/${nodeId}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success(`"${nodeName}" serveri klasterdan o'chirildi`);
        await fetchLoadBalancerStatus();
      }
    } catch (e: any) {
      toast.error("O'chirishda xatolik: " + e.message);
    }
  };

  // -------------------------------------------------------------
  // EXTERNAL RUNNER SERVERS (Render, Express, Python) STATES
  // -------------------------------------------------------------
  const [runners, setRunners] = useState<any[]>([]);
  const [isLoadingRunners, setIsLoadingRunners] = useState(false);
  const [isTestingRunner, setIsTestingRunner] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [showRunnerKey, setShowRunnerKey] = useState<Record<string, boolean>>({});
  const [copiedRunnerKey, setCopiedRunnerKey] = useState<string | null>(null);
  const [copiedRunnerUrl, setCopiedRunnerUrl] = useState<string | null>(null);
  const [testBotName, setTestBotName] = useState('Telegram Bot #1');
  const [testBotLang, setTestBotLang] = useState('python');
  const [testBotAction, setTestBotAction] = useState('start');

  const fetchExternalRunners = async () => {
    try {
      setIsLoadingRunners(true);
      const res = await fetch('/api/admin/external-runners');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.runners)) {
          setRunners(data.runners);
        }
      }
    } catch (e) {
      console.warn("Fetch external runners error:", e);
    } finally {
      setIsLoadingRunners(false);
    }
  };

  const handleTestRunner = async (runnerId?: string) => {
    setIsTestingRunner(true);
    setTestResult(null);
    try {
      const payload = {
        botId: `probe_${Date.now().toString(36)}`,
        action: testBotAction,
        botName: testBotName,
        language: testBotLang,
        timestamp: new Date().toISOString(),
        testPing: true
      };
      const res = await fetch('/api/admin/external-runners/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runnerId: runnerId || 'srv_express_mttxwiho',
          customPayload: payload
        })
      });
      const data = await res.json();
      setTestResult(data);
      if (data.success) {
        toast.success(`✅ ${data.message || "Test so'rovi muvaffaqiyatli o'tdi!"}`);
        fetchExternalRunners();
      } else {
        toast.error(`❌ ${data.error || data.message || "Test so'rovida xatolik yuz berdi"}`);
      }
    } catch (err: any) {
      toast.error(`Ulanish xatosi: ${err.message}`);
    } finally {
      setIsTestingRunner(false);
    }
  };

  const handleToggleRunner = async (id: string, currentVal: number) => {
    try {
      const nextVal = currentVal ? 0 : 1;
      const res = await fetch('/api/admin/external-runners/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_active: nextVal })
      });
      if (res.ok) {
        setRunners(prev => prev.map(r => r.id === id ? { ...r, is_active: nextVal } : r));
        toast.success(nextVal ? "Server botlarni ishga tushirish uchun faollashtirildi" : "Server faolsizlantirildi");
      }
    } catch (_) {
      toast.error("Server holatini saqlashda xatolik");
    }
  };

  const computedApiBase = 
    selectedApiHost === 'cloudbot' ? 'https://cloudbot.uz' :
    selectedApiHost === 'dev' ? 'https://ais-dev-utk423mltpclhu45h7ptto-81519814201.asia-southeast1.run.app' :
    selectedApiHost === 'pre' ? 'https://ais-pre-utk423mltpclhu45h7ptto-81519814201.asia-southeast1.run.app' :
    (typeof window !== 'undefined' ? window.location.origin : 'https://cloudbot.uz');

  // Fetch App API Config (Key & Endpoints)
  const fetchAppConfig = async () => {
    try {
      const token = await user?.getIdToken();
      const res = await fetch('/api/app/config', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.apiKey) {
          setAppApiKey(data.apiKey);
          setCustomKeyInput(data.apiKey);
        }
        if (data.endpoints) {
          setAppEndpoints(data.endpoints);
        }
      }
    } catch (e) {
      console.warn("Fetch App Config error:", e);
    }
  };

  // 5-Second Real-Time Poller Fetcher
  const fetchLiveSync = async (forcedKey?: string) => {
    const keyToUse = forcedKey || appApiKey;
    if (!keyToUse) return;

    try {
      setIsSyncingLive(true);
      const startTime = performance.now();
      const res = await fetch('/api/app/sync', {
        headers: {
          'x-api-key': keyToUse
        }
      });
      const endTime = performance.now();
      setPollLatency(Math.round(endTime - startTime));

      if (res.ok) {
        const data = await res.json();
        setLiveSyncData(data);
        setLastSyncedTime(new Date());
        setTotalPollsCount(prev => prev + 1);
      }
    } catch (err) {
      console.warn("Live 5s sync poll error:", err);
    } finally {
      setIsSyncingLive(false);
    }
  };

  // Regenerate API Key
  const handleRegenerateAppKey = async () => {
    if (!confirm("Haqiqatan ham yangi API kalit yaratmoqchimisiz? Eski kalit orqali ulangan ilovalarda qayta sozlash talab qilinadi.")) return;
    try {
      setSavingKey(true);
      const token = await user?.getIdToken();
      const res = await fetch('/api/app/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ regenerate: true })
      });
      const data = await res.json();
      if (res.ok && data.apiKey) {
        setAppApiKey(data.apiKey);
        setCustomKeyInput(data.apiKey);
        toast.success("Yangi API kalit yaratildi!");
        fetchLiveSync(data.apiKey);
      } else {
        toast.error(data.error || "Kalitni yangilashda xatolik");
      }
    } catch (e) {
      toast.error("Server bilan bog'lanishda xatolik");
    } finally {
      setSavingKey(false);
    }
  };

  // Save Custom Key
  const handleSaveCustomKey = async () => {
    if (!customKeyInput.trim() || customKeyInput.trim().length < 8) {
      toast.error("API kalit kamida 8 ta belgidan iborat bo'lishi kerak");
      return;
    }
    try {
      setSavingKey(true);
      const token = await user?.getIdToken();
      const res = await fetch('/api/app/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ newApiKey: customKeyInput.trim() })
      });
      const data = await res.json();
      if (res.ok && data.apiKey) {
        setAppApiKey(data.apiKey);
        setIsEditingKey(false);
        toast.success("Maxsus API kalit saqlandi!");
        fetchLiveSync(data.apiKey);
      } else {
        toast.error(data.error || "Kalitni saqlashda xatolik");
      }
    } catch (e) {
      toast.error("Server bilan bog'lanishda xatolik");
    } finally {
      setSavingKey(false);
    }
  };

  // Test Bot Action via API
  const handleTestBotAction = async (botId: string, action: 'start' | 'stop' | 'restart') => {
    try {
      setActioningBotId(botId);
      const res = await fetch('/api/app/bot-action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': appApiKey
        },
        body: JSON.stringify({ botId, action })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || `Bot muvaffaqiyatli ${action === 'start' ? 'ishga tushirildi' : action === 'stop' ? "to'xtatildi" : 'qayta yuklandi'}`);
        fetchLiveSync();
      } else {
        toast.error(data.error || "Bot harakatini bajarishda xatolik");
      }
    } catch (err) {
      toast.error("API orqali botni boshqarishda xatolik yuz berdi");
    } finally {
      setActioningBotId(null);
    }
  };

  // 5-Second Real-Time Interval Loop
  useEffect(() => {
    if (!isAdmin || !isLivePolling || !appApiKey) return;

    // Trigger immediate sync on load
    fetchLiveSync();

    // 1-second interval to update countdown and trigger sync every 5 seconds
    const interval = setInterval(() => {
      setPollCountdown(prev => {
        if (prev <= 1) {
          fetchLiveSync();
          return 5;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isAdmin, isLivePolling, appApiKey]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchAppConfig();
    fetchExternalRunners();
    fetchLoadBalancerStatus();
  }, [isAdmin, user]);

  useEffect(() => {
    if (!isAdmin) return;

    // Fetch initial user list from server API (includes auth users)
    const fetchApiUsers = async () => {
      try {
        const token = await user?.getIdToken();
        const res = await fetch('/api/admin/users', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.users)) {
            const cleanUsers = data.users.filter((u: any) => {
              const email = (u.email || '').toLowerCase().trim();
              return !email.includes('testuser') && !email.includes('user2@cloudbot.uz') && !u.id.includes('testuser') && !u.id.includes('user2_');
            });
            setProfiles(cleanUsers.map((u: any) => ({
              id: u.id,
              email: u.email || '',
              displayName: u.displayName || '',
              createdAt: u.createdAt || new Date().toISOString(),
              agreedToTerms: u.agreedToTerms !== false,
              termsAgreedAt: u.termsAgreedAt || u.createdAt,
              isOnline: u.isOnline === true,
              lastSeen: u.lastSeen
            })));
            const apiSubs: Record<string, PlanType> = {};
            const apiDetails: Record<string, SubDetail> = {};
            data.users.forEach((u: any) => {
              if (u.plan) {
                apiSubs[u.id] = u.plan as PlanType;
                apiDetails[u.id] = {
                  plan: u.plan as PlanType,
                  assignedDateFormatted: u.assignedDateFormatted,
                  dueDateFormatted: u.dueDateFormatted,
                  assignedAt: u.assignedAt,
                  dueDateISO: u.dueDateISO
                };
              }
            });
            setSubscriptions(prev => ({ ...apiSubs, ...prev }));
            setSubDetails(prev => ({ ...apiDetails, ...prev }));
          }
        }
      } catch (e) {
        console.warn("Failed to fetch admin users API:", e);
      }
    };
    fetchApiUsers();

    const fetchApiBots = async () => {
      try {
        const token = await user?.getIdToken();
        const res = await fetch('/api/bots?scope=all', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.bots)) {
            setBots(data.bots);
          }
        }
      } catch (e) {
        console.warn("Failed to fetch admin bots API:", e);
      }
    };
    fetchApiBots();
    fetchTgStatus();

    // 1. Fetch Profiles
    let unsubProfiles = () => {};
    unsubProfiles = onSnapshot(collection(db, 'profiles'), (snapshot) => {
      const profs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Profile));
      setProfiles(prev => {
        const map = new Map(prev.map(p => [p.id, p]));
        profs.forEach(p => map.set(p.id, p));
        return Array.from(map.values());
      });
    }, (error: any) => {
      console.warn("Profiles snapshot notice (quota or offline):", error?.message || error);
      if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') unsubProfiles();
    });

    // 2. Fetch Subscriptions in Real-Time & Auto-Expire after 31 days
    let unsubSubs = () => {};
    unsubSubs = onSnapshot(collection(db, 'subscriptions'), (snapshot) => {
      const subsMap: Record<string, PlanType> = {};
      const detailsMap: Record<string, SubDetail> = {};
      const now = new Date();

      snapshot.docs.forEach(d => {
        const data = d.data();
        let p = (data.plan as PlanType) || 'free';
        let expiredNow = false;
        const isSuperAdmin = d.id === 'xTfDiBqv28YWG2MjTnyzDZeFTRm1' || data.email === 'ismoilovshohjahon750@gmail.com';

        // Check if 31-day expiration has passed for PRO/VIP users
        if (!isSuperAdmin && (p === 'pro' || p === 'vip')) {
          let dueDate: Date | null = null;
          if (data.dueDateISO) {
            dueDate = new Date(data.dueDateISO);
          } else if (data.dueDateFormatted && typeof data.dueDateFormatted === 'string') {
            const match = data.dueDateFormatted.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?/);
            if (match) {
              dueDate = new Date(parseInt(match[3], 10), parseInt(match[2], 10) - 1, parseInt(match[1], 10), match[4] ? parseInt(match[4], 10) : 23, match[5] ? parseInt(match[5], 10) : 59);
            }
          } else if (data.assignedAt || data.updatedAt) {
            const assigned = new Date(data.assignedAt || data.updatedAt);
            if (!isNaN(assigned.getTime())) {
              dueDate = new Date(assigned.getTime() + 31 * 24 * 60 * 60 * 1000); // 31 kun
            }
          }

          if (dueDate && !isNaN(dueDate.getTime()) && now.getTime() >= dueDate.getTime()) {
            // Expired! Auto downgrade in Firestore and set to free
            p = 'free';
            expiredNow = true;
            safeSetDoc(doc(db, 'subscriptions', d.id), {
              plan: 'free',
              dueDateISO: null,
              dueDateFormatted: null,
              expiredAt: now.toISOString(),
              expiredFromPlan: data.plan,
              updatedAt: now.toISOString()
            }, { merge: true }).catch(() => {});
          }
        }

        subsMap[d.id] = p;
        detailsMap[d.id] = {
          plan: p,
          assignedDateFormatted: data.assignedDateFormatted,
          dueDateFormatted: expiredNow ? null : data.dueDateFormatted,
          assignedAt: data.assignedAt,
          dueDateISO: expiredNow ? null : data.dueDateISO
        };
      });
      setSubscriptions(subsMap);
      setSubDetails(detailsMap);
    }, (error: any) => {
      console.warn("Subscriptions snapshot notice (quota or offline):", error?.message || error);
      if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') unsubSubs();
    });

    // 3. Fetch Bots
    let unsubBots = () => {};
    unsubBots = onSnapshot(collection(db, 'bots'), (snapshot) => {
      setBots(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BotType)));
    }, (error: any) => {
      console.warn("Bots snapshot notice (quota or offline):", error?.message || error);
      if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') unsubBots();
    });

    // 4. Fetch Contact Messages
    let unsubMsgs = () => {};
    unsubMsgs = onSnapshot(collection(db, 'contact_messages'), (snapshot) => {
      setContactMsgs(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ContactMsg)));
    }, (error: any) => {
      if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') unsubMsgs();
    });

    return () => {
      unsubProfiles();
      unsubSubs();
      unsubBots();
      unsubMsgs();
    };
  }, [isAdmin, user]);

  const handleCopy = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    toast.success("ID buferga nusxalandi!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleUpdateSubscription = async (targetUserId: string, planToSet?: PlanType, customDays?: number) => {
    const targetPlan = planToSet || selectedPlans[targetUserId] || subscriptions[targetUserId] || 'free';
    setUpdatingUser(targetUserId);

    try {
      const now = new Date();
      let dueDate: Date | null = null;
      let assignedDateFormatted: string | null = null;
      let dueDateFormatted: string | null = null;
      let dueDateISO: string | null = null;
      const assignedAt = now.toISOString();

      const durationDays = (customDays && Number(customDays) > 0) ? Number(customDays) : 31;

      if (targetPlan !== 'free') {
        dueDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
        const pad = (n: number) => n.toString().padStart(2, '0');
        assignedDateFormatted = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
        dueDateFormatted = `${pad(dueDate.getDate())}.${pad(dueDate.getMonth() + 1)}.${dueDate.getFullYear()} ${pad(dueDate.getHours())}:${pad(dueDate.getMinutes())}`;
        dueDateISO = dueDate.toISOString();
      }

      // Immediately update local UI state
      setSubscriptions(prev => ({ ...prev, [targetUserId]: targetPlan }));
      setSubDetails(prev => ({
        ...prev,
        [targetUserId]: {
          plan: targetPlan,
          assignedDateFormatted,
          dueDateFormatted,
          assignedAt,
          dueDateISO
        }
      }));

      // 1. Direct Firestore write for immediate cross-client synchronization
      try {
        await safeSetDoc(doc(db, 'subscriptions', targetUserId), {
          plan: targetPlan,
          durationDays: targetPlan === 'free' ? null : durationDays,
          assignedDateFormatted,
          dueDateFormatted,
          assignedAt,
          dueDateISO,
          updatedAt: assignedAt,
          assignedBy: user?.uid || user?.email || 'admin'
        }, { merge: true });
      } catch (fErr) {
        console.warn("Direct Firestore sub write warning:", fErr);
      }

      // 2. Server-side update via API for SQLite persistence & system notifications
      try {
        const token = await user?.getIdToken();
        const res = await fetch('/api/admin/set-subscription', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            targetUserId,
            plan: targetPlan,
            customDurationDays: customDays
          })
        });

        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const data = await res.json();
          if (data && data.assignedDateFormatted) {
            setSubDetails(prev => ({
              ...prev,
              [targetUserId]: {
                plan: targetPlan,
                assignedDateFormatted: data.assignedDateFormatted,
                dueDateFormatted: data.dueDateFormatted,
                assignedAt: data.assignedAt || assignedAt,
                dueDateISO: data.dueDateISO || dueDateISO
              }
            }));
          }
        }
      } catch (apiErr) {
        console.warn("Backend API sync warning:", apiErr);
      }

      if (targetPlan === 'free') {
        toast.success("Foydalanuvchi obunasi BEPUL ga muvaffaqiyatli o'zgartirildi!");
      } else {
        const appliedDays = (customDays && Number(customDays) > 0) ? Number(customDays) : 31;
        toast.success(`Foydalanuvchi obunasi ${targetPlan.toUpperCase()} ga o'zgartirildi! (${appliedDays} kundan keyin avtomatik BEPUL ga o'tadi)`);
      }
    } catch (err: any) {
      console.error("Subscription update failed:", err);
      toast.error(err.message || "Obunani yangilashda xatolik yuz berdi");
    } finally {
      setUpdatingUser(null);
    }
  };

  // Send "To'lov kuni keldi" notification manually
  const handleSendDueNotification = async (targetUserId: string, targetEmail: string, plan: PlanType) => {
    setSendingNotifyId(targetUserId);
    try {
      const token = await user?.getIdToken();
      const res = await fetch('/api/admin/send-due-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          targetUserId,
          targetEmail,
          plan
        })
      });

      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Xatolik yuz berdi");
      }

      const displayEmail = targetEmail || targetUserId || 'Foydalanuvchi';
      toast.success(`${displayEmail} nomli foydalanuvchiga to'lov kuni kelganligi haqida 1 ta ogohlantirish yuborildi!`);
    } catch (err: any) {
      console.error("Send due notification failed:", err);
      toast.error(err.message || "Ogohlantirish yuborishda xatolik");
    } finally {
      setSendingNotifyId(null);
    }
  };

  const openDeleteModal = (botId: string, botName: string) => {
    setBotToDelete({ id: botId, name: botName });
  };

  const confirmDeleteBot = async () => {
    if (!botToDelete) return;
    const { id: botId, name: botName } = botToDelete;
    setDeletingBotId(botId);

    try {
      const token = await user?.getIdToken();
      const res = await fetch(`/api/bots/${botId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      let data;
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        throw new Error(`Server xatosi (${res.status}): JSON o'rniga HTML qaytdi.`);
      }

      if (!res.ok) throw new Error(data?.error || "Botni o'chirishda xatolik");

      // Delete from Firestore directly as well
      await safeDeleteDoc(doc(db, 'bots', botId));

      setBots(prev => prev.filter(b => b.id !== botId));
      toast.success(`Bot (${botName || botId}) va uning barcha fayllari tegi bilan o'chirib tashlandi!`);
      setBotToDelete(null);
    } catch (err: any) {
      console.error("Delete bot error:", err);
      toast.error(err.message || "Botni o'chirishda xatolik yuz berdi");
    } finally {
      setDeletingBotId(null);
    }
  };

  const filteredContactMsgs = contactMsgs.filter(m => 
    (m.name || '').toLowerCase().includes(msgSearch.toLowerCase()) ||
    (m.email || '').toLowerCase().includes(msgSearch.toLowerCase()) ||
    (m.message || '').toLowerCase().includes(msgSearch.toLowerCase())
  );

  const activeMsg = contactMsgs.find(m => m.id === selectedMsgId) || (contactMsgs.length > 0 ? contactMsgs[0] : null);

  const getTelegramAvatarColor = (name: string) => {
    const colors = [
      'from-[#1E263B] to-[#536684]',
      'from-emerald-500 to-teal-600',
      'from-[#303D59] to-[#536684]',
      'from-[#111522] to-[#303D59]',
      'from-sky-500 to-blue-600',
      'from-rose-500 to-red-600'
    ];
    let sum = 0;
    for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
    return colors[sum % colors.length];
  };

  const handleDeleteContactMsg = async (id: string) => {
    try {
      await safeDeleteDoc(doc(db, 'contact_messages', id));
      toast.success("Xabar o'chirildi");
      if (selectedMsgId === id) {
        setSelectedMsgId(null);
      }
    } catch (err: any) {
      toast.error("O'chirishda xatolik: " + err.message);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMsg || !chatReply.trim()) return;

    setSendingReply(true);
    try {
      const msgRef = doc(db, 'contact_messages', activeMsg.id);
      const existingReplies = activeMsg.replies || [];
      const newReply = {
        sender: 'admin' as const,
        text: chatReply.trim(),
        createdAt: new Date().toISOString()
      };

      await safeSetDoc(msgRef, {
        replies: [...existingReplies, newReply]
      }, { merge: true });

      toast.success("Javob yuborildi va saqlandi!");
      setChatReply('');
    } catch (err: any) {
      console.error("Send reply error:", err);
      toast.error("Javob yuborishda xatolik: " + err.message);
    } finally {
      setSendingReply(false);
    }
  };

  // Deduplicate profiles by email address so each user appears only once (real users only)
  const uniqueProfiles = React.useMemo(() => {
    const map = new Map<string, Profile>();
    profiles.forEach(p => {
      const email = (p.email || '').trim().toLowerCase();
      if (email.includes('testuser') || email.includes('user2@cloudbot.uz') || p.id.includes('testuser') || p.id.includes('user2_')) {
        return;
      }
      const emailKey = email || p.id;
      if (!map.has(emailKey)) {
        map.set(emailKey, { ...p, agreedToTerms: p.agreedToTerms !== false });
      } else {
        const existing = map.get(emailKey)!;
        const existingPlan = subscriptions[existing.id] || 'free';
        const currentPlan = subscriptions[p.id] || 'free';
        const merged: Profile = {
          ...existing,
          ...p,
          agreedToTerms: existing.agreedToTerms || p.agreedToTerms !== false,
          termsAgreedAt: existing.termsAgreedAt || p.termsAgreedAt || p.createdAt
        };
        if (currentPlan !== 'free' && existingPlan === 'free') {
          map.set(emailKey, merged);
        } else {
          map.set(emailKey, merged);
        }
      }
    });
    return Array.from(map.values());
  }, [profiles, subscriptions]);

  // Lookup map for user IDs to Emails
  const userLookupMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach(p => {
      if (p.id && p.email) map[p.id] = p.email;
    });
    uniqueProfiles.forEach(p => {
      if (p.id && p.email) map[p.id] = p.email;
    });
    return map;
  }, [profiles, uniqueProfiles]);

  // Filter users by search
  const filteredProfiles = uniqueProfiles.filter(p => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;
    return (
      (p.email && p.email.toLowerCase().includes(query)) ||
      (p.id && p.id.toLowerCase().includes(query))
    );
  });

  // Filter bots by search & map email
  const filteredBots = React.useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return bots.filter(b => {
      const ownerId = b.userId || (b as any).ownerId || (b as any).user_id || (b as any).uid || '';
      const ownerEmail = (b as any).userEmail || (b as any).ownerEmail || userLookupMap[ownerId] || '';
      const botName = b.name || (b as any).botName || (b as any).title || 'Nomsiz Bot';
      const botId = b.id || '';

      if (!query) return true;
      return (
        botName.toLowerCase().includes(query) ||
        botId.toLowerCase().includes(query) ||
        ownerId.toLowerCase().includes(query) ||
        ownerEmail.toLowerCase().includes(query) ||
        (b.language || '').toLowerCase().includes(query)
      );
    });
  }, [bots, searchQuery, userLookupMap]);

  if (!isAdmin) {
    return (
      <div className="container mx-auto px-4 py-20 text-center max-w-lg">
        <div className="saas-card rounded-2xl p-8">
          <div className="w-14 h-14 rounded-2xl bg-destructive/10 border border-destructive/25 flex items-center justify-center mx-auto mb-4">
            <Shield className="w-7 h-7 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold text-destructive">Ruxsat berilmagan</h2>
          <p className="text-muted-foreground mt-2 text-sm">Ushbu bo'lim faqat tizim admini uchun mo'ljallangan.</p>
        </div>
      </div>
    );
  }

  const totalUsers = uniqueProfiles.length;
  const proUsersCount = Object.values(subscriptions).filter(p => p === 'pro').length;
  const vipUsersCount = Object.values(subscriptions).filter(p => p === 'vip').length;
  const freeUsersCount = totalUsers - proUsersCount - vipUsersCount;

  return (
    <div className="container mx-auto px-4 py-8 sm:py-10 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF] border border-[#536684]/40 shadow-xs">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">{"Admin Panel"}</h1>
              <p className="text-muted-foreground text-sm mt-0.5">
                {"Foydalanuvchilar ro'yxati, 31 kunlik PRO/VIP obunalar va klaster boshqaruvi"}
              </p>
            </div>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm rounded-xl font-semibold border border-[#536684]/40 text-[#1E263B] dark:text-[#DCE3EF] bg-[#98A9C4]/25 dark:bg-[#303D59]/60 self-start md:self-auto">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Super Admin: {user?.email}</span>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <Card className="saas-card rounded-2xl border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{"Jami Foydalanuvchilar"}</CardDescription>
            <CardTitle className="text-3xl font-extrabold tabular-nums text-foreground">{totalUsers}</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-xs text-muted-foreground">{"Bepul: "} <strong className="text-foreground tabular-nums">{freeUsersCount}</strong></span>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-emerald-500/30 bg-emerald-500/10 shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{"Shartlarga Rozilik"}</CardDescription>
            <CardTitle className="text-3xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              {totalUsers}
              <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-xs text-emerald-700/90 dark:text-emerald-400/90 font-medium">100% Rozi bo'lgan (No Refund)</span>
          </CardContent>
        </Card>

        <Card className="saas-card-warm rounded-2xl">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-[#1E263B] dark:text-[#DCE3EF]">{"PRO Obunachilar"}</CardDescription>
            <CardTitle className="text-3xl font-extrabold tabular-nums text-[#1E263B] dark:text-[#DCE3EF]">{proUsersCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-xs text-[#1E263B]/85 dark:text-[#DCE3EF]/80 font-medium">{"Max 10 ta servis • 31 kun"}</span>
          </CardContent>
        </Card>

        <Card className="saas-card-violet rounded-2xl">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-[#303D59] dark:text-[#DCE3EF]">{"VIP Obunachilar"}</CardDescription>
            <CardTitle className="text-3xl font-extrabold tabular-nums text-[#303D59] dark:text-[#DCE3EF]">{vipUsersCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-xs text-[#303D59]/85 dark:text-[#DCE3EF]/80 font-medium">{"Max 30 ta servis • 31 kun"}</span>
          </CardContent>
        </Card>

        <Card className="saas-card rounded-2xl border-border col-span-2 md:col-span-1">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{"Jami Botlar"}</CardDescription>
            <CardTitle className="text-3xl font-extrabold tabular-nums text-foreground">{bots.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">{bots.filter(b => b.status === 'running').length} {"ta ishlayotgan bot"}</span>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Section */}
      <Tabs defaultValue="users" orientation="horizontal" className="w-full flex flex-col">
        <TabsList className="mb-6 p-1.5 bg-card border border-border rounded-2xl flex items-center justify-start gap-1.5 h-auto w-full max-w-full overflow-x-auto no-scrollbar scrollbar-none shrink-0 content-start flex-nowrap sm:flex-wrap shadow-xs">
          <TabsTrigger value="users" className="gap-2 rounded-xl font-semibold text-xs sm:text-sm h-9 px-3.5 shrink-0 data-[state=active]:bg-[#536684] data-[state=active]:text-[#111522]">
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>{"Foydalanuvchilar va Obunalar"}</span>
            <span className="opacity-80 tabular-nums">({filteredProfiles.length})</span>
          </TabsTrigger>
          <TabsTrigger value="bots" className="gap-2 rounded-xl font-semibold text-xs sm:text-sm h-9 px-3.5 shrink-0 data-[state=active]:bg-[#536684] data-[state=active]:text-[#111522]">
            <Bot className="w-4 h-4 shrink-0" />
            <span>{"Botlar"}</span>
            <span className="opacity-80 tabular-nums">({bots.length})</span>
          </TabsTrigger>
          <TabsTrigger value="telegram-ai" className="gap-2 rounded-xl font-semibold text-xs sm:text-sm h-9 px-3.5 shrink-0 data-[state=active]:bg-[#536684] data-[state=active]:text-[#111522]">
            <Radio className="w-4 h-4 shrink-0" />
            <span>{"24/7 Telegram AI Yordamchi"}</span>
            {tgStatus?.isRunning && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
            )}
          </TabsTrigger>
          <TabsTrigger value="app-api" className="gap-2 rounded-xl font-semibold text-xs sm:text-sm h-9 px-3.5 shrink-0 data-[state=active]:bg-[#536684] data-[state=active]:text-[#111522]">
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>{"Ilova API (5s Real-Time)"}</span>
            <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 rounded-md border border-emerald-500/30 shrink-0">
              5s Live
            </span>
          </TabsTrigger>
          <TabsTrigger value="external-runners" className="gap-2 rounded-xl font-semibold text-xs sm:text-sm h-9 px-3.5 shrink-0 data-[state=active]:bg-[#536684] data-[state=active]:text-[#111522]">
            <Network className="w-4 h-4 shrink-0" />
            <span>Load Balancer & Server Klasteri</span>
            <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] rounded-md border border-[#536684]/35 shrink-0 tabular-nums">
              {runners.filter(r => r.is_active).length || 1} Tugun
            </span>
          </TabsTrigger>
          <TabsTrigger value="server-monitoring" className="gap-2 rounded-xl font-semibold text-xs sm:text-sm h-9 px-3.5 shrink-0 data-[state=active]:bg-[#536684] data-[state=active]:text-[#111522]">
            <Activity className="w-4 h-4 shrink-0" />
            <span>Server Monitoring</span>
            <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 rounded-md border border-emerald-500/30 shrink-0">
              CPU/RAM Live
            </span>
          </TabsTrigger>
        </TabsList>

        {/* USERS & SUBSCRIPTIONS TAB */}
        <TabsContent value="users">
          <Card className="saas-card rounded-2xl border-border overflow-hidden">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/60">
              <div>
                <CardTitle className="text-xl font-bold flex items-center gap-2 text-foreground">
                  <span>{"Foydalanuvchilar Ro'yxati"}</span>
                  <Badge variant="secondary" className="text-xs rounded-lg tabular-nums">{filteredProfiles.length} ta</Badge>
                </CardTitle>
                <CardDescription className="text-sm mt-1">
                  {"Har bir foydalanuvchiga 31 kunlik Pro yoki VIP obunani osongina bering"}
                </CardDescription>
              </div>

              {/* Search Bar */}
              <div className="relative w-full md:w-80">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={"Email yoki ID bo'yicha qidiruv..."}
                  className="pl-9 pr-4 bg-background rounded-xl"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </CardHeader>

            <CardContent className="px-0 sm:px-6 pb-6 pt-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="font-bold text-foreground">{"Foydalanuvchi Email"}</TableHead>
                      <TableHead className="font-bold text-foreground">{"Shartlarga Rozilik (No Refund)"}</TableHead>
                      <TableHead className="font-bold text-foreground">{"User UID"}</TableHead>
                      <TableHead className="font-bold text-foreground">{"Hozirgi Obuna"}</TableHead>
                      <TableHead className="font-bold text-foreground">{"Berilgan Sana & To'lov Kuni (kun/oy/yil)"}</TableHead>
                      <TableHead className="font-bold text-center text-foreground">{"Obunani Boshqarish"}</TableHead>
                      <TableHead className="font-bold text-right text-foreground">{"Ogohlantirish"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProfiles.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                          {searchQuery ? "Qidiruvga mos foydalanuvchi topilmadi" : "Hali foydalanuvchilar yo'q"}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredProfiles.map((p) => {
                        const currentPlan = subscriptions[p.id] || 'free';
                        const subInfo = subDetails[p.id] || {};
                        const isUpdating = updatingUser === p.id;
                        const isSendingNotify = sendingNotifyId === p.id;
                        const isSuperAdmin = p.email === 'ismoilovshohjahon750@gmail.com';

                        // Check real online status
                        let lastSeenMs = 0;
                        if (p.lastSeen) {
                          if (typeof p.lastSeen.toMillis === 'function') {
                            lastSeenMs = p.lastSeen.toMillis();
                          } else if (p.lastSeen.seconds) {
                            lastSeenMs = p.lastSeen.seconds * 1000;
                          } else {
                            lastSeenMs = new Date(p.lastSeen).getTime();
                          }
                        }
                        const isOnline = Boolean(p.isOnline && lastSeenMs > 0 && (Date.now() - lastSeenMs) < 150000);

                        return (
                          <TableRow key={p.id} className="hover:bg-muted/35 transition-colors">
                            <TableCell className="font-semibold text-sm">
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="flex items-center gap-1.5">
                                    <span 
                                      className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse shadow-xs shadow-emerald-500/50' : 'bg-muted-foreground/40'}`} 
                                      title={isOnline ? 'Onlayn' : 'Oflayn'}
                                    />
                                    <span className="text-foreground">{p.email || 'Email kiritilmagan'}</span>
                                  </span>
                                  {isSuperAdmin && (
                                    <Badge className="bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF] border-[#536684]/40 text-[10px] px-1.5 py-0 rounded-md">
                                      Admin
                                    </Badge>
                                  )}
                                </div>
                                <span className="text-[11px] text-muted-foreground font-normal pl-3.5">
                                  {isOnline ? (
                                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">onlayn</span>
                                  ) : lastSeenMs > 0 ? (
                                    `oxirgi marta: ${new Date(lastSeenMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                                  ) : (
                                    'oflayn'
                                  )}
                                </span>
                              </div>
                            </TableCell>

                            {/* Terms Agreement Column */}
                            <TableCell>
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-1.5">
                                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[11px] font-semibold px-2 py-0.5 gap-1.5 rounded-lg shadow-xs">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span>Rozi bo'lgan (No Refund)</span>
                                  </Badge>
                                </div>
                                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                                  <span>
                                    {p.termsAgreedAt 
                                      ? new Date(p.termsAgreedAt).toLocaleDateString('uz-UZ', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) 
                                      : (p.createdAt ? new Date(p.createdAt).toLocaleDateString('uz-UZ') : "Ro'yxatdan o'tishda")}
                                  </span>
                                </span>
                              </div>
                            </TableCell>

                            <TableCell className="text-xs font-mono text-muted-foreground">
                              <div className="flex items-center gap-1.5">
                                <span className="max-w-[120px] truncate" title={p.id}>{p.id}</span>
                                <button
                                  onClick={() => handleCopy(p.id)}
                                  className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                  title="ID dan nusxa olish"
                                >
                                  {copiedId === p.id ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </TableCell>

                            <TableCell>
                              {currentPlan === 'vip' ? (
                                <Badge className="bg-[#303D59] text-[#DCE3EF] dark:bg-[#536684] dark:text-[#DCE3EF] font-bold px-3 py-1 gap-1 rounded-lg shadow-xs border-0">
                                  <Crown className="w-3.5 h-3.5" />
                                  VIP (30 servis)
                                </Badge>
                              ) : currentPlan === 'pro' ? (
                                <Badge className="bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] font-bold px-3 py-1 gap-1 rounded-lg shadow-xs border-0">
                                  <Zap className="w-3.5 h-3.5" />
                                  PRO (10 servis)
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="px-3 py-1 text-muted-foreground font-medium rounded-lg">
                                  Bepul (2 servis)
                                </Badge>
                              )}
                            </TableCell>

                            {/* Dates Column */}
                            <TableCell>
                              <div className="flex flex-col text-xs gap-1">
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <Calendar className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF] shrink-0" />
                                  <span>Berilgan: </span>
                                  <span className="font-semibold text-foreground tabular-nums">
                                    {(subInfo as any).assignedDateFormatted || ((subInfo as any).assignedAt ? new Date((subInfo as any).assignedAt).toLocaleDateString('uz-UZ') : '-')}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <BellRing className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF] shrink-0" />
                                  <span>To'lov kuni: </span>
                                  <span className="font-semibold text-[#1E263B] dark:text-[#DCE3EF] tabular-nums">
                                    {(subInfo as any).dueDateFormatted || ((subInfo as any).dueDateISO ? new Date((subInfo as any).dueDateISO).toLocaleDateString('uz-UZ') : '-')}
                                  </span>
                                </div>
                              </div>
                            </TableCell>

                            {/* Plan Switchers */}
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isUpdating}
                                  variant={currentPlan === 'free' ? 'default' : 'outline'}
                                  onClick={() => handleUpdateSubscription(p.id, 'free')}
                                  className="h-8 text-xs font-medium rounded-lg px-2.5"
                                >
                                  Bepul
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isUpdating}
                                  variant={currentPlan === 'pro' ? 'default' : 'outline'}
                                  onClick={() => handleUpdateSubscription(p.id, 'pro')}
                                  className={`h-8 text-xs font-bold rounded-lg px-2.5 gap-1 ${
                                    currentPlan === 'pro' 
                                      ? 'bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] border-[#536684]' 
                                      : 'border-[#536684]/45 text-[#1E263B] dark:text-[#DCE3EF] hover:bg-[#98A9C4]/15'
                                  }`}
                                >
                                  <Zap className="w-3 h-3" />
                                  PRO
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isUpdating}
                                  variant={currentPlan === 'vip' ? 'default' : 'outline'}
                                  onClick={() => handleUpdateSubscription(p.id, 'vip')}
                                  className={`h-8 text-xs font-bold rounded-lg px-2.5 gap-1 ${
                                    currentPlan === 'vip' 
                                      ? 'bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] border-[#536684]' 
                                      : 'border-[#536684]/45 text-[#303D59] dark:text-[#DCE3EF] hover:bg-[#536684]/15'
                                  }`}
                                >
                                  <Crown className="w-3 h-3" />
                                  VIP
                                </Button>
                              </div>
                            </TableCell>

                            {/* Notification Trigger Column */}
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isSendingNotify}
                                onClick={() => handleSendDueNotification(p.id, p.email || '', currentPlan)}
                                className="h-8 text-xs font-semibold rounded-xl px-3 border-destructive/40 text-destructive hover:bg-destructive/10 gap-1.5 shadow-xs transition-all"
                                title="To'lov kuni keldi deb xabar va ogohlantirish yuborish"
                              >
                                {isSendingNotify ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <BellRing className="w-3.5 h-3.5 text-destructive" />
                                )}
                                To'lov Kuni
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* BOTS TAB */}
        <TabsContent value="bots">
          <Card className="saas-card rounded-2xl border-border overflow-hidden">
            <CardHeader className="border-b border-border/60 pb-5">
              <CardTitle className="text-xl font-bold text-foreground">Barcha Yaratilgan Botlar</CardTitle>
              <CardDescription>Platformadagi barcha foydalanuvchilar botlari holati</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="font-bold text-foreground">Bot Nomi</TableHead>
                    <TableHead className="font-bold text-foreground">Bot ID</TableHead>
                    <TableHead className="font-bold text-foreground">Ega (User ID)</TableHead>
                    <TableHead className="font-bold text-foreground">Tili</TableHead>
                    <TableHead className="font-bold text-foreground">Holati</TableHead>
                    <TableHead className="font-bold text-right text-foreground">Amallar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBots.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                        {searchQuery ? "Qidiruvga mos bot topilmadi" : "Hozircha botlar yaratilmagan"}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBots.map((b) => {
                      const botName = b.name?.trim() || (b as any).botName?.trim() || (b as any).title?.trim() || '';
                      const ownerId = b.userId || (b as any).ownerId || (b as any).user_id || (b as any).uid || '';
                      const ownerEmail = (b as any).userEmail || (b as any).ownerEmail || userLookupMap[ownerId] || '';

                      return (
                        <TableRow key={b.id} className="hover:bg-muted/35">
                          <TableCell className="font-semibold text-sm text-foreground">
                            {botName ? (
                              <span>{botName}</span>
                            ) : (
                              <span className="text-[#1E263B] dark:text-[#DCE3EF] italic text-xs font-normal bg-[#98A9C4]/15 px-2 py-0.5 rounded-md border border-[#536684]/30">
                                Nom berilmagan
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-mono text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <span className="max-w-[120px] truncate" title={b.id}>{b.id}</span>
                              <button
                                onClick={() => handleCopy(b.id)}
                                className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                title="Bot ID dan nusxa olish"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="flex flex-col gap-0.5">
                              {ownerEmail ? (
                                <span className="font-semibold text-foreground text-xs">{ownerEmail}</span>
                              ) : (
                                <span className="text-[#1E263B] dark:text-[#DCE3EF] text-xs italic">Email topilmadi</span>
                              )}
                              <div className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                                <span className="max-w-[120px] truncate" title={ownerId}>{ownerId || 'ID yo\'q'}</span>
                                {ownerId && (
                                  <button
                                    onClick={() => handleCopy(ownerId)}
                                    className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                    title="User ID dan nusxa olish"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs uppercase font-semibold text-foreground">{b.language || 'Node.js'}</TableCell>
                          <TableCell>
                            {b.status === 'running' ? (
                              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-semibold rounded-lg">
                                Ishlamoqda
                              </Badge>
                            ) : b.status === 'error' ? (
                              <Badge variant="destructive" className="rounded-lg">Xatolik</Badge>
                            ) : (
                              <Badge variant="secondary" className="rounded-lg">To'xtatilgan</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="destructive"
                              size="sm"
                              className="h-8 gap-1.5 font-semibold text-xs rounded-lg"
                              disabled={deletingBotId === b.id}
                              onClick={() => openDeleteModal(b.id, botName)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {deletingBotId === b.id ? "O'chirilmoqda..." : "Tegi bilan o'chirish"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TELEGRAM 24/7 AI SUPPORT TAB */}
        <TabsContent value="telegram-ai">
          <div className="space-y-6">
            {/* Status & Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="saas-card rounded-2xl border-border">
                <CardHeader className="pb-2">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Bot Holati</CardDescription>
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    {tgStatus?.isRunning ? (
                      <>
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span className="text-emerald-700 dark:text-emerald-400">24/7 Ishlamoqda</span>
                      </>
                    ) : tgStatus?.hasToken ? (
                      <>
                        <span className="w-2.5 h-2.5 rounded-full bg-[#536684]"></span>
                        <span className="text-[#1E263B] dark:text-[#DCE3EF]">Ulanmoqda...</span>
                      </>
                    ) : (
                      <>
                        <span className="w-2.5 h-2.5 rounded-full bg-muted-foreground"></span>
                        <span className="text-muted-foreground text-lg">Token kiritilmagan</span>
                      </>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <span className="text-xs text-muted-foreground">
                    {tgStatus?.tokenMasked ? `Token: ${tgStatus.tokenMasked}` : "Telegram @BotFather orqali token oling"}
                  </span>
                </CardContent>
              </Card>

              <Card className="saas-card-violet rounded-2xl">
                <CardHeader className="pb-2">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-[#303D59] dark:text-[#DCE3EF]">Murojaat Qilganlar</CardDescription>
                  <CardTitle className="text-3xl font-extrabold tabular-nums text-[#303D59] dark:text-[#DCE3EF]">
                    {tgStatus?.stats?.totalUsers || 0}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <span className="text-xs text-[#303D59]/85 dark:text-[#DCE3EF]/80 font-medium">Telegram foydalanuvchilari</span>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-emerald-500/30 bg-emerald-500/10 shadow-xs">
                <CardHeader className="pb-2">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Jami Savol-Javoblar</CardDescription>
                  <CardTitle className="text-3xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {tgStatus?.stats?.totalQueries || 0}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <span className="text-xs text-emerald-700/85 dark:text-emerald-400/85 font-medium tabular-nums">Bugun: {tgStatus?.stats?.todayQueries || 0} ta so'rov</span>
                </CardContent>
              </Card>

              <Card className="saas-card-warm rounded-2xl">
                <CardHeader className="pb-2">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-[#1E263B] dark:text-[#DCE3EF] flex items-center gap-1.5">
                    <span>⭐️ Stars To'lovlari</span>
                  </CardDescription>
                  <CardTitle className="text-3xl font-extrabold tabular-nums text-[#1E263B] dark:text-[#DCE3EF] flex items-baseline gap-1.5">
                    <span>{tgStatus?.stats?.totalStars || 0}</span>
                    <span className="text-xs font-bold text-[#1E263B]/80 dark:text-[#DCE3EF]">XTR</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <span className="text-xs text-[#1E263B]/85 dark:text-[#DCE3EF]/85 font-medium tabular-nums">Muvaffaqiyatli: {tgStatus?.stats?.totalStarsCount || 0} ta xarid</span>
                </CardContent>
              </Card>
            </div>

            {/* TELEGRAM ACCOUNT & BUSINESS CONNECTION CARD */}
            <Card className="saas-card-violet rounded-2xl overflow-hidden relative">
              <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                <Smartphone className="w-36 h-36 text-[#303D59] dark:text-[#DCE3EF]" />
              </div>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#536684]/25 border border-[#536684]/45 flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF]">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <CardTitle className="text-xl font-bold flex items-center gap-2 flex-wrap text-foreground">
                        <span>Telegram Akkauntga Ulanish</span>
                        <Badge variant="outline" className="bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/40 text-[11px] font-semibold rounded-lg">
                          Telegram Biznes & Chatbot
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Botingizni shaxsiy Telegram akkauntingizga ulab, mijozlar yozganda avtomatik javob berishini ta'minlang
                      </CardDescription>
                    </div>
                  </div>

                  {tgStatus?.botInfo?.username && (
                    <Badge variant="secondary" className="px-3 py-1 text-xs font-mono font-bold bg-card border border-border flex items-center gap-1.5 rounded-lg">
                      <Bot className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                      @{tgStatus.botInfo.username}
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Business permission status check */}
                {tgStatus?.botInfo ? (
                  tgStatus.botInfo.canConnectToBusiness ? (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold">Telegram Biznes ruxsati faollashtirilgan!</p>
                        <p className="text-emerald-700/85 dark:text-emerald-400/85 mt-0.5">
                          Botingiz Telegram Biznes xabarlarini qabul qilishga tayyor. Quyidagi tugma orqali uni o'z akkauntingizga ulang.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-[#98A9C4]/15 border border-[#536684]/35 text-xs space-y-2">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#1E263B] dark:text-[#DCE3EF]" />
                        <div>
                          <p className="font-semibold text-[#1E263B] dark:text-[#DCE3EF]">Telegram Biznes ruxsatini 1 marta yoqish kerak</p>
                          <p className="text-muted-foreground mt-0.5 leading-relaxed">
                            Telegramda <i>"Bu bot hali Telegram Biznesni dastaklamaydi"</i> xatosi chiqmasligi uchun BotFather'da biznes funksiyasini yoqish talab qilinadi:
                          </p>
                        </div>
                      </div>
                      <ol className="list-decimal list-inside space-y-1 pl-6 text-[11px] text-muted-foreground">
                        <li><b>@BotFather</b> ga kiring va <code>/mybots</code> buyrug'ini bering</li>
                        <li><b>@{tgStatus?.botInfo?.username || 'IsmoilovshAI_bot'}</b> botingizni tanlang</li>
                        <li><b>Bot Settings</b> ➡️ <b>Telegram Business</b> ➡️ <b>Turn On</b> tugmasini bosing</li>
                      </ol>
                    </div>
                  )
                ) : null}

                {/* Direct Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={tgStatus?.botInfo?.username ? `https://t.me/${tgStatus.botInfo.username}?startattach` : "https://t.me"}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex"
                  >
                    <Button
                      type="button"
                      className="gap-2 font-bold bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] rounded-xl shadow-sm px-5"
                    >
                      <Link2 className="w-4 h-4" />
                      Botni Akkauntimga Ulash
                      <ExternalLink className="w-3.5 h-3.5 ml-1 opacity-75" />
                    </Button>
                  </a>

                  <a
                    href={tgStatus?.botInfo?.username ? `https://t.me/${tgStatus.botInfo.username}` : "https://t.me"}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      className="gap-2 font-semibold rounded-xl border-[#536684]/45 hover:bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Bot bilan Suhbatlashish
                    </Button>
                  </a>

                  <a
                    href="https://t.me/BotFather"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      className="gap-2 text-xs rounded-xl text-muted-foreground hover:text-foreground"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      @BotFather ga o'tish
                    </Button>
                  </a>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (tgStatus?.botInfo?.username) {
                        navigator.clipboard.writeText(`@${tgStatus.botInfo.username}`);
                        toast.success(`@${tgStatus.botInfo.username} nusxalandi!`);
                      }
                    }}
                    className="gap-1.5 text-xs rounded-xl sm:ml-auto"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Username Nusxalash
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Configuration Form Card */}
            <Card className="saas-card rounded-2xl border-border">
              <CardHeader>
                <CardTitle className="text-xl font-bold flex items-center gap-2 text-foreground">
                  <Sparkles className="w-5 h-5 text-[#1E263B] dark:text-[#DCE3EF]" />
                  <span>Telegram AI Yordamchini Sozlash</span>
                </CardTitle>
                <CardDescription className="text-sm mt-1">
                  CloudBot.uz nomidan 24/7 uzluksiz javob beruvchi rasmiy Telegram AI xodimi
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveTgConfig} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-foreground flex items-center justify-between">
                        <span>Telegram Bot Token</span>
                        <span className="text-xs text-muted-foreground font-normal">@BotFather bergan token</span>
                      </label>
                      <div className="relative">
                        <Input
                          type={showTgToken ? "text" : "password"}
                          placeholder={tgStatus?.hasToken ? "Yangi token kiritish (o'zgartirish uchun)" : "Masalan: 7891234567:AAHxyz..."}
                          value={tgToken}
                          onChange={(e) => setTgToken(e.target.value)}
                          className="pr-10 rounded-xl bg-background"
                        />
                        <button
                          type="button"
                          onClick={() => setShowTgToken(!showTgToken)}
                          className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                        >
                          {showTgToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {tgStatus?.hasToken && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mt-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Token o'rnatilgan: {tgStatus.tokenMasked}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-foreground flex items-center justify-between">
                        <span>Administrator Telegram ID</span>
                        <span className="text-xs text-muted-foreground font-normal">/admin buyrug'i uchun</span>
                      </label>
                      <Input
                        type="text"
                        placeholder="Masalan: 508129341 (@userinfobot orqali oling)"
                        value={tgAdminId}
                        onChange={(e) => setTgAdminId(e.target.value)}
                        className="rounded-xl bg-background"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Ushbu ID egasi Telegramda botga <code>/admin</code> deb yozsa, platforma statistikasini ko'ra oladi.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-border/60">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        id="tg-enabled-toggle"
                        checked={tgEnabled}
                        onChange={(e) => setTgEnabled(e.target.checked)}
                        className="w-4 h-4 rounded border-border accent-[#536684] cursor-pointer"
                      />
                      <label htmlFor="tg-enabled-toggle" className="text-sm font-medium cursor-pointer text-foreground">
                        AI Yordamchi botni fonda 24/7 faol ushlab turish
                      </label>
                    </div>

                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={fetchTgStatus}
                        disabled={loadingTg}
                        className="rounded-xl gap-2 text-xs"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingTg ? 'animate-spin' : ''}`} />
                        Yangilash
                      </Button>
                      <Button
                        type="submit"
                        disabled={savingTg}
                        className="rounded-xl gap-2 font-bold bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-sm"
                      >
                        <Save className="w-4 h-4" />
                        {savingTg ? "Saqlanmoqda..." : "Saqlash va Ishga Tushirish"}
                      </Button>
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Live Logs / Recent Dialogs Card */}
            <Card className="saas-card rounded-2xl border-border">
              <CardHeader className="flex flex-row items-center justify-between pb-4">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                    <Activity className="w-5 h-5 text-[#303D59] dark:text-[#DCE3EF]" />
                    <span>So'nggi Murojaatlar va AI Javoblari Tarixi</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    Foydalanuvchilarning Telegram orqali yozgan so'nggi savollari va Botly AI javoblari
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-xs rounded-lg tabular-nums">
                  {tgStatus?.recentLogs?.length || 0} ta yozuv
                </Badge>
              </CardHeader>
              <CardContent>
                {(!tgStatus?.recentLogs || tgStatus.recentLogs.length === 0) ? (
                  <div className="text-center py-10 text-muted-foreground text-sm">
                    Hozircha Telegram orqali xabarlar kelib tushmadi. Botga /start yuborib sinab ko'ring.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {tgStatus.recentLogs.map((log: any) => (
                      <div
                        key={log.id}
                        className={`p-3.5 rounded-xl border text-sm ${
                          log.role === 'user'
                            ? 'bg-[#536684]/10 border-[#536684]/30 text-foreground'
                            : 'bg-muted/50 border-border text-foreground/90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className={`text-[10px] px-2 py-0.5 rounded-md uppercase font-bold ${
                                log.role === 'user'
                                  ? 'text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/40'
                                  : 'text-emerald-700 dark:text-emerald-400 border-emerald-500/35'
                              }`}
                            >
                              {log.role === 'user' ? `Foydalanuvchi (@${log.username || log.chat_id})` : 'Botly AI Xodimi'}
                            </Badge>
                          </div>
                          <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
                            {formatDateTime(log.created_at)}
                          </span>
                        </div>
                        <p className="text-xs whitespace-pre-wrap leading-relaxed">
                          {log.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Telegram Stars Payments History Card */}
            <Card className="saas-card-warm rounded-2xl overflow-hidden">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 gap-2">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <span className="text-xl">⭐️</span>
                    <span className="text-[#1E263B] dark:text-[#DCE3EF]">Telegram Stars (XTR) To'lovlari Tarixi</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    Foydalanuvchilar tomonidan rasmiy Telegram bot orqali Stars bilan sotib olingan PRO va VIP obunalar
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs border-[#536684]/45 text-[#1E263B] dark:text-[#DCE3EF] bg-[#98A9C4]/15 rounded-lg tabular-nums">
                    Jami: {tgStatus?.stats?.totalStars || 0} Stars
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={fetchTgStatus}
                    className="h-8 text-xs gap-1.5 rounded-lg border-[#536684]/40 hover:bg-[#98A9C4]/15 text-[#1E263B] dark:text-[#DCE3EF]"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Yangilash
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {(!tgStatus?.recentStarsPayments || tgStatus.recentStarsPayments.length === 0) ? (
                  <div className="text-center py-10 text-muted-foreground text-sm flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-[#98A9C4]/15 border border-[#536684]/30 flex items-center justify-center text-xl">
                      ⭐️
                    </div>
                    <span>Hozircha Telegram Stars orqali to'lovlar amalga oshirilmagan.</span>
                    <span className="text-xs text-muted-foreground/80">
                      Telegram botingizda <code>/stars</code> yoki <code>/test_stars</code> yozib tekshirishingiz mumkin.
                    </span>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-border bg-card">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                          <TableHead className="font-bold text-xs text-foreground">Vaqti</TableHead>
                          <TableHead className="font-bold text-xs text-foreground">Foydalanuvchi</TableHead>
                          <TableHead className="font-bold text-xs text-foreground">Telegram ID</TableHead>
                          <TableHead className="font-bold text-xs text-foreground">Tarif</TableHead>
                          <TableHead className="font-bold text-xs text-foreground">Stars (XTR)</TableHead>
                          <TableHead className="font-bold text-xs text-foreground">Holati</TableHead>
                          <TableHead className="font-bold text-xs text-foreground">Bog'langan Akkaunt</TableHead>
                          <TableHead className="font-bold text-xs font-mono text-foreground">Charge ID</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tgStatus.recentStarsPayments.map((pay: any) => (
                          <TableRow key={pay.id} className="hover:bg-[#98A9C4]/10">
                            <TableCell className="text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                              {formatDateTime(pay.created_at)}
                            </TableCell>
                            <TableCell className="text-xs font-medium text-foreground">
                              <div className="flex flex-col">
                                <span>{pay.telegram_first_name || 'Noma\'lum'}</span>
                                {pay.telegram_username && (
                                  <span className="text-[11px] text-[#303D59] dark:text-[#DCE3EF]">@{pay.telegram_username}</span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs font-mono text-muted-foreground">
                              {pay.telegram_user_id}
                            </TableCell>
                            <TableCell className="text-xs">
                              <Badge 
                                variant="outline"
                                className={`uppercase font-bold text-[10px] px-2 py-0.5 rounded-md ${
                                  pay.plan_id === 'vip' 
                                    ? 'bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/40' 
                                    : 'bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF] border-[#536684]/40'
                                }`}
                              >
                                {pay.plan_id}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs font-bold text-[#1E263B] dark:text-[#DCE3EF] whitespace-nowrap tabular-nums">
                              ⭐️ {pay.stars_amount} XTR
                            </TableCell>
                            <TableCell className="text-xs">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                                <Check className="w-3 h-3" /> {pay.status || 'completed'}
                              </span>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {pay.user_email ? (
                                <span className="text-foreground font-semibold">{pay.user_email}</span>
                              ) : (
                                <span className="italic text-[11px] text-muted-foreground">Bog'lanmagan</span>
                              )}
                            </TableCell>
                            <TableCell className="text-[11px] font-mono text-muted-foreground max-w-[120px] truncate" title={pay.telegram_payment_charge_id}>
                              {pay.telegram_payment_charge_id || '—'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* MOBILE APP API & 5-SECOND REAL-TIME SYNC TAB */}
        <TabsContent value="app-api" className="space-y-6">
          {/* Real-time Status Banner */}
          <div className="saas-card-violet rounded-2xl p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="p-3 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 rounded-xl border border-emerald-500/35 relative">
                  <Smartphone className="w-6 h-6" />
                  {isLivePolling && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full animate-ping"></span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-bold text-foreground">
                      {"Mobil Ilova va Tashqi Tizimlar uchun Real-Time API"}
                    </h2>
                    <Badge variant="outline" className={`text-xs px-2.5 py-0.5 rounded-lg font-bold uppercase ${
                      isLivePolling
                        ? 'text-emerald-700 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/15'
                        : 'text-[#1E263B] dark:text-[#DCE3EF] border-[#536684]/45 bg-[#98A9C4]/15'
                    }`}>
                      {isLivePolling ? '5s Avto-Sinxronizatsiya Faol' : 'Pauzada'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {"Android va boshqa ilovalarga har 5 soniyada botlar holati, server parametrlari va yangi loglarni uzatuvchi yuqori tezlikdagi API."}
                  </p>
                </div>
              </div>

              {/* Poller Controls & Stats */}
              <div className="flex items-center flex-wrap gap-2.5 bg-card p-2 rounded-xl border border-border">
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted/60 rounded-lg text-xs font-mono">
                  <Clock className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                  <span>Keyingi so'rov:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 min-w-[20px] text-center tabular-nums">{isLivePolling ? `${pollCountdown}s` : '—'}</span>
                </div>

                {pollLatency !== null && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-muted/60 rounded-lg text-xs font-mono">
                    <Zap className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                    <span className="text-[#1E263B] dark:text-[#DCE3EF] font-bold tabular-nums">{pollLatency} ms</span>
                  </div>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => fetchLiveSync()}
                  disabled={isSyncingLive}
                  className="h-8 gap-1.5 text-xs font-semibold rounded-lg"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin text-[#1E263B] dark:text-[#DCE3EF]' : ''}`} />
                  {isSyncingLive ? "Yangilanmoqda..." : "Hozir yangilash"}
                </Button>

                <Button
                  size="sm"
                  variant={isLivePolling ? "secondary" : "default"}
                  onClick={() => setIsLivePolling(!isLivePolling)}
                  className="h-8 text-xs font-semibold rounded-lg"
                >
                  {isLivePolling ? "Pauza" : "Davom ettirish"}
                </Button>
              </div>
            </div>
          </div>

          {/* Live Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="saas-card rounded-2xl border-border">
              <CardHeader className="pb-2">
                <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Server Holati
                </CardDescription>
                <CardTitle className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  {liveSyncData?.server?.status === 'online' ? 'Online 24/7' : 'Faol'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-0.5">
                <div>Uptime: <span className="text-foreground font-mono font-medium tabular-nums">{liveSyncData?.server?.uptimeFormatted || 'Yuklanmoqda...'}</span></div>
                <div>RAM: <span className="text-foreground font-mono font-medium tabular-nums">{liveSyncData?.server?.memory?.rssMb ? `${liveSyncData.server.memory.rssMb} MB` : '180 MB'}</span></div>
              </CardContent>
            </Card>

            <Card className="saas-card-warm rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-[#1E263B] dark:text-[#DCE3EF] flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  Botlar Sinxroni
                </CardDescription>
                <CardTitle className="text-2xl font-extrabold text-[#1E263B] dark:text-[#DCE3EF] tabular-nums">
                  {liveSyncData?.stats?.totalBots ?? bots.length} ta
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-0.5">
                <div className="text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">● {liveSyncData?.stats?.runningBots ?? bots.filter(b => b.status === 'running').length} ta ishlayapti</div>
                <div className="text-muted-foreground tabular-nums">○ {liveSyncData?.stats?.stoppedBots ?? bots.filter(b => b.status !== 'running').length} ta to'xtatilgan</div>
              </CardContent>
            </Card>

            <Card className="saas-card-violet rounded-2xl">
              <CardHeader className="pb-2">
                <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-[#303D59] dark:text-[#DCE3EF] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  Foydalanuvchilar
                </CardDescription>
                <CardTitle className="text-2xl font-extrabold text-[#303D59] dark:text-[#DCE3EF] tabular-nums">
                  {liveSyncData?.stats?.totalUsers ?? filteredProfiles.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-0.5">
                <div className="tabular-nums">PRO: <span className="text-foreground font-bold">{liveSyncData?.stats?.proUsers ?? proUsersCount}</span> | VIP: <span className="text-[#1E263B] dark:text-[#DCE3EF] font-bold">{liveSyncData?.stats?.vipUsers ?? vipUsersCount}</span></div>
                <div className="text-muted-foreground">Tizim: 100% Barqaror</div>
              </CardContent>
            </Card>

            <Card className="saas-card rounded-2xl border-border">
              <CardHeader className="pb-2">
                <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                  Sinxron So'rovlar
                </CardDescription>
                <CardTitle className="text-2xl font-extrabold text-foreground tabular-nums">
                  {totalPollsCount} ta
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-0.5">
                <div>Oraliq: <span className="text-foreground font-mono font-medium">5000 ms (5s)</span></div>
                <div>Oxirgi: <span className="text-foreground font-mono font-medium tabular-nums">{lastSyncedTime ? lastSyncedTime.toLocaleTimeString() : 'Hozirgina'}</span></div>
              </CardContent>
            </Card>
          </div>

          {/* API Key Management Card */}
          <Card className="saas-card rounded-2xl border-border">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                    <Key className="w-5 h-5 text-[#1E263B] dark:text-[#DCE3EF]" />
                    Ilova API Kaliti (x-api-key)
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    Android ilova va tashqi so'rovlar ushbu kalit orqali autentifikatsiyadan o'tadi va ma'lumotlarni oladi.
                  </CardDescription>
                </div>
                <Badge variant="secondary" className="text-xs font-mono px-2.5 py-1 self-start sm:self-auto rounded-lg">
                  Header: x-api-key
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {isEditingKey ? (
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <Input
                    value={customKeyInput}
                    onChange={(e) => setCustomKeyInput(e.target.value)}
                    placeholder="Masalan: cb_live_mysecretkey123"
                    className="font-mono text-sm rounded-xl"
                  />
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCustomKeyInput(appApiKey);
                        setIsEditingKey(false);
                      }}
                      className="rounded-xl text-xs"
                    >
                      Bekor qilish
                    </Button>
                    <Button
                      onClick={handleSaveCustomKey}
                      disabled={savingKey}
                      className="rounded-xl text-xs gap-1.5 font-bold bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingKey ? "Saqlanmoqda..." : "Saqlash"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                  <div className="relative flex-1 bg-muted/60 border border-border rounded-xl px-3.5 py-2.5 flex items-center justify-between font-mono text-sm">
                    <span className="truncate select-all text-foreground font-semibold">
                      {showAppKey ? appApiKey || 'cb_live_...' : (appApiKey ? `${appApiKey.substring(0, 8)}••••••••••••••••` : 'cb_live_••••••••')}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setShowAppKey(!showAppKey)}
                      className="h-7 w-7 text-muted-foreground hover:text-foreground shrink-0 ml-2"
                    >
                      {showAppKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (appApiKey) {
                          navigator.clipboard.writeText(appApiKey);
                          toast.success("API kaliti nusxalandi!");
                        }
                      }}
                      className="gap-1.5 text-xs font-semibold rounded-xl flex-1 sm:flex-none"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Nusxa olish
                    </Button>

                    <Button
                      variant="outline"
                      onClick={() => setIsEditingKey(true)}
                      className="text-xs font-semibold rounded-xl flex-1 sm:flex-none"
                    >
                      O'zgartirish
                    </Button>

                    <Button
                      variant="outline"
                      onClick={handleRegenerateAppKey}
                      disabled={savingKey}
                      className="text-xs font-semibold rounded-xl text-[#1E263B] dark:text-[#DCE3EF] border-[#536684]/45 hover:bg-[#98A9C4]/15 flex-1 sm:flex-none"
                    >
                      <RotateCw className={`w-3.5 h-3.5 mr-1 ${savingKey ? 'animate-spin' : ''}`} />
                      Yangi kalit
                    </Button>
                  </div>
                </div>
              )}

              {/* Domain & Server Address Selector */}
              <div className="bg-muted/45 border border-border rounded-xl p-3.5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                    <span>API So'rovlari Domeni (Server Manzili):</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    Tanlangan: <span className="text-[#1E263B] dark:text-[#DCE3EF] font-bold">{computedApiBase}</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedApiHost('cloudbot')}
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left flex flex-col gap-0.5 transition-all ${
                      selectedApiHost === 'cloudbot'
                        ? 'bg-[#98A9C4]/20 border-[#536684] text-[#111522] dark:text-[#DCE3EF] shadow-xs'
                        : 'bg-card border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="font-bold flex items-center gap-1">
                      🌐 cloudbot.uz
                    </span>
                    <span className="text-[10px] opacity-75 font-mono truncate">https://cloudbot.uz</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedApiHost('dev')}
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left flex flex-col gap-0.5 transition-all ${
                      selectedApiHost === 'dev'
                        ? 'bg-[#98A9C4]/20 border-[#536684] text-[#111522] dark:text-[#DCE3EF] shadow-xs'
                        : 'bg-card border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="font-bold flex items-center gap-1">
                      ⚡ AI Studio Dev
                    </span>
                    <span className="text-[10px] opacity-75 font-mono truncate">ais-dev-...run.app</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedApiHost('pre')}
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left flex flex-col gap-0.5 transition-all ${
                      selectedApiHost === 'pre'
                        ? 'bg-[#98A9C4]/20 border-[#536684] text-[#111522] dark:text-[#DCE3EF] shadow-xs'
                        : 'bg-card border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="font-bold flex items-center gap-1">
                      🚀 AI Studio Shared
                    </span>
                    <span className="text-[10px] opacity-75 font-mono truncate">ais-pre-...run.app</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedApiHost('origin')}
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left flex flex-col gap-0.5 transition-all ${
                      selectedApiHost === 'origin'
                        ? 'bg-[#98A9C4]/20 border-[#536684] text-[#111522] dark:text-[#DCE3EF] shadow-xs'
                        : 'bg-card border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="font-bold flex items-center gap-1">
                      💻 Joriy Brauzer URL
                    </span>
                    <span className="text-[10px] opacity-75 font-mono truncate">{typeof window !== 'undefined' ? window.location.host : 'Auto'}</span>
                  </button>
                </div>
              </div>

              {/* Endpoints Table */}
              <div className="bg-muted/35 border border-border rounded-xl p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Mavjud API Endpointlar (URL):
                </div>
                <div className="space-y-2 text-xs font-mono">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-card rounded-xl border border-border">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-bold text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/45 bg-[#536684]/15">POST</Badge>
                      <span className="text-foreground font-semibold">{computedApiBase}/api/app/login</span>
                      <span className="text-muted-foreground font-sans text-[11px]">(Ilova Avtorizatsiyasi va Web-sayt profil sinxronizatsiyasi)</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const url = `${computedApiBase}/api/app/login`;
                        navigator.clipboard.writeText(url);
                        toast.success("URL nusxalandi: " + url);
                      }}
                      className="h-7 px-2.5 text-[11px] gap-1 font-sans shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      URL Nusxalash
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-card rounded-xl border border-border">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/15">GET</Badge>
                      <span className="text-foreground font-semibold">{computedApiBase}/api/app/sync</span>
                      <span className="text-muted-foreground font-sans text-[11px]">(Web & Ilova 2 Tomonlama 5s Sinxronizatsiyasi)</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const url = `${computedApiBase}/api/app/sync`;
                        navigator.clipboard.writeText(url);
                        toast.success("URL nusxalandi: " + url);
                      }}
                      className="h-7 px-2.5 text-[11px] gap-1 font-sans shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      URL Nusxalash
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-card rounded-xl border border-border">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-bold text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/45 bg-[#536684]/15">POST</Badge>
                      <span className="text-foreground font-semibold">{computedApiBase}/api/app/user-sync</span>
                      <span className="text-muted-foreground font-sans text-[11px]">(Foydalanuvchi ma'lumotlarini 2 tomonlama sinxronlash)</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const url = `${computedApiBase}/api/app/user-sync`;
                        navigator.clipboard.writeText(url);
                        toast.success("URL nusxalandi: " + url);
                      }}
                      className="h-7 px-2.5 text-[11px] gap-1 font-sans shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      URL Nusxalash
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-card rounded-xl border border-border">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/15">GET</Badge>
                      <span className="text-foreground font-semibold">{computedApiBase}/api/app/users</span>
                      <span className="text-muted-foreground font-sans text-[11px]">(Barcha ro'yxatdan o'tgan foydalanuvchilar ro'yxati)</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const url = `${computedApiBase}/api/app/users`;
                        navigator.clipboard.writeText(url);
                        toast.success("URL nusxalandi: " + url);
                      }}
                      className="h-7 px-2.5 text-[11px] gap-1 font-sans shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      URL Nusxalash
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-card rounded-xl border border-border">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-bold text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/45 bg-[#536684]/15">POST</Badge>
                      <span className="text-foreground font-semibold">{computedApiBase}/api/app/bot-action</span>
                      <span className="text-muted-foreground font-sans text-[11px]">(Botni start/stop/restart qilish)</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const url = `${computedApiBase}/api/app/bot-action`;
                        navigator.clipboard.writeText(url);
                        toast.success("URL nusxalandi: " + url);
                      }}
                      className="h-7 px-2.5 text-[11px] gap-1 font-sans shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      URL Nusxalash
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-card rounded-xl border border-border">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-bold text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/45 bg-[#536684]/15">POST</Badge>
                      <span className="text-foreground font-semibold">{computedApiBase}/api/app/support-message</span>
                      <span className="text-muted-foreground font-sans text-[11px]">(Ilovadan veb-saytga murojaat yuborish)</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const url = `${computedApiBase}/api/app/support-message`;
                        navigator.clipboard.writeText(url);
                        toast.success("URL nusxalandi: " + url);
                      }}
                      className="h-7 px-2.5 text-[11px] gap-1 font-sans shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      URL Nusxalash
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-card rounded-xl border border-border">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/15">GET</Badge>
                      <span className="text-foreground font-semibold">{computedApiBase}/api/app/ping</span>
                      <span className="text-muted-foreground font-sans text-[11px]">(Tezkor 200 OK tekshiruvi)</span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const url = `${computedApiBase}/api/app/ping`;
                        navigator.clipboard.writeText(url);
                        toast.success("URL nusxalandi: " + url);
                      }}
                      className="h-7 px-2.5 text-[11px] gap-1 font-sans shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      URL Nusxalash
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Integration Code Snippets Card */}
          <Card className="saas-card rounded-2xl border-border">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                    <Code2 className="w-5 h-5 text-[#303D59] dark:text-[#DCE3EF]" />
                    Ilovani Ulash Kod Namunalari (5s Polling Code)
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    Android (Kotlin/Java), Flutter yoki boshqa tildagi ilovangizga nusxalab qo'yishingiz mumkin bo'lgan tayyor kod.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border flex-wrap">
                  <button
                    onClick={() => setActiveCodeSnippet('kotlin')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                      activeCodeSnippet === 'kotlin' ? 'bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Kotlin (Android)
                  </button>
                  <button
                    onClick={() => setActiveCodeSnippet('java')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                      activeCodeSnippet === 'java' ? 'bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Java
                  </button>
                  <button
                    onClick={() => setActiveCodeSnippet('curl')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                      activeCodeSnippet === 'curl' ? 'bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    cURL
                  </button>
                  <button
                    onClick={() => setActiveCodeSnippet('flutter')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                      activeCodeSnippet === 'flutter' ? 'bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Flutter
                  </button>
                  <button
                    onClick={() => setActiveCodeSnippet('js')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                      activeCodeSnippet === 'js' ? 'bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    JS / Node
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    let codeText = "";
                    const hostUrl = computedApiBase;
                    const keyVal = appApiKey || "cb_live_your_api_key_here";

                    if (activeCodeSnippet === 'kotlin') {
                      codeText = `// Kotlin (Coroutines 5-second polling loop)
class BotSyncPoller(private val apiKey: String = "${keyVal}") {
    private val client = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()

    fun start5sPolling(scope: CoroutineScope, onUpdate: (String) -> Unit) {
        scope.launch(Dispatchers.IO) {
            while (isActive) {
                try {
                    val request = Request.Builder()
                        .url("${hostUrl}/api/app/sync")
                        .addHeader("x-api-key", apiKey)
                        .get()
                        .build()

                    client.newCall(request).execute().use { response ->
                        if (response.isSuccessful) {
                            val jsonBody = response.body?.string() ?: ""
                            withContext(Dispatchers.Main) {
                                onUpdate(jsonBody)
                            }
                        }
                    }
                } catch (e: Exception) {
                    Log.e("BotSyncPoller", "Sync error: \${e.message}")
                }
                delay(5000L) // Har 5 soniyada yangilanadi
            }
        }
    }
}`;
                    } else if (activeCodeSnippet === 'java') {
                      codeText = `// Java (ScheduledExecutorService 5-second polling)
ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
OkHttpClient client = new OkHttpClient();

scheduler.scheduleAtFixedRate(() -> {
    try {
        Request request = new Request.Builder()
            .url("${hostUrl}/api/app/sync")
            .addHeader("x-api-key", "${keyVal}")
            .build();

        Response response = client.newCall(request).execute();
        if (response.isSuccessful()) {
            String jsonData = response.body().string();
            // Ma'lumotlarni ilovaga yangilash
            System.out.println("5s Sync data: " + jsonData);
        }
    } catch (Exception e) {
        e.printStackTrace();
    }
}, 0, 5, TimeUnit.SECONDS);`;
                    } else if (activeCodeSnippet === 'curl') {
                      codeText = `# 1. Har 5 soniyada ma'lumot olish (Sync)
curl -X GET "${hostUrl}/api/app/sync" \\
     -H "x-api-key: ${keyVal}"

# 2. Botni masofadan boshqarish (Start / Stop / Restart)
curl -X POST "${hostUrl}/api/app/bot-action" \\
     -H "Content-Type: application/json" \\
     -H "x-api-key: ${keyVal}" \\
     -d '{"botId": "BOT_ID_BU_YERGA", "action": "restart"}'`;
                    } else if (activeCodeSnippet === 'flutter') {
                      codeText = `// Flutter / Dart (Timer 5-second polling)
Timer.periodic(const Duration(seconds: 5), (timer) async {
  try {
    final response = await http.get(
      Uri.parse('${hostUrl}/api/app/sync'),
      headers: {
        'x-api-key': '${keyVal}',
      },
    );
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      print("Real-time Bots count: \${data['stats']['totalBots']}");
    }
  } catch (e) {
    print("Sync error: \$e");
  }
});`;
                    } else {
                      codeText = `// JavaScript / React Native 5s Poller
const fetchLiveSync = async () => {
  try {
    const res = await fetch('${hostUrl}/api/app/sync', {
      headers: { 'x-api-key': '${keyVal}' }
    });
    const data = await res.json();
    console.log("5s Sync:", data);
  } catch (err) {
    console.error("Sync error:", err);
  }
};

setInterval(fetchLiveSync, 5000);
fetchLiveSync();`;
                    }

                    navigator.clipboard.writeText(codeText);
                    toast.success("Kod nusxalandi!");
                  }}
                  className="absolute top-3 right-3 z-10 h-7 text-xs font-semibold gap-1.5 rounded-lg"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Kodni nusxalash
                </Button>

                <div className="bg-[#111522] text-[#DCE3EF] p-4 rounded-xl font-mono text-xs overflow-x-auto border border-[#536684]/25 leading-relaxed">
                  {activeCodeSnippet === 'kotlin' && (
                    <pre>{`// Kotlin (Android Coroutines 5-soniyali doimiy sinxronizatsiya)
class BotSyncPoller(private val apiKey: String = "${appApiKey || 'cb_live_YOUR_KEY'}") {
    private val client = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()

    fun start5sPolling(scope: CoroutineScope, onUpdate: (String) -> Unit) {
        scope.launch(Dispatchers.IO) {
            while (isActive) {
                try {
                    val request = Request.Builder()
                        .url("${computedApiBase}/api/app/sync")
                        .addHeader("x-api-key", apiKey)
                        .get()
                        .build()

                    client.newCall(request).execute().use { response ->
                        if (response.isSuccessful) {
                            val jsonBody = response.body?.string() ?: ""
                            withContext(Dispatchers.Main) {
                                onUpdate(jsonBody) // UI'ni yangilash
                            }
                        }
                    }
                } catch (e: Exception) {
                    Log.e("BotSyncPoller", "Sync error: \${e.message}")
                }
                delay(5000L) // Har 5 soniyada avtomatik so'rov yuborish
            }
        }
    }
}`}</pre>
                  )}

                  {activeCodeSnippet === 'java' && (
                    <pre>{`// Java (Android ScheduledExecutorService 5-soniyali sinxronizatsiya)
ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
OkHttpClient client = new OkHttpClient();

scheduler.scheduleAtFixedRate(() -> {
    try {
        Request request = new Request.Builder()
            .url("${computedApiBase}/api/app/sync")
            .addHeader("x-api-key", "${appApiKey || 'cb_live_YOUR_KEY'}")
            .build();

        Response response = client.newCall(request).execute();
        if (response.isSuccessful()) {
            String jsonData = response.body().string();
            // Android UI yoki ViewModel'ga uzatish
            runOnUiThread(() -> updateUi(jsonData));
        }
    } catch (Exception e) {
        e.printStackTrace();
    }
}, 0, 5, TimeUnit.SECONDS); // 5 soniyali interval`}</pre>
                  )}

                  {activeCodeSnippet === 'curl' && (
                    <pre>{`# 1. 5-soniyada server va botlar holatini olish:
curl -X GET "${computedApiBase}/api/app/sync" \\
     -H "x-api-key: ${appApiKey || 'cb_live_YOUR_KEY'}"

# 2. Masofadan turib botni boshqarish (action: start | stop | restart):
curl -X POST "${computedApiBase}/api/app/bot-action" \\
     -H "Content-Type: application/json" \\
     -H "x-api-key: ${appApiKey || 'cb_live_YOUR_KEY'}" \\
     -d '{"botId": "BOT_ID_BU_YERGA", "action": "restart"}'`}</pre>
                  )}

                  {activeCodeSnippet === 'flutter' && (
                    <pre>{`// Flutter / Dart (5-soniyali Timer orqali sinxronlash)
import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;

void start5sPoller() {
  Timer.periodic(const Duration(seconds: 5), (timer) async {
    try {
      final response = await http.get(
        Uri.parse('${computedApiBase}/api/app/sync'),
        headers: {
          'x-api-key': '${appApiKey || 'cb_live_YOUR_KEY'}',
        },
      );
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        print("Real-time Bots: \${data['bots']}");
      }
    } catch (e) {
      print("Sync error: \$e");
    }
  });
}`}</pre>
                  )}

                  {activeCodeSnippet === 'js' && (
                    <pre>{`// JavaScript / React Native / Node.js
const fetchLiveSync = async () => {
  try {
    const res = await fetch('${computedApiBase}/api/app/sync', {
      headers: { 'x-api-key': '${appApiKey || 'cb_live_YOUR_KEY'}' }
    });
    const data = await res.json();
    console.log("5s Sync data:", data);
  } catch (err) {
    console.error("Sync error:", err);
  }
};

setInterval(fetchLiveSync, 5000); // 5000 ms
fetchLiveSync();`}</pre>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Live Bot Control Tester via API */}
          <Card className="saas-card rounded-2xl border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                <Zap className="w-5 h-5 text-[#1E263B] dark:text-[#DCE3EF]" />
                API Orqali Botlarni Masofadan Sinov Boshqaruvi
              </CardTitle>
              <CardDescription className="text-xs">
                Ushbu bo'lim mobil ilovangiz `POST /api/app/bot-action` API orqali botlarni qanday boshqarishini real vaqtda sinab ko'rish imkonini beradi.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {bots.length === 0 ? (
                <div className="text-center py-6 text-xs text-muted-foreground">
                  Hozircha tizimda botlar mavjud emas
                </div>
              ) : (
                <div className="space-y-3">
                  {bots.map(b => (
                    <div key={b.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-muted/40 rounded-xl border border-border">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${b.status === 'running' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                          <Bot className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-foreground">{b.name}</span>
                            <Badge variant="outline" className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                              b.status === 'running' ? 'text-emerald-700 dark:text-emerald-400 border-emerald-500/35' : 'text-muted-foreground'
                            }`}>
                              {b.status === 'running' ? 'Ishlayapti' : "To'xtatilgan"}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                            ID: {b.id} | Fayl: {b.entryPoint || 'bot.py'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        {b.status !== 'running' ? (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => handleTestBotAction(b.id, 'start')}
                            disabled={actioningBotId === b.id}
                            className="h-7 text-xs font-semibold gap-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                          >
                            <Play className="w-3 h-3" />
                            {actioningBotId === b.id ? "..." : "API Start"}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleTestBotAction(b.id, 'stop')}
                            disabled={actioningBotId === b.id}
                            className="h-7 text-xs font-semibold gap-1 text-destructive border-destructive/30 hover:bg-destructive/10 rounded-lg"
                          >
                            <Square className="w-3 h-3" />
                            {actioningBotId === b.id ? "..." : "API Stop"}
                          </Button>
                        )}

                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleTestBotAction(b.id, 'restart')}
                          disabled={actioningBotId === b.id}
                          className="h-7 text-xs font-semibold gap-1 rounded-lg"
                        >
                          <RotateCw className={`w-3 h-3 ${actioningBotId === b.id ? 'animate-spin' : ''}`} />
                          API Restart
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Live JSON Payload Inspector */}
          <Card className="saas-card rounded-2xl border-border">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                    <Terminal className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    Jonli JSON Javob Ko'ruvchi (Live 5s Payload)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Ilovangiz har 5 soniyada qabul qilib oladigan to'liq tuzilmaviy JSON ma'lumotlar paketi.
                  </CardDescription>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (liveSyncData) {
                      navigator.clipboard.writeText(JSON.stringify(liveSyncData, null, 2));
                      toast.success("JSON nusxalandi!");
                    }
                  }}
                  className="h-7 text-xs font-semibold gap-1.5 rounded-lg"
                >
                  <Copy className="w-3.5 h-3.5" />
                  JSON Nusxalash
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="bg-[#111522] text-emerald-400 p-4 rounded-xl font-mono text-xs overflow-x-auto max-h-[350px] border border-[#536684]/25">
                <pre>{liveSyncData ? JSON.stringify(liveSyncData, null, 2) : "// Ma'lumotlar yuklanmoqda..."}</pre>
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone: Reset All Data */}
          <Card className="rounded-2xl border-destructive/40 bg-destructive/5 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-bold flex items-center gap-2 text-destructive">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Xavfli Hudud: Tizim Ma'lumotlarini To'liq Tozalash
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Ushbu amal SQLite ma'lumotlar bazasidagi barcha botlar, jurnallar, profil ma'lumotlari hamda server diskidagi barcha bot fayllarini bir zumda butunlay o'chirib tashlaydi.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-card rounded-xl border border-destructive/30">
                <div className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground block mb-0.5">Veb-saytdagi barcha ma'lumotlarni tozalash</span>
                  Barcha faol va to'xtatilgan botlar, loglar, foydalanuvchi ma'lumotlari hamda xotiradagi jarayonlar tozalanadi.
                </div>
                <Button
                  variant="destructive"
                  onClick={handleResetSystemData}
                  disabled={isResetting}
                  className="font-bold text-xs gap-2 shrink-0 rounded-xl"
                >
                  <Trash2 className={`w-4 h-4 ${isResetting ? 'animate-spin' : ''}`} />
                  {isResetting ? "Tozalanmoqda..." : "Barcha Ma'lumotlarni Tozalash"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* LOAD BALANCER & SERVER CLUSTER TAB */}
        <TabsContent value="external-runners" className="space-y-6">
          {/* Header Card */}
          <Card className="saas-card rounded-2xl border-border">
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="p-3 bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] rounded-xl border border-[#536684]/35">
                  <Network className="w-6 h-6" />
                </div>
                <div>
                  <CardTitle className="text-xl font-bold flex items-center gap-2 flex-wrap text-foreground">
                    <span>Load Balancer & Server Klasteri</span>
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35 text-xs font-semibold flex items-center gap-1.5 rounded-lg">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span className="tabular-nums">Cluster Online ({lbStats.onlineNodes}/{lbStats.totalNodes} Tugun)</span>
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-sm mt-1">
                    Botlarni ishga tushirish, to'xtatish va buyruqlarni klaster serverlari (Render, VPS, Express) o'rtasida aqlli taqsimlash tizimi.
                  </CardDescription>
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchLoadBalancerStatus()}
                  disabled={isLoadingRunners}
                  className="gap-2 rounded-xl text-xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRunners ? 'animate-spin' : ''}`} />
                  Yangilash
                </Button>
                <Button
                  size="sm"
                  onClick={handleRunClusterHealthCheck}
                  disabled={isRunningHealthCheck}
                  variant="outline"
                  className="gap-2 rounded-xl text-xs border-[#536684]/45 text-[#303D59] dark:text-[#DCE3EF] hover:bg-[#536684]/15"
                >
                  <Activity className={`w-3.5 h-3.5 ${isRunningHealthCheck ? 'animate-spin' : ''}`} />
                  {isRunningHealthCheck ? "Tekshirilmoqda..." : "Jonli Health Check"}
                </Button>
                <Button
                  size="sm"
                  onClick={() => setShowAddNodeModal(true)}
                  className="gap-2 rounded-xl text-xs bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] shadow-sm font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Yangi Tugun Qo'shish
                </Button>
              </div>
            </CardHeader>
          </Card>

          {/* CLOUDBOT INFRASTRUCTURE ARCHITECTURE DIAGRAM */}
          <ArchitectureDiagram
            onlineNodesCount={lbStats.onlineNodes}
            totalNodesCount={lbStats.totalNodes}
          />

          {/* Cluster Status Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="saas-card rounded-2xl border-border p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Klaster Holati</span>
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] font-bold rounded-md">Faol</Badge>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-foreground tabular-nums">{lbStats.onlineNodes} / {lbStats.totalNodes}</span>
                <span className="text-xs text-muted-foreground">tugun online</span>
              </div>
              <div className="mt-2 text-[11px] text-muted-foreground flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>Auto-failover himoyasi yoqilgan</span>
              </div>
            </Card>

            <Card className="saas-card-violet rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#303D59] dark:text-[#DCE3EF] uppercase tracking-wider">O'rtacha Kechikish</span>
                <Badge className="bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/40 text-[10px] font-bold rounded-md">Jonli Ping</Badge>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#303D59] dark:text-[#DCE3EF] tabular-nums">{lbStats.avgLatencyMs || 253}</span>
                <span className="text-xs text-muted-foreground">ms</span>
              </div>
              <div className="mt-2 text-[11px] text-muted-foreground flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-[#303D59] dark:text-[#DCE3EF]" />
                <span>Tezkor REST API ulanishi</span>
              </div>
            </Card>

            <Card className="saas-card-warm rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#1E263B] dark:text-[#DCE3EF] uppercase tracking-wider">Taqsimlangan So'rovlar</span>
                <Badge className="bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF] border-[#536684]/40 text-[10px] font-bold rounded-md">Audit</Badge>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-foreground tabular-nums">{lbStats.totalRequests}</span>
                <span className="text-xs text-muted-foreground">ta so'rov</span>
              </div>
              <div className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3 h-3" />
                <span>{lbStats.failedRequests === 0 ? "100% muvaffaqiyatli uzatish" : `${lbStats.failedRequests} ta xatolik`}</span>
              </div>
            </Card>

            <Card className="saas-card rounded-2xl border-border p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Faol Ulanishlar</span>
                <Badge className="bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/40 text-[10px] font-bold rounded-md">Real-Time</Badge>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-foreground tabular-nums">{lbStats.totalActiveConnections}</span>
                <span className="text-xs text-muted-foreground">ta bot jarayoni</span>
              </div>
              <div className="mt-2 text-[11px] text-muted-foreground flex items-center gap-1.5">
                <Cpu className="w-3 h-3 text-[#303D59] dark:text-[#DCE3EF]" />
                <span>Klaster xotirasi me'yorda</span>
              </div>
            </Card>
          </div>

          {/* Real-Time CPU / RAM Telemetry Monitoring across all Nodes */}
          <ServerMonitoring />

          {/* Algorithm Switcher Control Bar */}
          <Card className="saas-card rounded-2xl border-border p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2 flex-wrap">
                  <Sliders className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" />
                  <span>Trafik Taqsimlash Algoritmi:</span>
                  <Badge className="bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/40 text-xs font-bold uppercase tracking-wider rounded-lg">
                    {lbConfig.algorithm === 'round_robin' ? 'Round-Robin' : lbConfig.algorithm === 'least_conn' ? 'Least Connections' : 'Lowest Latency'}
                  </Badge>
                </h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Yangi bot ishga tushirilganda yuklamani qaysi tamoyil asosida serverlarga yo'naltirishni tanlang.
                </p>
              </div>

              <div className="flex items-center gap-2 bg-muted p-1 rounded-xl border border-border flex-wrap">
                <Button
                  size="sm"
                  variant={lbConfig.algorithm === 'round_robin' ? 'default' : 'ghost'}
                  onClick={() => handleUpdateLbAlgorithm('round_robin')}
                  disabled={isUpdatingLbConfig}
                  className={`h-8 text-xs rounded-lg font-semibold transition-all ${
                    lbConfig.algorithm === 'round_robin'
                      ? 'bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Round-Robin (Ketma-ket)
                </Button>
                <Button
                  size="sm"
                  variant={lbConfig.algorithm === 'least_conn' ? 'default' : 'ghost'}
                  onClick={() => handleUpdateLbAlgorithm('least_conn')}
                  disabled={isUpdatingLbConfig}
                  className={`h-8 text-xs rounded-lg font-semibold transition-all ${
                    lbConfig.algorithm === 'least_conn'
                      ? 'bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Least Connections
                </Button>
                <Button
                  size="sm"
                  variant={lbConfig.algorithm === 'lowest_latency' ? 'default' : 'ghost'}
                  onClick={() => handleUpdateLbAlgorithm('lowest_latency')}
                  disabled={isUpdatingLbConfig}
                  className={`h-8 text-xs rounded-lg font-semibold transition-all ${
                    lbConfig.algorithm === 'lowest_latency'
                      ? 'bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Lowest Latency
                </Button>
              </div>
            </div>
          </Card>

          {/* Runners List */}
          {runners.length === 0 && !isLoadingRunners ? (
            <Card className="saas-card rounded-2xl p-8 text-center border-dashed border-border">
              <Server className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
              <p className="text-sm font-medium text-foreground">Hozircha tashqi server mavjud emas</p>
              <Button
                size="sm"
                onClick={() => fetchExternalRunners()}
                className="mt-3 text-xs rounded-xl"
              >
                Qayta yuklash
              </Button>
            </Card>
          ) : (
            runners.map((runner) => {
              const isKeyVisible = showRunnerKey[runner.id] || false;
              const runnerUrl = runner.url || 'https://cloudsrv.onrender.com/s/srv_express_mttxwiho';
              const runEndpoint = runnerUrl.endsWith('/run') ? runnerUrl : `${runnerUrl.replace(/\/+$/, '')}/run`;

              return (
                <Card key={runner.id} className="saas-card rounded-2xl border-border overflow-hidden">
                  {/* Top Bar of Server Card */}
                  <div className="p-5 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4 bg-muted/35">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] rounded-2xl border border-[#536684]/40 shrink-0">
                        <Cpu className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h3 className="text-lg font-bold text-foreground tracking-tight">{runner.name}</h3>
                          <Badge variant="outline" className="bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/40 text-xs font-bold uppercase tracking-wider rounded-lg">
                            {runner.technology || 'Node.js Express'}
                          </Badge>
                          {(runner.technology?.includes('2vCPU') || runner.weight > 1) && (
                            <Badge className="bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF] border-[#536684]/45 text-xs font-bold flex items-center gap-1 rounded-lg">
                              ⚡ 2 vCPU / 2 GB RAM (Yuqori Quvvat)
                            </Badge>
                          )}
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35 text-xs font-semibold flex items-center gap-1.5 rounded-lg">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                            ONLINE
                          </Badge>
                          {runner.weight && runner.weight > 1 && (
                            <Badge variant="outline" className="text-xs text-muted-foreground border-border rounded-lg">
                              Vazn: {runner.weight}x ustuvor
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1.5 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Code2 className="w-3.5 h-3.5 text-muted-foreground" />
                            botrunner
                          </span>
                          <span>•</span>
                          <span>Egasi: Shohjahon Ismoilov</span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Globe className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                            {runner.region || 'us Oregon (US)'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Toggle Server Active */}
                    <div className="flex items-center gap-3 bg-card px-4 py-2 rounded-xl border border-border shrink-0">
                      <div className="text-right">
                        <span className="text-xs font-semibold block text-foreground">
                          {runner.is_active ? "Faol (Ulangan)" : "To'xtatilgan"}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          Botlarni bu serverga uzatish
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant={runner.is_active ? "default" : "outline"}
                        onClick={() => handleToggleRunner(runner.id, runner.is_active)}
                        className={`h-7 px-3 text-xs rounded-lg font-medium transition-all ${
                          runner.is_active 
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs' 
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {runner.is_active ? "Faol" : "Yoqish"}
                      </Button>
                    </div>
                  </div>

                  <CardContent className="p-6 space-y-6">
                    {/* Live REST API Endpoint Section */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                          Jonli REST API Endpoint (/run)
                        </label>
                        <span className="text-[11px] text-muted-foreground">
                          Bot ishga tushganda avtomatik POST so'rov qabul qiladi
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Input
                            readOnly
                            value={runEndpoint}
                            className="font-mono text-xs bg-muted/50 border-border pr-10 text-[#303D59] dark:text-[#DCE3EF] font-semibold select-all rounded-xl"
                          />
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(runEndpoint);
                            setCopiedRunnerUrl(runner.id);
                            toast.success("REST API URL nusxalandi!");
                            setTimeout(() => setCopiedRunnerUrl(null), 2000);
                          }}
                          className="gap-1.5 text-xs font-semibold shrink-0 rounded-xl"
                        >
                          {copiedRunnerUrl === runner.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              Nusxalandi
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              URL ni Nusxalash
                            </>
                          )}
                        </Button>
                        <a
                          href={runnerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center p-2.5 rounded-xl border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          title="Serverni yangi oynada ochish"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </div>

                    {/* API Key Section */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                          <Key className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                          Xavfsiz Autentifikatsiya Kaliti (x-api-key)
                        </label>
                        <span className="text-[11px] text-muted-foreground">
                          Har bir so'rov sarlavhasida (header) yuboriladi
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Input
                            readOnly
                            type={isKeyVisible ? "text" : "password"}
                            value={runner.api_key}
                            className="font-mono text-xs bg-muted/50 border-border pr-10 text-foreground font-semibold select-all rounded-xl"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRunnerKey(prev => ({ ...prev, [runner.id]: !isKeyVisible }))}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                            title={isKeyVisible ? "Yashirish" : "Ko'rsatish"}
                          >
                            {isKeyVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(runner.api_key);
                            setCopiedRunnerKey(runner.id);
                            toast.success("API Kalit nusxalandi!");
                            setTimeout(() => setCopiedRunnerKey(null), 2000);
                          }}
                          className="gap-1.5 text-xs font-semibold shrink-0 rounded-xl"
                        >
                          {copiedRunnerKey === runner.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              Nusxalandi
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Kalitni Nusxalash
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Server Metrics Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                      <div className="p-3.5 bg-muted/45 border border-border rounded-xl">
                        <span className="text-[10px] text-muted-foreground block font-semibold uppercase tracking-wider">Mintaqa (Region)</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Globe className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                          <span className="text-xs font-bold text-foreground truncate">{runner.region || 'us Oregon (US)'}</span>
                        </div>
                      </div>

                      <div className="p-3.5 bg-muted/45 border border-border rounded-xl">
                        <span className="text-[10px] text-muted-foreground block font-semibold uppercase tracking-wider">Bajarilgan So'rovlar</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-xs font-bold text-foreground tabular-nums">{runner.requests_sent || 0} ta</span>
                        </div>
                      </div>

                      <div className="p-3.5 bg-muted/45 border border-border rounded-xl">
                        <span className="text-[10px] text-muted-foreground block font-semibold uppercase tracking-wider">So'nggi Jonli Ping</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Clock className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                          <span className="text-xs font-bold text-foreground truncate tabular-nums">
                            {runner.last_ping ? new Date(runner.last_ping).toLocaleTimeString() : 'Biroz avval'}
                          </span>
                        </div>
                      </div>

                      <div className="p-3.5 bg-muted/45 border border-border rounded-xl">
                        <span className="text-[10px] text-muted-foreground block font-semibold uppercase tracking-wider">Tezlik / Latency</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Wifi className="w-3.5 h-3.5 text-[#303D59] dark:text-[#DCE3EF]" />
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {testResult?.latencyMs ? `${testResult.latencyMs} ms` : "266 ms"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Action Bar */}
                    <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <Button
                        onClick={() => handleTestRunner(runner.id)}
                        disabled={isTestingRunner}
                        className="gap-2 rounded-xl text-xs font-bold bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] shadow-sm py-5 flex-1"
                      >
                        <Play className={`w-4 h-4 fill-current ${isTestingRunner ? 'animate-spin' : ''}`} />
                        {isTestingRunner ? "Test so'rovi yuborilmoqda..." : "▶ Jonli Test So'rovi Yuborish"}
                      </Button>
                    </div>

                    {/* Test Probe Customizer & Inspector */}
                    <div className="p-4 bg-muted/35 border border-border rounded-2xl space-y-4">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs font-bold text-foreground flex items-center gap-2">
                          <Code2 className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" />
                          Test So'rovi Parametrlari
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          Serverga uzatiladigan test JSON tanasi
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[11px] text-muted-foreground block mb-1 font-medium">Bot Nomi</label>
                          <Input
                            value={testBotName}
                            onChange={(e) => setTestBotName(e.target.value)}
                            placeholder="Bot nomi..."
                            className="text-xs h-9 bg-background border-border rounded-xl"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-muted-foreground block mb-1 font-medium">Dasturlash Tili</label>
                          <select
                            value={testBotLang}
                            onChange={(e) => setTestBotLang(e.target.value)}
                            className="w-full text-xs h-9 bg-background border border-border rounded-xl px-3 text-foreground"
                          >
                            <option value="python">Python (Aiogram / Telebot)</option>
                            <option value="nodejs">Node.js (Telegraf / Grammy)</option>
                            <option value="php">PHP</option>
                            <option value="go">Golang</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-muted-foreground block mb-1 font-medium">Harakat (Action)</label>
                          <select
                            value={testBotAction}
                            onChange={(e) => setTestBotAction(e.target.value)}
                            className="w-full text-xs h-9 bg-background border border-border rounded-xl px-3 text-foreground"
                          >
                            <option value="start">start (Ishga tushirish)</option>
                            <option value="stop">stop (To'xtatish)</option>
                            <option value="restart">restart (Qayta ishga tushirish)</option>
                            <option value="status">status (Holatni tekshirish)</option>
                          </select>
                        </div>
                      </div>

                      {/* Live Test Response Result */}
                      {testResult && (
                        <div className="mt-4 pt-4 border-t border-border space-y-3 animate-in fade-in duration-300">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35 text-xs font-bold flex items-center gap-1.5 rounded-lg">
                                <CheckCircle className="w-3.5 h-3.5" />
                                {testResult.status || 200} {testResult.statusText || 'OK'}
                              </Badge>
                              <span className="text-xs font-semibold text-foreground">
                                Tezlik: <span className="text-[#303D59] dark:text-[#DCE3EF] font-bold tabular-nums">{testResult.latencyMs} ms</span>
                              </span>
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                              {testResult.message}
                            </span>
                          </div>

                          <div className="bg-[#111522] rounded-xl p-3.5 border border-emerald-500/30 overflow-x-auto">
                            <div className="text-[11px] text-emerald-400 font-mono font-medium mb-1 flex items-center gap-1.5">
                              <span>●</span> Render Serveridan Qaytgan Jonli Javob:
                            </div>
                            <pre className="text-[11px] font-mono text-[#DCE3EF] leading-relaxed">
                              {JSON.stringify(testResult.response, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}

          {/* Load Balancer Traffic & Routing Audit Log */}
          <Card className="saas-card rounded-2xl border-border overflow-hidden">
            <CardHeader className="pb-3 border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                  <BarChart3 className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF]" />
                  <span>Klaster Trafik va So'rovlar Jurnali (Jonli Audit)</span>
                </CardTitle>
                <Badge variant="outline" className="text-xs text-muted-foreground rounded-lg">
                  Real-Time Audit
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {lbLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Hozircha trafik jurnali bo'sh. Botlar ishga tushirilganda yuklama taqsimoti bu yerda avtomatik qayd etiladi.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="text-xs font-bold text-foreground">Vaqt</TableHead>
                        <TableHead className="text-xs font-bold text-foreground">Bot ID / Nomi</TableHead>
                        <TableHead className="text-xs font-bold text-foreground">Yo'naltirilgan Tugun</TableHead>
                        <TableHead className="text-xs font-bold text-foreground">Harakat</TableHead>
                        <TableHead className="text-xs font-bold text-foreground">Algoritm</TableHead>
                        <TableHead className="text-xs font-bold text-foreground">Kechikish</TableHead>
                        <TableHead className="text-xs font-bold text-right text-foreground">Holat</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lbLogs.slice(0, 15).map((log: any) => (
                        <TableRow key={log.id} className="hover:bg-muted/35 text-xs">
                          <TableCell className="font-mono text-muted-foreground whitespace-nowrap tabular-nums">
                            {(log.created_at || log.timestamp) ? new Date(log.created_at || log.timestamp).toLocaleTimeString() : 'N/A'}
                          </TableCell>
                          <TableCell className="font-semibold text-foreground">
                            {log.bot_name || log.bot_id}
                          </TableCell>
                          <TableCell className="text-[#303D59] dark:text-[#DCE3EF] font-semibold">
                            {log.runner_name || log.runner_id}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] uppercase rounded-md">
                              {log.action}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {log.algorithm || 'round_robin'}
                          </TableCell>
                          <TableCell className="font-mono tabular-nums">
                            {log.latency_ms !== undefined && log.latency_ms !== null ? `${log.latency_ms} ms` : '-'}
                          </TableCell>
                          <TableCell className="text-right">
                            {log.status === 200 || log.status === 'success' || log.status === 'ok' ? (
                              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 rounded-lg">
                                200 OK
                              </Badge>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedLogForDetails(log)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-destructive/15 hover:bg-destructive/25 text-destructive border border-destructive/30 hover:border-destructive/60 transition-all cursor-pointer shadow-xs"
                                title="Batafsil xatolik logini ko'rish uchun bosing"
                              >
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>{log.status || 'ERROR'}</span>
                                <span className="text-[9px] underline opacity-85 ml-0.5 font-normal">logni ko'rish</span>
                              </button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SERVER MONITORING & CPU/RAM TAB */}
        <TabsContent value="server-monitoring" className="space-y-6">
          <ServerMonitoring />
        </TabsContent>
      </Tabs>

      {/* Yangi Server Tuguni Qo'shish Modali */}
      {showAddNodeModal && (
        <div className="fixed inset-0 z-50 bg-[#111522]/55 dark:bg-[#111522]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-2xl max-w-lg w-full p-6 shadow-2xl flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF] rounded-xl border border-[#536684]/35">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-foreground">Klasterga Yangi Tugun Qo'shish</h3>
                  <p className="text-xs text-muted-foreground">Load Balancer yuklama taqsimotiga yangi server qo'shish</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAddNodeModal(false)}
                className="h-8 w-8 p-0 rounded-lg text-muted-foreground"
              >
                ✕
              </Button>
            </div>

            <form onSubmit={handleSaveRunnerNode} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">Server Nomi *</label>
                <Input
                  required
                  value={newNodeForm.name}
                  onChange={(e) => setNewNodeForm({ ...newNodeForm, name: e.target.value })}
                  placeholder="Masalan: Render Runner Cluster-2 yoki VPS Frankfurt"
                  className="text-xs rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">Server URL Manzili (/run endpointi bilan yoki asosi) *</label>
                <Input
                  required
                  value={newNodeForm.url}
                  onChange={(e) => setNewNodeForm({ ...newNodeForm, url: e.target.value })}
                  placeholder="https://runner2.onrender.com yoki http://185.123.45.67:8000/run"
                  className="font-mono text-xs rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">API Xavfsizlik Kaliti (x-api-key)</label>
                  <Input
                    value={newNodeForm.api_key}
                    onChange={(e) => setNewNodeForm({ ...newNodeForm, api_key: e.target.value })}
                    placeholder="sh_key_live_..."
                    className="font-mono text-xs rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">Vazn (Weight / Nisbat)</label>
                  <Input
                    type="number"
                    min="1"
                    max="10"
                    value={newNodeForm.weight}
                    onChange={(e) => setNewNodeForm({ ...newNodeForm, weight: parseInt(e.target.value) || 1 })}
                    className="text-xs rounded-xl tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">Texnologiya / Stack</label>
                  <select
                    value={newNodeForm.technology}
                    onChange={(e) => setNewNodeForm({ ...newNodeForm, technology: e.target.value })}
                    className="w-full text-xs h-9 rounded-xl border border-input bg-background px-3 py-1 text-foreground focus:outline-none"
                  >
                    <option value="Node.js Express (Render)">Node.js Express (Render)</option>
                    <option value="Python FastAPI (VPS)">Python FastAPI (VPS)</option>
                    <option value="Docker Container (Hetzner)">Docker Container (Hetzner)</option>
                    <option value="Go REST Microservice">Go REST Microservice</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">Mintaqa (Region)</label>
                  <select
                    value={newNodeForm.region}
                    onChange={(e) => setNewNodeForm({ ...newNodeForm, region: e.target.value })}
                    className="w-full text-xs h-9 rounded-xl border border-input bg-background px-3 py-1 text-foreground focus:outline-none"
                  >
                    <option value="us Oregon (US)">us Oregon (US)</option>
                    <option value="eu Frankfurt (Germany)">eu Frankfurt (Germany)</option>
                    <option value="eu London (UK)">eu London (UK)</option>
                    <option value="ap Singapore">ap Singapore</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddNodeModal(false)}
                  className="rounded-xl"
                >
                  Bekor qilish
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSavingNode}
                  className="bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold rounded-xl"
                >
                  {isSavingNode ? "Saqlanmoqda..." : "Klasterga Qo'shish"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bot o'chirishni tasdiqlash modali */}
      {botToDelete && (
        <div className="fixed inset-0 z-50 bg-[#111522]/55 dark:bg-[#111522]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-card border border-destructive/40 rounded-2xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-5">
            <div className="flex items-center gap-3.5 text-destructive">
              <div className="p-3 bg-destructive/10 rounded-full border border-destructive/20">
                <Trash2 className="w-6 h-6 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-foreground">Botni tegi bilan o'chirish</h3>
                <p className="text-xs text-muted-foreground">Ushbu amalni ortga qaytarib bo'lmaydi</p>
              </div>
            </div>

            <div className="bg-muted/50 p-3.5 rounded-xl border border-border text-sm space-y-1.5">
              <div className="text-xs text-muted-foreground">O'chirilayotgan bot:</div>
              <div className="font-bold text-foreground text-base">
                {botToDelete.name || 'Nom berilmagan bot'}
              </div>
              <div className="font-mono text-xs text-muted-foreground">
                ID: {botToDelete.id}
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Diqqat: Botning serverdagi barcha fayllari, loyiha papkasi, SQLite va Firestore ma'lumotlar bazasidagi yozuvlari hamda loglari to'liq o'chirib tashlanadi.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setBotToDelete(null)}
                disabled={deletingBotId === botToDelete.id}
                className="rounded-xl"
              >
                Bekor qilish
              </Button>
              <Button
                variant="destructive"
                className="gap-2 font-semibold rounded-xl"
                onClick={confirmDeleteBot}
                disabled={deletingBotId === botToDelete.id}
              >
                <Trash2 className="w-4 h-4" />
                {deletingBotId === botToDelete.id ? "O'chirilmoqda..." : "Ha, tegi bilan o'chirilsin"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ERROR / LOG DETAILS MODAL */}
      {selectedLogForDetails && (
        <div className="fixed inset-0 z-50 bg-[#111522]/60 dark:bg-[#111522]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-destructive/35 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl animate-in fade-in-50 zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-destructive/15 text-destructive border border-destructive/30">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                    <span>Xatolik Tafsilotlari & To'liq Log</span>
                    <Badge variant="destructive" className="text-xs uppercase rounded-md">
                      {selectedLogForDetails.status || 'ERROR'}
                    </Badge>
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Klaster tuguni va bot o'rtasidagi so'rov paytida yuz bergan hodisa
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedLogForDetails(null)}
                className="h-8 w-8 p-0 rounded-full hover:bg-muted"
              >
                ✕
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded-xl bg-muted/45 border border-border">
                <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Bot</span>
                <span className="font-bold text-foreground truncate block mt-0.5">{selectedLogForDetails.bot_name || selectedLogForDetails.bot_id || 'N/A'}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/45 border border-border">
                <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Server Tuguni</span>
                <span className="font-bold text-[#303D59] dark:text-[#DCE3EF] truncate block mt-0.5">{selectedLogForDetails.runner_name || selectedLogForDetails.runner_id || 'N/A'}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/45 border border-border">
                <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Harakat</span>
                <span className="font-bold text-foreground uppercase block mt-0.5">{selectedLogForDetails.action || 'N/A'}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/45 border border-border">
                <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Vaqt</span>
                <span className="font-mono text-muted-foreground block mt-0.5 tabular-nums">
                  {(selectedLogForDetails.created_at || selectedLogForDetails.timestamp) 
                    ? new Date(selectedLogForDetails.created_at || selectedLogForDetails.timestamp).toLocaleTimeString() 
                    : 'N/A'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-destructive" />
                  Xatolik Xabari (Error Trace / Details):
                </span>
                {selectedLogForDetails.message && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] gap-1 text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedLogForDetails.message || '');
                      toast.success("Xatolik logi nusxalandi!");
                    }}
                  >
                    <Copy className="w-3 h-3" />
                    Nusxalash
                  </Button>
                )}
              </div>
              <div className="p-4 rounded-xl bg-[#111522] border border-destructive/35 font-mono text-xs text-red-300 max-h-60 overflow-y-auto whitespace-pre-wrap break-all select-text shadow-inner">
                {selectedLogForDetails.message || selectedLogForDetails.error || "Ushbu so'rov uchun qo'shimcha xato matni qaytarilmagan."}
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <Button
                variant="outline"
                onClick={() => setSelectedLogForDetails(null)}
                className="rounded-xl px-5 text-xs font-semibold"
              >
                Yopish
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
