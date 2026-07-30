import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Zap, Film, Clock, Server, Moon, Sun, ChevronRight, Plus, CheckCircle2, AlertTriangle, XCircle, Database } from 'lucide-react';

interface ServiceStatus {
  worker: string;
  prep: string;
  brain: string;
}

interface DashboardStats {
  status: ServiceStatus;
  todayClips: number;
  weekClips: number;
  diskUsage: string;
}

interface Execution {
  id: string;
  status: string;
  niche: string | null;
  createdAt: string;
  clips: any[];
}

interface Project {
  id: string;
  name: string;
  executions: { id: string; status: string; createdAt: string }[];
}

const API = '/api';

export default function Dashboard() {
  const [services, setServices] = useState<ServiceStatus | null>(null);
  const [dashStats, setDashStats] = useState<DashboardStats | null>(null);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 5000);
    return () => clearInterval(interval);
  }, []);

  async function fetchAll() {
    try {
      const [dashRes, execRes, projRes] = await Promise.all([
        fetch(`${API}/system/dashboard`).then(r => r.json()).catch(() => null),
        fetch(`${API}/executions`).then(r => r.json()).catch(() => []),
        fetch(`${API}/projects`).then(r => r.json()).catch(() => []),
      ]);
      if (dashRes) {
        setDashStats(dashRes);
        setServices(dashRes.status ?? null);
      }
      setExecutions(execRes);
      setProjects(projRes);
    } finally {
      setLoading(false);
    }
  }

  async function handleWake() {
    await fetch(`${API}/services/wake`, { method: 'POST' });
    fetchAll();
  }

  async function handleSleep() {
    await fetch(`${API}/services/sleep`, { method: 'POST' });
    fetchAll();
  }

  const activeExecution = executions.find(e => e.status === 'RUNNING' || e.status === 'PENDING');
  const lastFailed = executions.find(e => e.status === 'FAILED');
  const totalClips = executions.reduce((n, e) => n + (e.clips?.length || 0), 0);

  const dotClass = (state: string) =>
    state === 'running' ? 'service-dot service-dot-running' :
    state === 'exited' ? 'service-dot service-dot-exited' :
    'service-dot service-dot-unknown';

  function timeAgo(dateStr: string) {
    const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  }

  if (loading) {
    return (
      <div className="stack fade-in" style={{ padding: 20 }}>
        <div className="skeleton" style={{ height: 40, width: 220 }} />
        <div className="bento-grid">
          {[1, 2, 3, 4].map(i => <div key={i} className="skeleton" style={{ height: 140, borderRadius: 16 }} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in" style={{ maxWidth: 1200 }}>
      {/* Header */}
      <div className="flex-between" style={{ marginBottom: 28 }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '0 0 4px 0' }}>
            <Activity className="text-accent" size={28} /> Nexus Command Center
          </h1>
          <p className="text-muted" style={{ margin: 0 }}>System Operations & Monitoring</p>
        </div>
        <Link to="/editor" className="btn-primary" style={{ textDecoration: 'none' }}>
          <Plus size={16} style={{ marginRight: 6 }} /> Launch Mission
        </Link>
      </div>

      {/* Top Banner (Active Mission or Alert) */}
      {activeExecution ? (
        <div className="glass-panel" style={{ marginBottom: 24, padding: 24, background: 'rgba(0, 242, 254, 0.05)', border: '1px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(0, 242, 254, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 15px var(--accent-glow)' }}>
              <Activity size={24} className="text-accent animate-pulse" />
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', color: 'var(--accent)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>Active Mission Running</div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontFamily: 'monospace' }}>{activeExecution.id}</h3>
            </div>
          </div>
          <Link to={`/workflow/${activeExecution.id}`} className="btn-primary" style={{ textDecoration: 'none' }}>
            Monitor Mission <ChevronRight size={16} style={{ marginLeft: 6 }} />
          </Link>
        </div>
      ) : lastFailed ? (
        <div className="glass-panel" style={{ marginBottom: 24, padding: 24, background: 'rgba(239, 68, 68, 0.05)', border: '1px solid #ef4444', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={24} style={{ color: '#ef4444' }} />
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', color: '#ef4444', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>Mission Failed</div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontFamily: 'monospace' }}>{lastFailed.id}</h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Failed {timeAgo(lastFailed.createdAt)}</p>
            </div>
          </div>
          <Link to={`/workflow/${lastFailed.id}`} className="btn-secondary" style={{ textDecoration: 'none', borderColor: '#ef4444', color: '#ef4444' }}>
            View Logs <ChevronRight size={16} style={{ marginLeft: 6 }} />
          </Link>
        </div>
      ) : (
        <div className="glass-panel" style={{ marginBottom: 24, padding: 24, background: 'rgba(16, 185, 129, 0.05)', border: '1px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={24} style={{ color: '#10b981' }} />
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', color: '#10b981', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>System Ready</div>
              <h3 style={{ margin: 0, fontSize: '1.2rem' }}>All services operational</h3>
            </div>
          </div>
        </div>
      )}

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 24 }}>
        <div className="glass-card stat-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Total Missions</div>
            <Zap size={18} className="text-muted" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--text-primary)' }}>{executions.length}</div>
        </div>
        <div className="glass-card stat-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Clips Generated</div>
            <Film size={18} className="text-accent" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--accent)' }}>{totalClips}</div>
        </div>
        <div className="glass-card stat-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Active Projects</div>
            <Database size={18} className="text-muted" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--text-primary)' }}>{projects.length}</div>
        </div>
        <div className="glass-card stat-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Storage (/shared)</div>
            <Server size={18} className="text-muted" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--text-primary)' }}>{dashStats?.diskUsage || '—'}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24 }}>
        {/* Recent Executions Log */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} /> Mission Log
            </h3>
          </div>
          <div style={{ padding: 12, flex: 1 }}>
            {executions.length === 0 && (
              <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                No missions executed yet.
              </div>
            )}
            {executions.slice(0, 10).map((exec) => (
              <Link 
                key={exec.id} 
                to={`/workflow/${exec.id}`} 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  padding: '16px', 
                  borderRadius: 8, 
                  textDecoration: 'none', 
                  color: 'inherit',
                  transition: 'background 0.2s',
                }}
                className="hover-bg-light"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  {exec.status === 'COMPLETED' ? <CheckCircle2 size={18} style={{ color: '#10b981' }} /> :
                   exec.status === 'RUNNING' ? <Activity size={18} className="animate-pulse" style={{ color: 'var(--accent)' }} /> :
                   <XCircle size={18} style={{ color: '#ef4444' }} />}
                  
                  <div>
                    <div style={{ fontFamily: 'monospace', fontSize: '0.95rem', marginBottom: 4 }}>{exec.id.substring(0, 13)}...</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{timeAgo(exec.createdAt)}</div>
                  </div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                    <Film size={14} /> {exec.clips?.length || 0}
                  </div>
                  <ChevronRight size={18} className="text-muted" />
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Right Sidebar: Microservices */}
        <div className="glass-panel" style={{ height: 'fit-content' }}>
          <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)' }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={18} /> Microservices
            </h3>
          </div>
          <div style={{ padding: 24 }}>
            {services ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {Object.entries(services).map(([name, state]) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px solid var(--glass-border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span className={dotClass(state)} style={{ width: 10, height: 10 }} />
                      <span style={{ textTransform: 'capitalize', fontWeight: 500, fontSize: '0.95rem' }}>{name}</span>
                    </div>
                    <span style={{ 
                      fontSize: '0.75rem', 
                      textTransform: 'uppercase', 
                      letterSpacing: 0.5,
                      fontWeight: 600,
                      color: state === 'running' ? '#10b981' : state === 'exited' ? '#ef4444' : 'var(--text-muted)'
                    }}>
                      {state}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted">Services unavailable</p>
            )}

            <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
              <button className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleWake}>
                <Sun size={16} style={{ marginRight: 8 }} /> Wake
              </button>
              <button className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleSleep}>
                <Moon size={16} style={{ marginRight: 8 }} /> Sleep
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
