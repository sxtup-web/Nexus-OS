import React, { useState, useEffect, useCallback } from 'react';
import {
  Server, HardDrive, Database, Settings as SettingsIcon,
  Trash2, Plus, RefreshCw, Power, PowerOff, Save, Check, AlertCircle
} from 'lucide-react';

const API = '/api';

interface Toast { type: 'success' | 'error'; text: string }

function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((type: Toast['type'], text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }, []);
  return { toast, show };
}

export default function Settings() {
  const { toast, show } = useToast();

  // ── Workspaces / Projects ────────────────────────────────────────────────
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [selectedWorkspace, setSelectedWorkspace] = useState('');

  // ── Docker Services ──────────────────────────────────────────────────────
  const [services, setServices] = useState<Record<string, string>>({});

  // ── App Config ───────────────────────────────────────────────────────────
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434');
  const [ollamaModel, setOllamaModel] = useState('llama3');
  const [cleanupDays, setCleanupDays] = useState(7);
  const [configSaving, setConfigSaving] = useState(false);
  const [cleanupRunning, setCleanupRunning] = useState(false);

  useEffect(() => {
    fetchWorkspaces();
    fetchProjects();
    fetchServices();
    fetchConfig();
  }, []);

  async function fetchWorkspaces() {
    const res = await fetch(`${API}/workspaces`);
    if (res.ok) setWorkspaces(await res.json());
  }
  async function fetchProjects() {
    const res = await fetch(`${API}/projects`);
    if (res.ok) setProjects(await res.json());
  }
  async function fetchServices() {
    const res = await fetch(`${API}/services/status`);
    if (res.ok) setServices(await res.json());
  }
  async function fetchConfig() {
    const res = await fetch(`${API}/config`);
    if (res.ok) {
      const cfg = await res.json();
      setOllamaUrl(cfg.ollamaUrl);
      setOllamaModel(cfg.ollamaModel);
      setCleanupDays(cfg.cleanupDays);
    }
  }

  // ── Workspace CRUD ────────────────────────────────────────────────────────
  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!newWorkspaceName) return;
    const res = await fetch(`${API}/workspaces`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newWorkspaceName })
    });
    if (res.ok) { setNewWorkspaceName(''); fetchWorkspaces(); show('success', 'Workspace created'); }
    else show('error', 'Failed to create workspace');
  }
  async function deleteWorkspace(id: string) {
    const res = await fetch(`${API}/workspaces/${id}`, { method: 'DELETE' });
    if (res.ok) { fetchWorkspaces(); show('success', 'Workspace deleted'); }
    else show('error', 'Failed to delete workspace');
  }

  // ── Project CRUD ──────────────────────────────────────────────────────────
  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjectName || !selectedWorkspace) { show('error', 'Select a workspace first'); return; }
    const res = await fetch(`${API}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newProjectName, workspaceId: selectedWorkspace })
    });
    if (res.ok) { setNewProjectName(''); fetchProjects(); show('success', 'Project created'); }
    else show('error', 'Failed to create project');
  }
  async function deleteProject(id: string) {
    const res = await fetch(`${API}/projects/${id}`, { method: 'DELETE' });
    if (res.ok) { fetchProjects(); show('success', 'Project deleted'); }
    else show('error', 'Failed to delete project');
  }

  // ── Docker controls ───────────────────────────────────────────────────────
  async function toggleService(action: 'wake' | 'sleep') {
    await fetch(`${API}/services/${action}`, { method: 'POST' });
    setTimeout(fetchServices, 2000);
  }

  // ── Config save ───────────────────────────────────────────────────────────
  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    setConfigSaving(true);
    try {
      const res = await fetch(`${API}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ollamaUrl, ollamaModel })
      });
      if (res.ok) show('success', 'Ollama config saved');
      else show('error', 'Failed to save config');
    } finally {
      setConfigSaving(false);
    }
  }

  // ── Cleanup policy save ───────────────────────────────────────────────────
  async function saveCleanupPolicy() {
    const res = await fetch(`${API}/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cleanupDays })
    });
    if (res.ok) show('success', `Cleanup policy saved: ${cleanupDays} days`);
    else show('error', 'Failed to save policy');
  }

  // ── Run cleanup now ───────────────────────────────────────────────────────
  async function runCleanupNow() {
    if (!window.confirm(`Delete all files in /shared older than ${cleanupDays} day(s)? This cannot be undone.`)) return;
    setCleanupRunning(true);
    try {
      const res = await fetch(`${API}/system/cleanup`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) show('success', `Cleanup complete: ${data.deletedFiles} file(s) and ${data.deletedExecutions} execution(s) deleted`);
      else show('error', data.error || 'Cleanup failed');
    } finally {
      setCleanupRunning(false);
    }
  }

  return (
    <div className="fade-in" style={{ maxWidth: 1000, margin: '0 auto' }}>
      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 24, right: 24, zIndex: 9999,
          padding: '14px 24px', borderRadius: 10, fontWeight: 600,
          display: 'flex', alignItems: 'center', gap: 10,
          background: toast.type === 'success' ? 'rgba(0,230,118,0.15)' : 'rgba(255,82,82,0.15)',
          border: `1px solid ${toast.type === 'success' ? 'var(--success)' : 'var(--danger)'}`,
          color: toast.type === 'success' ? 'var(--success)' : 'var(--danger)',
          backdropFilter: 'blur(12px)',
          animation: 'fadeIn 0.2s ease',
        }}>
          {toast.type === 'success' ? <Check size={18} /> : <AlertCircle size={18} />}
          {toast.text}
        </div>
      )}

      <div style={{ marginBottom: 32, display: 'flex', alignItems: 'center', gap: 12 }}>
        <SettingsIcon size={32} color="var(--accent)" />
        <h1 style={{ fontSize: '2rem', letterSpacing: '-0.02em', margin: 0 }}>Settings</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>

        {/* ── Ollama Config ─────────────────────────────────────────────── */}
        <section className="glass-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <Database size={20} color="var(--accent)" />
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Ollama Configuration</h2>
          </div>
          <form onSubmit={saveConfig} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Ollama URL</label>
              <input type="text" className="glass-input" value={ollamaUrl} onChange={e => setOllamaUrl(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Model</label>
              <input type="text" className="glass-input" value={ollamaModel} onChange={e => setOllamaModel(e.target.value)} />
            </div>
            <button type="submit" className="btn-secondary" style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8 }} disabled={configSaving}>
              <Save size={16} /> {configSaving ? 'Saving...' : 'Save Config'}
            </button>
          </form>
        </section>

        {/* ── Docker Services ───────────────────────────────────────────── */}
        <section className="glass-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Server size={20} color="var(--accent)" />
              <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Docker Services</h2>
            </div>
            <button className="btn-icon" onClick={fetchServices}><RefreshCw size={18} /></button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {['worker', 'prep', 'brain'].map(svc => (
              <div key={svc} style={{ padding: '12px 16px', background: 'rgba(0,0,0,0.2)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{svc}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: services[svc] === 'running' ? 'var(--success)' : 'var(--danger)',
                    boxShadow: services[svc] === 'running' ? '0 0 8px var(--success)' : 'none',
                  }} />
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{services[svc] || 'unknown'}</span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 8 }} onClick={() => toggleService('wake')}>
              <Power size={18} /> Wake All
            </button>
            <button className="btn-secondary" style={{ flex: 1, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 8 }} onClick={() => toggleService('sleep')}>
              <PowerOff size={18} /> Sleep All
            </button>
          </div>
        </section>

        {/* ── Workspaces & Projects ─────────────────────────────────────── */}
        <section className="glass-panel" style={{ padding: 24, gridColumn: '1 / -1' }}>
          <h2 style={{ fontSize: '1.25rem', margin: '0 0 20px 0' }}>Workspaces & Projects</h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32 }}>
            {/* Workspaces */}
            <div>
              <h3 style={{ fontSize: '1rem', marginBottom: 12, color: 'var(--text-secondary)' }}>Workspaces</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16, maxHeight: 200, overflowY: 'auto' }}>
                {workspaces.map(ws => (
                  <div key={ws.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', background: 'rgba(0,0,0,0.2)', borderRadius: 6 }}>
                    <span>{ws.name}</span>
                    <button className="btn-icon" onClick={() => deleteWorkspace(ws.id)} style={{ padding: 6 }}><Trash2 size={16} color="var(--danger)" /></button>
                  </div>
                ))}
                {workspaces.length === 0 && <p className="text-muted" style={{ fontSize: '0.85rem' }}>No workspaces yet.</p>}
              </div>
              <form onSubmit={createWorkspace} style={{ display: 'flex', gap: 8 }}>
                <input type="text" className="glass-input" placeholder="New Workspace..." value={newWorkspaceName} onChange={e => setNewWorkspaceName(e.target.value)} style={{ flex: 1 }} />
                <button type="submit" className="btn-secondary" style={{ padding: '0 12px' }}><Plus size={18} /></button>
              </form>
            </div>

            {/* Projects */}
            <div>
              <h3 style={{ fontSize: '1rem', marginBottom: 12, color: 'var(--text-secondary)' }}>Projects</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16, maxHeight: 200, overflowY: 'auto' }}>
                {projects.map(p => (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', background: 'rgba(0,0,0,0.2)', borderRadius: 6 }}>
                    <div>
                      <div>{p.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {workspaces.find(w => w.id === p.workspaceId)?.name || '—'}
                      </div>
                    </div>
                    <button className="btn-icon" onClick={() => deleteProject(p.id)} style={{ padding: 6 }}><Trash2 size={16} color="var(--danger)" /></button>
                  </div>
                ))}
                {projects.length === 0 && <p className="text-muted" style={{ fontSize: '0.85rem' }}>No projects yet.</p>}
              </div>
              <form onSubmit={createProject} style={{ display: 'flex', gap: 8 }}>
                <input type="text" className="glass-input" placeholder="New Project..." value={newProjectName} onChange={e => setNewProjectName(e.target.value)} style={{ flex: 1 }} />
                <select className="glass-input" value={selectedWorkspace} onChange={e => setSelectedWorkspace(e.target.value)} style={{ width: 120 }}>
                  <option value="">WS...</option>
                  {workspaces.map(ws => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
                </select>
                <button type="submit" className="btn-secondary" style={{ padding: '0 12px' }}><Plus size={18} /></button>
              </form>
            </div>
          </div>
        </section>

        {/* ── Storage & Cleanup ─────────────────────────────────────────── */}
        <section className="glass-panel" style={{ padding: 24, gridColumn: '1 / -1' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <HardDrive size={20} color="var(--accent)" />
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Storage & Auto-Cleanup</h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 20 }}>
            Files older than the retention period are deleted from <code style={{ color: 'var(--accent)' }}>/shared</code>.
          </p>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Keep files for (days)</label>
              <input
                type="number" min={1} max={365}
                className="glass-input"
                value={cleanupDays}
                onChange={e => setCleanupDays(+e.target.value)}
                style={{ width: 120 }}
              />
            </div>
            <button className="btn-secondary" onClick={saveCleanupPolicy} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Save size={16} /> Save Policy
            </button>
            <button
              className="btn-secondary"
              style={{ marginLeft: 'auto', borderColor: 'var(--danger)', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 8 }}
              onClick={runCleanupNow}
              disabled={cleanupRunning}
            >
              <Trash2 size={16} /> {cleanupRunning ? 'Cleaning...' : 'Run Cleanup Now'}
            </button>
          </div>
        </section>

      </div>
    </div>
  );
}
