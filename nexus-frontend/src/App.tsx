import React from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Scissors, Settings as SettingsIcon, Play, LogOut, LineChart } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import CuratorStudio from './pages/CuratorStudio';
import Editor from './pages/Editor';
import Settings from './pages/Settings';
import Login from './pages/Login';
import Insights from './pages/Insights';
import WorkflowDetails from './pages/WorkflowDetails';
import { AuthProvider, useAuth } from './context/AuthContext';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

function MainLayout() {
  const { logout } = useAuth();
  return (
    <div style={{ display: 'flex', minHeight: '100vh', width: '100%' }}>
      {/* Sidebar */}
      <nav className="glass-panel" style={{ width: '80px', borderRadius: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 0', gap: '30px' }}>
        <div style={{ color: 'var(--accent)', fontWeight: 'bold', fontSize: '24px' }}>N</div>
        <Link to="/" style={{ color: 'var(--text-secondary)' }}><LayoutDashboard /></Link>
        <Link to="/editor" style={{ color: 'var(--text-secondary)' }}><Scissors /></Link>
        <Link to="/curator" style={{ color: 'var(--text-secondary)' }}><Play /></Link>
        {/* <Link to="/insights" style={{ color: 'var(--text-secondary)' }}><LineChart /></Link> */}
        <div style={{ flex: 1 }}></div>
        <Link to="/settings" style={{ color: 'var(--text-secondary)' }}><SettingsIcon /></Link>
        <button className="btn-icon" onClick={logout} title="Logout" style={{ color: 'var(--danger)', borderColor: 'transparent' }}>
          <LogOut size={20} />
        </button>
      </nav>

      {/* Main Content */}
      <main style={{ flex: 1, padding: '20px' }}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/editor" element={<Editor />} />
          <Route path="/curator" element={<CuratorStudio />} />
          {/* <Route path="/insights" element={<Insights />} /> */}
          <Route path="/settings" element={<Settings />} />
          <Route path="/workflow/:id" element={<WorkflowDetails />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
