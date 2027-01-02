import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Globe,
  Plus,
  ExternalLink,
  Trash2,
  RefreshCcw,
  Upload,
  Copy,
  Check,
  Search,
  X,
  ImagePlus,
  FileArchive,
  FileCode2,
  AlertCircle,
  Loader2,
  Lock,
  ShieldCheck,
  Zap,
  Layers,
  Link2,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  DEFAULT_USD_TO_UZS,
  PAID_PLAN_META,
  buildUpgradeTelegramUrl,
  fetchUsdToUzsRate,
  getFormattedPlanUzs,
  notifySubscriptionRequest,
  roundUzs,
} from '../lib/subscription';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './ui/table';

interface DomainDnsInstructions {
  targetHost: string;
  isApex: boolean;
  txtName: string;
  txtHostShort: string;
  txtValue: string;
  cnameName: string;
  cnameValue: string;
}

interface HostedSite {
  id: string;
  name: string;
  subdomain: string;
  status: string;
  framework?: string;
  entry_file?: string;
  web_root?: string;
  created_at: string;
  updated_at?: string;
  url: string;
  liveUrl: string;
  customDomain?: string | null;
  domainStatus?: 'none' | 'pending' | 'verified' | string;
  domainVerifyToken?: string | null;
  domainVerifiedAt?: string | null;
  domainDns?: DomainDnsInstructions | null;
}

interface WebHostingSectionProps {
  userPlan: 'free' | 'pro' | 'vip';
  projectId?: string;
  projectServicesCount?: number;
  maxServicesPerProject?: number;
  totalServicesCount?: number;
  maxServicesAllowed?: number;
  onSiteChange?: () => void;
}

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ALLOWED_SITE_EXTENSIONS = ['.zip', '.html', '.htm'];
const ALLOWED_ICON_EXTENSIONS = ['.png', '.ico', '.svg', '.jpg', '.jpeg', '.webp'];

function slugifySubdomain(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function sanitizeSubdomainInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 48);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatShortDate(dateValue?: string): string {
  if (!dateValue) return '—';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('uz-UZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function getSiteInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'W';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function getStatusDisplay(status?: string): { label: string; dotClass: string; textClass: string } {
  const normalized = (status || 'active').toLowerCase();
  if (normalized === 'error' || normalized === 'failed') {
    return { label: 'Xatolik', dotClass: 'bg-destructive', textClass: 'text-destructive' };
  }
  if (normalized === 'building' || normalized === 'pending') {
    return { label: 'Tayyorlanmoqda', dotClass: 'bg-[#536684]', textClass: 'text-[#1E263B] dark:text-[#DCE3EF]' };
  }
  if (normalized === 'stopped' || normalized === 'inactive') {
    return { label: "To'xtatilgan", dotClass: 'bg-muted-foreground', textClass: 'text-muted-foreground' };
  }
  return { label: 'Faol', dotClass: 'bg-emerald-500', textClass: 'text-emerald-600 dark:text-emerald-400' };
}

interface SiteFaviconProps {
  site: HostedSite;
  isUploading: boolean;
  onChangeIcon: () => void;
}

const SiteFavicon: React.FC<SiteFaviconProps> = ({ site, isUploading, onChangeIcon }) => {
  const [hasError, setHasError] = useState(false);
  const src = `/sites/${site.subdomain}/__site_favicon__?v=${encodeURIComponent(site.updated_at || site.id)}`;

  useEffect(() => {
    setHasError(false);
  }, [src]);

  return (
    <button
      type="button"
      onClick={onChangeIcon}
      disabled={isUploading}
      title="Ikonkani almashtirish (.png, .ico, .svg)"
      aria-label={`${site.name} ikonkasini almashtirish`}
      className="relative group/icon w-9 h-9 rounded-lg shrink-0 overflow-hidden bg-muted border border-border hover:border-[#536684]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536684]/60 cursor-pointer"
    >
      {hasError ? (
        <span className="w-full h-full flex items-center justify-center text-xs font-semibold text-foreground bg-secondary">
          {getSiteInitials(site.name)}
        </span>
      ) : (
        <img
          src={src}
          alt={site.name}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-contain p-1"
        />
      )}
      <span
        className={`absolute inset-0 bg-[#111522]/70 flex items-center justify-center transition-opacity ${
          isUploading ? 'opacity-100' : 'opacity-0 group-hover/icon:opacity-100'
        }`}
      >
        {isUploading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#303D59] dark:text-[#98A9C4]" />
        ) : (
          <ImagePlus className="w-3.5 h-3.5 text-white" />
        )}
      </span>
    </button>
  );
};

export const WebHostingSection: React.FC<WebHostingSectionProps> = ({
  userPlan,
  projectId,
  projectServicesCount,
  maxServicesPerProject = 2,
  totalServicesCount,
  maxServicesAllowed,
  onSiteChange,
}) => {
  const { user } = useAuth();
  const [usdToUzs, setUsdToUzs] = useState<number>(DEFAULT_USD_TO_UZS);
  const [sites, setSites] = useState<HostedSite[]>([]);

  useEffect(() => {
    fetchUsdToUzsRate().then(rate => setUsdToUzs(rate));
  }, []);

  const upgradeTelegramUrl = buildUpgradeTelegramUrl({
    currentPlan: userPlan,
    rate: usdToUzs,
    userEmail: user?.email,
    userName: user?.displayName,
  });

  const handleUpgradeClick = () => {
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
      source: 'web-hosting',
      userId: user?.uid,
      userEmail: user?.email,
      userName: user?.displayName,
    });
    toast.success(`${meta.name} ($${meta.priceUsd} / ${getFormattedPlanUzs(meta.priceUsd, usdToUzs)}) so'rovi Telegramga yuborildi`);
  };
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isEligible, setIsEligible] = useState(false);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [frameworkFilter, setFrameworkFilter] = useState<string>('all');
  const [copiedSiteId, setCopiedSiteId] = useState<string | null>(null);

  // Deploy dialog state
  const [isDeployOpen, setIsDeployOpen] = useState(false);
  const [siteName, setSiteName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [isSubdomainEdited, setIsSubdomainEdited] = useState(false);
  const [siteFile, setSiteFile] = useState<File | null>(null);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreviewUrl, setIconPreviewUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Favicon upload per existing site
  const [uploadingIconSiteId, setUploadingIconSiteId] = useState<string | null>(null);
  const iconFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeSiteForIcon = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Delete confirmation dialog state
  const [siteToDelete, setSiteToDelete] = useState<HostedSite | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Custom Domain dialog state
  const [domainSite, setDomainSite] = useState<HostedSite | null>(null);
  const [domainInput, setDomainInput] = useState('');
  const [domainSaving, setDomainSaving] = useState(false);
  const [domainVerifying, setDomainVerifying] = useState(false);
  const [domainRemoving, setDomainRemoving] = useState(false);
  const [domainError, setDomainError] = useState<string | null>(null);
  const [domainVerifyResult, setDomainVerifyResult] = useState<{
    verified: boolean;
    txtMatched: boolean;
    cnameMatched: boolean;
    foundA?: string[];
    foundCname?: string[];
    message: string;
  } | null>(null);
  const [copiedDnsKey, setCopiedDnsKey] = useState<string | null>(null);

  const hostPreview = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.host) {
      return `${window.location.host}/sites/`;
    }
    return 'cloudbot.uz/sites/';
  }, []);

  // Free users also get Web Hosting as part of their 2 free services (bot or website)
  const effectiveEligible = true;
  void isEligible;

  const isAccountLimitReached =
    typeof totalServicesCount === 'number' &&
    typeof maxServicesAllowed === 'number' &&
    totalServicesCount >= maxServicesAllowed;

  const isProjectLimitReached =
    Boolean(projectId) &&
    typeof projectServicesCount === 'number' &&
    projectServicesCount >= maxServicesPerProject;

  const isServiceLimitReached = isProjectLimitReached || isAccountLimitReached;

  const fetchSites = async (manual = false) => {
    if (!user) {
      setLoading(false);
      return;
    }
    if (manual) setIsRefreshing(true);
    setFetchError(null);
    try {
      const token = await user.getIdToken();
      const queryUrl = projectId
        ? `/api/web-hosting/sites?projectId=${encodeURIComponent(projectId)}`
        : '/api/web-hosting/sites';
      const res = await fetch(queryUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Saytlar ro'yxatini yuklab bo'lmadi");
      }
      const data = await res.json();
      setSites(Array.isArray(data.sites) ? data.sites : []);
      setIsEligible(Boolean(data.isEligible));
    } catch (err: any) {
      setFetchError(err?.message || "Saytlar ro'yxatini yuklashda xatolik yuz berdi");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSites();
  }, [user, projectId]);

  useEffect(() => {
    if (!iconFile) {
      setIconPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(iconFile);
    setIconPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [iconFile]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const frameworks = useMemo(() => {
    const unique = new Set<string>();
    sites.forEach((site) => {
      unique.add(site.framework?.trim() || 'Static HTML');
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [sites]);

  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sites.filter((site) => {
      const fw = site.framework?.trim() || 'Static HTML';
      if (frameworkFilter !== 'all' && fw !== frameworkFilter) return false;
      if (!q) return true;
      return (
        site.name.toLowerCase().includes(q) ||
        site.subdomain.toLowerCase().includes(q) ||
        fw.toLowerCase().includes(q)
      );
    });
  }, [sites, searchQuery, frameworkFilter]);

  const resetDeployForm = () => {
    setSiteName('');
    setSubdomain('');
    setIsSubdomainEdited(false);
    setSiteFile(null);
    setIconFile(null);
    setFormError(null);
    setIsDragOver(false);
  };

  const handleOpenDeploy = () => {
    setFormError(null);
    setIsDeployOpen(true);
  };

  const validateAndSelectSiteFile = (file: File | undefined | null) => {
    if (!file) return;
    const ext = getFileExtension(file.name);
    if (!ALLOWED_SITE_EXTENSIONS.includes(ext)) {
      setFormError("Faqat .zip, .html yoki .htm fayllarini yuklash mumkin");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError("Fayl hajmi 50 MB dan oshmasligi kerak");
      return;
    }
    setFormError(null);
    setSiteFile(file);
    if (!siteName.trim()) {
      const derived = file.name.replace(/\.[^/.]+$/, '');
      setSiteName(derived);
      if (!isSubdomainEdited) {
        setSubdomain(slugifySubdomain(derived));
      }
    }
  };

  const validateAndSelectIconFile = (file: File | undefined | null) => {
    if (!file) return;
    const ext = getFileExtension(file.name);
    if (!ALLOWED_ICON_EXTENSIONS.includes(ext)) {
      setFormError("Ikonka uchun .png, .ico, .svg, .jpg yoki .webp formatini tanlang");
      return;
    }
    setFormError(null);
    setIconFile(file);
  };

  const handleFaviconUpload = async (siteId: string, file: File) => {
    if (!user || !file) return;
    const ext = getFileExtension(file.name);
    if (!ALLOWED_ICON_EXTENSIONS.includes(ext)) {
      toast.error("Ikonka uchun .png, .ico, .svg, .jpg yoki .webp tanlang");
      return;
    }
    setUploadingIconSiteId(siteId);
    try {
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append('icon', file);
      const res = await fetch(`/api/web-hosting/sites/${siteId}/favicon`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ikonkani yangilab bo'lmadi");
      toast.success("Sayt ikonkasi yangilandi");
      fetchSites();
    } catch (err: any) {
      toast.error(err?.message || "Ikonkani yangilashda xatolik");
    } finally {
      setUploadingIconSiteId(null);
      activeSiteForIcon.current = null;
    }
  };

  const handleUploadSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!siteFile) {
      setFormError("Iltimos, .zip yoki .html fayl tanlang");
      return;
    }
    const cleanSubdomain = sanitizeSubdomainInput(subdomain).replace(/-+$/, '');
    if (!cleanSubdomain) {
      setFormError("Subdomain kiriting (faqat kichik lotin harflari, raqam va defis)");
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append('file', siteFile);
      if (iconFile) formData.append('icon', iconFile);
      if (projectId) formData.append('projectId', projectId);
      formData.append('name', siteName.trim() || siteFile.name.replace(/\.[^/.]+$/, ''));
      formData.append('subdomain', cleanSubdomain);

      const res = await fetch('/api/web-hosting/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Yuklashda xatolik yuz berdi");

      toast.success("Sayt muvaffaqiyatli joylashtirildi");
      setIsDeployOpen(false);
      resetDeployForm();
      await fetchSites();
      onSiteChange?.();
    } catch (err: any) {
      setFormError(err?.message || "Saytni joylashtirishda xatolik yuz berdi");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteSite = async () => {
    if (!siteToDelete || !user) return;
    setIsDeleting(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/web-hosting/sites/${siteToDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Saytni o'chirib bo'lmadi");
      }
      setSites((prev) => prev.filter((s) => s.id !== siteToDelete.id));
      toast.success("Sayt o'chirildi");
      setSiteToDelete(null);
      onSiteChange?.();
    } catch (err: any) {
      toast.error(err?.message || "O'chirishda xatolik yuz berdi");
    } finally {
      setIsDeleting(false);
    }
  };

  const openDomainModal = (site: HostedSite) => {
    setDomainSite(site);
    setDomainInput(site.customDomain || '');
    setDomainError(null);
    setDomainVerifyResult(null);
    setCopiedDnsKey(null);
  };

  const copyDnsText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedDnsKey(key);
      window.setTimeout(() => {
        setCopiedDnsKey((cur) => (cur === key ? null : cur));
      }, 1800);
      toast.success("Nusxalandi");
    } catch {
      toast.error("Nusxalab bo'lmadi");
    }
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainSite || !user) return;
    setDomainError(null);
    setDomainVerifyResult(null);
    const cleaned = domainInput.trim();
    if (!cleaned) {
      setDomainError("Iltimos, domen nomini kiriting");
      return;
    }

    setDomainSaving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/web-hosting/sites/${domainSite.id}/domain`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ domain: cleaned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Domenni saqlashda xatolik yuz berdi");
      }
      if (data.site) {
        setDomainSite(data.site);
        setDomainInput(data.site.customDomain || cleaned);
        setSites((prev) => prev.map((s) => (s.id === data.site.id ? data.site : s)));
      }
      toast.success("Domen saqlandi! Endi DNS yozuvlarini qo'shib tasdiqlang.");
    } catch (err: any) {
      setDomainError(err?.message || "Domenni saqlashda xatolik yuz berdi");
    } finally {
      setDomainSaving(false);
    }
  };

  const handleVerifyDomain = async () => {
    if (!domainSite || !user) return;
    setDomainError(null);
    setDomainVerifying(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/web-hosting/sites/${domainSite.id}/domain/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "DNS tekshirishda xatolik yuz berdi");
      }
      if (data.site) {
        setDomainSite(data.site);
        setSites((prev) => prev.map((s) => (s.id === data.site.id ? data.site : s)));
      }
      setDomainVerifyResult({
        verified: Boolean(data.verified),
        txtMatched: Boolean(data.txtMatched),
        cnameMatched: Boolean(data.cnameMatched),
        foundA: Array.isArray(data.foundA) ? data.foundA : [],
        foundCname: Array.isArray(data.foundCname) ? data.foundCname : [],
        message: data.message || '',
      });
      if (data.verified) {
        toast.success("Domen muvaffaqiyatli tasdiqlandi!");
      } else {
        toast.info("TXT yozuvi hali DNS da topilmadi. Bir ozdan so'ng qayta tekshiring.");
      }
    } catch (err: any) {
      setDomainError(err?.message || "DNS tekshirishda xatolik yuz berdi");
    } finally {
      setDomainVerifying(false);
    }
  };

  const handleRemoveDomain = async () => {
    if (!domainSite || !user) return;
    setDomainError(null);
    setDomainRemoving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/web-hosting/sites/${domainSite.id}/domain`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Domenni uzishda xatolik yuz berdi");
      }
      if (data.site) {
        setDomainSite(data.site);
        setSites((prev) => prev.map((s) => (s.id === data.site.id ? data.site : s)));
      }
      setDomainInput('');
      setDomainVerifyResult(null);
      toast.success("Domen saytdan uzildi");
    } catch (err: any) {
      setDomainError(err?.message || "Domenni uzishda xatolik yuz berdi");
    } finally {
      setDomainRemoving(false);
    }
  };

  const copyUrl = async (site: HostedSite) => {
    const urlToCopy =
      site.liveUrl || (typeof window !== 'undefined' ? `${window.location.origin}${site.url}` : site.url);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(urlToCopy);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = urlToCopy;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedSiteId(site.id);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedSiteId(null), 1800);
      toast.success("Sayt havolasi nusxalandi");
    } catch {
      toast.error("Havolani nusxalab bo'lmadi");
    }
  };

  return (
    <>
      <Card className="saas-card rounded-2xl">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
          <div className="min-w-0 space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF] shrink-0" />
              <span>Web Hosting</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#DCE3EF] dark:bg-[#536684]/15 text-[#303D59] dark:text-[#DCE3EF]">Beta</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Statik saytlar va frontend loyihalarni (HTML, React, Vite, Vue, Next.js) bitta joydan joylashtiring
            </CardDescription>
          </div>

          {effectiveEligible ? (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={() => fetchSites(true)}
                disabled={isRefreshing || loading}
                title="Ro'yxatni yangilash"
                aria-label="Ro'yxatni yangilash"
                className="border-border text-muted-foreground hover:text-foreground"
              >
                <RefreshCcw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenDeploy}
                disabled={isServiceLimitReached}
                title={
                  isAccountLimitReached
                    ? userPlan === 'free'
                      ? "Bepul limit tugadi (2/2 servis). Pro/VIP ga o'ting yoki 1 servisni o'chiring."
                      : `Limit (${totalServicesCount}/${maxServicesAllowed})`
                    : isProjectLimitReached
                      ? `Loyiha limiti (${maxServicesPerProject}/${maxServicesPerProject})`
                      : undefined
                }
                className="gap-1.5 whitespace-nowrap shrink-0 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {isAccountLimitReached
                    ? `Limit (${totalServicesCount}/${maxServicesAllowed})`
                    : isProjectLimitReached
                      ? `Limit (${projectServicesCount}/${maxServicesPerProject})`
                      : 'Sayt joylashtirish'}
                </span>
              </Button>
            </div>
          ) : (
            <a
              href={upgradeTelegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleUpgradeClick}
              className="shrink-0"
            >
              <Button type="button" size="sm" className="gap-1.5 whitespace-nowrap shrink-0 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold">
                <span>Tarifni yangilash</span>
              </Button>
            </a>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Hidden file input for per-site favicon replacement */}
          <input
            type="file"
            ref={iconFileInputRef}
            accept=".png,.ico,.svg,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && activeSiteForIcon.current) {
                handleFaviconUpload(activeSiteForIcon.current, file);
                e.target.value = '';
              }
            }}
          />

          {!effectiveEligible ? (
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 py-4">
              <div className="space-y-3 max-w-xl">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Lock className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF] shrink-0" />
                  <span>Pro va VIP tariflari uchun mavjud</span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Telegram botlaringiz uchun landing page, portfolio yoki frontend loyihalaringizni avtomatik SSL bilan joylashtiring.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Bepul SSL sertifikat</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Layers className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF] shrink-0" />
                    <span>HTML, React, Vite, Vue</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Zap className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF] shrink-0" />
                    <span>Moslashtiriladigan favicon</span>
                  </div>
                </div>
              </div>
              <div className="shrink-0">
                <a
                  href={upgradeTelegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleUpgradeClick}
                >
                  <Button type="button" className="whitespace-nowrap shrink-0 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold">
                    Pro / VIP tarifga o'tish
                  </Button>
                </a>
              </div>
            </div>
          ) : (
            <>
              {fetchError && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate">{fetchError}</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fetchSites(true)}
                    className="h-7 px-2.5 text-xs border-destructive/30 text-destructive hover:bg-destructive/15 shrink-0"
                  >
                    Qayta urinish
                  </Button>
                </div>
              )}

              {!loading && sites.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Sayt nomi yoki subdomain..."
                      className="pl-9 pr-8 h-9 bg-background border-border text-sm"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Qidiruvni tozalash"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 overflow-x-auto pb-1 sm:pb-0">
                    {frameworks.length > 1 && (
                      <div className="flex items-center gap-1 rounded-lg bg-muted p-0.5 border border-border shrink-0">
                        <button
                          type="button"
                          onClick={() => setFrameworkFilter('all')}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            frameworkFilter === 'all'
                              ? 'bg-card text-foreground shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Barchasi
                        </button>
                        {frameworks.map((fw) => (
                          <button
                            key={fw}
                            type="button"
                            onClick={() => setFrameworkFilter(fw)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              frameworkFilter === fw
                                ? 'bg-card text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {fw}
                          </button>
                        ))}
                      </div>
                    )}
                    <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
                      {searchQuery || frameworkFilter !== 'all'
                        ? `${filteredSites.length} / ${sites.length} ta sayt`
                        : `${sites.length} ta sayt`}
                    </span>
                  </div>
                </div>
              )}

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sayt</TableHead>
                    <TableHead>Texnologiya</TableHead>
                    <TableHead>Holat</TableHead>
                    <TableHead>Yangilangan</TableHead>
                    <TableHead className="text-right">Harakatlar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-muted animate-pulse shrink-0" />
                            <div className="space-y-2">
                              <div className="h-3.5 w-28 rounded bg-muted animate-pulse" />
                              <div className="h-2.5 w-36 rounded bg-muted/70 animate-pulse" />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="h-3 w-20 rounded bg-muted animate-pulse" />
                        </TableCell>
                        <TableCell>
                          <div className="h-3 w-12 rounded bg-muted animate-pulse" />
                        </TableCell>
                        <TableCell>
                          <div className="h-3 w-20 rounded bg-muted animate-pulse" />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <div className="w-8 h-8 rounded-lg bg-muted animate-pulse" />
                            <div className="w-8 h-8 rounded-lg bg-muted animate-pulse" />
                            <div className="w-8 h-8 rounded-lg bg-muted animate-pulse" />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : sites.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="py-12 text-center whitespace-normal">
                        <div className="flex flex-col items-center gap-3 max-w-sm mx-auto">
                          <div className="w-11 h-11 rounded-xl bg-secondary border border-border flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF]">
                            <Globe className="w-5 h-5" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-foreground">
                              Sizda hali web saytlar yo'q
                            </p>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              .zip arxiv yoki .html fayl yuklab saytingizni joylashtiring.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              type="button"
                              size="sm"
                              onClick={handleOpenDeploy}
                              disabled={isProjectLimitReached}
                              className="gap-1.5 whitespace-nowrap shrink-0 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>Sayt joylashtirish</span>
                            </Button>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredSites.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="py-10 text-center whitespace-normal">
                        <div className="flex flex-col items-center gap-2.5">
                          <p className="text-sm text-muted-foreground">
                            Qidiruv bo'yicha sayt topilmadi
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSearchQuery('');
                              setFrameworkFilter('all');
                            }}
                            className="border-border"
                          >
                            Filtrni tozalash
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredSites.map((site) => {
                      const status = getStatusDisplay(site.status);
                      const isCopied = copiedSiteId === site.id;
                      return (
                        <TableRow key={site.id}>
                          <TableCell className="min-w-[220px]">
                            <div className="flex items-center gap-3 min-w-0">
                              <SiteFavicon
                                site={site}
                                isUploading={uploadingIconSiteId === site.id}
                                onChangeIcon={() => {
                                  activeSiteForIcon.current = site.id;
                                  iconFileInputRef.current?.click();
                                }}
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-foreground truncate max-w-[240px]">
                                  {site.name}
                                </div>
                                <a
                                  href={site.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-mono text-muted-foreground hover:text-[#111522] dark:hover:text-[#DCE3EF] transition-colors inline-flex items-center gap-1 truncate max-w-[240px]"
                                >
                                  <span className="truncate">/sites/{site.subdomain}/</span>
                                </a>
                                {site.customDomain && (
                                  <div className="mt-1 flex items-center gap-1.5 text-[11px] min-w-0">
                                    {site.domainStatus === 'verified' ? (
                                      <a
                                        href={`https://${site.customDomain}/`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400 hover:underline truncate max-w-[240px]"
                                        title="Tasdiqlangan custom domen"
                                      >
                                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                                        <span className="truncate">{site.customDomain}</span>
                                      </a>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => openDomainModal(site)}
                                        className="inline-flex items-center gap-1 font-mono text-[#536684] dark:text-[#98A9C4] hover:text-foreground transition-colors truncate max-w-[240px] cursor-pointer"
                                        title="DNS tasdiqlash kutilmoqda"
                                      >
                                        <Clock className="w-3 h-3 shrink-0" />
                                        <span className="truncate">{site.customDomain}</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="text-xs text-muted-foreground">
                            {site.framework || 'Static HTML'}
                          </TableCell>

                          <TableCell>
                            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${status.textClass}`}>
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${status.dotClass}`} />
                              <span>{status.label}</span>
                            </span>
                          </TableCell>

                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {formatShortDate(site.updated_at || site.created_at)}
                          </TableCell>

                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                onClick={() => openDomainModal(site)}
                                title="Custom domen ulash"
                                aria-label={`${site.name} custom domenini sozlash`}
                                className={`border-border ${
                                  site.domainStatus === 'verified'
                                    ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                                    : site.customDomain
                                    ? 'text-[#303D59] dark:text-[#DCE3EF] border-[#536684]/50'
                                    : 'text-muted-foreground hover:text-foreground'
                                }`}
                              >
                                <Link2 className="w-4 h-4" />
                              </Button>

                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                onClick={() => {
                                  activeSiteForIcon.current = site.id;
                                  iconFileInputRef.current?.click();
                                }}
                                disabled={uploadingIconSiteId === site.id}
                                title="Ikonka yuklash"
                                aria-label={`${site.name} ikonkasini yuklash`}
                                className="border-border text-muted-foreground hover:text-foreground"
                              >
                                <ImagePlus className="w-4 h-4" />
                              </Button>

                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                onClick={() => copyUrl(site)}
                                title="Havolani nusxalash"
                                aria-label={`${site.name} havolasini nusxalash`}
                                className={`border-border ${
                                  isCopied
                                    ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
                                    : 'text-muted-foreground hover:text-foreground'
                                }`}
                              >
                                {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                              </Button>

                              <a
                                href={site.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Saytni ochish"
                                aria-label={`${site.name} saytini ochish`}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-transparent text-muted-foreground transition-colors hover:bg-muted hover:text-[#111522] dark:hover:text-[#DCE3EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>

                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                onClick={() => setSiteToDelete(site)}
                                title="Saytni o'chirish"
                                aria-label={`${site.name} saytini o'chirish`}
                                className="border-border text-muted-foreground hover:text-destructive hover:border-destructive/40"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>

      {/* Deploy Dialog */}
      <Dialog
        open={isDeployOpen}
        onOpenChange={(open) => {
          if (!isSubmitting) {
            setIsDeployOpen(open);
            if (!open) resetDeployForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg bg-card border-border text-card-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF] shrink-0" />
              <span>Yangi sayt joylashtirish</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Statik HTML yoki frontend loyihangizni (.zip, .html) yuklang.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUploadSite} className="space-y-4">
                <div className="grid grid-cols-1 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="wh-site-name" className="text-xs font-medium text-foreground">
                      Sayt nomi
                    </label>
                    <Input
                      id="wh-site-name"
                      placeholder="Masalan: Mening Portfoliom"
                      value={siteName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSiteName(val);
                        if (!isSubdomainEdited) {
                          setSubdomain(slugifySubdomain(val));
                        }
                      }}
                      className="bg-background border-border"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wh-subdomain" className="text-xs font-medium text-foreground">
                      Subdomain manzili
                    </label>
                    <div className="flex items-center rounded-lg bg-background border border-border focus-within:border-[#536684] focus-within:ring-2 focus-within:ring-[#536684]/25 px-3 h-9 text-xs transition-colors">
                      <span className="text-muted-foreground select-none truncate max-w-[45%] sm:max-w-[55%] shrink-0">
                        {hostPreview}
                      </span>
                      <input
                        id="wh-subdomain"
                        type="text"
                        placeholder="mening-saytim"
                        value={subdomain}
                        onChange={(e) => {
                          setIsSubdomainEdited(true);
                          setSubdomain(sanitizeSubdomainInput(e.target.value));
                        }}
                        className="bg-transparent text-[#303D59] dark:text-[#DCE3EF] font-mono focus:outline-none flex-1 min-w-0"
                        required
                      />
                      <span className="text-muted-foreground select-none shrink-0">/</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-foreground block">
                      Loyiha fayli (.zip yoki .html)
                    </span>
                    {siteFile ? (
                      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-card border border-border flex items-center justify-center text-[#303D59] dark:text-[#DCE3EF] shrink-0">
                            {getFileExtension(siteFile.name) === '.zip' ? (
                              <FileArchive className="w-4 h-4" />
                            ) : (
                              <FileCode2 className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-foreground truncate">
                              {siteFile.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {formatFileSize(siteFile.size)}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setSiteFile(null)}
                          aria-label="Faylni olib tashlash"
                          className="text-muted-foreground hover:text-foreground shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ) : (
                      <label
                        htmlFor="wh-site-file"
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragOver(false);
                          const dropped = e.dataTransfer.files?.[0];
                          validateAndSelectSiteFile(dropped);
                        }}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
                          isDragOver
                            ? 'border-[#536684] bg-[#98A9C4]/20 dark:bg-[#303D59]/55'
                            : 'border-border bg-muted/30 hover:border-[#536684]'
                        }`}
                      >
                        <input
                          id="wh-site-file"
                          type="file"
                          accept=".zip,.html,.htm"
                          className="hidden"
                          onChange={(e) => {
                            validateAndSelectSiteFile(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                        <Upload className="w-5 h-5 text-muted-foreground" />
                        <span className="text-xs font-medium text-foreground">
                          Faylni shu yerga tashlang yoki tanlang
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          .zip arxiv yoki .html fayl · Maksimal 50 MB
                        </span>
                      </label>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-foreground block">
                      Sayt ikonkasi <span className="text-muted-foreground font-normal">(ixtiyoriy)</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="wh-icon-file"
                        className="flex-1 flex items-center gap-2.5 rounded-lg border border-border bg-background hover:border-[#536684]/60 px-3 py-2 cursor-pointer transition-colors min-w-0"
                      >
                        <input
                          id="wh-icon-file"
                          type="file"
                          accept=".png,.ico,.svg,.jpg,.jpeg,.webp"
                          className="hidden"
                          onChange={(e) => {
                            validateAndSelectIconFile(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                        {iconPreviewUrl ? (
                          <img
                            src={iconPreviewUrl}
                            alt="Favicon"
                            className="w-5 h-5 rounded object-contain shrink-0"
                          />
                        ) : (
                          <ImagePlus className="w-4 h-4 text-muted-foreground shrink-0" />
                        )}
                        <span className="text-xs text-muted-foreground truncate">
                          {iconFile ? iconFile.name : ".png, .ico, .svg yoki .webp tanlang"}
                        </span>
                      </label>
                      {iconFile && (
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          onClick={() => setIconFile(null)}
                          aria-label="Ikonkani olib tashlash"
                          className="border-border text-muted-foreground hover:text-foreground shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {formError && (
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <DialogFooter className="-mx-5 -mb-5 mt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsDeployOpen(false);
                      resetDeployForm();
                    }}
                    disabled={isSubmitting}
                    className="border-border"
                  >
                    Bekor qilish
                  </Button>
                  <Button type="submit" disabled={isSubmitting || !siteFile} className="gap-1.5 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold">
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isSubmitting ? 'Joylashtirilmoqda...' : 'Joylashtirish'}</span>
                  </Button>
                </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(siteToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setSiteToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-sm bg-card border-border text-card-foreground">
          <DialogHeader>
            <DialogTitle>Saytni o'chirish</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              <span className="font-medium text-foreground">"{siteToDelete?.name}"</span>{' '}
              (<span className="font-mono">/sites/{siteToDelete?.subdomain}/</span>) sayti va uning barcha fayllari serverdan o'chiriladi. Bu amalni qaytarib bo'lmaydi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="-mx-5 -mb-5 mt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSiteToDelete(null)}
              disabled={isDeleting}
              className="border-border"
            >
              Bekor qilish
            </Button>
            <Button
              type="button"
              onClick={confirmDeleteSite}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-white gap-1.5"
            >
              {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isDeleting ? "O'chirilmoqda..." : "O'chirish"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Custom Domain Dialog */}
      <Dialog
        open={Boolean(domainSite)}
        onOpenChange={(open) => {
          if (!open && !domainSaving && !domainVerifying && !domainRemoving) {
            setDomainSite(null);
            setDomainError(null);
            setDomainVerifyResult(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg bg-card border-border text-card-foreground max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#303D59] dark:text-[#DCE3EF] shrink-0" />
              <span>Custom domen ulash</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              <span className="font-medium text-foreground">"{domainSite?.name}"</span> saytini o&apos;zingizning domeningizga (masalan, <span className="font-mono">mysite.uz</span> yoki <span className="font-mono">app.mysite.uz</span>) ulang.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <form onSubmit={handleSaveDomain} className="space-y-2">
              <label htmlFor="wh-custom-domain" className="text-xs font-medium text-foreground block">
                Domen nomi
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="wh-custom-domain"
                  type="text"
                  placeholder="mysite.uz yoki app.mysite.uz"
                  value={domainInput}
                  onChange={(e) => {
                    setDomainInput(e.target.value);
                    setDomainError(null);
                  }}
                  className="bg-background border-border font-mono text-xs flex-1"
                  required
                />
                <Button
                  type="submit"
                  disabled={domainSaving || !domainInput.trim()}
                  className="gap-1.5 shrink-0 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold"
                >
                  {domainSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{domainSite?.customDomain ? 'Yangilash' : 'Saqlash'}</span>
                </Button>
              </div>
              {domainError && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{domainError}</span>
                </div>
              )}
            </form>

            {domainSite?.customDomain && domainSite.domainDns && (
              <div className="space-y-3 pt-1">
                {/* Status Bar */}
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                    domainSite.domainStatus === 'verified'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-[#536684]/40 bg-[#DCE3EF]/60 dark:bg-[#1E263B] text-foreground'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {domainSite.domainStatus === 'verified' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Clock className="w-4 h-4 shrink-0 text-[#536684] dark:text-[#98A9C4]" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {domainSite.domainStatus === 'verified'
                          ? 'Domen tasdiqlangan va faol'
                          : 'DNS tasdiqlash kutilmoqda'}
                      </p>
                      <p className="font-mono text-[11px] opacity-80 truncate">{domainSite.customDomain}</p>
                    </div>
                  </div>
                  {domainSite.domainStatus === 'verified' && (
                    <a
                      href={`https://${domainSite.customDomain}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold underline shrink-0"
                    >
                      Ochish
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {/* DNS Records Card */}
                <div className="rounded-xl border border-border bg-background/60 p-3.5 space-y-3">
                  <p className="text-xs font-semibold text-foreground">
                    Domeningiz DNS paneliga quyidagi 2 ta yozuvni qo&apos;shing:
                  </p>

                  {/* 1. TXT Record */}
                  <div className="rounded-lg border border-border bg-card p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#303D59] dark:text-[#DCE3EF]">
                        1. Egalikni tasdiqlash (TXT)
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                        TXT
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded bg-muted/60 px-2 py-1 text-[11px] font-mono">
                      <span className="text-muted-foreground shrink-0">Host:</span>
                      <span className="truncate flex-1 text-foreground">{domainSite.domainDns.txtHostShort}</span>
                      <button
                        type="button"
                        onClick={() => copyDnsText(domainSite.domainDns!.txtHostShort, 'txt_host')}
                        className="text-[#303D59] dark:text-[#98A9C4] hover:text-foreground cursor-pointer shrink-0"
                        title="Nusxalash"
                      >
                        {copiedDnsKey === 'txt_host' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded bg-muted/60 px-2 py-1 text-[11px] font-mono">
                      <span className="text-muted-foreground shrink-0">Qiymat:</span>
                      <span className="truncate flex-1 text-foreground">{domainSite.domainDns.txtValue}</span>
                      <button
                        type="button"
                        onClick={() => copyDnsText(domainSite.domainDns!.txtValue, 'txt_val')}
                        className="text-[#303D59] dark:text-[#98A9C4] hover:text-foreground cursor-pointer shrink-0"
                        title="Nusxalash"
                      >
                        {copiedDnsKey === 'txt_val' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* 2. CNAME / Routing Record */}
                  <div className="rounded-lg border border-border bg-card p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#303D59] dark:text-[#DCE3EF]">
                        2. Saytni yo&apos;naltirish ({domainSite.domainDns.isApex ? 'CNAME / A' : 'CNAME'})
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                        CNAME
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded bg-muted/60 px-2 py-1 text-[11px] font-mono">
                      <span className="text-muted-foreground shrink-0">Host:</span>
                      <span className="truncate flex-1 text-foreground">{domainSite.domainDns.cnameName}</span>
                      <button
                        type="button"
                        onClick={() => copyDnsText(domainSite.domainDns!.cnameName, 'cname_host')}
                        className="text-[#303D59] dark:text-[#98A9C4] hover:text-foreground cursor-pointer shrink-0"
                        title="Nusxalash"
                      >
                        {copiedDnsKey === 'cname_host' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded bg-muted/60 px-2 py-1 text-[11px] font-mono">
                      <span className="text-muted-foreground shrink-0">Manzil:</span>
                      <span className="truncate flex-1 text-foreground">{domainSite.domainDns.cnameValue}</span>
                      <button
                        type="button"
                        onClick={() => copyDnsText(domainSite.domainDns!.cnameValue, 'cname_val')}
                        className="text-[#303D59] dark:text-[#98A9C4] hover:text-foreground cursor-pointer shrink-0"
                        title="Nusxalash"
                      >
                        {copiedDnsKey === 'cname_val' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      HTTPS (SSL) avtomatik ishlashi uchun domen provayderingizda (masalan, Cloudflare proxy) yoki serveringiz reverse proxy sozlamalarida ushbu domenni <span className="font-mono text-foreground">{domainSite.domainDns.targetHost}</span> ga bog&apos;lang.
                    </p>
                  </div>
                </div>

                {/* Live Verification Feedback */}
                {domainVerifyResult && (
                  <div
                    className={`rounded-lg border px-3 py-2 text-xs space-y-1 ${
                      domainVerifyResult.verified
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <p className="font-medium leading-snug">{domainVerifyResult.message}</p>
                    <p className="text-[11px] opacity-85">
                      TXT: {domainVerifyResult.txtMatched ? 'Topildi ✓' : 'Topilmadi'} · CNAME: {domainVerifyResult.cnameMatched ? 'Mos ✓' : (domainVerifyResult.foundCname?.length ? domainVerifyResult.foundCname.join(', ') : 'Topilmadi')}
                      {domainVerifyResult.foundA && domainVerifyResult.foundA.length > 0 ? ` · A: ${domainVerifyResult.foundA.join(', ')}` : ''}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="-mx-5 -mb-5 mt-2 flex-wrap gap-2">
            {domainSite?.customDomain && (
              <Button
                type="button"
                variant="outline"
                onClick={handleRemoveDomain}
                disabled={domainRemoving || domainVerifying || domainSaving}
                className="border-destructive/40 text-destructive hover:bg-destructive/10 mr-auto gap-1.5"
              >
                {domainRemoving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Domenni uzish</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setDomainSite(null)}
              disabled={domainSaving || domainVerifying || domainRemoving}
              className="border-border"
            >
              Yopish
            </Button>
            {domainSite?.customDomain && (
              <Button
                type="button"
                onClick={handleVerifyDomain}
                disabled={domainVerifying || domainSaving || domainRemoving}
                className="gap-1.5 bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold"
              >
                {domainVerifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{domainVerifying ? 'Tekshirilmoqda...' : 'DNS ni tekshirish'}</span>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
