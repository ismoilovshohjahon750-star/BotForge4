import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Mail,
  KeyRound,
  AlertCircle,
  Check
} from 'lucide-react';
import {
  verifyPasswordResetCode,
  confirmPasswordReset,
  sendPasswordResetEmail
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { LogoIcon } from '../components/Logo';
import { toast } from 'sonner';

export const ResetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const oobCode = searchParams.get('oobCode') || searchParams.get('code');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [requestEmail, setRequestEmail] = useState(searchParams.get('email') || '');
  const [isSendingLink, setIsSendingLink] = useState(false);
  const [linkSentSuccess, setLinkSentSuccess] = useState(false);

  useEffect(() => {
    if (!oobCode) return;

    let isMounted = true;
    setIsVerifyingCode(true);
    setCodeError(null);

    verifyPasswordResetCode(auth, oobCode)
      .then((email) => {
        if (isMounted) {
          setVerifiedEmail(email);
          setIsVerifyingCode(false);
        }
      })
      .catch((err: any) => {
        if (isMounted) {
          setIsVerifyingCode(false);
          let message = "Tasdiqlash havolasi eskirgan yoki noto'g'ri.";
          if (err.code === 'auth/expired-action-code') {
            message = "Parolni tiklash havolasining amal qilish muddati tugagan. Iltimos, yangi havola so'rang.";
          } else if (err.code === 'auth/invalid-action-code') {
            message = "Havola kodi yaroqsiz yoki allaqachon foydalanilgan.";
          }
          setCodeError(message);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [oobCode]);

  const passwordCriteria = useMemo(() => {
    return {
      hasLength: newPassword.length >= 8,
      hasUpper: /[A-Z]/.test(newPassword),
      hasLower: /[a-z]/.test(newPassword),
      hasNumber: /[0-9]/.test(newPassword),
      hasSpecial: /[^A-Za-z0-9]/.test(newPassword),
    };
  }, [newPassword]);

  const strengthScore = useMemo(() => {
    if (!newPassword) return 0;
    let score = 0;
    if (passwordCriteria.hasLength) score += 1;
    if (passwordCriteria.hasLower && passwordCriteria.hasUpper) score += 1;
    if (passwordCriteria.hasNumber) score += 1;
    if (passwordCriteria.hasSpecial) score += 1;
    return score;
  }, [newPassword, passwordCriteria]);

  const strengthInfo = useMemo(() => {
    if (strengthScore <= 1) {
      return {
        label: "Zaif",
        color: "text-rose-600 dark:text-rose-400",
        barColor: "bg-rose-500",
        percent: 25,
      };
    }
    if (strengthScore === 2 || strengthScore === 3) {
      return {
        label: "O'rtacha",
        color: "text-[#1E263B] dark:text-[#DCE3EF]",
        barColor: "bg-[#536684]",
        percent: 65,
      };
    }
    return {
      label: "Kuchli",
      color: "text-emerald-600 dark:text-emerald-400",
      barColor: "bg-emerald-500",
      percent: 100,
    };
  }, [strengthScore]);

  const isMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const isMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const isFormValid = newPassword.length >= 8 && isMatch && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oobCode) {
      toast.error("Parolni tiklash havolasi mavjud emas.");
      return;
    }

    if (newPassword.length < 8) {
      toast.warning("Parol kamida 8 ta belgidan iborat bo'lishi kerak.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("Kiritilgan parollar mos kelmadi!");
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setIsSuccess(true);
      toast.success("Parolingiz muvaffaqiyatli yangilandi!");
    } catch (err: any) {
      console.error("confirmPasswordReset error:", err);
      let errorMsg = "Parolni yangilashda xatolik yuz berdi.";
      if (err.code === 'auth/expired-action-code') {
        errorMsg = "Havolaning muddati o'tgan. Iltimos, qaytadan so'rang.";
      } else if (err.code === 'auth/invalid-action-code') {
        errorMsg = "Ushbu havola yaroqsiz.";
      } else if (err.code === 'auth/weak-password') {
        errorMsg = "Parol juda oddiy. Kuchliroq parol tanlang.";
      }
      toast.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = requestEmail.trim().toLowerCase();
    if (!cleanEmail) {
      toast.info("Iltimos, emailingizni kiriting.");
      return;
    }

    setIsSendingLink(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail, {
        url: window.location.origin + '/reset-password',
        handleCodeInApp: false
      });
      setLinkSentSuccess(true);
      toast.success(`${cleanEmail} manziliga parolni tiklash havolasi yuborildi!`);
    } catch (err: any) {
      console.error("sendPasswordResetEmail error:", err);
      if (err.code === 'auth/user-not-found') {
        toast.error("Ushbu email bilan ro'yxatdan o'tgan hisob topilmadi.");
      } else {
        toast.error("Xat yuborishda xatolik yuz berdi. Iltimos qaytadan urinib ko'ring.");
      }
    } finally {
      setIsSendingLink(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 overflow-hidden bg-background text-foreground">
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[500px] h-[360px] bg-[#536684]/15 dark:bg-[#536684]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 right-1/4 w-[420px] h-[320px] bg-[#98A9C4]/15 dark:bg-[#98A9C4]/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md z-10">
        {isSuccess ? (
          <Card className="saas-card rounded-3xl overflow-hidden text-center">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#536684] to-[#98A9C4]" />
            <CardHeader className="pt-8 pb-4">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
              </div>
              <CardTitle className="text-2xl font-bold text-foreground tracking-tight">
                Parol Muvaffaqiyatli Yangilandi!
              </CardTitle>
              <CardDescription className="text-muted-foreground text-sm mt-2 leading-relaxed">
                Hisobingizning xavfsizlik paroli yangilandi. Endi yangi parolingiz orqali CloudBot boshqaruv paneliga kirishingiz mumkin.
              </CardDescription>
            </CardHeader>
            <CardContent className="pb-8 pt-2">
              <Button
                type="button"
                onClick={() => navigate('/auth')}
                className="w-full py-6 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold text-sm shadow-md cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Tizimga Kirish</span>
                <ArrowLeft className="w-4 h-4 rotate-180" />
              </Button>
            </CardContent>
          </Card>
        ) : isVerifyingCode ? (
          <Card className="saas-card rounded-3xl p-8 text-center">
            <Loader2 className="w-10 h-10 text-[#303D59] dark:text-[#DCE3EF] animate-spin mx-auto mb-4" />
            <h3 className="text-lg font-bold text-foreground">Havola tekshirilmoqda...</h3>
            <p className="text-xs text-muted-foreground mt-2">Iltimos kuting, xavfsizlik kodi tekshirilmoqda.</p>
          </Card>
        ) : codeError ? (
          <Card className="saas-card rounded-3xl overflow-hidden">
            <div className="h-1.5 w-full bg-rose-500" />
            <CardHeader className="pt-6 text-center">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-500/30 flex items-center justify-center mb-3">
                <AlertCircle className="w-7 h-7 text-rose-600 dark:text-rose-400" />
              </div>
              <CardTitle className="text-xl font-bold text-foreground">Havola Yaroqsiz</CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-1">
                {codeError}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {linkSentSuccess ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Yangi havola emailingizga yuborildi! Pochtani tekshiring.</p>
                </div>
              ) : (
                <form onSubmit={handleSendResetEmail} className="space-y-3">
                  <label className="text-xs font-semibold text-foreground">Yangi havola olish uchun emailni kiriting:</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      type="email"
                      placeholder="email@example.com"
                      value={requestEmail}
                      onChange={(e) => setRequestEmail(e.target.value)}
                      className="pl-10 py-5 rounded-xl text-sm"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={isSendingLink}
                    className="w-full py-5 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-bold text-xs shadow-sm"
                  >
                    {isSendingLink ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Qayta Havola Yuborish
                  </Button>
                </form>
              )}

              <div className="text-center pt-2">
                <Link to="/auth" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kirish sahifasiga qaytish</span>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : !oobCode ? (
          <Card className="saas-card rounded-3xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#536684] to-[#98A9C4]" />
            <CardHeader className="text-center pt-6 pb-4">
              <div className="flex items-center justify-center gap-3 mb-3">
                <div className="relative">
                  <LogoIcon size={58} className="shadow-md" />
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] flex items-center justify-center shadow-md border-2 border-card">
                    <Lock className="w-3 h-3" />
                  </div>
                </div>
              </div>
              <CardTitle className="text-xl font-bold text-foreground tracking-tight">
                Parolni Tiklash
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                Hisobingiz email manzilini kiriting. Biz sizga xavfsiz parolni tiklash havolasini yuboramiz.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {linkSentSuccess ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-3">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <div>
                    <h4 className="text-sm font-bold text-foreground">Havola Yuborildi!</h4>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      <strong className="text-foreground">{requestEmail}</strong> pochtasiga xat yuborildi. Iltimos, xat ichidagi havolani bosing.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLinkSentSuccess(false)}
                    className="text-xs py-2"
                  >
                    Boshqa email kiritish
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSendResetEmail} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Email Manzil</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <Input
                        type="email"
                        placeholder="namuna@gmail.com"
                        value={requestEmail}
                        onChange={(e) => setRequestEmail(e.target.value)}
                        className="pl-10 py-5 rounded-xl text-sm"
                        required
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSendingLink}
                    className="w-full py-6 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-extrabold text-sm shadow-md cursor-pointer transition-all"
                  >
                    {isSendingLink ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        <span>Yuborilmoqda...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4 mr-2" />
                        <span>Tiklash Havolasini Yuborish</span>
                      </>
                    )}
                  </Button>
                </form>
              )}

              <div className="text-center pt-2">
                <Link to="/auth" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kirish sahifasiga qaytish</span>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="saas-card rounded-3xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#536684] to-[#98A9C4]" />

            <CardHeader className="text-center pt-7 pb-4">
              <div className="flex items-center justify-center gap-2.5 mb-3">
                <div className="relative">
                  <LogoIcon size={58} className="shadow-md" />
                  <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#1E263B] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:text-[#111522] flex items-center justify-center shadow-md border-2 border-card">
                    <Lock className="w-2.5 h-2.5 stroke-[2.5]" />
                  </div>
                </div>
              </div>

              <CardTitle className="text-2xl font-bold text-foreground tracking-tight flex items-center justify-center gap-1.5">
                <span>CloudBot</span>
                <span className="text-muted-foreground text-lg font-normal ml-1">· Parolni Yangilash</span>
              </CardTitle>

              <CardDescription className="text-xs text-muted-foreground mt-1.5 max-w-xs mx-auto">
                {verifiedEmail ? (
                  <span><strong className="text-[#303D59] dark:text-[#DCE3EF] font-semibold">{verifiedEmail}</strong> hisobi uchun yangi maxfiy parol o'rnating.</span>
                ) : (
                  "Hisobingiz uchun yangi xavfsiz va mustahkam parol tanlang."
                )}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 pb-7">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">Yangi parol</label>
                    {newPassword && (
                      <span className={`text-[11px] font-bold ${strengthInfo.color}`}>
                        {strengthInfo.label}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Yangi parolni kiriting"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="pl-10 pr-10 py-5 rounded-xl text-sm tracking-wide"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {newPassword && (
                    <div className="pt-1.5 space-y-1">
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden flex gap-1">
                        <div
                          className={`h-full transition-all duration-300 rounded-full ${strengthInfo.barColor}`}
                          style={{ width: `${strengthInfo.percent}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[10.5px] text-muted-foreground pt-1">
                        <span className={`flex items-center gap-1 ${passwordCriteria.hasLength ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                          <Check className="w-3 h-3" /> Kamida 8 ta belgi
                        </span>
                        <span className={`flex items-center gap-1 ${passwordCriteria.hasNumber ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                          <Check className="w-3 h-3" /> Raqamlar (0-9)
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">Parolni tasdiqlang</label>
                    {confirmPassword && (
                      <span className={`text-[11px] font-semibold ${isMatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isMatch ? "Mos keldi" : "Mos emas"}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <ShieldCheck className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                      isMatch ? 'text-emerald-600 dark:text-emerald-400' : isMismatch ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground'
                    }`} />
                    <Input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Parolni qayta kiriting"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`pl-10 pr-10 py-5 rounded-xl text-sm tracking-wide transition-all ${
                        isMatch
                          ? 'border-emerald-500/60 focus:ring-emerald-400'
                          : isMismatch
                          ? 'border-rose-500/60 focus:ring-rose-400'
                          : ''
                      }`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                      aria-label="Toggle confirm password visibility"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {confirmPassword && (
                    <div className="flex items-center gap-1.5 text-[11px] pt-1">
                      {isMatch ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-300">Parollar bir xil kiritildi</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          <span className="text-rose-700 dark:text-rose-300">Parollar bir-biriga mos kelmadi</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={!isFormValid}
                  className="w-full py-6 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] font-extrabold text-sm shadow-md disabled:opacity-50 disabled:pointer-events-none transition-all cursor-pointer flex items-center justify-center gap-2 mt-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Yangilanmoqda...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4" />
                      <span>Parolni Yangilash</span>
                    </>
                  )}
                </Button>
              </form>

              <div className="text-center pt-2 border-t border-border">
                <Link
                  to="/auth"
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-medium transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kirish sahifasiga qaytish</span>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
