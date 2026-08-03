import React from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Scissors, Settings as SettingsIcon, Play, LogOut, LineChart } from 'lucide-react';
import CuratorStudio from './pages/CuratorStudio';
import Settings from './pages/Settings';
import Login from './pages/Login';

import { AuthProvider, useAuth } from './context/AuthContext';
import Workspace from './pages/Workspace';

const API = '/api';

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
  const { logout, user } = useAuth();
  const [conversations, setConversations] = React.useState<any[]>([]);

  React.useEffect(() => {
    async function loadSidebar() {
      try {
        const pRes = await fetch(`${API}/projects`);
        if (!pRes.ok) return;
        const projects = await pRes.json();
        if (projects.length > 0) {
          const cRes = await fetch(`${API}/projects/${projects[0].id}/conversations`);
          if (cRes.ok) {
            setConversations(await cRes.json());
          }
        }
      } catch (e) {}
    }
    loadSidebar();
  }, [window.location.pathname]); // Reload when path changes

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100%', overflow: 'hidden' }}>
      {/* New Workspace Sidebar */}
      <nav className="glass-panel" style={{ width: '260px', borderRadius: '0', display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--glass-border)' }}>
        
        <div style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ color: '#000', background: 'var(--accent)', fontWeight: 'bold', fontSize: '18px', width: '32px', height: '32px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 10px var(--accent-glow)' }}>N</div>
          <span style={{ fontWeight: 'bold', fontSize: '1.1rem', letterSpacing: '0.5px' }}>Nexus Studio</span>
        </div>

        <div style={{ padding: '0 16px 20px 16px' }}>
          <button className="btn-primary" onClick={() => window.location.href = '/'} style={{ width: '100%', justifyContent: 'center', gap: '8px', padding: '10px' }}>
            <span style={{ fontSize: '1.2rem', lineHeight: '1' }}>+</span> Nueva Misión
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px', paddingLeft: '8px' }}>
            Historial
          </div>
          {conversations.map(c => (
            <Link key={c.id} to={`/c/${c.id}`} className="hover-bg-light" style={{ padding: '12px', borderRadius: '8px', textDecoration: 'none', color: 'var(--text-primary)', display: 'block' }}>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '4px' }}>{c.title}</div>
              {c.messages && c.messages.length > 0 && (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.messages[0].content}
                </div>
              )}
            </Link>
          ))}
        </div>

        <div style={{ padding: '16px', borderTop: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Link to="/settings" style={{ color: 'var(--text-secondary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }} className="hover-text-primary">
              <SettingsIcon size={18} /> Configuración
            </Link>
            <button className="btn-icon" onClick={logout} title="Logout" style={{ color: 'var(--text-muted)' }}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Routes>
          <Route path="/" element={<Workspace />} />
          <Route path="/c/:id" element={<Workspace />} />
          <Route path="/curator" element={<CuratorStudio />} />
          {/* <Route path="/insights" element={<Insights />} /> */}
          <Route path="/settings" element={<Settings />} />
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
