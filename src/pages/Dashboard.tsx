import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Plus, Play, Square, Bot as BotIcon, RefreshCcw, FileUp, Terminal, Activity, FileText, Trash2, Search, Copy, Check, Radio, Clock, Shield, Cpu, Filter, X, ArrowLeft, ArrowRight, Key, Eye, EyeOff, Settings, Sliders, Database, Github, Send, ExternalLink, Sparkles, Wand2, AlertTriangle, Mail, Zap, Crown, FolderOpen, Globe, Pencil, Layers, Loader2 } from 'lucide-react';
import { collection, query, where, onSnapshot, addDoc, doc, serverTimestamp } from 'firebase/firestore';
import { GithubAuthProvider, signInWithPopup, linkWithPopup, sendEmailVerification } from 'firebase/auth';
import { safeSetDoc, safeUpdateDoc, safeDeleteDoc, isFirestoreQuotaExhausted } from '../lib/safeFirestore';
import { db, auth, githubProvider, browserPopupRedirectResolver } from '../lib/firebase';
import type { Bot, BotStatus, BotLog, Project } from '../types';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';import { useFeedback } from '../context/FeedbackContext';
import { WebHostingSection } from '../components/WebHostingSection';
import { TerminalModal } from '../components/TerminalModal';
import {
  DEFAULT_USD_TO_UZS,
  PAID_PLAN_META,
  buildUpgradeTelegramUrl,
  fetchUsdToUzsRate,
  getFormattedPlanUzs,
  notifySubscriptionRequest,
  roundUzs,
} from '../lib/subscription';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { openFeedback } = useFeedback();
  const [usdToUzs, setUsdToUzs] = useState<number>(DEFAULT_USD_TO_UZS);

  useEffect(() => {
    fetchUsdToUzsRate().then(rate => setUsdToUzs(rate));
  }, []);
  const [bots, setBots] = useState<Bot[]>([]);
  const deletedBotIdsRef = useRef<Set<string>>(new Set());
  const logsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const repoFetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [customGithubName, setCustomGithubName] = useState('');
  const [autoStartGithub, setAutoStartGithub] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [githubToken, setGithubToken] = useState(() => localStorage.getItem('cloudbot_github_token') || '');
  const [userRepos, setUserRepos] = useState<any[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');

  const fetchUserRepos = async (tokenToUse?: string) => {
    const activeToken = tokenToUse || githubToken;
    if (!activeToken) return;
    setLoadingRepos(true);
    try {
      const userAuthToken = await user?.getIdToken();
      const res = await fetch(`/api/github/repos?token=${encodeURIComponent(activeToken)}`, {
        headers: { 'Authorization': `Bearer ${userAuthToken}` }
      });
      const data = await res.json();
      if (res.ok && data.repos) {
        setUserRepos(data.repos);
      } else {
        toast.error(data.error || "Repozitoriyalarni yuklab bo'lmadi");
      }
    } catch (e: any) {
      toast.error("GitHub API xatoligi: " + e.message);
    } finally {
      setLoadingRepos(false);
    }
  };

  useEffect(() => {
    if (githubToken) {
      localStorage.setItem('cloudbot_github_token', githubToken);
    }
  }, [githubToken]);

  useEffect(() => {
    return () => {
      if (repoFetchTimerRef.current) clearTimeout(repoFetchTimerRef.current);
      if (logsIntervalRef.current) clearInterval(logsIntervalRef.current);
    };
  }, []);

  // Trigger feedback popup for newly registered users
  useEffect(() => {
    if (!user) return;
    const isNewSignup =
      localStorage.getItem('botly_trigger_signup_feedback') === 'true' ||
      localStorage.getItem(`botly_new_signup_${user.uid}`) === 'true';
    const alreadyShown = localStorage.getItem(`feedback_shown_signup_${user.uid}`) === 'true';

    if (isNewSignup && !alreadyShown) {
      const timer = setTimeout(() => {
        openFeedback(0, {
          title: "Platformamizga xush kelibsiz! ✨",
          subtitle: "Botly haqidagi dastlabki fikr yoki taassurotingizni bildiring"
        });
        localStorage.removeItem('botly_trigger_signup_feedback');
        localStorage.removeItem(`botly_new_signup_${user.uid}`);
        localStorage.setItem(`feedback_shown_signup_${user.uid}`, 'true');
      }, 1500);

      return () => clearTimeout(timer);
    }
  }, [user, openFeedback]);

  const handleConnectGithub = async () => {
    try {
      let token = '';

      if (auth.currentUser) {
        try {
          const res = await linkWithPopup(auth.currentUser, githubProvider, browserPopupRedirectResolver);
          const cred = GithubAuthProvider.credentialFromResult(res);
          if (cred?.accessToken) {
            token = cred.accessToken;
          }
        } catch (linkErr: any) {
          const credFromErr = GithubAuthProvider.credentialFromError(linkErr);
          if (credFromErr?.accessToken) {
            token = credFromErr.accessToken;
          } else if (linkErr.code === 'auth/popup-blocked' || linkErr.code === 'auth/cancelled-popup-request') {
            toast.warning(
              "Brauzeringizda qalqib chiquvchi oyna (popup) bloklandi. Iltimos brauzer ruxsatini bering yoki quyidagi maydonga GitHub Personal Access Token (PAT) kiriting.",
              { duration: 6000 }
            );
            return;
          } else if (linkErr.code === 'auth/operation-not-allowed') {
            toast.info(
              "Firebase da GitHub OAuth sozlanmagan. Iltimos, 'GitHub Token Olish' tugmasidan token oling va pastdagi maydonga kiriting.",
              { duration: 6000 }
            );
            return;
          } else if (linkErr.code === 'auth/popup-closed-by-user') {
            toast.info("GitHub ulanish oynasi yopildi.");
            return;
          } else {
            // Fallback to signInWithPopup
            try {
              const signRes = await signInWithPopup(auth, githubProvider, browserPopupRedirectResolver);
              const cred = GithubAuthProvider.credentialFromResult(signRes);
              if (cred?.accessToken) {
                token = cred.accessToken;
              }
            } catch (signErr: any) {
              const credFromSignErr = GithubAuthProvider.credentialFromError(signErr);
              if (credFromSignErr?.accessToken) {
                token = credFromSignErr.accessToken;
              } else if (signErr.code === 'auth/popup-blocked' || signErr.code === 'auth/cancelled-popup-request') {
                toast.warning(
                  "Brauzer qalqib chiquvchi oynani (popup) blokladi. Iltimos brauzer manzil satridagi qulf/qalqon belgisidan pop-up ga ruxsat bering yoki GitHub Token (PAT) kiriting.",
                  { duration: 6000 }
                );
                return;
              } else if (signErr.code === 'auth/operation-not-allowed') {
                toast.info(
                  "Firebase da GitHub OAuth sozlanmagan. Iltimos, 'GitHub Token Olish' tugmasidan token oling va pastdagi maydonga kiriting.",
                  { duration: 6000 }
                );
                return;
              } else {
                if (signErr.code === 'auth/popup-closed-by-user') {
                  toast.info("GitHub ulanish oynasi yopildi.");
                  return;
                }
                toast.error("GitHub ulanishida xatolik: " + (signErr.message || signErr));
                return;
              }
            }
          }
        }
      } else {
        try {
          const res = await signInWithPopup(auth, githubProvider, browserPopupRedirectResolver);
          const cred = GithubAuthProvider.credentialFromResult(res);
          if (cred?.accessToken) {
            token = cred.accessToken;
          }
        } catch (signErr: any) {
          const credFromSignErr = GithubAuthProvider.credentialFromError(signErr);
          if (credFromSignErr?.accessToken) {
            token = credFromSignErr.accessToken;
          } else if (signErr.code === 'auth/popup-blocked' || signErr.code === 'auth/cancelled-popup-request') {
            toast.warning(
              "Brauzer oynasi bloklandi. Iltimos brauzer sozlamalaridan ruxsat bering yoki GitHub Token (PAT) kiriting.",
              { duration: 6000 }
            );
            return;
          } else if (signErr.code === 'auth/operation-not-allowed') {
            toast.info(
              "Firebase da GitHub OAuth sozlanmagan. Iltimos, 'GitHub Token Olish' tugmasidan token oling va pastdagi maydonga kiriting.",
              { duration: 6000 }
            );
            return;
          } else {
            if (signErr.code === 'auth/popup-closed-by-user') {
              toast.info("GitHub ulanish oynasi yopildi.");
              return;
            }
            toast.error("GitHub ulanishida xatolik: " + (signErr.message || signErr));
            return;
          }
        }
      }

      if (token) {
        setGithubToken(token);
        localStorage.setItem('cloudbot_github_token', token);
        toast.success("GitHub hisobingiz ulandi! Repozitoriyalaringiz yuklanmoqda...");
        fetchUserRepos(token);
      } else {
        toast.info("GitHub hisobingiz ulandi. Shaxsiy repozitoriyalar uchun quyidagi maydonga GitHub Token (PAT) kiritishingiz mumkin.");
      }
    } catch (err: any) {
      if (err.code === 'auth/popup-blocked') {
        toast.warning("Brauzeringiz yangi oynani (popup) blokladi. Qalqib chiquvchi oynalarga ruxsat bering yoki GitHub tokenni qo'lda kiriting.");
      } else if (err.code === 'auth/operation-not-allowed') {
        toast.info(
          "Firebase da GitHub OAuth sozlanmagan. Iltimos, 'GitHub Token Olish' tugmasidan token oling va pastdagi maydonga kiriting.",
          { duration: 7000 }
        );
      } else {
        toast.error("GitHub ulanishida xatolik: " + (err.message || err));
      }
    }
  };

  // Env / Bot Token settings states
  const [envModalOpen, setEnvModalOpen] = useState(false);
  const [envModalTab, setEnvModalTab] = useState<'form' | 'raw'>('form');
  const [rawEnvText, setRawEnvText] = useState<string>('');
  const [selectedBotForEnv, setSelectedBotForEnv] = useState<Bot | null>(null);
  const [detectedEnvVars, setDetectedEnvVars] = useState<any[]>([]);
  const [envFormValues, setEnvFormValues] = useState<Record<string, string>>({});
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [isLoadingEnv, setIsLoadingEnv] = useState(false);
  const [isSavingEnv, setIsSavingEnv] = useState(false);
  const [newCustomEnvKey, setNewCustomEnvKey] = useState('');
  const [newCustomEnvVal, setNewCustomEnvVal] = useState('');

  // User subscription state
  const [userPlan, setUserPlan] = useState<'free' | 'pro' | 'vip'>('free');
  const [subExpiryDate, setSubExpiryDate] = useState<string | null>(null);
  const [scheduleInfo, setScheduleInfo] = useState<{
    plan: 'free' | 'pro' | 'vip';
    planName: string;
    startHour: string;
    endHour: string;
    currentUzbTime: string;
    isActive: boolean;
    description: string;
  } | null>(null);

  // Terminal Real-Time Logs states
  const [selectedBotForLogs, setSelectedBotForLogs] = useState<Bot | null>(null);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [botToDelete, setBotToDelete] = useState<Bot | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [botLogs, setBotLogs] = useState<{type: string, message: string, createdAt: string}[]>([]);
  const [isLogsLoading, setIsLogsLoading] = useState(false);
  const [nowTime, setNowTime] = useState<number>(Date.now());
  const [logSearchFilter, setLogSearchFilter] = useState('');
  const [logCategory, setLogCategory] = useState<'all' | 'run' | 'deploy' | 'system'>('all');
  const [autoScroll, setAutoScroll] = useState(true);
  const [isCopied, setIsCopied] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>('');
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Live timer tick for Uptime update (throttled when tab is inactive)
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setNowTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!user) return;

    const isOwner = user.email === 'ismoilovshohjahon750@gmail.com' || user.uid === 'xTfDiBqv28YWG2MjTnyzDZeFTRm1';
    if (isOwner) {
      setUserPlan('vip');
      setSubExpiryDate('Cheksiz (Umrbod VIP)');
    }

    const checkAndHandleExpiration = (data: any): 'free' | 'pro' | 'vip' => {
      if (isOwner) return 'vip';
      const plan = (data?.plan as 'free' | 'pro' | 'vip') || 'free';
      if (plan === 'free') {
        setSubExpiryDate(null);
        return 'free';
      }

      let dueDate: Date | null = null;
      if (data?.dueDateISO) {
        dueDate = new Date(data.dueDateISO);
      } else if (data?.dueDateFormatted && typeof data.dueDateFormatted === 'string') {
        const m = data.dueDateFormatted.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?/);
        if (m) {
          dueDate = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10), m[4] ? parseInt(m[4], 10) : 23, m[5] ? parseInt(m[5], 10) : 59);
        }
      } else if (data?.assignedAt || data?.updatedAt) {
        const ass = new Date(data.assignedAt || data.updatedAt);
        if (!isNaN(ass.getTime())) {
          dueDate = new Date(ass.getTime() + 31 * 24 * 60 * 60 * 1000); // 31 kun
        }
      }

      if (dueDate && !isNaN(dueDate.getTime())) {
        if (Date.now() >= dueDate.getTime()) {
          // 31 kunlik muddat tugagan! Avtomatik ravishda bepulga tushirish
          console.log("[Subscription Expired]: 31 kun muddat tugadi, avtomatik bepul tarifga o'tkazildi");
          setSubExpiryDate(null);
          safeSetDoc(doc(db, 'subscriptions', user.uid), {
            plan: 'free',
            dueDateISO: null,
            dueDateFormatted: null,
            expiredAt: new Date().toISOString(),
            expiredFromPlan: plan,
            updatedAt: new Date().toISOString()
          }, { merge: true }).catch(() => {});

          user.getIdToken().then(t => {
            fetch('/api/user/subscription', { headers: { 'Authorization': `Bearer ${t}` } }).catch(() => {});
          });

          toast.info(`Sizning 31 kunlik ${plan.toUpperCase()} obuna muddatingiz tugadi va hisobingiz bepul tarifga o'tkazildi.`, { duration: 6000 });
          return 'free';
        } else {
          setSubExpiryDate(data.dueDateFormatted || dueDate.toLocaleDateString('uz-UZ'));
        }
      }

      return plan;
    };

    const fetchSubFromApi = async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/user/subscription', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.plan) {
            const finalPlan = checkAndHandleExpiration(data);
            setUserPlan(isOwner ? 'vip' : finalPlan);
          }
        }
      } catch (e) {}
    };

    fetchSubFromApi();

    if (isFirestoreQuotaExhausted()) return;

    const subRef = doc(db, 'subscriptions', user.uid);
    let unsubSub = () => {};
    unsubSub = onSnapshot(subRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        const finalPlan = checkAndHandleExpiration(data);
        setUserPlan(isOwner ? 'vip' : finalPlan);
      } else {
        setUserPlan(isOwner ? 'vip' : 'free');
        if (!isOwner) setSubExpiryDate(null);
      }
    }, (err: any) => {
      fetchSubFromApi();
      if (err?.code === 'resource-exhausted' || err?.code === 'unavailable') {
        unsubSub();
      }
    });
    return () => unsubSub();
  }, [user]);

  const maxBotsAllowed = userPlan === 'vip' ? 30 : userPlan === 'pro' ? 10 : 2;
  const maxServicesPerProject = 2;

  // Projects workspace state
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedProjectId = searchParams.get('project');
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [maxProjectsAllowed, setMaxProjectsAllowed] = useState<number>(2);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [projectFormError, setProjectFormError] = useState<string | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [isDeletingProject, setIsDeletingProject] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState<Project | null>(null);
  const [editProjectName, setEditProjectName] = useState('');
  const [editProjectDesc, setEditProjectDesc] = useState('');
  const [isSavingProjectEdit, setIsSavingProjectEdit] = useState(false);
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);

  const computedMaxProjects = userPlan === 'vip' ? 15 : userPlan === 'pro' ? 5 : 2;
  const effectiveMaxProjects = userPlan === 'free'
    ? 2
    : Math.max(2, maxProjectsAllowed === computedMaxProjects ? maxProjectsAllowed : computedMaxProjects);

  const fetchProjects = useCallback(async () => {
    if (!user) {
      setProjectsLoading(false);
      return;
    }
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/projects', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(Array.isArray(data.projects) ? data.projects : []);
        if (data.userPlan === 'free' || data.userPlan === 'pro' || data.userPlan === 'vip') {
          setUserPlan(data.userPlan);
        }
        if (typeof data.maxProjects === 'number') {
          setMaxProjectsAllowed(data.maxProjects);
        }
      }
    } catch (err) {
      console.warn('Projects fetch warning:', err);
    } finally {
      setProjectsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects, userPlan]);

  const selectedProject = useMemo(
    () => (selectedProjectId ? projects.find((p) => p.id === selectedProjectId) || null : null),
    [projects, selectedProjectId]
  );

  // If URL references a missing/deleted project after loading, return to list
  useEffect(() => {
    if (!projectsLoading && selectedProjectId && !selectedProject) {
      setSearchParams({}, { replace: true });
    }
  }, [projectsLoading, selectedProjectId, selectedProject, setSearchParams]);

  // Bots belonging to the currently opened project (merge live runtime status from `bots` state)
  const selectedProjectBots = useMemo(() => {
    if (!selectedProject) return [];
    const liveMap = new Map<string, Bot>();
    bots.forEach((b) => liveMap.set(b.id, b));

    const projectBotIds = new Set<string>();
    const result: Bot[] = [];

    (selectedProject.bots || []).forEach((pb) => {
      if (deletedBotIdsRef.current.has(pb.id)) return;
      projectBotIds.add(pb.id);
      const live = liveMap.get(pb.id);
      result.push(live ? { ...pb, ...live } : pb);
    });

    bots.forEach((b) => {
      if (
        !projectBotIds.has(b.id) &&
        !deletedBotIdsRef.current.has(b.id) &&
        b.projectId === selectedProject.id
      ) {
        result.push(b);
      }
    });

    return result;
  }, [selectedProject, bots]);

  const selectedProjectSitesCount = selectedProject?.sitesCount || 0;
  const selectedProjectServicesCount = selectedProjectBots.length + selectedProjectSitesCount;
  const totalServicesCount = useMemo(
    () => projects.reduce((sum, p) => sum + (p.servicesCount || 0), 0),
    [projects]
  );
  const totalRunningBotsCount = useMemo(
    () => bots.filter((b) => b.status === 'running').length,
    [bots]
  );

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanName = newProjectName.trim();
    if (!cleanName) {
      setProjectFormError('Loyiha nomini kiriting');
      return;
    }
    if (projects.length >= effectiveMaxProjects) {
      setProjectFormError(
        userPlan === 'free'
          ? "Bepul tarifda maksimal 2 ta loyiha yaratish mumkin. Ko'proq loyiha uchun tarifingizni yangilang."
          : `Tarifingizda maksimal ${effectiveMaxProjects} ta loyiha yaratish mumkin.`
      );
      return;
    }
    setProjectFormError(null);
    setIsCreatingProject(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: cleanName,
          description: newProjectDesc.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Loyiha yaratib bo'lmadi");
      const created: Project = data.project;
      setProjects((prev) => [created, ...prev]);
      setNewProjectName('');
      setNewProjectDesc('');
      setIsCreateProjectOpen(false);
      toast.success(`"${created.name}" loyihasi yaratildi`);
      setSearchParams({ project: created.id });
    } catch (err: any) {
      setProjectFormError(err?.message || "Loyiha yaratishda xatolik");
    } finally {
      setIsCreatingProject(false);
    }
  };

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectToEdit || !user) return;
    const cleanName = editProjectName.trim();
    if (!cleanName) return;
    setIsSavingProjectEdit(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/projects/${projectToEdit.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: cleanName,
          description: editProjectDesc.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Loyihani yangilab bo'lmadi");
      toast.success('Loyiha yangilandi');
      setProjectToEdit(null);
      await fetchProjects();
    } catch (err: any) {
      toast.error(err?.message || "Xatolik yuz berdi");
    } finally {
      setIsSavingProjectEdit(false);
    }
  };

  const handleConfirmDeleteProject = async () => {
    if (!projectToDelete || !user) return;
    setIsDeletingProject(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/projects/${projectToDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Loyihani o'chirib bo'lmadi");

      const removedBotIds: string[] = Array.isArray(data.deletedBotIds) ? data.deletedBotIds : [];
      removedBotIds.forEach((id) => deletedBotIdsRef.current.add(id));
      if (removedBotIds.length > 0) {
        setBots((prev) => prev.filter((b) => !removedBotIds.includes(b.id)));
        if (selectedBotForLogs && removedBotIds.includes(selectedBotForLogs.id)) {
          closeBotLogs();
        }
        if (selectedBotForEnv && removedBotIds.includes(selectedBotForEnv.id)) {
          setEnvModalOpen(false);
          setSelectedBotForEnv(null);
        }
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectToDelete.id));
      if (selectedProjectId === projectToDelete.id) {
        setSearchParams({});
      }
      toast.success(`"${projectToDelete.name}" loyihasi o'chirildi`);
      setProjectToDelete(null);
    } catch (err: any) {
      toast.error(err?.message || "O'chirishda xatolik yuz berdi");
    } finally {
      setIsDeletingProject(false);
    }
  };

  useEffect(() => {
    if (autoScroll && selectedBotForLogs && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [botLogs, autoScroll, selectedBotForLogs]);

  const fetchLogs = async (botId: string) => {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/bots/${botId}/logs`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) return;
      const data = await response.json();
      setBotLogs(data.logs || []);
      setLastRefreshedAt(new Date().toLocaleTimeString());
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        console.warn("Logs poll info:", e?.message || e);
      }
    }
  };

  const openBotLogs = async (bot: Bot) => {
    setSelectedBotForLogs(bot);
    setIsLogsLoading(true);
    setLogSearchFilter('');
    setLogCategory('all');
    await fetchLogs(bot.id);
    setIsLogsLoading(false);

    // Poll logs every 3 seconds (pauses automatically if browser tab is in background)
    if (logsIntervalRef.current) clearInterval(logsIntervalRef.current);
    logsIntervalRef.current = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchLogs(bot.id);
    }, 3000);
  };

  const closeBotLogs = () => {
    if (logsIntervalRef.current) {
      clearInterval(logsIntervalRef.current);
      logsIntervalRef.current = null;
    }
    setIsTerminalOpen(false);
    setSelectedBotForLogs(null);
    setBotLogs([]);
  };

  const handleClearLogs = async (botId: string) => {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/bots/${botId}/logs/clear`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        setBotLogs([]);
        toast.success("Loglar muvaffaqiyatli tozalandi");
      } else {
        toast.error("Loglarni tozalab bo'lmadi");
      }
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const [isFixingErrors, setIsFixingErrors] = useState(false);

  const handleFixBotErrors = async (bot: Bot) => {
    if (!user) {
      toast.error("Iltimos, tizimga kiring!");
      return;
    }
    setIsFixingErrors(true);
    toast.loading("Botly AI koddagi barcha xatoliklarni tekshirmoqda va tuzatmoqda...", { id: 'ai-fix-toast' });
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/bots/${bot.id}/fix-errors`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Xatolikni tuzatishda muammo yuz berdi", { id: 'ai-fix-toast', duration: 6000 });
        return;
      }
      toast.success(`✨ ${data.message || "Xatoliklar muvaffaqiyatli tuzatildi!"}`, { id: 'ai-fix-toast', duration: 6000 });
      if (data.explanation) {
        toast.info(`Tafsilot: ${data.explanation.slice(0, 150)}...`, { duration: 8000 });
      }
      // Refresh logs
      await fetchLogs(bot.id);
    } catch (err: any) {
      toast.error(err?.message || "Server bilan bog'lanishda xatolik", { id: 'ai-fix-toast' });
    } finally {
      setIsFixingErrors(false);
    }
  };

  const copyAllLogs = () => {
    if (botLogs.length === 0) return;
    const fullText = botLogs.map(l => `[${new Date(l.createdAt).toLocaleTimeString()}] [${l.type.toUpperCase()}] ${l.message}`).join('\n');
    navigator.clipboard.writeText(fullText);
    setIsCopied(true);
    toast.success("Barcha loglar buferga nusxalandi!");
    setTimeout(() => setIsCopied(false), 2000);
  };

  const getUptimeString = (bot: Bot): string => {
    if (bot.status !== 'running') return "To'xtatilgan";
    
    const startTimeStr = bot.uptimeStart || bot.createdAt;
    if (!startTimeStr) return "Faol";

    let start = 0;
    if (typeof startTimeStr === 'object' && (startTimeStr as any).toDate) {
      start = (startTimeStr as any).toDate().getTime();
    } else if (typeof startTimeStr === 'object' && (startTimeStr as any).seconds) {
      start = (startTimeStr as any).seconds * 1000;
    } else {
      start = new Date(startTimeStr).getTime();
    }

    if (isNaN(start) || start <= 0) return "Ishlamoqda";

    const diffMs = Math.max(0, nowTime - start);
    const seconds = Math.floor(diffMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days} kun ${hours % 24} soat ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours} soat ${minutes % 60} daq ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes} daq ${seconds % 60}s`;
    } else {
      return `${seconds} sek`;
    }
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchFromApi = async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/bots', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.bots && isMounted) {
            const validBots = (data.bots as Bot[]).filter(b => 
              (!b.userId || b.userId === user.uid) && !deletedBotIdsRef.current.has(b.id)
            );
            setBots(prev => {
              const map = new Map<string, Bot>();
              // Keep previous user bots
              prev.forEach(b => {
                if ((!b.userId || b.userId === user.uid) && !deletedBotIdsRef.current.has(b.id)) {
                  map.set(b.id, b);
                }
              });
              // Merge API runtime data
              validBots.forEach(b => {
                if (map.has(b.id)) {
                  map.set(b.id, { ...map.get(b.id)!, ...b });
                } else {
                  map.set(b.id, b);
                }
              });
              return Array.from(map.values());
            });
          }
          if (data.userPlan && isMounted) {
            setUserPlan(data.userPlan);
          }
          if (data.schedule && isMounted) {
            setScheduleInfo(data.schedule);
          }
        }
      } catch (err) {
        console.warn('API bots fetch warning:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    // First, try loading via API immediately
    fetchFromApi();

    // Safety fallback: never keep Dashboard on full-screen loading for more than 500ms
    const fallbackTimer = setTimeout(() => {
      if (isMounted) setLoading(false);
    }, 500);

    const q = query(collection(db, 'bots'), where('userId', '==', user.uid));
    let unsubscribe = () => {};
    try {
      unsubscribe = onSnapshot(q, (snapshot) => {
        const botsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Bot))
          .filter(b => !deletedBotIdsRef.current.has(b.id));
        if (isMounted) {
          setBots(prev => {
            const map = new Map<string, Bot>();
            // Add primary firestore bots
            botsData.forEach(b => map.set(b.id, b));
            // Merge existing runtime status from API
            prev.forEach(b => {
              if (map.has(b.id)) {
                map.set(b.id, { ...b, ...map.get(b.id)! });
              } else if (b.userId === user.uid || (user.email && b.userEmail === user.email)) {
                map.set(b.id, b);
              }
            });
            return Array.from(map.values()).filter(b => !deletedBotIdsRef.current.has(b.id));
          });
        }
        if (isMounted) setLoading(false);
      }, (error: any) => {
        console.warn("Firestore bots listener notice:", error?.message || error);
        if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') {
          unsubscribe();
        }
        fetchFromApi();
        if (isMounted) setLoading(false);
      });
    } catch (e) {
      console.warn("Firestore subscription catch:", e);
      fetchFromApi();
      if (isMounted) setLoading(false);
    }

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchFromApi();
    }, 8000);

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchFromApi();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimer);
      unsubscribe();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !user) return;

    if (!selectedProject) {
      toast.error("Avval loyiha tanlang yoki yarating");
      return;
    }

    if (selectedProjectServicesCount >= maxServicesPerProject) {
      toast.error(`Har bir loyihada maksimal ${maxServicesPerProject} ta servis (bot yoki web sayt) ishga tushirish mumkin.`);
      return;
    }

    if (totalServicesCount >= maxBotsAllowed) {
      toast.error(
        userPlan === 'free'
          ? `Bepul limit tugadi (${totalServicesCount}/${maxBotsAllowed} ta servis). Pro/VIP tarifga o'ting yoki 2 ta servisdan bittasini o'chiring.`
          : `Sizning tarifingizda (${userPlan.toUpperCase()} - maks ${maxBotsAllowed} ta servis) limitga yetdingiz. Tarifingizni yangilang yoki mavjud servislardan birini o'chiring.`
      );
      return;
    }

    setIsUploading(true);
    try {
      // Create a Firestore document reference first to predetermine the ID
      const docRef = doc(collection(db, 'bots'));
      const botId = docRef.id;

      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', uploadName);
      formData.append('projectId', selectedProject.id);

      const token = await user.getIdToken();
      const response = await fetch(`/api/bots/upload?id=${botId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-client-bot-count': bots.length.toString()
        },
        body: formData
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error);

      const nowIso = new Date().toISOString();
      // Save to Firestore using the exact same ID so SQLite and Firestore match perfectly
      await safeSetDoc(docRef, {
        userId: user.uid,
        userEmail: user.email || '',
        projectId: selectedProject.id,
        name: result.data.name,
        language: result.data.language,
        status: 'stopped',
        entryPoint: result.data.entryPoint,
        createdAt: serverTimestamp(),
        uptimeStart: null
      }, { merge: true });

      setBots((prev) => {
        const exists = prev.some((b) => b.id === botId);
        const entry: Bot = {
          id: botId,
          userId: user.uid,
          projectId: selectedProject.id,
          userEmail: user.email || '',
          name: result.data.name,
          language: result.data.language,
          status: 'stopped',
          entryPoint: result.data.entryPoint,
          createdAt: nowIso,
        };
        return exists ? prev.map((b) => (b.id === botId ? { ...b, ...entry } : b)) : [entry, ...prev];
      });

      // Auto start bot process
      let started = false;
      try {
        const startRes = await fetch(`/api/bots/${botId}/action`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ action: 'start' })
        });
        if (startRes.ok) {
          started = true;
          const uptimeIso = new Date().toISOString();
          setBots((prev) => prev.map((b) => (b.id === botId ? { ...b, status: 'running', uptimeStart: uptimeIso } : b)));
          await safeUpdateDoc(docRef, { status: 'running', uptimeStart: serverTimestamp() });
        } else {
          const startErr = await startRes.json().catch(() => ({}));
          toast.warning(startErr.error || "Bot yuklandi, lekin avtomatik ishga tushmadi. Loglarni va .env sozlamalarini tekshiring.");
        }
      } catch (e) {
        toast.warning("Bot yuklandi, lekin ishga tushirishda aloqa xatoligi yuz berdi.");
      }

      if (started) {
        toast.success('Bot muvaffaqiyatli yuklandi va ishga tushirildi!');
      }
      setUploadName('');
      setFile(null);
      setIsAddServiceOpen(false);
      await fetchProjects();

      // Yangi foydalanuvchi 1 ta bot yuklagach fikrini bilish uchun baholash modali chiqadi
      const firstBotKey = `feedback_shown_first_bot_${user.uid}`;
      if (!localStorage.getItem(firstBotKey)) {
        setTimeout(() => {
          openFeedback(0, {
            title: "Botingiz muvaffaqiyatli yuklandi! 🚀",
            subtitle: "Bot yuklash tajribangiz qanday o'tdi? Botly haqida o'z fikringizni bildiring"
          });
          localStorage.setItem(firstBotKey, 'true');
        }, 1800);
      }
    } catch (error: any) {
      toast.error('Xatolik: ' + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleGithubImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl || !user) return;

    if (!selectedProject) {
      toast.error("Avval loyiha tanlang yoki yarating");
      return;
    }

    if (selectedProjectServicesCount >= maxServicesPerProject) {
      toast.error(`Har bir loyihada maksimal ${maxServicesPerProject} ta servis (bot yoki web sayt) ishga tushirish mumkin.`);
      return;
    }

    if (totalServicesCount >= maxBotsAllowed) {
      toast.error(
        userPlan === 'free'
          ? `Bepul limit tugadi (${totalServicesCount}/${maxBotsAllowed} ta servis). Pro/VIP tarifga o'ting yoki 2 ta servisdan bittasini o'chiring.`
          : `Sizning tarifingizda (${userPlan.toUpperCase()} - maks ${maxBotsAllowed} ta servis) limitga yetdingiz. Tarifingizni yangilang yoki mavjud servislardan birini o'chiring.`
      );
      return;
    }

    setIsImporting(true);
    try {
      const token = await user.getIdToken();

      // Create a Firestore document reference first to predetermine the ID
      const docRef = doc(collection(db, 'bots'));
      const botId = docRef.id;

      toast.info("GitHub repozitoriyasidan fayllar yuklanmoqda va tahlil qilinmoqda...");

      const response = await fetch('/api/bots/github-import', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'x-client-bot-count': bots.length.toString()
        },
        body: JSON.stringify({
          repoUrl,
          name: customGithubName,
          id: botId,
          projectId: selectedProject.id,
          clientBotCount: bots.length,
          githubToken
        })
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error);

      // Save to Firestore using the exact same ID so SQLite and Firestore match perfectly
      await safeSetDoc(docRef, {
        userId: user.uid,
        userEmail: user.email || '',
        projectId: selectedProject.id,
        name: result.data.name,
        language: result.data.language,
        status: 'stopped',
        entryPoint: result.data.entryPoint,
        createdAt: serverTimestamp(),
        uptimeStart: null
      }, { merge: true });

      const importedBot: Bot = {
        id: botId,
        userId: user.uid,
        projectId: selectedProject.id,
        name: result.data.name,
        language: result.data.language,
        status: 'stopped',
        entryPoint: result.data.entryPoint,
        createdAt: new Date().toISOString()
      };

      setBots((prev) => (prev.some((b) => b.id === botId) ? prev : [importedBot, ...prev]));

      if (result.data.detectedVars && result.data.detectedVars.length > 0) {
        setDetectedEnvVars(result.data.detectedVars);
        const initVals: Record<string, string> = {};
        result.data.detectedVars.forEach((v: any) => {
          initVals[v.key] = v.value || '';
        });
        setEnvFormValues(initVals);
        setRawEnvText(Object.entries(initVals).map(([k, v]) => `${k}=${v}`).join('\n'));
        setEnvModalTab('form');
        setShowPasswords({});
        setSelectedBotForEnv(importedBot);
        setEnvModalOpen(true);
        toast.success(`🔍 Kod tahlil qilindi! Telegram Bot Token va Admin ID kabi sozlamalarni kiriting.`);
      } else {
        if (autoStartGithub) {
          try {
            const startRes = await fetch(`/api/bots/${botId}/action`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ action: 'start' })
            });
            if (startRes.ok) {
              const uptimeIso = new Date().toISOString();
              setBots((prev) => prev.map((b) => (b.id === botId ? { ...b, status: 'running', uptimeStart: uptimeIso } : b)));
              await safeUpdateDoc(docRef, { status: 'running', uptimeStart: serverTimestamp() });
            }
          } catch (e) {}
        }
        toast.success(`Bot (${result.data.name}) GitHub'dan muvaffaqiyatli import qilindi (${result.data.fileCount} ta fayl)!`);
      }

      setRepoUrl('');
      setCustomGithubName('');
      setIsAddServiceOpen(false);
      await fetchProjects();

      // Yangi foydalanuvchi 1 ta bot yuklagach fikrini bilish uchun baholash modali chiqadi
      const firstBotKey = `feedback_shown_first_bot_${user.uid}`;
      if (!localStorage.getItem(firstBotKey)) {
        setTimeout(() => {
          openFeedback(0, {
            title: "Botingiz muvaffaqiyatli yuklandi! 🚀",
            subtitle: "Bot yuklash tajribangiz qanday o'tdi? Botly haqida o'z fikringizni bildiring"
          });
          localStorage.setItem(firstBotKey, 'true');
        }, 1800);
      }
    } catch (error: any) {
      toast.error('Xatolik: ' + error.message);
    } finally {
      setIsImporting(false);
    }
  };

  const openEnvModal = async (bot: Bot) => {
    if (!user) return;
    setSelectedBotForEnv(bot);
    setEnvModalOpen(true);
    setIsLoadingEnv(true);
    setEnvModalTab('form');
    setShowPasswords({});
    setNewCustomEnvKey('');
    setNewCustomEnvVal('');
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/bots/${bot.id}/env`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Sozlamalarni yuklab bo'lmadi");
      const initVals: Record<string, string> = {};

      if (data.detectedVars) {
        setDetectedEnvVars(data.detectedVars);
        data.detectedVars.forEach((v: any) => {
          initVals[v.key] = v.value || '';
        });
      }

      if (data.existingEnv) {
        Object.entries(data.existingEnv).forEach(([k, v]: [string, any]) => {
          initVals[k] = String(v ?? '');
        });
      }

      setEnvFormValues(initVals);

      if (data.rawEnv && data.rawEnv.trim()) {
        setRawEnvText(data.rawEnv);
      } else {
        const lines = Object.entries(initVals).map(([k, v]) => `${k}=${v}`);
        setRawEnvText(lines.join('\n'));
      }
    } catch (e: any) {
      toast.error("Sozlamalarni yuklashda xatolik: " + e.message);
    } finally {
      setIsLoadingEnv(false);
    }
  };

  const syncFormToRaw = () => {
    const lines = Object.entries(envFormValues).map(([k, v]) => `${k}=${v}`);
    setRawEnvText(lines.join('\n'));
  };

  const syncRawToForm = (raw: string) => {
    setRawEnvText(raw);
    const newVals: Record<string, string> = {};
    raw.split('\n').forEach(l => {
      let t = l.trim();
      if (t.startsWith('export ')) t = t.substring(7).trim();
      if (t && !t.startsWith('#') && t.includes('=')) {
        const eq = t.indexOf('=');
        const k = t.substring(0, eq).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
        const v = t.substring(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (k) newVals[k] = v;
      }
    });
    setEnvFormValues(newVals);
    setDetectedEnvVars(prev => {
      const existingKeys = new Set(prev.map(p => p.key));
      const updated = [...prev];
      Object.keys(newVals).forEach(k => {
        if (!existingKeys.has(k)) {
          updated.push({
            key: k,
            label: k,
            description: "Maxsus o'zgaruvchi",
            placeholder: "Qiymat...",
            value: newVals[k]
          });
        }
      });
      return updated;
    });
  };

  const removeEnvVariable = (keyToRemove: string) => {
    setEnvFormValues(prev => {
      const copy = { ...prev };
      delete copy[keyToRemove];
      const lines = Object.entries(copy).map(([k, v]) => `${k}=${v}`);
      setRawEnvText(lines.join('\n'));
      return copy;
    });
    setDetectedEnvVars(prev => prev.filter(v => v.key !== keyToRemove));
    toast.info(`"${keyToRemove}" o'chirildi`);
  };

  const addQuickEnvVar = (key: string, defaultVal: string = '') => {
    const cleanKey = key.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!cleanKey) return;
    setDetectedEnvVars(prev => {
      if (prev.some(x => x.key === cleanKey)) return prev;
      return [...prev, {
        key: cleanKey,
        label: cleanKey,
        description: "Qo'shilgan o'zgaruvchi",
        placeholder: "Qiymat...",
        value: defaultVal
      }];
    });
    setEnvFormValues(prev => {
      const next = { ...prev, [cleanKey]: defaultVal };
      const lines = Object.entries(next).map(([k, v]) => `${k}=${v}`);
      setRawEnvText(lines.join('\n'));
      return next;
    });
    toast.success(`"${cleanKey}" ro'yxatga qo'shildi`);
  };

  const saveBotEnv = async (shouldStartBot: boolean = false) => {
    if (!selectedBotForEnv) return;
    setIsSavingEnv(true);
    try {
      const token = await user?.getIdToken();

      const finalRawEnv = envModalTab === 'raw'
        ? rawEnvText
        : Object.entries(envFormValues).map(([k, v]) => `${k}=${v}`).join('\n');

      const payload: any = {
        envVars: envFormValues,
        rawEnv: finalRawEnv,
        autoRestart: selectedBotForEnv.status === 'running' && !shouldStartBot,
        startBot: shouldStartBot
      };

      const res = await fetch(`/api/bots/${selectedBotForEnv.id}/env`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Saqlashda xatolik yuz berdi");

      toast.success("🔑 Atrof-muhit o'zgaruvchilari (.env) muvaffaqiyatli saqlandi!");

      if (shouldStartBot) {
        const uptimeIso = new Date().toISOString();
        setBots(prev => prev.map(b => b.id === selectedBotForEnv.id ? { ...b, status: 'running', uptimeStart: uptimeIso } : b));
        await safeUpdateDoc(doc(db, 'bots', selectedBotForEnv.id), {
          status: 'running',
          uptimeStart: serverTimestamp()
        });
        toast.success("🚀 Bot yangi sozlamalar bilan ishga tushirildi!");
      }

      await fetchProjects();
      setEnvModalOpen(false);
    } catch (e: any) {
      toast.error("Xatolik: " + e.message);
    } finally {
      setIsSavingEnv(false);
    }
  };

  const toggleBot = async (bot: Bot) => {
    const prevStatus = bot.status;
    const prevUptime = bot.uptimeStart;
    const newStatus = bot.status === 'running' ? 'stopped' : 'running';
    const newUptime = newStatus === 'running' ? new Date().toISOString() : undefined;
    // Optimistic UI update
    setBots(prev => prev.map(b => b.id === bot.id ? { ...b, status: newStatus, uptimeStart: newUptime } : b));
    
    try {
      const token = await user?.getIdToken();
      const res = await fetch(`/api/bots/${bot.id}/action`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action: newStatus === 'running' ? 'start' : 'stop' })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Amalni bajarib bo'lmadi");
      }

      await safeUpdateDoc(doc(db, 'bots', bot.id), {
        status: newStatus,
        uptimeStart: newStatus === 'running' ? serverTimestamp() : null
      });
      await fetchProjects();

      toast.success(`Bot ${newStatus === 'running' ? 'ishga tushirildi' : 'to\'xtatildi'}`);
    } catch (error: any) {
      toast.error('Xatolik: ' + error.message);
      // Rollback on failure
      setBots(prev => prev.map(b => b.id === bot.id ? { ...b, status: prevStatus, uptimeStart: prevUptime } : b));
    }
  };

  const restartBot = async (bot: Bot) => {
    const prevStatus = bot.status;
    const prevUptime = bot.uptimeStart;
    // Optimistic UI update
    setBots(prev => prev.map(b => b.id === bot.id ? { ...b, status: 'running', uptimeStart: new Date().toISOString() } : b));
    
    try {
      const token = await user?.getIdToken();
      toast.info(`Bot (${bot.name}) qayta ishga tushirilmoqda...`);
      const res = await fetch(`/api/bots/${bot.id}/action`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action: 'restart' })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Qayta ishga tushirishda xatolik");
      }

      await safeUpdateDoc(doc(db, 'bots', bot.id), {
        status: 'running',
        uptimeStart: serverTimestamp()
      });
      await fetchProjects();

      toast.success(`Bot (${bot.name}) muvaffaqiyatli qayta ishga tushirildi!`);
    } catch (error: any) {
      toast.error('Xatolik: ' + error.message);
      setBots(prev => prev.map(b => b.id === bot.id ? { ...b, status: prevStatus, uptimeStart: prevUptime } : b));
    }
  };

  const openDeleteModal = (bot: Bot) => {
    setBotToDelete(bot);
  };

  const confirmDeleteBot = async () => {
    if (!botToDelete) return;
    const targetBot = botToDelete;
    const targetId = targetBot.id;
    const targetName = targetBot.name;

    // 1. Mark as deleted immediately and close dialogs (Never hang on UI)
    deletedBotIdsRef.current.add(targetId);
    setBots(prev => prev.filter(b => b.id !== targetId));
    if (selectedBotForLogs?.id === targetId) closeBotLogs();
    if (selectedBotForEnv?.id === targetId) {
      setEnvModalOpen(false);
      setSelectedBotForEnv(null);
    }
    setBotToDelete(null);
    setIsDeleting(false);

    // 2. Perform background delete operations on server and Firestore
    try {
      const token = await user?.getIdToken();
      const res = await fetch(`/api/bots/${targetId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!res.ok && res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        console.warn("Backend bot delete notice:", data);
        toast.warning(data.error || "Serverdan o'chirishda ogohlantirish yuz berdi");
      }

      // Cleanup from Firestore with safe timeout
      await safeDeleteDoc(doc(db, 'bots', targetId));
      await fetchProjects();
      toast.success(`Bot (${targetName}) muvaffaqiyatli o'chirildi`);
    } catch (error: any) {
      console.warn("Bot delete notice:", error);
      toast.success(`Bot (${targetName}) o'chirildi`);
    }
  };

  if (loading) return <div className="p-20 text-center">Yuklanmoqda...</div>;

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 md:py-12 text-foreground">
      {/* Unverified Email Warning Banner */}
      {user && !user.emailVerified && user.providerData?.some(p => p.providerId === 'password') && (
        <div className="mb-8 p-4 saas-card-warm rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#98A9C4]/20 flex items-center justify-center text-[#1E263B] dark:text-[#DCE3EF] shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <strong className="text-foreground block sm:inline font-semibold">Emailingiz ({user.email}) hali tasdiqlanmagan.</strong>{' '}
              <span className="text-muted-foreground">Botly tizimidagi barcha imkoniyatlar uchun pochtangizga borgan tasdiqlash havolasini bosing.</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  if (auth.currentUser) {
                    await sendEmailVerification(auth.currentUser, {
                      url: window.location.origin + '/dashboard',
                      handleCodeInApp: false
                    });
                    toast.success("Tasdiqlash havolasi qayta emailingizga yuborildi! Pochtani tekshiring.");
                  }
                } catch (e: any) {
                  toast.error("Xat yuborishda xatolik: " + e.message);
                }
              }}
              className="text-xs h-8 rounded-xl cursor-pointer"
            >
              Havolani qayta yuborish
            </Button>
            <Button
              size="sm"
              onClick={async () => {
                try {
                  if (auth.currentUser) {
                    await auth.currentUser.reload();
                    if (auth.currentUser.emailVerified) {
                      toast.success("Emailingiz muvaffaqiyatli tasdiqlandi!");
                      window.location.reload();
                    } else {
                      toast.warning("Emailingiz hali tasdiqlanmagan. Iltimos pochtangizdagi havolani bosing.");
                    }
                  }
                } catch (err: any) {
                  toast.error("Tekshirishda xatolik: " + err.message);
                }
              }}
              className="text-xs h-8 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold cursor-pointer"
            >
              Tekshirish
            </Button>
          </div>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-8">
        <div className="min-w-0">
          {selectedProject ? (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Loyihalarga qaytish</span>
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight truncate text-foreground">{selectedProject.name}</h1>
                <span className="text-xs font-mono font-semibold text-muted-foreground tabular-nums">
                  {selectedProjectServicesCount} / {maxServicesPerProject} servis
                </span>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => {
                    setProjectToEdit(selectedProject);
                    setEditProjectName(selectedProject.name);
                    setEditProjectDesc(selectedProject.description || '');
                  }}
                  title="Loyihani tahrirlash"
                  aria-label="Loyihani tahrirlash"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
              </div>
              <p className="text-muted-foreground text-sm">
                {selectedProject.description || "Ushbu loyihadagi botlar va web saytlarni boshqaring (maksimal 2 ta servis)"}
              </p>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground">{"Loyihalar"}</h1>
                {userPlan === 'vip' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-[#303D59] text-[#DCE3EF] dark:bg-[#536684] dark:text-[#DCE3EF] shadow-xs">
                    <Crown className="w-3.5 h-3.5" />
                    VIP ({effectiveMaxProjects} loyiha)
                  </span>
                ) : userPlan === 'pro' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] shadow-xs">
                    <Zap className="w-3.5 h-3.5" />
                    PRO ({effectiveMaxProjects} loyiha)
                  </span>
                ) : null}
              </div>
              <p className="text-muted-foreground text-sm mt-1">
                {"Barcha loyihalaringiz va har biridagi bot hamda web servislar"}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedProject ? (
            <Button
              type="button"
              onClick={() => setIsAddServiceOpen(true)}
              disabled={selectedProjectServicesCount >= maxServicesPerProject || totalServicesCount >= maxBotsAllowed}
              className="gap-2 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {totalServicesCount >= maxBotsAllowed
                  ? `Limit (${totalServicesCount}/${maxBotsAllowed})`
                  : selectedProjectServicesCount >= maxServicesPerProject
                    ? `Limit (${selectedProjectServicesCount}/${maxServicesPerProject})`
                    : "Bot qo'shish"}
              </span>
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                setProjectFormError(null);
                setIsCreateProjectOpen(true);
              }}
              className="gap-2 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{"Yangi Loyiha"}</span>
            </Button>
          )}
        </div>

        {/* Add Bot Service Dialog */}
        <Dialog open={isAddServiceOpen} onOpenChange={setIsAddServiceOpen}>
          <DialogContent className="bg-card border-border text-foreground">
            <DialogHeader>
              <DialogTitle>{"Yangi Bot Qo'shish"}</DialogTitle>
              <DialogDescription>
                {selectedProject
                  ? `"${selectedProject.name}" loyihasiga bot yuklang (${selectedProjectServicesCount}/${maxServicesPerProject} servis ishlatilgan).`
                  : "Yangi botni yuklash usulini tanlang."}
              </DialogDescription>
            </DialogHeader>

            {(selectedProjectServicesCount >= maxServicesPerProject || totalServicesCount >= maxBotsAllowed) && (
              <div className="p-3 saas-card-warm text-[#1E263B] dark:text-[#DCE3EF] text-xs rounded-xl flex items-center justify-between gap-2">
                <span>
                  {totalServicesCount >= maxBotsAllowed
                    ? userPlan === 'free'
                      ? `Bepul limit tugadi (${totalServicesCount}/${maxBotsAllowed} ta servis). Pro/VIP ga o'ting yoki 2 ta servisdan bittasini o'chiring.`
                      : `Obuna limitiga yetdingiz (${totalServicesCount}/${maxBotsAllowed} servis).`
                    : `Har bir loyihada maksimal ${maxServicesPerProject} ta servis ishga tushirish mumkin.`}
                </span>
                <a
                  href={buildUpgradeTelegramUrl({
                    currentPlan: userPlan,
                    rate: usdToUzs,
                    userEmail: user?.email,
                    userName: user?.displayName,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    const targetPlan = userPlan === 'pro' ? 'vip' : 'pro';
                    const meta = PAID_PLAN_META[targetPlan];
                    void notifySubscriptionRequest({
                      planId: meta.id,
                      planName: meta.name,
                      priceUsd: meta.priceUsd,
                      priceUzs: roundUzs(meta.priceUsd, usdToUzs),
                      starsPrice: meta.starsPrice,
                      durationLabel: meta.durationLabel,
                      currentPlan: userPlan,
                      source: 'dashboard',
                      userId: user?.uid,
                      userEmail: user?.email,
                      userName: user?.displayName,
                    });
                    toast.success(`${meta.name} ($${meta.priceUsd} / ${getFormattedPlanUzs(meta.priceUsd, usdToUzs)}) so'rovi Telegramga yuborildi`);
                  }}
                  className="underline font-bold shrink-0"
                >
                  Tarifni oshirish
                </a>
              </div>
            )}
            <Tabs defaultValue="upload" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="upload">{"Zip Fayl"}</TabsTrigger>
                <TabsTrigger value="github">GitHub</TabsTrigger>
              </TabsList>
              <TabsContent value="upload">
                <form onSubmit={handleUpload} className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{"Bot nomi"}</label>
                    <Input
                      placeholder="Mening Botim"
                      value={uploadName}
                      onChange={e => setUploadName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{"Zip Fayl"}</label>
                    <div className="border-2 border-dashed border-border rounded-2xl p-8 text-center hover:bg-secondary/50 transition-colors cursor-pointer relative">
                      <input
                        type="file"
                        accept=".zip"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        onChange={e => setFile(e.target.files?.[0] || null)}
                      />
                      <FileUp className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">
                        {file ? file.name : "Faylni tanlang yoki shu yerga tashlang"}
                      </p>
                    </div>
                  </div>
                  <Button type="submit" className="w-full bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold" disabled={isUploading || totalServicesCount >= maxBotsAllowed || selectedProjectServicesCount >= maxServicesPerProject}>
                    {totalServicesCount >= maxBotsAllowed
                      ? `Limitga yetdingiz (${totalServicesCount}/${maxBotsAllowed})`
                      : selectedProjectServicesCount >= maxServicesPerProject
                        ? `Loyiha limiti (${selectedProjectServicesCount}/${maxServicesPerProject})`
                        : isUploading
                          ? "Yuklanmoqda..."
                          : "Yuklash va Tekshirish"}
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="github" className="pt-4 space-y-4">
                <form onSubmit={handleGithubImport} className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-muted/60 border border-border space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Github className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF] shrink-0" />
                        <span className="text-xs font-semibold text-foreground">GitHub Token orqali import</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {githubToken ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono font-semibold">
                              ✓ Ulangan
                            </span>
                            <button
                              type="button"
                              onClick={() => fetchUserRepos()}
                              disabled={loadingRepos}
                              className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                              title="Repozitoriyalarni yangilash"
                            >
                              <RefreshCcw className={`w-3.5 h-3.5 ${loadingRepos ? 'animate-spin text-primary' : ''}`} />
                            </button>
                          </div>
                        ) : null}
                        <a
                          href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=Botly+Platform"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-[#DCE3EF] hover:bg-[#DCE3EF] dark:bg-[#536684]/20 dark:hover:bg-[#536684]/30 text-[#303D59] dark:text-[#DCE3EF] border border-[#536684]/40 transition-colors shrink-0"
                        >
                          Token olish (1 klik)
                          <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                        </a>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] text-muted-foreground font-medium">GitHub Personal Access Token (PAT):</label>
                      <Input
                        type="password"
                        placeholder="ghp_... yoki github_pat_..."
                        value={githubToken}
                        onChange={e => {
                          const val = e.target.value;
                          setGithubToken(val);
                          if (repoFetchTimerRef.current) clearTimeout(repoFetchTimerRef.current);
                          if (val.trim().length > 10) {
                            repoFetchTimerRef.current = setTimeout(() => fetchUserRepos(val.trim()), 500);
                          } else {
                            setUserRepos([]);
                          }
                        }}
                        className="h-8 text-xs font-mono"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Shaxsiy (private) va ommaviy repozitoriyalarni yuklash uchun yuqoridagi <b>Token olish</b> orqali olingan tokenni kiriting.
                      </p>
                    </div>
                  </div>

                  {userRepos.length > 0 && (
                    <div className="p-3.5 rounded-2xl saas-card-violet space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-[#303D59] dark:text-[#DCE3EF] flex items-center gap-1.5">
                          <span>Sizning Repozitoriyalaringiz ({userRepos.length} ta)</span>
                          <span className="text-[10px] text-muted-foreground font-normal">(Private & Public)</span>
                        </label>
                      </div>

                      <Input
                        placeholder="Repozitoriya qidirish..."
                        value={repoSearch}
                        onChange={e => setRepoSearch(e.target.value)}
                        className="h-8 text-xs"
                      />

                      <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                        {userRepos
                          .filter(r => r.name.toLowerCase().includes(repoSearch.toLowerCase()) || r.fullName.toLowerCase().includes(repoSearch.toLowerCase()))
                          .map((repo: any) => {
                            const isSelected = repoUrl === repo.url || repoUrl === repo.cloneUrl;
                            return (
                              <button
                                key={repo.id}
                                type="button"
                                onClick={() => {
                                  setRepoUrl(repo.url);
                                  setCustomGithubName(repo.name);
                                  toast.info(`"${repo.name}" tanlandi`);
                                }}
                                className={`w-full text-left p-2 rounded-xl border transition-all text-xs flex items-center justify-between ${
                                  isSelected
                                    ? 'bg-[#536684]/20 border-[#536684] text-foreground font-semibold'
                                    : 'bg-card border-border hover:bg-muted text-foreground/90'
                                }`}
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <span className={`text-[10px] font-semibold shrink-0 ${repo.private ? 'text-[#1E263B] dark:text-[#DCE3EF]' : 'text-[#303D59] dark:text-[#DCE3EF]'}`}>
                                    {repo.private ? 'Private' : 'Public'}
                                  </span>
                                  <span className="truncate font-mono">{repo.fullName}</span>
                                </div>
                                <span className="text-[10px] text-muted-foreground shrink-0 ml-2 font-mono">
                                  {repo.language}
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-sm font-medium">GitHub Repository URL</label>
                    <Input
                      placeholder="https://github.com/username/repository yoki username/repo"
                      value={repoUrl}
                      onChange={e => {
                        setRepoUrl(e.target.value);
                        if (!customGithubName && e.target.value.includes('/')) {
                          const parts = e.target.value.trim().split('/');
                          const lastPart = parts[parts.length - 1].replace('.git', '');
                          if (lastPart) setCustomGithubName(lastPart);
                        }
                      }}
                      required
                      disabled={totalServicesCount >= maxBotsAllowed || selectedProjectServicesCount >= maxServicesPerProject}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Bot Nomi <span className="text-xs text-muted-foreground">(ixtiyoriy)</span></label>
                    <Input
                      placeholder="Masalan: Aiogram Bot"
                      value={customGithubName}
                      onChange={e => setCustomGithubName(e.target.value)}
                      disabled={totalServicesCount >= maxBotsAllowed || selectedProjectServicesCount >= maxServicesPerProject}
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="autoStartGithub"
                      checked={autoStartGithub}
                      onChange={e => setAutoStartGithub(e.target.checked)}
                      className="rounded border-input accent-[#536684] h-4 w-4 cursor-pointer"
                    />
                    <label htmlFor="autoStartGithub" className="text-xs text-muted-foreground cursor-pointer select-none">
                      Import qilingandan so'ng avtomatik ishga tushirish (Auto Start)
                    </label>
                  </div>

                  <Button type="submit" className="w-full gap-2 mt-2 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold" disabled={isImporting || totalServicesCount >= maxBotsAllowed || selectedProjectServicesCount >= maxServicesPerProject}>
                    <Terminal className="w-4 h-4" />
                    {totalServicesCount >= maxBotsAllowed
                      ? `Limitga yetdingiz (${totalServicesCount}/${maxBotsAllowed})`
                      : selectedProjectServicesCount >= maxServicesPerProject
                        ? `Loyiha limiti (${selectedProjectServicesCount}/${maxServicesPerProject})`
                        : isImporting
                          ? "GitHub'dan yuklab olinmoqda..."
                          : "GitHub'dan import qilish"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
      </div>

      {!selectedProject ? (
        <div className="space-y-8">
          {/* 3-Column SaaS KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="saas-card rounded-2xl p-5">
              <div className="flex flex-row items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block">Jami Loyihalar</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight mt-1 tabular-nums font-mono">
                    {projects.length}
                    <span className="text-base font-medium text-muted-foreground"> / {effectiveMaxProjects}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {userPlan === 'free' ? 'Bepul tarifda 2 ta loyiha' : `Maksimal ${effectiveMaxProjects} ta loyiha`}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-[#98A9C4]/25 dark:bg-[#303D59]/60 flex items-center justify-center text-[#1E263B] dark:text-[#DCE3EF] shrink-0">
                  <FolderOpen className="w-5 h-5" />
                </div>
              </div>
            </Card>

            <Card className="saas-card rounded-2xl p-5">
              <div className="flex flex-row items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block">Jami Servislar</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight mt-1 tabular-nums font-mono">
                    {totalServicesCount}
                    <span className="text-base font-medium text-muted-foreground"> / {maxBotsAllowed}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {userPlan === 'free'
                      ? '2 ta bepul servis (bot yoki web sayt)'
                      : `Har bir loyihaga ${maxServicesPerProject} tagacha servis`}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/15 flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF] shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
              </div>
            </Card>

            <Card className="saas-card rounded-2xl p-5">
              <div className="flex flex-row items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 block">Faol servislar</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tracking-tight mt-1 tabular-nums font-mono">
                    {totalRunningBotsCount}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">Uzluksiz serverda ishlamoqda</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-500/12 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                  <Activity className="w-5 h-5" />
                </div>
              </div>
            </Card>
          </div>

          {/* Projects List */}
          <Card className="saas-card rounded-2xl">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
              <div className="space-y-1">
                <CardTitle>Loyihalar ro'yxati</CardTitle>
                <CardDescription className="text-xs">
                  Ichidagi botlar va web saytlarni ko'rish yoki yangi servis qo'shish uchun loyihani oching
                </CardDescription>
              </div>
              <span className="text-xs font-mono font-semibold text-muted-foreground tabular-nums shrink-0">
                {projects.length} / {effectiveMaxProjects} loyiha
              </span>
            </CardHeader>
            <CardContent className="pt-5">
              {projectsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="rounded-2xl border border-border bg-muted/40 p-4 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-muted animate-pulse shrink-0" />
                        <div className="space-y-2 flex-1">
                          <div className="h-3.5 w-2/3 rounded bg-muted animate-pulse" />
                          <div className="h-2.5 w-1/2 rounded bg-muted animate-pulse" />
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : projects.length === 0 ? (
                <div className="py-14 text-center flex flex-col items-center gap-3 max-w-sm mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-[#DCE3EF] dark:bg-[#536684]/15 flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF]">
                    <FolderOpen className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-foreground">Hozircha loyihalar yo'q</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Birinchi bepul loyihangizni yarating. Bepul tarifda jami 2 ta servis (bot yoki web sayt) joylashtirish mumkin.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setProjectFormError(null);
                      setIsCreateProjectOpen(true);
                    }}
                    className="gap-1.5 mt-1 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{"Yangi Loyiha"}</span>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-1">
                  {projects.map((project) => {
                    const botsCnt = project.botsCount || 0;
                    const sitesCnt = project.sitesCount || 0;
                    const svcCnt = botsCnt + sitesCnt;
                    const runningCnt = project.runningBotsCount || 0;
                    return (
                      <div
                        key={project.id}
                        className="group rounded-2xl border border-border bg-background/60 dark:bg-muted/20 hover:border-[#536684]/60 transition-all p-4 flex flex-col justify-between gap-4 shadow-xs"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setSearchParams({ project: project.id })}
                              className="flex items-start gap-3 min-w-0 text-left flex-1 whitespace-normal cursor-pointer"
                            >
                              <div className="w-10 h-10 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/15 flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF] shrink-0 transition-colors">
                                <FolderOpen className="w-5 h-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-bold text-foreground truncate group-hover:text-[#303D59] dark:group-hover:text-[#DCE3EF] transition-colors">
                                  {project.name}
                                </h3>
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                  {project.description || 'Bot va web sayt servislari'}
                                </p>
                              </div>
                            </button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              onClick={() => setProjectToDelete(project)}
                              title="Loyihani o'chirish"
                              aria-label={`${project.name} loyihasini o'chirish`}
                              className="text-muted-foreground hover:text-destructive shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">
                                {botsCnt} bot · {sitesCnt} web sayt
                                {runningCnt > 0 ? ` · ${runningCnt} faol` : ''}
                              </span>
                              <span className="font-mono font-semibold text-foreground tabular-nums">
                                {svcCnt} / {maxServicesPerProject}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <div className={`h-1.5 rounded-full ${svcCnt >= 1 ? 'bg-[#536684]' : 'bg-muted'}`} />
                              <div className={`h-1.5 rounded-full ${svcCnt >= 2 ? 'bg-[#536684]' : 'bg-muted'}`} />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-border">
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {new Date(project.created_at).toLocaleDateString('uz-UZ', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setSearchParams({ project: project.id })}
                            className="h-8 gap-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>Ochish</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Selected Project Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="saas-card rounded-2xl p-5">
              <div className="flex flex-row items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block">Servislar limiti</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight mt-1 tabular-nums font-mono">
                    {selectedProjectServicesCount}
                    <span className="text-base font-medium text-muted-foreground"> / {maxServicesPerProject}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">Bot va web saytlar birga hisoblanadi</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#DCE3EF] dark:bg-[#536684]/15 flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF] shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
              </div>
            </Card>

            <Card className="saas-card rounded-2xl p-5">
              <div className="flex flex-row items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 block">Botlar</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tracking-tight mt-1 tabular-nums font-mono">
                    {selectedProjectBots.length}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {selectedProjectBots.filter((b) => b.status === 'running').length} ta faol ishlamoqda
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                  <BotIcon className="w-5 h-5" />
                </div>
              </div>
            </Card>

            <Card className="saas-card rounded-2xl p-5">
              <div className="flex flex-row items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block">Web Saytlar</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight mt-1 tabular-nums font-mono">
                    {selectedProjectSitesCount}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">Statik va frontend loyihalar</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#98A9C4]/25 dark:bg-[#303D59]/60 flex items-center justify-center text-[#1E263B] dark:text-[#DCE3EF] shrink-0">
                  <Globe className="w-5 h-5" />
                </div>
              </div>
            </Card>
          </div>

          <Card className="saas-card rounded-2xl">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
              <div className="space-y-1">
                <CardTitle>{"Botlar Ro'yxati"}</CardTitle>
                <CardDescription className="text-xs">
                  Ushbu loyihaga yuklangan botlar
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsAddServiceOpen(true)}
                disabled={selectedProjectServicesCount >= maxServicesPerProject}
                className="gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Bot yuklash</span>
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{"Nomi"}</TableHead>
                    <TableHead>{"Til"}</TableHead>
                    <TableHead>{"Holat"}</TableHead>
                    <TableHead>{"Uptime"}</TableHead>
                    <TableHead className="text-right">{"Harakatlar"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedProjectBots.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                        Ushbu loyihada hali botlar yo'q
                      </TableCell>
                    </TableRow>
                  ) : (
                    selectedProjectBots.map((bot) => (
                      <TableRow key={bot.id}>
                        <TableCell className="font-semibold text-foreground">{bot.name}</TableCell>
                        <TableCell>
                          <span className="font-mono text-xs uppercase font-semibold text-muted-foreground">
                            {bot.language}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            bot.status === 'running' ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${bot.status === 'running' ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
                            {bot.status === 'running' ? "Ishlayapti" : "To'xtatilgan"}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono tabular-nums">
                          <span className={`inline-flex items-center gap-1.5 ${bot.status === 'running' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-muted-foreground'}`}>
                            <Clock className="w-3 h-3" />
                            {getUptimeString(bot)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => openBotLogs(bot)}
                              title={"Real-vaqt holati va live loglar"}
                              className="relative text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
                            >
                              <Activity className="w-4 h-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => openEnvModal(bot)}
                              title={"Bot Token va Env Sozlamalari (.env)"}
                              className="text-[#1E263B] dark:text-[#DCE3EF] hover:bg-[#98A9C4]/15"
                            >
                              <Key className="w-4 h-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => restartBot(bot)}
                              title={"Qayta yuklash"}
                              className="text-[#303D59] dark:text-[#DCE3EF] hover:bg-[#536684]/15"
                            >
                              <RefreshCcw className="w-4 h-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => toggleBot(bot)}
                              title={bot.status === 'running' ? "To'xtatish" : "Ishga tushirish"}
                            >
                              {bot.status === 'running' ? <Square className="w-4 h-4 fill-current text-rose-600 dark:text-rose-400" /> : <Play className="w-4 h-4 fill-current text-emerald-600 dark:text-emerald-400" />}
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => openDeleteModal(bot)}
                              title={"O'chirish"}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Project-scoped Web Hosting Section */}
          <WebHostingSection
            userPlan={userPlan}
            projectId={selectedProject.id}
            projectServicesCount={selectedProjectServicesCount}
            maxServicesPerProject={maxServicesPerProject}
            totalServicesCount={totalServicesCount}
            maxServicesAllowed={maxBotsAllowed}
            onSiteChange={fetchProjects}
          />
        </div>
      )}

      {/* Real-time Logs & Live Status Fullscreen Panel */}
      {selectedBotForLogs && (() => {
        const currentBot = bots.find(b => b.id === selectedBotForLogs.id) || selectedBotForLogs;
        const uptimeStr = getUptimeString(currentBot);

        const filteredLogs = (botLogs || []).filter(log => {
          if (!log) return false;
          const matchesCategory = logCategory === 'all' || log.type === logCategory;
          const msgStr = log.message ? String(log.message) : '';
          const matchesSearch = !logSearchFilter || msgStr.toLowerCase().includes(logSearchFilter.toLowerCase());
          return matchesCategory && matchesSearch;
        });

        return (
        <div className="fixed inset-0 z-50 bg-background text-foreground flex flex-col w-screen h-screen overflow-hidden p-3 sm:p-5 md:p-6 space-y-3">
          {/* Header Bar */}
          <div className="flex flex-wrap justify-between items-center gap-3 border-b border-border pb-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <Button
                size="icon"
                variant="ghost"
                onClick={closeBotLogs}
                className="h-9 w-9 rounded-xl"
                title="Orqaga / Yopish"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>

              <div className="p-2 bg-emerald-500/12 border border-emerald-500/25 rounded-xl text-emerald-700 dark:text-emerald-400">
                <Activity className="w-5 h-5" />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base sm:text-lg text-foreground">{currentBot.name}</span>
                  <span className="text-[11px] font-mono uppercase text-muted-foreground">
                    · {currentBot.language}
                  </span>
                </div>
                <p className="text-muted-foreground text-xs hidden sm:block">
                  To'liq ekran real-vaqt bot holati va jonli loglar konsoli
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                className="text-xs gap-1.5 rounded-xl h-8 px-2.5 text-[#303D59] dark:text-[#DCE3EF]"
                onClick={() => setIsTerminalOpen(true)}
                title="Linux Access Terminal"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Access Terminal</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs gap-1.5 rounded-xl h-8 px-2.5"
                onClick={copyAllLogs}
                title="Barcha loglarni nusxalash"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isCopied ? "Nusxalandi" : "Nusxalash"}</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs gap-1.5 rounded-xl h-8 px-2.5"
                onClick={() => handleClearLogs(currentBot.id)}
              >
                <span className="hidden sm:inline">Tozalash</span>
                <span className="sm:hidden">Clear</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs gap-1.5 rounded-xl h-8 px-2.5"
                onClick={() => restartBot(currentBot)}
                title="Qayta ishga tushirish"
              >
                <RefreshCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </Button>
              <Button
                size="sm"
                className={`rounded-xl h-8 text-xs font-bold gap-1.5 px-3 ${
                  currentBot.status === 'running'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522]'
                }`}
                onClick={async () => {
                  await toggleBot(currentBot);
                }}
              >
                {currentBot.status === 'running' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>To'xtatish</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Ishga tushirish</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Bot Live Metrics Bar */}
          <div className="shrink-0 grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <div className="saas-card rounded-xl p-2.5 flex items-center gap-2.5">
              <div className={`p-1.5 rounded-lg ${currentBot.status === 'running' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'}`}>
                <Radio className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-muted-foreground font-medium">Joriy Holat</div>
                <div className={`text-xs font-bold truncate ${currentBot.status === 'running' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                  {currentBot.status === 'running' ? 'Ishlayapti (Active)' : 'To\'xtatilgan'}
                </div>
              </div>
            </div>

            <div className="saas-card rounded-xl p-2.5 flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-[#DCE3EF] dark:bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF]">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-muted-foreground font-medium">Uptime (Ishlash vaqti)</div>
                <div className="text-xs font-bold text-foreground font-mono tabular-nums truncate">
                  {uptimeStr}
                </div>
              </div>
            </div>

            <div className="saas-card rounded-xl p-2.5 flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-[#DCE3EF] dark:bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF]">
                <Cpu className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-muted-foreground font-medium">Boshlang'ich fayl</div>
                <div className="text-xs font-bold text-foreground font-mono truncate">
                  {currentBot.entryPoint || 'bot.py'}
                </div>
              </div>
            </div>

            <div className="saas-card rounded-xl p-2.5 flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-[#98A9C4]/25 dark:bg-[#303D59]/60 text-[#1E263B] dark:text-[#DCE3EF]">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] text-muted-foreground font-medium">Jami loglar</div>
                <div className="text-xs font-bold text-[#1E263B] dark:text-[#DCE3EF] font-mono tabular-nums truncate">
                  {botLogs.length} ta yozuv
                </div>
              </div>
            </div>
          </div>

          {/* Log Controls & Filter Bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 py-1.5 border-b border-border">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Loglarda qidirish..."
                  value={logSearchFilter}
                  onChange={e => setLogSearchFilter(e.target.value)}
                  className="h-8 pl-8 text-xs rounded-xl"
                />
              </div>
              {logSearchFilter && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setLogSearchFilter('')}
                  className="h-8 px-2 text-xs"
                >
                  Tozalash
                </Button>
              )}
            </div>

            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border text-xs overflow-x-auto max-w-full">
              <button
                onClick={() => setLogCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors shrink-0 ${logCategory === 'all' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Barchasi ({botLogs.length})
              </button>
              <button
                onClick={() => setLogCategory('run')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors shrink-0 ${logCategory === 'run' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground hover:text-foreground'}`}
              >
                RUN ({botLogs.filter(l => l.type === 'run').length})
              </button>
              <button
                onClick={() => setLogCategory('deploy')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors shrink-0 ${logCategory === 'deploy' ? 'bg-[#536684]/20 text-[#303D59] dark:text-[#DCE3EF]' : 'text-muted-foreground hover:text-foreground'}`}
              >
                DEPLOY ({botLogs.filter(l => l.type === 'deploy').length})
              </button>
              <button
                onClick={() => setLogCategory('system')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors shrink-0 ${logCategory === 'system' ? 'bg-[#98A9C4]/20 text-[#1E263B] dark:text-[#DCE3EF]' : 'text-muted-foreground hover:text-foreground'}`}
              >
                SYSTEM ({botLogs.filter(l => l.type === 'system').length})
              </button>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setAutoScroll(!autoScroll)}
              className={`h-8 px-2.5 text-[11px] gap-1.5 rounded-xl shrink-0 ${autoScroll ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : ''}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${autoScroll ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
              <span>Avto-skroll: {autoScroll ? 'Yoqilgan' : 'O\'chirilgan'}</span>
            </Button>

            <Button
              size="sm"
              disabled={isFixingErrors}
              onClick={() => handleFixBotErrors(currentBot)}
              className="h-8 px-3 text-[11px] gap-1.5 rounded-xl bg-[#303D59] hover:bg-[#536684] text-[#DCE3EF] dark:bg-[#536684] dark:hover:bg-[#98A9C4] dark:text-[#DCE3EF] dark:hover:text-[#111522] font-bold shrink-0 shadow-xs"
              title="Bot kodi va loglaridagi xatoliklarni Botly AI orqali avtomatik tuzatish (30 token sarflanadi)"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isFixingErrors ? 'animate-spin' : ''}`} />
              <span>{isFixingErrors ? "AI tuzatmoqda..." : "Error correction (Xatoliklarni tuzatish)"}</span>
              <span className="text-[10px] font-mono opacity-80">
                · 30 token
              </span>
            </Button>
          </div>

          {/* Terminal Console View */}
          <div className="flex-1 min-h-0 overflow-y-auto bg-[#111522] text-slate-200 border border-border font-mono text-xs rounded-2xl p-3 sm:p-4 space-y-2 select-text">
            {isLogsLoading ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
                <RefreshCcw className="w-5 h-5 animate-spin text-[#303D59] dark:text-[#98A9C4]" />
                <span className="text-xs">Loglar yuklanmoqda va real-vaqt bog'lanish o'rnatilmoqda...</span>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
                <Terminal className="w-8 h-8 text-slate-600 mx-auto" />
                <div>Chop etilgan loglar mavjud emas.</div>
                <span className="text-[10px] text-slate-500 block">
                  {logSearchFilter ? "Qidiruv so'roviga mos keluvchi loglar topilmadi." : "Bot birinchi marotaba ishga tushganida barcha hodisalar shu yerda ko'rinadi."}
                </span>
              </div>
            ) : (
              filteredLogs.map((log, idx) => {
                let badgeColor = "text-[#1E263B] dark:text-[#DCE3EF] bg-[#98A9C4]/25 dark:bg-[#303D59]/60 border border-[#536684]/35";
                let prefix = "SYSTEM";
                if (log.type === "deploy") {
                  badgeColor = "text-[#DCE3EF] bg-[#536684]/15 border border-[#536684]/25";
                  prefix = "DEPLOY";
                } else if (log.type === "run") {
                  badgeColor = "text-emerald-300 bg-emerald-500/15 border border-emerald-500/25";
                  prefix = "RUN";
                }

                let logTime = '--:--:--';
                if (log.createdAt) {
                  try {
                    const d = new Date(log.createdAt);
                    if (!isNaN(d.getTime())) {
                      logTime = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                    }
                  } catch {
                    // ignore
                  }
                }

                return (
                  <div key={idx} className="flex flex-col sm:flex-row gap-1 sm:gap-2.5 hover:bg-white/5 p-2 rounded-lg border border-white/5 transition-colors items-start">
                    <div className="flex items-center gap-2 shrink-0 select-none">
                      <span className="text-[10px] text-slate-500 font-mono tabular-nums min-w-[24px]">#{idx + 1}</span>
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums min-w-[65px]">
                        {logTime}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${badgeColor}`}>
                        {prefix}
                      </span>
                    </div>
                    <pre className="flex-1 text-slate-200 whitespace-pre-wrap font-mono text-xs leading-relaxed break-words w-full overflow-x-auto">
                      {typeof log.message === 'string'
                        ? log.message.replace(/^M(?=\d{2}\s+\d{2}\s+\d{2}:\d{2})/i, '').replace(/(\s+)M(?=\d{2}\s+\d{2}\s+\d{2}:\d{2})/gi, '$1')
                        : log.message}
                    </pre>
                  </div>
                );
              })
            )}
            <div ref={logsEndRef} />
          </div>

          {/* Live Polling Footer Bar */}
          <div className="shrink-0 flex justify-between items-center text-muted-foreground text-[11px] pt-2 border-t border-border select-none">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${currentBot.status === 'running' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              <span>
                Status: <strong className="text-foreground">{currentBot.status === 'running' ? 'Active Live Polling (2.5s)' : 'To\'xtatilgan'}</strong>
                {lastRefreshedAt && <span className="ml-2 hidden sm:inline tabular-nums">· So'ngi yangilanish: {lastRefreshedAt}</span>}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Platform: CloudBot VPS Engine v2.0</span>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Bot o'chirishni tasdiqlash modali */}
      {botToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-5 text-foreground">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-rose-500/12 rounded-2xl border border-rose-500/25">
                <Trash2 className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-foreground">{"Botni o'chirish"}</h3>
                <p className="text-xs text-muted-foreground">{"Ushbu amalni ortga qaytarib bo'lmaydi"}</p>
              </div>
            </div>

            <div className="bg-muted/60 p-3.5 rounded-xl border border-border text-sm space-y-1">
              <div className="text-xs text-muted-foreground">{"O'chirilayotgan bot:"}</div>
              <div className="font-bold text-foreground text-base">
                {botToDelete.name || "Nom berilmagan bot"}
              </div>
              <div className="font-mono text-xs text-muted-foreground">
                ID: {botToDelete.id}
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {"Diqqat: Bot va uning serverdagi barcha fayllari hamda ma'lumotlar bazasidagi yozuvlari to'liq o'chirib tashlanadi."}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setBotToDelete(null)}
                disabled={isDeleting}
              >
                {"Bekor qilish"}
              </Button>
              <Button
                variant="destructive"
                className="gap-2 font-semibold"
                onClick={confirmDeleteBot}
                disabled={isDeleting}
              >
                <Trash2 className="w-4 h-4" />
                {isDeleting ? "O'chirilmoqda..." : "Ha, o'chirilsin"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bot Environment Variables & Token Configuration Modal */}
      <Dialog open={envModalOpen} onOpenChange={setEnvModalOpen}>
        <DialogContent className="max-w-2xl bg-card border-border text-foreground max-h-[92vh] flex flex-col p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 border-b border-border bg-muted/40 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#98A9C4]/25 dark:bg-[#303D59]/60 border border-[#536684]/30 rounded-xl text-[#1E263B] dark:text-[#DCE3EF]">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                    <span>Bot Sozlamalari & Muhit (.env)</span>
                    {selectedBotForEnv && (
                      <span className="text-xs font-mono font-normal text-muted-foreground">
                        · {selectedBotForEnv.name}
                      </span>
                    )}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    Telegram Bot Token, Admin ID, API kalitlar va barcha atrof-muhit parametrlarini boshqaring
                  </DialogDescription>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 mt-4 p-1 bg-muted rounded-xl border border-border">
              <button
                type="button"
                onClick={() => {
                  if (envModalTab === 'raw') syncRawToForm(rawEnvText);
                  setEnvModalTab('form');
                }}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  envModalTab === 'form'
                    ? 'bg-card text-foreground shadow-xs border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Vizual Sozlamalar (Form)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (envModalTab === 'form') syncFormToRaw();
                  setEnvModalTab('raw');
                }}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  envModalTab === 'raw'
                    ? 'bg-card text-foreground shadow-xs border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>To'g'ridan-to'g'ri .env Muharriri (Raw)</span>
              </button>
            </div>
          </DialogHeader>

          <div className="p-5 space-y-5 overflow-y-auto flex-1">
            {isLoadingEnv ? (
              <div className="py-16 text-center text-sm text-muted-foreground flex flex-col items-center justify-center gap-3">
                <div className="w-7 h-7 border-2 border-[#536684] border-t-transparent rounded-full animate-spin" />
                <span className="font-medium">Kod tahlil qilinmoqda va .env sozlamalari yuklanmoqda...</span>
              </div>
            ) : envModalTab === 'form' ? (
              <>
                <div className="saas-card-warm rounded-xl p-3.5 text-xs flex items-start gap-3">
                  <Shield className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold block text-foreground">Qulay muhit sozlamalari</span>
                    <p className="text-muted-foreground leading-relaxed text-[11.5px]">
                      Quyidagi maydonlarga kerakli qiymatlarni kiriting. Saqlaganingizda avtomatik <code className="font-mono text-[#1E263B] dark:text-[#DCE3EF] bg-muted px-1 py-0.5 rounded">.env</code> fayli yangilanadi va botingiz ushbu sozlamalar bilan ishlaydi.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Tezkor parametrlar qo'shish:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: 'BOT_TOKEN', label: '+ BOT_TOKEN' },
                      { key: 'ADMIN_ID', label: '+ ADMIN_ID' },
                      { key: 'OPENAI_API_KEY', label: '+ OPENAI_API_KEY' },
                      { key: 'GEMINI_API_KEY', label: '+ GEMINI_API_KEY' },
                      { key: 'TELEGRAM_API_ID', label: '+ TELEGRAM_API_ID' },
                      { key: 'TELEGRAM_API_HASH', label: '+ TELEGRAM_API_HASH' },
                      { key: 'CHANNEL_ID', label: '+ CHANNEL_ID' },
                      { key: 'PAYMENT_PROVIDER_TOKEN', label: '+ PROVIDER_TOKEN' }
                    ].map(chip => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => addQuickEnvVar(chip.key)}
                        className={`text-[11px] font-mono px-2.5 py-1 rounded-lg border transition-all ${
                          envFormValues[chip.key] !== undefined
                            ? 'bg-muted text-muted-foreground border-border opacity-60 cursor-default'
                            : 'bg-background text-foreground border-border hover:border-[#536684] hover:text-[#111522] dark:hover:text-[#DCE3EF]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3.5">
                  {detectedEnvVars.map((item: any) => {
                    const isPass = item.isToken || /TOKEN|SECRET|PASSWORD|KEY|HASH/i.test(item.key);
                    const isShowing = showPasswords[item.key] || false;

                    return (
                      <div
                        key={item.key}
                        className="space-y-1.5 p-3.5 rounded-xl border border-border bg-muted/30 transition-all group"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[#303D59] dark:text-[#DCE3EF] text-xs font-bold">
                              {item.key}
                            </span>
                            {item.label && item.label !== item.key && (
                              <span className="text-xs text-muted-foreground font-medium">({item.label})</span>
                            )}
                            {item.required && (
                              <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold">
                                · Majburiy *
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {isPass && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                                onClick={() => setShowPasswords(prev => ({ ...prev, [item.key]: !isShowing }))}
                                title={isShowing ? "Yashirish" : "Ko'rsatish"}
                              >
                                {isShowing ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6 text-muted-foreground hover:text-destructive opacity-70 group-hover:opacity-100 transition-opacity"
                              onClick={() => removeEnvVariable(item.key)}
                              title="O'chirish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>

                        {item.description && (
                          <p className="text-[11px] text-muted-foreground leading-tight">{item.description}</p>
                        )}

                        <Input
                          type={isPass && !isShowing ? "password" : "text"}
                          placeholder={item.placeholder || `${item.key} qiymati...`}
                          value={envFormValues[item.key] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEnvFormValues(prev => {
                              const next = { ...prev, [item.key]: val };
                              const lines = Object.entries(next).map(([k, v]) => `${k}=${v}`);
                              setRawEnvText(lines.join('\n'));
                              return next;
                            });
                          }}
                          className="font-mono text-xs"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-border space-y-2.5">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                    Maxsus O'zgaruvchi Qo'shish (Custom KEY=VALUE)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="NOM (masalan: CHANNEL_ID)"
                      value={newCustomEnvKey}
                      onChange={(e) => setNewCustomEnvKey(e.target.value.toUpperCase())}
                      className="font-mono text-xs uppercase flex-1"
                    />
                    <Input
                      placeholder="QIYMAT..."
                      value={newCustomEnvVal}
                      onChange={(e) => setNewCustomEnvVal(e.target.value)}
                      className="font-mono text-xs flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs shrink-0"
                      onClick={() => {
                        if (!newCustomEnvKey.trim()) {
                          toast.error("O'zgaruvchi nomini kiriting!");
                          return;
                        }
                        const k = newCustomEnvKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
                        addQuickEnvVar(k, newCustomEnvVal.trim());
                        setNewCustomEnvKey('');
                        setNewCustomEnvVal('');
                      }}
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Qo'shish
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>To'g'ridan-to'g'ri .env matnini tahrirlang yoki nusxalab joylang:</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[11px]"
                    onClick={() => {
                      navigator.clipboard.writeText(rawEnvText);
                      toast.success("Nusxalandi!");
                    }}
                  >
                    <Copy className="w-3 h-3 mr-1" />
                    Nusxa olish
                  </Button>
                </div>

                <div className="relative rounded-xl border border-border bg-[#111522] overflow-hidden">
                  <textarea
                    rows={14}
                    value={rawEnvText}
                    onChange={(e) => syncRawToForm(e.target.value)}
                    placeholder="KEY=VALUE"
                    className="w-full bg-transparent p-4 font-mono text-xs text-emerald-300 focus:outline-none resize-y leading-relaxed"
                    spellCheck={false}
                  />
                </div>

                <p className="text-[11px] text-muted-foreground italic">
                  Har bir qator <code className="font-mono">KEY=VALUE</code> ko'rinishida yozilishi kerak. Izohlar uchun <code className="font-mono">#</code> belgisidan foydalaning.
                </p>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-border bg-muted/40 shrink-0 flex flex-wrap gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEnvModalOpen(false)}
              className="text-xs rounded-xl"
            >
              Yopish
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSavingEnv}
              onClick={() => saveBotEnv(false)}
              className="text-xs rounded-xl font-medium"
            >
              {isSavingEnv ? "Saqlanmoqda..." : "Faqat Saqlash"}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSavingEnv}
              onClick={() => saveBotEnv(true)}
              className="text-xs rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold gap-1.5 shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isSavingEnv ? "Saqlanmoqda..." : "Saqlash va Botni Qayta Ishga Tushirish"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Interactive Linux Access Terminal Modal */}
      {isTerminalOpen && selectedBotForLogs && (
        <TerminalModal
          bot={bots.find(b => b.id === selectedBotForLogs.id) || selectedBotForLogs}
          user={user}
          onClose={() => setIsTerminalOpen(false)}
        />
      )}

      {/* Create Project Dialog */}
      <Dialog
        open={isCreateProjectOpen}
        onOpenChange={(open) => {
          if (!isCreatingProject) {
            setIsCreateProjectOpen(open);
            if (!open) setProjectFormError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF] shrink-0" />
              <span>Yangi loyiha yaratish</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Har bir loyiha ichidagi 1 ta bot yoki 1 ta web sayt = 1 ta servis. Bepul tarifda jami 2 ta servis (bot yoki web sayt) taqdim etiladi.
            </DialogDescription>
          </DialogHeader>

          {projects.length >= effectiveMaxProjects ? (
            <div className="space-y-4 py-1">
              <div className="rounded-xl saas-card-warm p-3 text-xs text-[#1E263B] dark:text-[#DCE3EF] leading-relaxed">
                {userPlan === 'free'
                  ? "Bepul tarifda maksimal 2 ta loyiha yaratish mumkin. Ko'proq loyiha ochish uchun Pro yoki VIP tarifga o'ting."
                  : `Tarifingiz limitiga yetdingiz (${projects.length}/${effectiveMaxProjects} loyiha).`}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreateProjectOpen(false)}>
                  Yopish
                </Button>
                <a
                  href={buildUpgradeTelegramUrl({
                    currentPlan: userPlan,
                    rate: usdToUzs,
                    userEmail: user?.email,
                    userName: user?.displayName,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    const targetPlan = userPlan === 'pro' ? 'vip' : 'pro';
                    const meta = PAID_PLAN_META[targetPlan];
                    void notifySubscriptionRequest({
                      planId: meta.id,
                      planName: meta.name,
                      priceUsd: meta.priceUsd,
                      priceUzs: roundUzs(meta.priceUsd, usdToUzs),
                      starsPrice: meta.starsPrice,
                      durationLabel: meta.durationLabel,
                      currentPlan: userPlan,
                      source: 'dashboard',
                      userId: user?.uid,
                      userEmail: user?.email,
                      userName: user?.displayName,
                    });
                    toast.success(`${meta.name} ($${meta.priceUsd} / ${getFormattedPlanUzs(meta.priceUsd, usdToUzs)}) so'rovi Telegramga yuborildi`);
                  }}
                >
                  <Button type="button" className="bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold">Tarifni yangilash</Button>
                </a>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="new-project-name" className="text-xs font-semibold text-foreground">
                  Loyiha nomi
                </label>
                <Input
                  id="new-project-name"
                  placeholder="Masalan: Mening do'konim"
                  value={newProjectName}
                  onChange={(e) => {
                    setNewProjectName(e.target.value);
                    setProjectFormError(null);
                  }}
                  maxLength={60}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="new-project-desc" className="text-xs font-semibold text-foreground">
                  Tavsif <span className="text-muted-foreground font-normal">(ixtiyoriy)</span>
                </label>
                <Input
                  id="new-project-desc"
                  placeholder="Qisqacha ma'lumot..."
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  maxLength={200}
                />
              </div>

              {projectFormError && (
                <p className="text-xs text-destructive">{projectFormError}</p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateProjectOpen(false)}
                  disabled={isCreatingProject}
                >
                  Bekor qilish
                </Button>
                <Button type="submit" disabled={isCreatingProject || !newProjectName.trim()} className="gap-1.5 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold">
                  {isCreatingProject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isCreatingProject ? 'Yaratilmoqda...' : 'Yaratish'}</span>
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Project Dialog */}
      <Dialog
        open={Boolean(projectToEdit)}
        onOpenChange={(open) => {
          if (!open && !isSavingProjectEdit) setProjectToEdit(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Loyihani tahrirlash</DialogTitle>
            <DialogDescription className="text-xs">
              Loyiha nomi va tavsifini yangilang.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProjectEdit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-project-name" className="text-xs font-semibold text-foreground">
                Loyiha nomi
              </label>
              <Input
                id="edit-project-name"
                value={editProjectName}
                onChange={(e) => setEditProjectName(e.target.value)}
                maxLength={60}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-project-desc" className="text-xs font-semibold text-foreground">
                Tavsif
              </label>
              <Input
                id="edit-project-desc"
                value={editProjectDesc}
                onChange={(e) => setEditProjectDesc(e.target.value)}
                maxLength={200}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProjectToEdit(null)}
                disabled={isSavingProjectEdit}
              >
                Bekor qilish
              </Button>
              <Button type="submit" disabled={isSavingProjectEdit || !editProjectName.trim()} className="gap-1.5 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold">
                {isSavingProjectEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Saqlash</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Project Confirmation Dialog */}
      <Dialog
        open={Boolean(projectToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeletingProject) setProjectToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-sm bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Loyihani o'chirish</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              <span className="font-semibold text-foreground">"{projectToDelete?.name}"</span>{' '}
              loyihasi va uning ichidagi barcha botlar ({projectToDelete?.botsCount || 0}) hamda web saytlar ({projectToDelete?.sitesCount || 0}) serverdan o'chiriladi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setProjectToDelete(null)}
              disabled={isDeletingProject}
            >
              Bekor qilish
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteProject}
              disabled={isDeletingProject}
              className="gap-1.5"
            >
              {isDeletingProject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isDeletingProject ? "O'chirilmoqda..." : "O'chirish"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
