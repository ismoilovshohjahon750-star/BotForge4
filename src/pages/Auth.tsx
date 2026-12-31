import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  GoogleAuthProvider,
  getAdditionalUserInfo
} from 'firebase/auth';
import { auth, googleProvider, browserPopupRedirectResolver } from '../lib/firebase';
import primaryConfig from '../../firebase-applet-config.json';
import { LogoIcon } from '../components/Logo';
import {
  Mail,
  Lock,
  Key,
  ShieldCheck,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import { toast } from 'sonner';

export const Auth: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('mode') === 'resetPassword' || params.get('oobCode')) {
      navigate(`/reset-password${location.search}`, { replace: true });
    }
  }, [location.search, navigate]);

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [agreedToTerms, setAgreedToTerms] = useState<boolean>(false);

  const [verificationSent, setVerificationSent] = useState<boolean>(false);
  const [sentEmailAddress, setSentEmailAddress] = useState<string>('');
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const redirectRes = await getRedirectResult(auth, browserPopupRedirectResolver);
        if (redirectRes && redirectRes.user && isMounted) {
          if (getAdditionalUserInfo(redirectRes)?.isNewUser) {
            try {
              localStorage.setItem('botly_trigger_signup_feedback', 'true');
              if (redirectRes.user.uid) {
                localStorage.setItem(`botly_new_signup_${redirectRes.user.uid}`, 'true');
              }
            } catch (_) {}
          }
          toast.success("Google orqali muvaffaqiyatli kirdingiz!");
          navigate('/dashboard');
        }
      } catch (err: any) {
        if (err.code && err.code !== 'auth/null-user' && err.code !== 'auth/no-redirect-operation') {
          console.warn("[Auth redirect check error]:", err);
        }
      }
    })();
    return () => { isMounted = false; };
  }, [navigate]);

  const handleGoogleLogin = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const res = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      if (getAdditionalUserInfo(res)?.isNewUser) {
        try {
          localStorage.setItem('botly_trigger_signup_feedback', 'true');
          if (res.user?.uid) {
            localStorage.setItem(`botly_new_signup_${res.user.uid}`, 'true');
          }
        } catch (_) {}
      }
      toast.success("Google orqali muvaffaqiyatli kirdingiz!");
      navigate('/dashboard');
      return;
    } catch (popupError: any) {
      console.warn("[Google Popup Notice]:", popupError?.code, popupError?.message);

      if (popupError.code === 'auth/popup-closed-by-user') {
        setLoading(false);
        return;
      }

      if (popupError.code === 'auth/account-exists-with-different-credential') {
        toast.error("Ushbu email manzili allaqachon ro'yxatdan o'tkazilgan. Iltimos, o'sha usuldan foydalanib kiring.");
        setLoading(false);
        return;
      }

      if (popupError.code === 'auth/user-disabled') {
        toast.error("Ushbu hisob admin tomonidan cheklangan.");
        setLoading(false);
        return;
      }

      const googleGlobal = (window as any).google;
      const oauthClientId = (primaryConfig as any).oAuthClientId;

      if (googleGlobal?.accounts?.id && oauthClientId) {
        try {
          const success = await new Promise<boolean>((resolve) => {
            let handled = false;
            try {
              googleGlobal.accounts.id.initialize({
                client_id: oauthClientId,
                callback: async (response: any) => {
                  handled = true;
                  if (response?.credential) {
                    try {
                      const credential = GoogleAuthProvider.credential(response.credential);
                      const userCred = await signInWithCredential(auth, credential);
                      if (getAdditionalUserInfo(userCred)?.isNewUser) {
                        try {
                          localStorage.setItem('botly_trigger_signup_feedback', 'true');
                          if (userCred.user?.uid) {
                            localStorage.setItem(`botly_new_signup_${userCred.user.uid}`, 'true');
                          }
                        } catch (_) {}
                      }
                      toast.success("Google orqali muvaffaqiyatli kirdingiz!");
                      navigate('/dashboard');
                      resolve(true);
                    } catch (e: any) {
                      console.warn("GIS credential signin warning:", e);
                      resolve(false);
                    }
                  } else {
                    resolve(false);
                  }
                },
                auto_select: false,
                cancel_on_tap_outside: true,
              });

              googleGlobal.accounts.id.prompt((notification: any) => {
                if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                  if (!handled) resolve(false);
                }
              });

              setTimeout(() => {
                if (!handled) resolve(false);
              }, 4000);
            } catch (_) {
              resolve(false);
            }
          });

          if (success) return;
        } catch (_) {}
      }

      try {
        toast.info("Google tizimiga yo'naltirilmoqda...");
        await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
        return;
      } catch (redirErr: any) {
        console.error("signInWithRedirect failed:", redirErr);
        toast.error("Google orqali kirishda xatolik yuz berdi: " + (popupError.message || redirErr?.message || 'Xatolik'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      toast.error("Barcha maydonlarni to'ldirish majburiy!");
      return;
    }

    if (isSignUp) {
      if (!agreedToTerms) {
        toast.error("Ro'yxatdan o'tish uchun Foydalanish shartlari va Maxfiylik siyosatiga (To'lovlar qaytarilmasligi qoidasiga) rozilik bildirishingiz shart!");
        return;
      }
      if (password !== confirmPassword) {
        toast.error("Parollar bir-biriga mos kelmadi!");
        return;
      }
      if (password.length < 6) {
        toast.error("Parol uzunligi kamida 6 ta belgidan iborat bo'lishi shart!");
        return;
      }

      setLoading(true);
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const currentUser = userCredential.user;

        try {
          await sendEmailVerification(currentUser, {
            url: window.location.origin + '/dashboard',
            handleCodeInApp: false
          });
        } catch (verifError: any) {
          console.warn("sendEmailVerification notice:", verifError);
        }

        setSentEmailAddress(cleanEmail);
        setVerificationSent(true);
        localStorage.setItem('botly_trigger_signup_feedback', 'true');
        if (currentUser?.uid) {
          localStorage.setItem(`botly_new_signup_${currentUser.uid}`, 'true');
        }
        toast.success("Hisobingiz muvaffaqiyatli yaratildi! Tasdiqlash havolasi emailingizga yuborildi.");
      } catch (error: any) {
        console.warn("[Email Sign-up Error]:", error?.code, error?.message);
        if (error.code === 'auth/email-already-in-use') {
          setIsSignUp(false);
          toast.error("Ushbu email allaqachon ro'yxatdan o'tgan! Kirish oynasiga o'tkazildingiz. Parolingizni kiriting yoki 'Parolni unutdingizmi?' orqali tiklang.");
        } else if (error.code === 'auth/user-disabled') {
          toast.error("Ushbu hisob admin tomonidan cheklangan. Iltimos qo'llab-quvvatlash xizmatiga murojaat qiling.");
        } else if (error.code === 'auth/invalid-email') {
          toast.error("Email manzili noto'g'ri kiritilgan!");
        } else if (error.code === 'auth/weak-password') {
          toast.error("Parol juda oddiy! Kamida 6 ta belgidan iborat kuchliroq parol kiriting.");
        } else if (error.code === 'auth/network-request-failed') {
          toast.error("Tarmoq xatosi: Server bilan ulanish mavjud emas. Internet aloqangizni tekshiring.");
        } else if (error.code === 'auth/web-storage-unsupported') {
          toast.error("Brauzeringiz cookie yoki mahalliy xotira (localStorage) ni bloklagan. Iltimos cookie-fayllarga ruxsat bering.");
        } else {
          toast.error("Xatolik: " + (error.message || "Ro'yxatdan o'tishda xatolik yuz berdi"));
        }
      } finally {
        setLoading(false);
      }
    } else {
      setLoading(true);
      try {
        const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const loggedUser = userCredential.user;

        if (loggedUser && !loggedUser.emailVerified) {
          toast.info("Tizimga muvaffaqiyatli kirdingiz!");
        } else {
          toast.success("Tizimga muvaffaqiyatli kirdingiz!");
        }
        window.location.href = '/dashboard';
      } catch (error: any) {
        console.warn("[Email Sign-in Error]:", error?.code, error?.message);
        if (error.code === 'auth/user-disabled') {
          toast.error("Ushbu hisob admin tomonidan cheklangan. Iltimos qo'llab-quvvatlash xizmatiga murojaat qiling.");
        } else if (
          error.code === 'auth/invalid-credential' ||
          error.code === 'auth/user-not-found' ||
          error.code === 'auth/wrong-password' ||
          error.code === 'auth/invalid-login-credentials'
        ) {
          toast.error("Email yoki maxfiy parol noto'g'ri! Iltimos, kiritilgan ma'lumotlarni tekshiring. Agar hisobingiz bo'lmasa, yuqoridagi 'Sign Up' orqali ro'yxatdan o'ting.");
        } else if (error.code === 'auth/invalid-email') {
          toast.error("Email manzili noto'g'ri kiritilgan!");
        } else if (error.code === 'auth/too-many-requests') {
          toast.error("Bir necha marta xato urinish bo'ldi. Iltimos birozdan so'ng qayta urinib ko'ring yoki 'Parolni unutdingizmi?' orqali yangilang.");
        } else if (error.code === 'auth/network-request-failed') {
          toast.error("Tarmoq xatosi: Server bilan ulanish mavjud emas. Internet aloqangizni tekshiring.");
        } else if (error.code === 'auth/web-storage-unsupported') {
          toast.error("Brauzeringiz cookie yoki mahalliy xotira (localStorage) ni bloklagan. Iltimos cookie-fayllarga ruxsat bering.");
        } else {
          toast.error("Kirishda xatolik: " + (error.message || "Xatolik yuz berdi"));
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const handleForgotPassword = () => {
    const cleanEmail = email.trim().toLowerCase();
    navigate(`/reset-password${cleanEmail ? `?email=${encodeURIComponent(cleanEmail)}` : ''}`);
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    if (auth.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser, {
          url: window.location.origin + '/dashboard',
          handleCodeInApp: false
        });
        toast.success("Tasdiqlash havolasi qayta yuborildi! Pochtani tekshiring.");
        setResendCooldown(60);
        const timer = setInterval(() => {
          setResendCooldown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } catch (e: any) {
        toast.error("Xat yuborishda xatolik: " + (e.message || 'Xatolik yuz berdi'));
      }
    } else {
      toast.error("Foydalanuvchi tizimda topilmadi, qaytadan ro'yxatdan o'ting.");
    }
  };

  const handleCheckVerification = async () => {
    if (auth.currentUser) {
      try {
        await auth.currentUser.reload();
        if (auth.currentUser.emailVerified) {
          toast.success("Email muvaffaqiyatli tasdiqlandi! Boshqaruv paneliga yo'naltirilmoqda...");
        } else {
          toast.info("Boshqaruv paneliga yo'naltirilmoqda...");
        }
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 500);
      } catch {
        window.location.href = '/dashboard';
      }
    } else {
      window.location.href = '/dashboard';
    }
  };

  const getEmailProviderUrl = (emailAddr: string) => {
    const domain = emailAddr.split('@')[1]?.toLowerCase() || '';
    if (domain.includes('gmail')) return 'https://mail.google.com';
    if (domain.includes('mail.ru') || domain.includes('bk.ru') || domain.includes('inbox.ru')) return 'https://e.mail.ru';
    if (domain.includes('yandex') || domain.includes('ya.ru')) return 'https://mail.yandex.com';
    if (domain.includes('outlook') || domain.includes('hotmail')) return 'https://outlook.live.com';
    return 'https://' + domain;
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] bg-background text-foreground flex flex-col justify-center items-center py-12 px-4 overflow-hidden">
      {/* Ambient Soft Violet & Warm Amber glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-[#536684]/15 dark:bg-[#536684]/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-[#98A9C4]/15 dark:bg-[#98A9C4]/10 blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        {user && !verificationSent ? (
          <Card className="w-full saas-card text-center relative overflow-hidden rounded-3xl">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#536684] to-[#98A9C4]" />
            <CardHeader className="pt-8">
              <div className="mx-auto w-14 h-14 bg-emerald-500/12 rounded-2xl flex items-center justify-center mb-4 border border-emerald-500/25">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
              </div>
              <CardTitle className="text-2xl font-extrabold text-foreground tracking-tight">Xush Kelibsiz!</CardTitle>
              <CardDescription className="text-muted-foreground">Siz allaqachon tizimga muvaffaqiyatli kirgansiz.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pb-8 px-6">
              <p className="text-xs text-muted-foreground font-mono">Sessiya ID: {user.uid.slice(0, 16)}...</p>
              <Button
                className="w-full py-6 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold shadow-md cursor-pointer"
                onClick={() => window.location.href = '/dashboard'}
              >
                Boshqaruv Paneliga O'tish <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        ) : verificationSent ? (
          <Card className="w-full saas-card rounded-3xl overflow-hidden relative">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#536684] via-[#98A9C4] to-[#98A9C4]" />

            <CardHeader className="text-center pb-2 pt-6">
              <div className="mx-auto w-16 h-16 bg-[#DCE3EF] dark:bg-[#536684]/15 border border-[#536684]/30 rounded-2xl flex items-center justify-center mb-3 text-[#303D59] dark:text-[#DCE3EF]">
                <Mail className="w-8 h-8" />
              </div>
              <CardTitle className="text-2xl font-extrabold text-foreground tracking-tight">Tasdiqlash Havolasi Yuborildi!</CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-1">
                Siz kiritgan <span className="text-[#303D59] dark:text-[#DCE3EF] font-mono break-all font-semibold">{sentEmailAddress}</span> manziliga faollashtirish havolasi yo'llandi.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 px-6 pb-8">
              <div className="saas-card-violet rounded-2xl p-4 space-y-3 text-xs text-foreground/90">
                <div className="font-bold text-foreground flex items-center gap-2 text-xs uppercase tracking-wide">
                  <Sparkles className="w-4 h-4 text-[#1E263B] dark:text-[#DCE3EF]" /> Hisobingizni faollashtirish uchun:
                </div>
                <ol className="space-y-2 text-muted-foreground text-xs list-decimal list-inside leading-relaxed">
                  <li><strong className="text-foreground">Email pochtangizni</strong> oching.</li>
                  <li><strong className="text-foreground">CloudBot</strong> tomonidan yuborilgan tasdiqlash xatini toping.</li>
                  <li>Xat ichidagi <strong className="text-[#303D59] dark:text-[#DCE3EF]">Tasdiqlash havolasini</strong> bosing.</li>
                  <li>Tasdiqlagandan so'ng pastdagi <strong className="text-foreground">"Tasdiqlandi, Kirish"</strong> tugmasini bosing yoki to'g'ridan-to'g'ri Dashboardga o'ting.</li>
                </ol>
              </div>

              {sentEmailAddress && (
                <a
                  href={getEmailProviderUrl(sentEmailAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#DCE3EF] hover:bg-[#DCE3EF] dark:bg-[#536684]/15 dark:hover:bg-[#536684]/25 border border-[#536684]/40 text-[#303D59] dark:text-[#DCE3EF] font-bold text-xs transition-all"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Pochtani ochish ({sentEmailAddress.split('@')[1] || 'Email'})</span>
                </a>
              )}

              <div className="p-3.5 saas-card-warm rounded-xl text-[11.5px] text-foreground/90 flex items-start gap-2.5 leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#1E263B] dark:text-[#DCE3EF]" />
                <div>
                  <strong className="block text-foreground mb-0.5">Xat kelmadimi?</strong>
                  Iltimos, pochtangizning <strong>Spam (Keraksiz xatlar)</strong> bo'limini tekshiring yoki to'g'ridan-to'g'ri quyidagi tugma orqali Dashboardga o'ting.
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <Button
                  type="button"
                  onClick={() => { window.location.href = '/dashboard'; }}
                  className="w-full py-5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-extrabold text-xs shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>Boshqaruv Paneliga O'tish</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResendVerification}
                    disabled={resendCooldown > 0}
                    className="py-4 rounded-xl text-xs font-semibold"
                  >
                    {resendCooldown > 0 ? `Qayta yuborish (${resendCooldown}s)` : "Xatni Qayta Yuborish"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleCheckVerification}
                    className="py-4 rounded-xl text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-emerald-600 dark:text-emerald-400" />
                    Tasdiqlandi, Kirish
                  </Button>
                </div>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setVerificationSent(false)}
                  className="text-xs text-muted-foreground hover:text-foreground font-medium hover:underline transition-all cursor-pointer"
                >
                  ← Kirish sahifasiga qaytish
                </button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="w-full saas-card rounded-3xl overflow-hidden relative">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#536684] to-[#98A9C4]" />

            <CardHeader className="text-center pb-4 pt-7">
              <div className="mx-auto mb-4 flex items-center justify-center">
                <LogoIcon size={64} className="shadow-md" />
              </div>
              <CardTitle className="text-2xl font-extrabold text-foreground tracking-tight">
                {isSignUp ? "Ro'yxatdan o'tish" : "Tizimga kirish"}
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {isSignUp
                  ? "CloudBot platformasining imkoniyatlaridan to'liq foydalanish uchun ro'yxatdan o'ting"
                  : "Boshqaruv paneliga kirish va botlarni boshqarish uchun tizimga kiring"
                }
              </CardDescription>
            </CardHeader>

            {/* Login Tab Toggles */}
            <div className="px-6 pb-2">
              <div className="flex p-1 bg-muted rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => setIsSignUp(false)}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                    !isSignUp ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {"Login"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsSignUp(true)}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                    isSignUp ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {"Sign Up"}
                </button>
              </div>
            </div>

            <CardContent className="space-y-5 px-6 pb-8 pt-4">
              {/* Google Login */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-5 py-3 border border-border bg-card hover:bg-secondary text-foreground text-sm font-semibold rounded-xl transition-all cursor-pointer shadow-xs"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                </svg>
                <span>{"Google orqali kirish"}</span>
              </button>

              {/* Separator */}
              <div className="relative my-3 flex items-center gap-4">
                <div className="flex-1 h-px bg-border" />
                <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono font-bold shrink-0">
                  {"YOKI"}
                </span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Email / Password Form */}
              <form onSubmit={handleEmailAuth} className="space-y-4">
                <div className="space-y-1.5 text-left">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider pl-1">{"Email manzil"}</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between pl-1">
                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{"Maxfiy parol"}</label>
                    {!isSignUp && (
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        disabled={loading}
                        className="text-[11px] text-[#303D59] dark:text-[#DCE3EF] font-semibold transition-colors cursor-pointer hover:underline"
                      >
                        {"Parolni unutdingizmi?"}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-background border border-input rounded-xl pl-10 pr-10 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isSignUp && (
                  <div className="space-y-1.5 text-left">
                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider pl-1">Parolni tasdiqlang</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                        <Key className="w-4 h-4" />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all font-mono"
                      />
                    </div>
                  </div>
                )}

                {isSignUp && (
                  <div className="pt-1 text-left">
                    <label className="flex items-start gap-2.5 p-3 rounded-xl bg-muted/60 border border-border hover:border-[#536684] transition-all cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-input accent-[#536684] cursor-pointer shrink-0"
                      />
                      <div className="text-[11px] text-muted-foreground leading-snug">
                        <span>
                          Men{' '}
                          <a
                            href="/terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#303D59] dark:text-[#DCE3EF] font-bold hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Foydalanish shartlari
                          </a>{' '}
                          va{' '}
                          <a
                            href="/privacy"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1E263B] dark:text-[#DCE3EF] font-bold hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Maxfiylik siyosati
                          </a>
                          ga to'liq roziman.
                        </span>
                        <p className="text-[10.5px] text-[#1E263B] dark:text-[#DCE3EF] font-medium mt-1">
                          ⚠️ Barcha to'lovlar qat'iy va qaytarib berilmasligini (No Refund) qabul qilaman.
                        </p>
                      </div>
                    </label>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full py-6 mt-2 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-extrabold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-[#111522]/40 border-t-[#111522] rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>{isSignUp ? "RO'YXATDAN O'TISH" : "TIZIMGA KIRISH"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              </form>

              <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{"Himoyalangan CloudBot autentifikatsiyasi"}</span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
