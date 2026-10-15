import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import useAuthStore from './store/authStore';

import Home from './pages/Home';
import Navbar from './components/layout/Navbar';
import LoginPage from './components/auth/LoginPage';
import RegisterPage from './components/auth/RegisterPage';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import NewProject from './pages/NewProject';
import ProjectDetail from './pages/ProjectDetail';
import AIDesignStudio from './pages/AIDesignStudio';
import RoomDesigner3D from './pages/RoomDesigner3D';
import Contractors from './pages/Contractors';
import Payments from './pages/Payments';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';

import { PageLoader } from './components/ui';
import './styles/globals.css';

// ── Layout guards ─────────────────────────────────────────────────────

/** Standard layout — Navbar + scrollable main area */
function ProtectedLayout() {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return (
    <>
      <Navbar />
      <main style={{ minHeight: 'calc(100vh - 64px)' }}>
        <Outlet />
      </main>
    </>
  );
}

/** Full-screen layout — Navbar only, no padding (used by 3D designer) */
function ProtectedFullScreen() {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return (
    <>
      <Navbar />
      <Outlet />
    </>
  );
}

/** Public layout — redirect to dashboard if already logged in */
function PublicLayout() {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return <PageLoader />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

// ── App ───────────────────────────────────────────────────────────────

export default function App() {
  const { init } = useAuthStore();
  useEffect(() => { init(); }, []);

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            fontFamily: 'var(--font-body)',
            fontSize: 14,
            borderRadius: 10,
            boxShadow: 'var(--shadow-lg)',
          },
          success: { iconTheme: { primary: 'var(--color-green)', secondary: 'white' } },
          error: { iconTheme: { primary: 'var(--color-red)', secondary: 'white' } },
        }}
      />

      <Routes>
        {/* ── Public routes ── */}
        <Route element={<PublicLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* ── Full-screen protected (no page padding) ── */}
        <Route element={<ProtectedFullScreen />}>
          <Route path="/room-designer" element={<RoomDesigner3D />} />
          <Route path="/room-designer/:id" element={<RoomDesigner3D />} />
        </Route>

        {/* ── Standard protected routes ── */}
        <Route element={<ProtectedLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/new" element={<NewProject />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/ai-design" element={<AIDesignStudio />} />
          <Route path="/contractors" element={<Contractors />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* ── Public home page (product introduction + links to login / register) ── */}
        <Route path="/" element={<Home />} />

        {/* ── 404 ── */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
