/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { CallProvider } from './context/CallContext';
import { FeedbackProvider } from './context/FeedbackContext';
import { FeedbackModal } from './components/FeedbackModal';
import { Navbar } from './components/Navbar';
import { Landing } from './pages/Landing';
import { Dashboard } from './pages/Dashboard';
import { Pricing } from './pages/Pricing';
import { Admin } from './pages/Admin';
import { Auth } from './pages/Auth';
import { ResetPassword } from './pages/ResetPassword';
import { BotlyAi } from './pages/BotlyAi';
import { Docs } from './pages/Docs';
import { Terms } from './pages/Terms';
import { Footer } from './components/Footer';
import { Toaster } from './components/ui/sonner';

const RouteLoadingFallback = () => (
  <div className="flex-1 flex flex-col items-center justify-center min-h-[50vh] p-8 text-muted-foreground">
    <div className="w-8 h-8 border-2 border-[#98A9C4]/30 border-t-[#303D59] dark:border-t-[#DCE3EF] rounded-full animate-spin mb-3" />
    <span className="text-xs text-muted-foreground font-medium">Sahifa yuklanmoqda...</span>
  </div>
);

const ProtectedRoute = ({ children, adminOnly = false }: { children: React.ReactNode, adminOnly?: boolean }) => {
  const { user, loading, isAdmin } = useAuth();
  
  if (loading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center text-muted-foreground">
      <div className="w-8 h-8 border-2 border-[#98A9C4]/30 border-t-[#303D59] dark:border-t-[#DCE3EF] rounded-full animate-spin mb-3" />
      <span className="text-xs">Profil tekshirilmoqda...</span>
    </div>
  );
  if (!user) return <Navigate to="/auth" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  
  return <>{children}</>;
};

function AppLayout() {
  const location = useLocation();
  const isBotlyAi = location.pathname.startsWith('/botly-ai');

  useEffect(() => {
    if (location.hash) {
      const targetId = decodeURIComponent(location.hash.slice(1));
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname, location.search, location.hash]);

  return (
    <div className="flex flex-col bg-background font-sans antialiased text-foreground min-h-screen transition-colors duration-200">
      <Navbar />
      <main className="flex-1 flex flex-col w-full overflow-x-hidden">
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Terms />} />
            <Route path="/botly-ai" element={<ProtectedRoute><BotlyAi /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute adminOnly><Admin /></ProtectedRoute>} />
          </Routes>
        </Suspense>
      </main>
      {!isBotlyAi && <Footer />}
      <FeedbackModal />
      <Toaster position="top-right" duration={3500} richColors />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FeedbackProvider>
          <CallProvider>
            <Router>
              <AppLayout />
            </Router>
          </CallProvider>
        </FeedbackProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

