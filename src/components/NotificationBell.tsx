import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
  Bell,
  Check,
  Trash2,
  AlertTriangle,
  Crown,
  Info,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Copy,
} from 'lucide-react';
import { collection, query, onSnapshot, doc } from 'firebase/firestore';
import { safeUpdateDoc, safeDeleteDoc } from '../lib/safeFirestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export interface NotificationMeta {
  code?: string;
  chatId?: string | number;
  telegramUsername?: string;
  expiresAt?: string;
  [key: string]: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  userEmail?: string;
  title: string;
  message: string;
  type?:
    | 'due_warning'
    | 'sub_assigned'
    | 'sub_activated'
    | 'sub_expired'
    | 'chat_message'
    | 'contact_message'
    | 'chat_invite'
    | 'chat_invite_accepted'
    | 'chat_invite_declined'
    | 'admin_alert'
    | 'telegram_link_code'
    | 'telegram_linked'
    | string;
  chatId?: string;
  senderEmail?: string;
  senderName?: string;
  status?: 'pending' | 'accepted' | 'declined' | string;
  createdAt: string;
  read: boolean;
  meta?: NotificationMeta;
  source?: 'firestore' | 'sqlite';
}

interface MergedNotification extends AppNotification {
  firestoreId?: string;
  sqliteId?: string;
}

function getDedupKey(n: AppNotification): string {
  const ts = typeof n.createdAt === 'string' ? n.createdAt.slice(0, 19) : '';
  return `${n.type || ''}|${n.title || ''}|${n.message || ''}|${ts}`;
}

function extractSixDigitCode(n: AppNotification): string | null {
  const metaCode = n.meta?.code;
  if (typeof metaCode === 'string' && /^\d{6}$/.test(metaCode.trim())) {
    return metaCode.trim();
  }
  const match = String(n.message || '').match(/\b(\d{6})\b/);
  return match ? match[1] : null;
}

export const NotificationBell: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [firestoreNotifs, setFirestoreNotifs] = useState<AppNotification[]>([]);
  const [sqliteNotifs, setSqliteNotifs] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [nativePermStatus, setNativePermStatus] = useState<string>('granted');
  const seenUnreadIdsRef = useRef<Set<string>>(new Set());
  const initialLoadedRef = useRef(false);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setNativePermStatus(Notification.permission);
      }
    } catch (e) {
      console.warn("Could not read Notification.permission", e);
    }
  }, []);

  // Reset state when user switches
  useEffect(() => {
    setFirestoreNotifs([]);
    setSqliteNotifs([]);
    seenUnreadIdsRef.current = new Set();
    initialLoadedRef.current = false;
  }, [user?.uid]);

  const fetchSqliteNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.notifications)) {
        setSqliteNotifs(
          data.notifications.map((n: AppNotification) => ({
            ...n,
            source: 'sqlite' as const,
          }))
        );
      }
    } catch (_) {
      // Silent retry on next poll interval
    }
  }, [user]);

  // Poll SQLite notifications so 2FA link codes & Stars alerts arrive reliably
  useEffect(() => {
    if (!user) return;
    fetchSqliteNotifications();
    const interval = window.setInterval(fetchSqliteNotifications, 5000);
    return () => window.clearInterval(interval);
  }, [user, fetchSqliteNotifications]);

  // Request browser notification permission for phone system panel
  const requestNativeNotificationPermission = async () => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'denied') {
          toast.info("Brauzer sozlamalaridan (Sayt sozlamalari > Bildirishnomalar) ushbu sayt uchun bildirishnomalarni yoqishingiz kerak.");
          return;
        }
        const perm = await Notification.requestPermission();
        setNativePermStatus(perm);
        if (perm === 'granted') {
          toast.success("Telefon tizim bildirishnomalari yoqildi!");
          new Notification("Bildirishnomalar Faol!", {
            body: "Endi obuna, to'lov va tizim xabarlari to'g'ridan-to'g'ri telefoningiz bildirishnoma panelida chiqadi.",
            icon: "/favicon.svg"
          });
        } else {
          toast.info("Telefon bildirishnomasiga ruxsat berilmadi. Sozlamalardan yoqishingiz mumkin.");
        }
      } else {
        toast.error("Brauzeringiz tizim bildirishnomalarini qo'llab-quvvatlamaydi");
      }
    } catch (e) {
      console.warn("Notification error:", e);
      toast.info("Sizning qurilmangizda bildirishnomalar qo'llab-quvvatlanmaydi yoki xatolik yuz berdi.");
    }
  };

  // Subscribe to Firestore notifications
  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'notifications'));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const all: AppNotification[] = snapshot.docs.map((d) => ({
          id: d.id,
          source: 'firestore' as const,
          ...(d.data() as Omit<AppNotification, 'id' | 'source'>),
        }));

        const myEmail = user.email?.toLowerCase();
        const relevant = all.filter((n) => {
          const senderEmail = n.senderEmail?.toLowerCase();
          if (senderEmail && myEmail && senderEmail === myEmail) {
            return false;
          }
          if (n.userId === 'admin') {
            return isAdmin;
          }
          if (n.userId && (n.userId === user.uid || n.userId.toLowerCase() === myEmail)) {
            return true;
          }
          if (n.userEmail && myEmail && n.userEmail.toLowerCase() === myEmail) {
            return true;
          }
          if (isAdmin && (n.type === 'chat_message' || n.type === 'contact_message')) {
            return true;
          }
          return false;
        });

        setFirestoreNotifs(relevant);
      },
      (error: any) => {
        console.warn("Notification snapshot warning:", error?.message || error);
        if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') {
          unsub();
        }
      }
    );

    return () => unsub();
  }, [user, isAdmin]);

  // Merge and deduplicate Firestore + SQLite notifications
  const notifications = useMemo<MergedNotification[]>(() => {
    const byKey = new Map<string, MergedNotification>();

    for (const n of firestoreNotifs) {
      const key = getDedupKey(n);
      byKey.set(key, { ...n, firestoreId: n.id });
    }

    for (const n of sqliteNotifs) {
      const key = getDedupKey(n);
      const existing = byKey.get(key);
      if (existing) {
        byKey.set(key, {
          ...existing,
          sqliteId: n.id,
          read: existing.read && n.read,
          meta: existing.meta || n.meta,
        });
      } else {
        byKey.set(key, { ...n, sqliteId: n.id });
      }
    }

    return Array.from(byKey.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [firestoreNotifs, sqliteNotifs]);

  // Fire native notification for newly arriving unread items (after initial load)
  useEffect(() => {
    if (!user || notifications.length === 0) return;
    const unreads = notifications.filter((n) => !n.read);

    if (!initialLoadedRef.current) {
      unreads.forEach((n) => seenUnreadIdsRef.current.add(getDedupKey(n)));
      initialLoadedRef.current = true;
      return;
    }

    const brandNew = unreads.filter((n) => !seenUnreadIdsRef.current.has(getDedupKey(n)));
    if (brandNew.length > 0) {
      brandNew.forEach((n) => seenUnreadIdsRef.current.add(getDedupKey(n)));
      try {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          const latest = brandNew[0];
          new Notification(latest.title, {
            body: latest.message,
            icon: '/favicon.svg',
          });
        }
      } catch (e) {
        console.warn("Failed to fire native notification:", e);
      }
    }
  }, [notifications, user]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const deleteAllNotifications = async () => {
    const toDeleteFs = notifications.map((n) => n.firestoreId).filter(Boolean) as string[];
    const hadSqlite = notifications.some((n) => n.sqliteId);
    setFirestoreNotifs([]);
    setSqliteNotifs([]);
    toast.success("Barcha bildirishnomalar o'chirildi");

    if (hadSqlite && user) {
      try {
        const token = await user.getIdToken();
        await fetch('/api/notifications', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (_) {}
    }

    for (const fsId of toDeleteFs) {
      await safeDeleteDoc(doc(db, 'notifications', fsId));
    }
  };

  const markAllRead = async () => {
    const unreadFsIds = notifications
      .filter((n) => !n.read && n.firestoreId)
      .map((n) => n.firestoreId as string);
    const hasUnreadSqlite = notifications.some((n) => !n.read && n.sqliteId);

    setFirestoreNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    setSqliteNotifs((prev) => prev.map((n) => ({ ...n, read: true })));

    if (hasUnreadSqlite && user) {
      try {
        const token = await user.getIdToken();
        await fetch('/api/notifications/mark-all-read', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (_) {}
    }

    for (const fsId of unreadFsIds) {
      await safeUpdateDoc(doc(db, 'notifications', fsId), { read: true });
    }
  };

  const markSingleRead = async (n: MergedNotification) => {
    if (n.firestoreId) {
      setFirestoreNotifs((prev) =>
        prev.map((item) => (item.id === n.firestoreId ? { ...item, read: true } : item))
      );
      await safeUpdateDoc(doc(db, 'notifications', n.firestoreId), { read: true });
    }
    if (n.sqliteId && user) {
      setSqliteNotifs((prev) =>
        prev.map((item) => (item.id === n.sqliteId ? { ...item, read: true } : item))
      );
      try {
        const token = await user.getIdToken();
        await fetch(`/api/notifications/${encodeURIComponent(n.sqliteId)}/read`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (_) {}
    }
  };

  const deleteNotification = async (n: MergedNotification) => {
    if (n.firestoreId) {
      setFirestoreNotifs((prev) => prev.filter((item) => item.id !== n.firestoreId));
    }
    if (n.sqliteId) {
      setSqliteNotifs((prev) => prev.filter((item) => item.id !== n.sqliteId));
    }
    toast.success("Bildirishnoma o'chirildi");

    if (n.sqliteId && user) {
      try {
        const token = await user.getIdToken();
        await fetch(`/api/notifications/${encodeURIComponent(n.sqliteId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (_) {}
    }
    if (n.firestoreId) {
      await safeDeleteDoc(doc(db, 'notifications', n.firestoreId));
    }
  };

  const handleCopyCode = async (code: string, notifId: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(notifId);
      toast.success(`Tasdiqlash kodi nusxalandi: ${code}`);
      window.setTimeout(() => {
        setCopiedId((current) => (current === notifId ? null : current));
      }, 2000);
    } catch {
      toast.error("Kodni nusxalashda xatolik yuz berdi");
    }
  };

  const handleNotificationClick = async (n: MergedNotification) => {
    if (!n.read) {
      await markSingleRead(n);
    }
    if (n.type !== 'telegram_link_code') {
      setIsOpen(false);
    }
  };

  if (!user) return null;

  return (
    <div className="relative z-50">
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => {
          const nextOpen = !isOpen;
          setIsOpen(nextOpen);
          if (nextOpen) {
            fetchSqliteNotifications();
          }
        }}
        className="relative p-2 rounded-xl border border-border bg-card hover:bg-muted text-foreground transition-all focus:outline-none shrink-0 flex items-center justify-center shadow-xs cursor-pointer"
        title="Bildirishnomalar va ogohlantirishlar"
      >
        <Bell className="w-4 h-4 text-foreground" />

        {unreadCount > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-white shadow-md animate-pulse"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </motion.span>
        )}
      </button>

      {/* Popover Menu */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 mt-3 w-80 sm:w-96 rounded-2xl saas-card bg-card/98 backdrop-blur-xl shadow-2xl z-50 overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-secondary/50 dark:bg-[#1E263B]/80">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF]" />
                  <span className="font-bold text-sm text-foreground">Bildirishnomalar</span>
                  {unreadCount > 0 && (
                    <span className="text-xs bg-destructive/15 text-destructive px-2 py-0.5 rounded-full font-bold tabular-nums">
                      {unreadCount} ta yangi
                    </span>
                  )}
                </div>

                {notifications.length > 0 && (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-xs text-muted-foreground hover:text-[#111522] dark:hover:text-[#DCE3EF] flex items-center gap-1 transition-colors cursor-pointer"
                      title="Barchasini o'qilgan deb belgilash"
                    >
                      <Check className="w-3.5 h-3.5" />
                      O'qildi
                    </button>
                    <button
                      type="button"
                      onClick={deleteAllNotifications}
                      className="text-xs text-destructive hover:text-destructive/80 flex items-center gap-1 transition-colors cursor-pointer"
                      title="Barcha bildirishnomalarni o'chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Tozalash
                    </button>
                  </div>
                )}
              </div>

              {/* Native Push Request Banner */}
              {nativePermStatus !== 'granted' && (
                <div className="px-3.5 py-3 bg-[#DCE3EF]/75 dark:bg-[#1E263B] border-b border-[#536684]/30 flex flex-col gap-2">
                  <span className="text-[12px] font-medium text-foreground leading-snug">
                    Telefoningiz bildirishnoma panelida xabarlar chiqishi uchun ruxsat bering
                  </span>
                  <button
                    type="button"
                    onClick={requestNativeNotificationPermission}
                    className="self-end bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all shadow-xs cursor-pointer"
                  >
                    Yoqish
                  </button>
                </div>
              )}

              {/* List */}
              <div className="max-h-96 overflow-y-auto divide-y divide-border/60">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground text-sm">
                    <Info className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
                    Hozircha bildirishnomalar yo'q
                  </div>
                ) : (
                  notifications.map((n) => {
                    const isDueWarning = n.type === 'due_warning';
                    const isSubExpired = n.type === 'sub_expired';
                    const isLinkCode = n.type === 'telegram_link_code';
                    const isTelegramLinked = n.type === 'telegram_linked';
                    const linkCode = isLinkCode ? extractSixDigitCode(n) : null;
                    const expiresAtMs =
                      isLinkCode && typeof n.meta?.expiresAt === 'string'
                        ? new Date(n.meta.expiresAt).getTime()
                        : null;
                    const isExpiredCode =
                      expiresAtMs !== null && Number.isFinite(expiresAtMs) && Date.now() > expiresAtMs;

                    return (
                      <div
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className={`p-3.5 transition-colors flex gap-3 items-start relative cursor-pointer group ${
                          isLinkCode && !isExpiredCode
                            ? 'bg-[#DCE3EF]/70 dark:bg-[#303D59]/70 hover:bg-[#DCE3EF] dark:hover:bg-[#303D59]/90'
                            : !n.read
                            ? 'bg-[#98A9C4]/20 dark:bg-[#303D59]/55 hover:bg-[#DCE3EF]/80 dark:hover:bg-[#98A9C4]/15'
                            : 'hover:bg-muted/50'
                        }`}
                      >
                        {/* Type Icon */}
                        <div
                          className={`p-2 rounded-xl shrink-0 ${
                            isSubExpired || isDueWarning
                              ? 'bg-destructive/10 text-destructive border border-destructive/25'
                              : isLinkCode
                              ? 'bg-[#1E263B] text-[#DCE3EF] border border-[#536684]/50 dark:bg-[#DCE3EF] dark:text-[#111522]'
                              : 'bg-[#98A9C4]/15 text-[#1E263B] dark:text-[#DCE3EF] border border-[#536684]/35'
                          }`}
                        >
                          {isSubExpired ? (
                            <ShieldAlert className="w-4 h-4" />
                          ) : isDueWarning ? (
                            <AlertTriangle className="w-4 h-4" />
                          ) : isLinkCode ? (
                            <KeyRound className="w-4 h-4" />
                          ) : isTelegramLinked ? (
                            <ShieldCheck className="w-4 h-4" />
                          ) : (
                            <Crown className="w-4 h-4" />
                          )}
                        </div>

                        {/* Text Content */}
                        <div className="flex-1 min-w-0 pr-6">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="font-bold text-xs text-foreground truncate group-hover:text-[#303D59] dark:group-hover:text-[#DCE3EF] transition-colors">
                              {n.title}
                            </span>
                            {!n.read && (
                              <span className="w-2 h-2 rounded-full bg-[#536684] shrink-0 inline-block" />
                            )}
                          </div>
                          <p
                            className={`text-xs text-muted-foreground leading-snug whitespace-pre-wrap ${
                              isLinkCode ? '' : 'line-clamp-3'
                            }`}
                          >
                            {n.message}
                          </p>

                          {/* Prominent 2FA Code Card */}
                          {isLinkCode && linkCode && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#536684]/45 bg-[#111522] px-3 py-2 text-[#DCE3EF] dark:bg-[#111522]/90"
                            >
                              <div className="flex flex-col">
                                <span className="text-[10px] font-medium text-[#98A9C4]">
                                  {isExpiredCode ? "Muddati tugagan kod" : "Telegram tasdiqlash kodi"}
                                </span>
                                <span
                                  className={`font-mono text-lg font-extrabold tracking-[0.26em] tabular-nums ${
                                    isExpiredCode ? 'line-through opacity-50' : 'text-[#DCE3EF]'
                                  }`}
                                >
                                  {linkCode}
                                </span>
                              </div>
                              {!isExpiredCode && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyCode(linkCode, n.id)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#303D59] hover:bg-[#536684] px-2.5 py-1.5 text-[11px] font-semibold text-[#DCE3EF] transition-colors cursor-pointer shrink-0"
                                >
                                  {copiedId === n.id ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      Nusxalandi
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      Nusxalash
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between mt-1.5 gap-2">
                            <span className="text-[10px] text-muted-foreground/75 tabular-nums">
                              {n.createdAt ? new Date(n.createdAt).toLocaleString('uz-UZ') : ''}
                            </span>
                            {isLinkCode && typeof n.meta?.telegramUsername === 'string' && n.meta.telegramUsername && (
                              <span className="text-[10px] font-medium text-[#303D59] dark:text-[#98A9C4] truncate">
                                @{n.meta.telegramUsername.replace(/^@/, '')}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(n);
                          }}
                          className="absolute top-3 right-3 p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                          title="O'chirish"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

