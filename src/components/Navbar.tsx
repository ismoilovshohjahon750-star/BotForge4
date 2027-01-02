import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import { Bot, LogOut, LayoutDashboard, ShieldCheck, Menu, X, Coins, LogIn, Sun, Moon, BookOpen, Home } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LogoFull } from './Logo';
import { NotificationBell } from './NotificationBell';

export const Navbar: React.FC = () => {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);
  const scrollToTop = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };
  const handleNavClick = () => {
    closeMenu();
    scrollToTop();
  };

  const handleLogout = async () => {
    closeMenu();
    await logout();
    navigate('/');
  };

  const navLinks = [
    { to: '/', label: 'Bosh sahifa', icon: Home },
    { to: '/pricing', label: 'Narxlar', icon: Coins },
    { to: '/botly-ai', label: 'Botly AI', icon: Bot },
    { to: '/docs', label: 'Hujjatlar', icon: BookOpen },
    ...(user ? [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
  ];

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/85 backdrop-blur-xl transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          onClick={handleNavClick}
          className="flex items-center shrink-0 whitespace-nowrap hover:opacity-90 transition-opacity"
        >
          <LogoFull size={28} showSub={false} />
        </Link>

        {/* Zone 2: Clean Desktop Text Navigation */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
          {navLinks.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={handleNavClick}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  active
                    ? 'text-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-gradient-to-r from-[#303D59] to-[#98A9C4] dark:from-[#536684] dark:to-[#DCE3EF]" />
                )}
              </Link>
            );
          })}
          {user && isAdmin && (
            <Link
              to="/admin"
              onClick={handleNavClick}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                isActive('/admin')
                  ? 'text-[#1E263B] dark:text-[#DCE3EF] font-semibold'
                  : 'text-muted-foreground hover:text-[#1E263B] dark:hover:text-[#DCE3EF]'
              }`}
            >
              Admin
              {isActive('/admin') && (
                <span className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-[#303D59] dark:bg-[#98A9C4]" />
              )}
            </Link>
          )}
        </nav>

        {/* Zone 3: Theme Switcher, Notification Bell & Primary Action / Menu */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? "Yorug' rejimga o'tish" : "Qorong'i rejimga o'tish"}
            title={theme === 'dark' ? "Yorug' rejim" : "Qorong'i rejim"}
            className="h-10 w-10 rounded-xl border border-border bg-background/70 hover:bg-secondary text-foreground transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#DCE3EF]" />
            ) : (
              <Moon className="w-4 h-4 text-[#303D59]" />
            )}
          </button>

          {user && <NotificationBell />}

          {!user ? (
            <button
              type="button"
              onClick={() => {
                handleNavClick();
                navigate('/auth');
              }}
              className="hidden sm:inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] text-sm font-bold shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Kirish</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMenu}
              className="hidden lg:inline-flex items-center gap-2.5 h-10 pl-1.5 pr-3 rounded-xl border border-border bg-background/70 hover:bg-secondary text-foreground text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Hisob menyusi"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Profil'}
                  className="w-7 h-7 rounded-lg object-cover border border-[#98A9C4]/50 shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#303D59] to-[#536684] dark:from-[#536684] dark:to-[#98A9C4] flex items-center justify-center text-[#DCE3EF] dark:text-[#111522] font-bold text-xs shrink-0">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="max-w-[110px] truncate">
                {user.displayName || user.email?.split('@')[0] || 'Profil'}
              </span>
            </button>
          )}

          {/* Mobile / Quick Drawer Button */}
          <button
            type="button"
            onClick={toggleMenu}
            className="lg:hidden h-10 px-3 rounded-xl border border-border bg-background/70 hover:bg-secondary text-foreground transition-colors flex items-center gap-2 cursor-pointer shrink-0"
            aria-label="Menyu"
          >
            {isOpen ? (
              <X className="w-5 h-5 text-[#1E263B] dark:text-[#DCE3EF]" />
            ) : (
              <>
                <Menu className="w-5 h-5" />
                <span className="text-xs font-semibold hidden sm:inline">Menyu</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Responsive Account & Navigation Drawer */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <div className="fixed inset-0 top-16 z-40 overflow-y-auto">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={closeMenu}
                  className="fixed inset-0 top-16 bg-black/45 backdrop-blur-xs z-0"
                />

                <div className="relative z-10 max-w-md ml-auto mr-3 sm:mr-6 pt-3 pb-8 pl-3">
                  <motion.div
                    initial={{ opacity: 0, y: -12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -12, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="saas-card rounded-2xl overflow-hidden text-foreground"
                  >
                    <div className="p-4 flex flex-col gap-1.5">
                      {user && (
                        <div className="flex items-center justify-between gap-3 p-3.5 mb-2 rounded-xl bg-secondary/70 border border-border">
                          <div className="flex items-center gap-3 min-w-0">
                            {user.photoURL ? (
                              <img
                                src={user.photoURL}
                                alt={user.displayName || 'Profile'}
                                className="w-10 h-10 rounded-xl object-cover border border-[#98A9C4]/60 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#303D59] to-[#536684] dark:from-[#536684] dark:to-[#98A9C4] flex items-center justify-center text-[#DCE3EF] dark:text-[#111522] font-bold text-sm shrink-0">
                                {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="text-sm font-bold truncate text-foreground">
                                {user.displayName || user.email?.split('@')[0] || 'Foydalanuvchi'}
                              </span>
                              <span className="text-xs text-muted-foreground truncate">{user.email}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleLogout}
                            className="p-2 rounded-xl hover:bg-red-500/12 text-red-600 dark:text-red-400 transition-colors shrink-0 cursor-pointer"
                            title="Chiqish"
                            aria-label="Chiqish"
                          >
                            <LogOut className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {navLinks.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.to);
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={handleNavClick}
                            className={`flex items-center gap-3 py-2.5 px-3.5 rounded-xl text-sm font-medium transition-colors ${
                              active
                                ? 'bg-[#DCE3EF] dark:bg-[#303D59] text-[#111522] dark:text-[#DCE3EF] font-semibold'
                                : 'text-foreground/80 hover:bg-secondary hover:text-foreground'
                            }`}
                          >
                            <Icon className={`w-4 h-4 ${active ? 'text-[#1E263B] dark:text-[#DCE3EF]' : 'text-[#536684] dark:text-[#98A9C4]'}`} />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}

                      {user && isAdmin && (
                        <Link
                          to="/admin"
                          onClick={handleNavClick}
                          className="flex items-center gap-3 py-2.5 px-3.5 rounded-xl hover:bg-[#DCE3EF]/70 dark:hover:bg-[#303D59]/60 text-[#1E263B] dark:text-[#DCE3EF] transition-colors text-sm font-semibold"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>Admin Panel</span>
                        </Link>
                      )}

                      {!user && (
                        <button
                          type="button"
                          onClick={() => {
                            handleNavClick();
                            navigate('/auth');
                          }}
                          className="flex items-center gap-2 py-3 px-4 rounded-xl bg-[#1E263B] hover:bg-[#303D59] text-[#DCE3EF] dark:bg-[#DCE3EF] dark:hover:bg-[#98A9C4] dark:text-[#111522] transition-all text-sm font-bold w-full justify-center cursor-pointer mt-2 shadow-sm"
                        >
                          <LogIn className="w-4 h-4" />
                          <span>Tizimga kirish</span>
                        </button>
                      )}
                    </div>
                  </motion.div>
                </div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </header>
  );
};
