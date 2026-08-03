import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ThumbsUp, ThumbsDown, Copy, Hash, Sparkles, RefreshCw, Filter, Download, Video, Zap, CheckCircle2, XCircle } from 'lucide-react';

interface Clip {
  id: string;
  executionId: string;
  filePath: string;
  viralScore: number | null;
  hooks: any;
  hashtags: any;
  status: string;
  createdAt: string;
}

const API = '/api';

export default function CuratorStudio() {
  const [searchParams] = useSearchParams();
  const workflowId = searchParams.get('workflowId');

  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');
  const [selectedClip, setSelectedClip] = useState<Clip | null>(null);

  useEffect(() => {
    fetchClips();
  }, [workflowId]);

  async function fetchClips() {
    setLoading(true);
    try {
      const url = workflowId ? `${API}/clips?executionId=${workflowId}` : `${API}/clips`;
      const res = await fetch(url);
      if (!res.ok) {
        setClips([]);
        setSelectedClip(null);
        return;
      }
      const data = await res.json();
      setClips(data);
      if (data.length > 0) {
        setSelectedClip(data[0]);
      } else {
        setSelectedClip(null);
      }
    } finally {
      setLoading(false);
    }
  }

  const handleApprove = useCallback(async (clipId: string) => {
    try {
      const res = await fetch(`${API}/clips/${clipId}/approve`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Error approving clip');
      setClips(prev => prev.map(c => c.id === clipId ? { ...c, status: 'APPROVED' } : c));
      if (selectedClip?.id === clipId) {
        setSelectedClip(prev => prev ? { ...prev, status: 'APPROVED' } : null);
      }
    } catch (e) {
      console.error(e);
      alert('Hubo un error al aprobar el clip.');
    }
  }, [selectedClip]);

  const handleReject = useCallback(async (clipId: string) => {
    try {
      const res = await fetch(`${API}/clips/${clipId}/reject`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Error rejecting clip');
      setClips(prev => prev.map(c => c.id === clipId ? { ...c, status: 'REJECTED' } : c));
      if (selectedClip?.id === clipId) {
        setSelectedClip(prev => prev ? { ...prev, status: 'REJECTED' } : null);
      }
    } catch (e) {
      console.error(e);
      alert('Hubo un error al rechazar el clip.');
    }
  }, [selectedClip]);

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text);
  }

  const filteredClips = filter === 'ALL' ? clips : clips.filter(c => c.status === filter);

  // Keep selected clip in sync with filter changes
  useEffect(() => {
    if (filteredClips.length > 0 && !filteredClips.find(c => c.id === selectedClip?.id)) {
      setSelectedClip(filteredClips[0]);
    } else if (filteredClips.length === 0) {
      setSelectedClip(null);
    }
  }, [filter, filteredClips, selectedClip]);

  const badgeClass = (status: string) => `badge badge-${status.toLowerCase()}`;

  function clipUrl(filePath: string) {
    if (filePath.startsWith('/shared/')) return filePath;
    return `/shared/clips/${filePath.split('/').pop()}`;
  }

  if (loading) {
    return (
      <div className="fade-in" style={{ padding: 20 }}>
        <div className="skeleton" style={{ height: 40, width: 260, marginBottom: 20 }} />
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr 400px', gap: 24 }}>
          <div className="skeleton" style={{ height: '80vh', borderRadius: 16 }} />
          <div className="skeleton" style={{ height: '80vh', borderRadius: 16 }} />
          <div className="skeleton" style={{ height: '80vh', borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in" style={{ height: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column' }}>
      
      {/* Header */}
      <div className="flex-between" style={{ marginBottom: 20, flexShrink: 0 }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '0 0 4px 0' }}>
            <Sparkles className="text-accent" size={24} /> 
            Curator Studio {workflowId && <span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 400, fontFamily: 'monospace' }}>[{workflowId.substring(0,8)}]</span>}
          </h1>
          <p className="text-muted" style={{ margin: 0 }}>Professional review & approval</p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          {/* Filters */}
          <div className="glass-panel" style={{ padding: '6px 12px', display: 'flex', gap: 8, borderRadius: 999 }}>
            <Filter size={16} className="text-muted" style={{ alignSelf: 'center', margin: '0 8px' }} />
            {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  background: filter === f ? 'var(--accent)' : 'transparent',
                  color: filter === f ? '#000' : 'var(--text-secondary)',
                  border: 'none',
                  padding: '6px 16px',
                  borderRadius: 999,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                {f}
              </button>
            ))}
          </div>
          <button className="btn-icon" onClick={fetchClips} title="Refresh">
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24, flex: 1, minHeight: 0 }}>
        
        {/* LEFT: Clips List */}
        <div className="glass-panel" style={{ width: 320, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600 }}>Clips</span>
            <span className="badge badge-pending">{filteredClips.length}</span>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {filteredClips.length === 0 ? (
              <p className="text-muted" style={{ textAlign: 'center', marginTop: 40 }}>No clips found.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {filteredClips.map((clip, idx) => (
                  <button
                    key={clip.id}
                    onClick={() => setSelectedClip(clip)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      padding: 16,
                      background: selectedClip?.id === clip.id ? 'rgba(0,242,254,0.1)' : 'transparent',
                      border: `1px solid ${selectedClip?.id === clip.id ? 'var(--accent)' : 'transparent'}`,
                      borderRadius: 12,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.2s',
                    }}
                    className={selectedClip?.id !== clip.id ? 'hover-bg-light' : ''}
                  >
                    <div className="flex-between" style={{ marginBottom: 8 }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Clip {idx + 1}</span>
                      <span className={badgeClass(clip.status)} style={{ transform: 'scale(0.85)', transformOrigin: 'right center' }}>{clip.status}</span>
                    </div>
                    <div className="flex-between" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Zap size={14} style={{ color: 'var(--accent)' }} /> 
                        {clip.viralScore ? Math.round(clip.viralScore) : '--'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Video size={14} /> 
                        MP4
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CENTER: Video Player */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {selectedClip ? (
            <>
              <div className="glass-panel" style={{ flex: 1, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#050505' }}>
                {/* No autoplay here to allow manual testing of audio */}
                <video
                  key={selectedClip.id}
                  src={clipUrl(selectedClip.filePath)}
                  controls
                  style={{ width: '100%', height: '100%', objectFit: 'contain', maxHeight: 'calc(100vh - 200px)' }}
                />
              </div>
              <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'center', gap: 16 }}>
                <button 
                  className={selectedClip.status === 'APPROVED' ? "btn-success" : "btn-secondary"} 
                  style={{ padding: '12px 32px', fontSize: '1.05rem', minWidth: 160, justifyContent: 'center' }} 
                  onClick={() => handleApprove(selectedClip.id)}
                >
                  {selectedClip.status === 'APPROVED' ? <CheckCircle2 size={20} style={{ marginRight: 8 }} /> : <ThumbsUp size={20} style={{ marginRight: 8 }} />} 
                  {selectedClip.status === 'APPROVED' ? 'Approved' : 'Approve'}
                </button>
                <button 
                  className={selectedClip.status === 'REJECTED' ? "btn-danger" : "btn-secondary"} 
                  style={{ padding: '12px 32px', fontSize: '1.05rem', minWidth: 160, justifyContent: 'center' }} 
                  onClick={() => handleReject(selectedClip.id)}
                >
                  {selectedClip.status === 'REJECTED' ? <XCircle size={20} style={{ marginRight: 8 }} /> : <ThumbsDown size={20} style={{ marginRight: 8 }} />} 
                  {selectedClip.status === 'REJECTED' ? 'Rejected' : 'Reject'}
                </button>
                <a 
                  href={clipUrl(selectedClip.filePath)} 
                  download 
                  target="_blank" 
                  rel="noreferrer"
                  className="btn-secondary" 
                  style={{ padding: '12px 24px', textDecoration: 'none', marginLeft: 'auto' }}
                >
                  <Download size={20} style={{ marginRight: 8 }} /> Download MP4
                </a>
              </div>
            </>
          ) : (
            <div className="glass-panel" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <p className="text-muted">Select a clip to review.</p>
            </div>
          )}
        </div>

        {/* RIGHT: Briefing Panel */}
        <div className="glass-panel" style={{ width: 400, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {selectedClip ? (
            <div style={{ flex: 1, overflowY: 'auto', padding: 32 }}>
              <div style={{ marginBottom: 32 }}>
                <h2 style={{ fontSize: '1.6rem', margin: '0 0 8px 0' }}>Nexus Briefing</h2>
                <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>Generated by AI Brain</p>
              </div>

              {/* Viral Score */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 40, padding: 24, background: 'rgba(0,242,254,0.05)', borderRadius: 16, border: '1px solid rgba(0,242,254,0.2)' }}>
                <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px var(--accent-glow)' }}>
                  <span style={{ color: '#000', fontWeight: 800, fontSize: '1.8rem' }}>
                    {selectedClip.viralScore ? Math.round(selectedClip.viralScore) : '--'}%
                  </span>
                </div>
                <div>
                  <h3 style={{ color: 'var(--accent)', fontSize: '1.2rem', margin: '0 0 4px 0' }}>Viral Score</h3>
                  <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.85rem' }}>Engagement probability</p>
                </div>
              </div>

              {/* Hooks & Content Strategy */}
              {(() => {
                let hooksData = null;
                try {
                  hooksData = typeof selectedClip.hooks === 'string' ? JSON.parse(selectedClip.hooks) : selectedClip.hooks;
                } catch(e) {}

                if (!hooksData) return (
                  <div style={{ marginBottom: 40, padding: 24, background: 'rgba(255,255,255,0.02)', borderRadius: 12 }}>
                    <p className="text-muted" style={{ margin: 0 }}>Nexus is analyzing or no script was generated.</p>
                  </div>
                );

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 24, marginBottom: 40 }}>
                    <div>
                      <h3 style={{ fontSize: '1.1rem', margin: '0 0 16px 0', display: 'flex', alignItems: 'center' }}>
                        <Sparkles size={16} style={{ marginRight: 8, color: 'var(--accent)' }} /> Content Strategy
                      </h3>
                    </div>

                    {hooksData.hook_text && (
                      <div style={{ background: 'rgba(0,0,0,0.3)', padding: 20, borderRadius: 12, borderLeft: '4px solid var(--accent)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--accent)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 8 }}>Primary Hook</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 500, lineHeight: 1.5 }}>"{hooksData.hook_text}"</div>
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      {(hooksData.title_a || hooksData.title_b || hooksData.title_c) && (
                        <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 12, border: '1px solid var(--glass-border)' }}>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 8 }}>Alternative Titles</div>
                          {hooksData.title_a && <div style={{ marginBottom: 4, fontSize: '0.9rem' }}>• {hooksData.title_a}</div>}
                          {hooksData.title_b && <div style={{ marginBottom: 4, fontSize: '0.9rem' }}>• {hooksData.title_b}</div>}
                          {hooksData.title_c && <div style={{ fontSize: '0.9rem' }}>• {hooksData.title_c}</div>}
                        </div>
                      )}
                      
                      {hooksData.cta && (
                        <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 12, border: '1px solid var(--glass-border)' }}>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 8 }}>Call To Action</div>
                          <div style={{ fontSize: '0.9rem' }}>{hooksData.cta}</div>
                        </div>
                      )}
                    </div>

                    {hooksData.description && (
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 12, border: '1px solid var(--glass-border)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 8 }}>Suggested Description</div>
                        <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{hooksData.description}</div>
                      </div>
                    )}

                    {hooksData.optimization_tip && (
                      <div style={{ background: 'rgba(0,242,254,0.05)', padding: 16, borderRadius: 12, border: '1px solid rgba(0,242,254,0.1)' }}>
                        <div style={{ fontSize: '0.75rem', color: '#00f2fe', textTransform: 'uppercase', fontWeight: 700, marginBottom: 8 }}>Nexus Recommendation</div>
                        <div style={{ color: '#00f2fe', fontSize: '0.9rem' }}>{hooksData.optimization_tip}</div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Hashtags */}
              {(() => {
                let tagsList: { platform: string, tags: string[] }[] = [];
                try {
                  const data = typeof selectedClip.hashtags === 'string' ? JSON.parse(selectedClip.hashtags) : selectedClip.hashtags;
                  if (data) {
                    if (Array.isArray(data)) tagsList = [{ platform: 'All', tags: data }];
                    else if (data.tiktok || data.instagram || data.shorts) {
                        if (data.tiktok && Array.isArray(data.tiktok)) tagsList.push({ platform: 'TikTok', tags: data.tiktok });
                        if (data.instagram && Array.isArray(data.instagram)) tagsList.push({ platform: 'Instagram', tags: data.instagram });
                        if (data.shorts && Array.isArray(data.shorts)) tagsList.push({ platform: 'Shorts', tags: data.shorts });
                    }
                    else if (data.tags && Array.isArray(data.tags)) tagsList = [{ platform: 'All', tags: data.tags }];
                    else if (data.hashtags && Array.isArray(data.hashtags)) tagsList = [{ platform: 'All', tags: data.hashtags }];
                  }
                } catch(e) {}

                if (tagsList.length === 0) return null;

                return (
                  <div>
                    <div className="flex-between" style={{ marginBottom: 12 }}>
                      <h3 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center' }}>
                        <Hash size={16} style={{ marginRight: 8 }} /> Tags
                      </h3>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {tagsList.map((tl, i) => (
                        <div key={i}>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                            {tl.platform}
                            <button className="btn-icon" onClick={() => copyToClipboard(tl.tags.join(' '))} title={`Copy ${tl.platform} Tags`} style={{ padding: 2, marginLeft: 8 }}>
                              <Copy size={12} />
                            </button>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {tl.tags.map((tag: string, j: number) => (
                              <span key={j} style={{
                                background: 'rgba(124, 77, 255, 0.15)', color: '#d1bcff',
                                border: '1px solid rgba(124,77,255,0.3)', padding: '4px 12px',
                                borderRadius: 999, fontSize: '0.8rem', fontWeight: 500,
                              }}>
                                {String(tag)}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <p className="text-muted">No clip selected.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
