import React, { useState, useEffect } from 'react';
import { Scissors, Loader, Save, FileText } from 'lucide-react';

const API = '/api';

interface Project {
  id: string;
  name: string;
}

interface WorkflowTemplate {
  id: string;
  name: string;
  config: {
    niche: string;
    num_clips: number;
    min_duration?: number;
    max_duration?: number;
  };
}

export default function Editor() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  
  const [formUrl, setFormUrl] = useState('');
  const [formNiche, setFormNiche] = useState('');
  const [formClips, setFormClips] = useState(3);
  const [minDuration, setMinDuration] = useState(30);
  const [maxDuration, setMaxDuration] = useState(60);
  const [formProject, setFormProject] = useState('');
  
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  
  // Job Progress Tracking
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<{ state: string, progress: number, failedReason?: string } | null>(null);

  // Poll for job status
  useEffect(() => {
    if (!activeJobId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API}/jobs/${activeJobId}`);
        if (res.ok) {
          const data = await res.json();
          setJobStatus({ state: data.state, progress: data.progress || 0, failedReason: data.failedReason });
          if (data.state === 'completed' || data.state === 'failed') {
            clearInterval(interval);
            setTimeout(() => {
              setActiveJobId(null); // hide progress after a while
              setJobStatus(null);
            }, 10000);
          }
        }
      } catch (e) {
        console.error('Error polling job:', e);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [activeJobId]);

  useEffect(() => {
    fetch(`${API}/projects`).then(r => r.json()).then(data => setProjects(data)).catch(() => setProjects([]));
    fetchTemplates();
  }, []);

  async function fetchTemplates() {
    try {
      const res = await fetch(`${API}/templates`);
      if (res.ok) setTemplates(await res.json());
    } catch (e) {
      console.error(e);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formProject || !formUrl || !formNiche) return;
    
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch(`${API}/executions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          projectId: formProject,
          brief: {
            schema_version: "1.0",
            url: formUrl,
            platform: 'unknown',
            niche: formNiche,
            count: formClips,
            duration_sec: minDuration,
            strategy: "Manual strategy from Editor"
          },
          executionPlan: {
            schema_version: "1.0",
            export_profile: {
              schema_version: "1.0",
              ratio: "16:9",
              codec: "h264",
              audio_hz: 48000,
              format: "mp4"
            },
            agent_manifest: {
              schema_version: "1.0",
              agents: ["Worker", "Prep", "Brain"],
              estimated_compute_sec: 180
            },
            scheduling_hint: "immediate"
          }
        }),
      });
      
      if (!res.ok) throw new Error('Failed to launch job');
      
      const data = await res.json();
      setMessage({ type: 'success', text: 'Job launched successfully! Tracking progress...' });
      setFormUrl('');
      setActiveJobId(data.jobId);
      setJobStatus({ state: 'waiting', progress: 0 });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error launching job' });
    } finally {
      setSubmitting(false);
    }
  }

  async function savePreset() {
    const name = window.prompt("Enter a name for this preset:");
    if (!name) return;

    try {
      const res = await fetch(`${API}/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          config: {
            niche: formNiche,
            num_clips: formClips,
            min_duration: minDuration,
            max_duration: maxDuration
          }
        })
      });
      if (res.ok) {
        setMessage({ type: 'success', text: `Preset "${name}" saved.` });
        fetchTemplates();
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: 'Error saving preset' });
    }
  }

  function loadPreset(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value;
    if (!id) return;
    const tpl = templates.find(t => t.id === id);
    if (tpl && tpl.config) {
      setFormNiche(tpl.config.niche || '');
      setFormClips(tpl.config.num_clips || 3);
      setMinDuration(tpl.config.min_duration || 30);
      setMaxDuration(tpl.config.max_duration || 60);
      setMessage({ type: 'success', text: `Loaded preset: ${tpl.name}` });
    }
    // reset select
    e.target.value = "";
  }

  return (
    <div className="fade-in" style={{ maxWidth: 800, margin: '0 auto' }}>
      <div className="flex-between" style={{ marginBottom: 28 }}>
        <div>
          <h1>
            <span className="text-accent"><Scissors size={28} style={{ verticalAlign: 'bottom', marginRight: 8 }} /></span> 
            Editor Studio
          </h1>
          <p className="text-muted" style={{ marginTop: 4 }}>Launch new video processing jobs</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
        <form className="glass-panel fade-in" onSubmit={handleSubmit} style={{ flex: 1 }}>
          <div className="flex-between" style={{ marginBottom: 20 }}>
            <h3 style={{ margin: 0 }}>🚀 Launch New Execution</h3>
            
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <select className="glass-input" onChange={loadPreset} style={{ padding: '6px 12px', width: 140, fontSize: '0.85rem' }} defaultValue="">
                <option value="" disabled>Load Preset...</option>
                {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="button" className="btn-icon" title="Save as Preset" onClick={savePreset} style={{ padding: '8px' }}>
                <Save size={18} color="var(--accent)" />
              </button>
            </div>
          </div>
          
          {message && (
            <div style={{ 
              padding: '12px', 
              marginBottom: '20px', 
              borderRadius: '8px', 
              backgroundColor: message.type === 'success' ? 'rgba(46, 213, 115, 0.1)' : 'rgba(255, 71, 87, 0.1)',
              color: message.type === 'success' ? '#2ed573' : '#ff4757',
              border: `1px solid ${message.type === 'success' ? '#2ed573' : '#ff4757'}`
            }}>
              {message.text}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Project</label>
              <select className="glass-input" value={formProject} onChange={e => setFormProject(e.target.value)} required style={{ width: '100%' }}>
                <option value="">Select project…</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>YouTube URL</label>
              <input className="glass-input" placeholder="https://youtube.com/watch?v=..." value={formUrl} onChange={e => setFormUrl(e.target.value)} required style={{ width: '100%' }} />
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Niche</label>
                <input className="glass-input" placeholder="e.g. fitness, tech" value={formNiche} onChange={e => setFormNiche(e.target.value)} required style={{ width: '100%' }} />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Number of Clips</label>
                <input className="glass-input" type="number" min={1} max={10} value={formClips} onChange={e => setFormClips(+e.target.value)} style={{ width: '100%' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Min Duration (s)</label>
                <input className="glass-input" type="number" min={5} value={minDuration} onChange={e => setMinDuration(+e.target.value)} style={{ width: '100%' }} />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Max Duration (s)</label>
                <input className="glass-input" type="number" min={10} value={maxDuration} onChange={e => setMaxDuration(+e.target.value)} style={{ width: '100%' }} />
              </div>
            </div>
          </div>
          
          <div style={{ marginTop: 24 }}>
            <button className="btn-primary" type="submit" disabled={submitting || !!activeJobId} style={{ width: '100%', justifyContent: 'center' }}>
              {submitting ? (
                <><Loader size={16} style={{ animation: 'spin 1s linear infinite', marginRight: 8 }} /> Launching…</>
              ) : (
                'Launch Job'
              )}
            </button>
          </div>
        </form>

        {/* Real-time Progress Panel */}
        {activeJobId && jobStatus && (
          <div className="glass-panel fade-in" style={{ flex: '0 0 320px', padding: 24 }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              {jobStatus.state === 'active' || jobStatus.state === 'waiting' ? (
                <><Loader size={18} style={{ animation: 'spin 1s linear infinite' }} /> Processing Job</>
              ) : jobStatus.state === 'completed' ? (
                <><span style={{ color: 'var(--success)' }}>✓</span> Job Completed</>
              ) : (
                <><span style={{ color: 'var(--danger)' }}>✗</span> Job Failed</>
              )}
            </h3>
            
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 6, color: 'var(--text-secondary)' }}>
                <span style={{ textTransform: 'capitalize' }}>{jobStatus.state}</span>
                <span>{jobStatus.progress}%</span>
              </div>
              <div style={{ width: '100%', height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ 
                  height: '100%', 
                  background: jobStatus.state === 'failed' ? 'var(--danger)' : 'var(--accent)', 
                  width: `${jobStatus.progress}%`,
                  transition: 'width 0.5s ease'
                }} />
              </div>
            </div>

            {jobStatus.failedReason && (
              <div style={{ fontSize: '0.8rem', color: 'var(--danger)', background: 'rgba(255,71,87,0.1)', padding: 8, borderRadius: 6 }}>
                {jobStatus.failedReason}
              </div>
            )}
            
            {jobStatus.state === 'completed' && (
              <p style={{ fontSize: '0.85rem', color: 'var(--success)' }}>Clips generated and available in Curator Studio.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
