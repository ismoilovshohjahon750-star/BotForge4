import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Bell, Check, Trash2, AlertTriangle, Crown, Info, ShieldAlert } from 'lucide-react';
import { collection, query, onSnapshot, doc } from 'firebase/firestore';
import { safeUpdateDoc, safeDeleteDoc } from '../lib/safeFirestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export interface AppNotification {
  id: string;
  userId: string;
  userEmail?: string;
  title: string;
  message: string;
  type?: 'due_warning' | 'sub_assigned' | 'sub_expired' | 'chat_message' | 'contact_message' | 'chat_invite' | 'chat_invite_accepted' | 'chat_invite_declined' | 'admin_alert' | string;
  chatId?: string;
  senderEmail?: string;
  senderName?: string;
  status?: 'pending' | 'accepted' | 'declined' | string;
  createdAt: string;
  read: boolean;
}

export const NotificationBell: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hasNewAlert, setHasNewAlert] = useState(false);
  const [hasPromptedNative, setHasPromptedNative] = useState(false);
  const [nativePermStatus, setNativePermStatus] = useState<string>('granted'); // Default to granted to hide until evaluated

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setNativePermStatus(Notification.permission);
      }
    } catch (e) {
      console.warn("Could not read Notification.permission", e);
    }
  }, []);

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

  useEffect(() => {
    if (!user) return;

    // Fetch user or admin notifications
    const q = query(
      collection(db, 'notifications')
    );

    let initialLoad = true;

    const unsub = onSnapshot(q, (snapshot) => {
      const all: AppNotification[] = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      } as AppNotification));

      // Filter relevant notifications for current user or admin
      const relevant = all.filter(n => {
        const myEmail = user.email?.toLowerCase();
        const senderEmail = n.senderEmail?.toLowerCase();

        // 1. Never notify the user about their own message or action
        if (senderEmail && myEmail && senderEmail === myEmail) {
          return false;
        }

        // 2. If notification is strictly marked for admin
        if (n.userId === 'admin') {
          return isAdmin;
        }

        // 3. If notification is addressed to this user's UID or Email
        if (n.userId && (n.userId === user.uid || n.userId.toLowerCase() === myEmail)) return true;
        if (n.userEmail && myEmail && n.userEmail.toLowerCase() === myEmail) return true;

        // 4. Admin fallback for system events (contact messages)
        if (isAdmin && (n.type === 'chat_message' || n.type === 'contact_message')) {
          // Only show to admin if admin wasn't the sender
          return true;
        }

        return false;
      });

      // Sort by createdAt desc
      relevant.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      // Check for new unread items
      const unreads = relevant.filter(n => !n.read);
      if (unreads.length > 0) {
        setHasNewAlert(true);

        // If newly added in real-time after initial load, fire native phone system notification!
        try {
          if (!initialLoad && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            const latest = unreads[0];
            new Notification(latest.title, {
              body: latest.message,
              icon: '/favicon.svg'
            });
          }
        } catch (e) {
          console.warn("Failed to check/fire native notification:", e);
        }
      }

      setNotifications(relevant);
      initialLoad = false;
    }, (error: any) => {
      console.warn("Notification snapshot warning:", error?.message || error);
      if (error?.code === 'resource-exhausted' || error?.code === 'unavailable') {
        unsub();
      }
    });

    return () => unsub();
  }, [user, isAdmin]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const deleteAllNotifications = async () => {
    setHasNewAlert(false);
    const toDelete = [...notifications];
    setNotifications([]);
    toast.success("Barcha bildirishnomalar o'chirildi");
    for (const n of toDelete) {
      await safeDeleteDoc(doc(db, 'notifications', n.id));
    }
  };

  const markAllRead = async () => {
    setHasNewAlert(false);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    for (const n of notifications) {
      if (!n.read) {
        await safeUpdateDoc(doc(db, 'notifications', n.id), { read: true });
      }
    }
  };

  const markSingleRead = async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    await safeUpdateDoc(doc(db, 'notifications', id), { read: true });
  };

  const deleteNotification = async (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    toast.success("Bildirishnoma o'chirildi");
    await safeDeleteDoc(doc(db, 'notifications', id));
  };

  const handleNotificationClick = async (n: AppNotification) => {
    if (!n.read) {
      await markSingleRead(n.id);
    }
    setIsOpen(false);
  };

  if (!user) return null;

  return (
    <div className="relative z-50">
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) markAllRead();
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
                      onClick={markAllRead}
                      className="text-xs text-muted-foreground hover:text-[#111522] dark:hover:text-[#DCE3EF] flex items-center gap-1 transition-colors cursor-pointer"
                      title="Barchasini o'qilgan deb belgilash"
                    >
                      <Check className="w-3.5 h-3.5" />
                      O'qildi
                    </button>
                    <button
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
                    📱 Telefoningiz bildirishnoma panelida xabarlar chiqishi uchun ruxsat bering
                  </span>
                  <button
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

                    return (
                      <div
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className={`p-3.5 transition-colors flex gap-3 items-start relative cursor-pointer group ${
                          !n.read
                            ? 'bg-[#98A9C4]/20 dark:bg-[#303D59]/55 hover:bg-[#DCE3EF]/80 dark:hover:bg-[#98A9C4]/15'
                            : 'hover:bg-muted/50'
                        }`}
                      >
                        {/* Type Icon */}
                        <div className={`p-2 rounded-xl shrink-0 ${
                          isSubExpired || isDueWarning
                            ? 'bg-destructive/10 text-destructive border border-destructive/25' 
                            : 'bg-[#98A9C4]/15 text-[#1E263B] dark:text-[#DCE3EF] border border-[#536684]/35'
                        }`}>
                          {isSubExpired ? (
                            <ShieldAlert className="w-4 h-4" />
                          ) : isDueWarning ? (
                            <AlertTriangle className="w-4 h-4" />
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
                          <p className="text-xs text-muted-foreground leading-snug whitespace-pre-wrap line-clamp-3">
                            {n.message}
                          </p>

                          <div className="flex items-center justify-between mt-1.5">
                            <span className="text-[10px] text-muted-foreground/75 tabular-nums">
                              {n.createdAt ? new Date(n.createdAt).toLocaleString('uz-UZ') : ''}
                            </span>
                          </div>
                        </div>

                        {/* Actions */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(n.id);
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
