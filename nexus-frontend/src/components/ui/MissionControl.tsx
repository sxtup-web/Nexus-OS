import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Terminal, Activity, ChevronRight, XCircle, Sparkles, ArrowRight, Video, Target, Zap, Check } from 'lucide-react';

interface MissionControlProps {
  workflowId: string;
}

export interface WorkflowEvent {
  type: string;
  version: string;
  timestamp: string;
  workflowId: string;
  stage?: string;
  message?: string;
  level?: 'INFO' | 'WARN' | 'ERROR';
  data?: any;
}

const STAGES = ['INIT', 'DOWNLOAD', 'CLIPPING', 'PREP', 'BRAIN', 'COMPLETE'];

const STAGE_NARRATIVE: Record<string, string> = {
  INIT: "Nexus is preparing the mission parameters...",
  DOWNLOAD: "Nexus is acquiring the video feed...",
  CLIPPING: "Nexus is analyzing frames and identifying viral moments...",
  PREP: "Nexus is processing audio and optimizing video streams...",
  BRAIN: "Nexus is generating viral hooks and engagement strategies...",
  COMPLETE: "Mission completed successfully."
};

const STAGE_DESCRIPTIONS: Record<string, string> = {
  INIT: "Setting up environment",
  DOWNLOAD: "Fetching source material",
  CLIPPING: "AI Scene Detection",
  PREP: "Audio/Video processing",
  BRAIN: "Strategy Generation",
  COMPLETE: "Ready for review"
};

export default function MissionControl({ workflowId }: MissionControlProps) {
  const [events, setEvents] = useState<WorkflowEvent[]>([]);
  const [currentStage, setCurrentStage] = useState<string>('INIT');
  const [progress, setProgress] = useState<number>(0);
  const [status, setStatus] = useState<'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'>('RUNNING');
  const [historicalMetrics, setHistoricalMetrics] = useState<Record<string, number>>({});
  const [executionData, setExecutionData] = useState<any>(null);
  
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const startTimeRef = useRef<number>(Date.now());
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Connect to SSE
    const eventSource = new EventSource(`/api/workflows/${workflowId}/events`);

    eventSource.onmessage = (e) => {
      try {
        const event: WorkflowEvent = JSON.parse(e.data);
        
        if (event.type === 'SNAPSHOT') {
          // Initialize from snapshot
          if (event.data?.execution?.stage) setCurrentStage(event.data.execution.stage);
          if (event.data?.execution?.status) setStatus(event.data.execution.status);
          if (event.data?.historicalMetrics) setHistoricalMetrics(event.data.historicalMetrics);
          
          setEvents([{
            type: 'LOG_MESSAGE',
            version: 'v1',
            timestamp: new Date().toISOString(),
            workflowId,
            message: 'Nexus connection established. Syncing telemetry...',
            level: 'INFO'
          }]);
        } else {
          // Handle incremental updates
          if (event.type === 'STAGE_CHANGE' && event.stage) {
            setCurrentStage(event.stage);
            setProgress(0); // Reset progress for new stage
            if (event.stage === 'COMPLETE') setStatus('COMPLETED');
          }
          if (event.type === 'PROGRESS' && event.data?.percent) {
            setProgress(event.data.percent);
          }
          if (event.type === 'ERROR') {
            setStatus('FAILED');
          }
          
          if (['LOG_MESSAGE', 'STAGE_CHANGE', 'WARN', 'ERROR'].includes(event.type)) {
            setEvents(prev => [...prev, event]);
          }
        }
      } catch (err) {
        console.error('Failed to parse SSE event', err);
      }
    };

    eventSource.onerror = () => {
      console.error('SSE connection lost');
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [workflowId]);

  // Fetch execution details when completed to show summary
  useEffect(() => {
    if (status === 'COMPLETED') {
      fetch(`/api/executions/${workflowId}`)
        .then(r => r.json())
        .then(data => setExecutionData(data))
        .catch(console.error);
    }
  }, [status, workflowId]);

  // Update elapsed time
  useEffect(() => {
    if (status === 'RUNNING') {
      const interval = setInterval(() => {
        setElapsedMs(Date.now() - startTimeRef.current);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [status]);

  // Auto-scroll logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [events]);

  // Calculate ETA
  const calculateETA = () => {
    if (status === 'COMPLETED') return 0;
    if (status === 'FAILED') return null;

    let remainingSec = 0;
    const currentIdx = STAGES.indexOf(currentStage);
    
    if (currentIdx !== -1) {
      for (let i = currentIdx; i < STAGES.length - 1; i++) {
        const s = STAGES[i];
        remainingSec += historicalMetrics[s] || 15;
      }
    }
    
    // Smooth ETA by subtracting progress of current stage if we have historical data
    const stageMetric = historicalMetrics[currentStage] || 15;
    const currentStageRemaining = stageMetric * (1 - (progress / 100));
    
    return Math.max(0, remainingSec - stageMetric + currentStageRemaining);
  };

  const eta = calculateETA();
  const currentStageIdx = STAGES.indexOf(currentStage);
  const globalProgress = status === 'COMPLETED' ? 100 : Math.min(99, Math.round(((currentStageIdx) / (STAGES.length - 1)) * 100));

  return (
    <div className="fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1400, margin: '0 auto', width: '100%' }}>
      
      {/* Header & Global Status */}
      <div className="glass-panel" style={{ padding: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ 
            width: 48, height: 48, borderRadius: '50%', 
            background: status === 'RUNNING' ? 'rgba(0, 242, 254, 0.1)' : status === 'COMPLETED' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: `1px solid ${status === 'RUNNING' ? 'var(--accent)' : status === 'COMPLETED' ? '#10b981' : '#ef4444'}`,
            boxShadow: status === 'RUNNING' ? '0 0 20px var(--accent-glow)' : 'none'
          }}>
            {status === 'RUNNING' && <Activity size={24} className="animate-pulse" style={{ color: 'var(--accent)' }} />}
            {status === 'COMPLETED' && <CheckCircle2 size={24} style={{ color: '#10b981' }} />}
            {status === 'FAILED' && <XCircle size={24} style={{ color: '#ef4444' }} />}
          </div>
          <div>
            <h2 style={{ fontSize: '1.4rem', margin: '0 0 4px 0' }}>
              {status === 'RUNNING' ? 'Mission in Progress' : status === 'COMPLETED' ? 'Mission Completed' : 'Mission Failed'}
            </h2>
            <p className="text-muted" style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.9rem' }}>ID: {workflowId}</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 32 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Elapsed</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{Math.floor(elapsedMs / 1000)}s</div>
          </div>
          {eta !== null && (
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Est. Remaining</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--accent)' }}>{Math.floor(eta)}s</div>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: 24, flex: 1, minHeight: 0 }}>
        
        {/* Left Column: Timeline & Narrative */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          
          {/* Narrative Card */}
          <div className="glass-panel" style={{ padding: 32, background: 'linear-gradient(135deg, rgba(0,0,0,0.4) 0%, rgba(20,20,30,0.6) 100%)', border: '1px solid var(--glass-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <Sparkles size={20} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: '0.9rem', color: 'var(--accent)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1 }}>
                {['DOWNLOAD', 'CLIPPING'].includes(currentStage) ? 'Nexus Worker Node' : currentStage === 'PREP' ? 'Nexus Audio/Video Engine' : currentStage === 'BRAIN' ? 'Nexus Brain AI' : 'Nexus Core'}
              </span>
            </div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: 400, margin: 0, lineHeight: 1.4 }}>
              {STAGE_NARRATIVE[currentStage] || "Nexus is processing..."}
            </h3>
            {status === 'RUNNING' && (
              <div style={{ marginTop: 24 }}>
                <div className="flex-between" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>
                  <span>Global Progress</span>
                  <span>{globalProgress}%</span>
                </div>
                <div className="progress-bar" style={{ height: 6 }}>
                  <div className="progress-bar-fill" style={{ width: `${globalProgress}%`, transition: 'width 1s ease-in-out' }} />
                </div>
              </div>
            )}
          </div>

          {/* Stepper Timeline */}
          <div className="glass-panel" style={{ padding: 32, flex: 1 }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: 24, color: 'var(--text-secondary)' }}>Mission Stages</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0, position: 'relative' }}>
              <div style={{ position: 'absolute', left: 24, top: 24, bottom: 24, width: 2, background: 'var(--glass-border)', zIndex: 0 }} />
              
              {STAGES.map((stage, idx) => {
                const isCompleted = STAGES.indexOf(currentStage) > idx || status === 'COMPLETED';
                const isActive = currentStage === stage && status === 'RUNNING';
                const isFailed = currentStage === stage && status === 'FAILED';
                
                return (
                  <div key={stage} style={{ display: 'flex', gap: 24, position: 'relative', zIndex: 1, paddingBottom: idx === STAGES.length - 1 ? 0 : 32 }}>
                    <div style={{ 
                      width: 48, height: 48, borderRadius: '50%',
                      background: isCompleted ? 'rgba(16, 185, 129, 0.15)' : isActive ? 'var(--accent)' : 'var(--bg-secondary)',
                      border: `2px solid ${isCompleted ? '#10b981' : isActive ? 'var(--accent)' : 'var(--glass-border)'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: isCompleted ? '#10b981' : isActive ? '#000' : 'var(--text-muted)',
                      boxShadow: isActive ? '0 0 15px var(--accent-glow)' : 'none',
                      transition: 'all 0.3s ease'
                    }}>
                      {isCompleted ? <Check size={20} /> : isActive ? <Activity size={20} className="animate-pulse" /> : <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>{idx + 1}</div>}
                    </div>
                    <div style={{ flex: 1, paddingTop: 4 }}>
                      <h4 style={{ 
                        margin: '0 0 4px 0', fontSize: '1.1rem',
                        color: isActive ? 'var(--text-primary)' : isCompleted ? '#10b981' : 'var(--text-muted)'
                      }}>
                        {stage}
                      </h4>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                        {STAGE_DESCRIPTIONS[stage]}
                      </p>
                      
                      {isActive && (
                        <div style={{ marginTop: 12 }}>
                          <div className="flex-between" style={{ fontSize: '0.8rem', color: 'var(--accent)', marginBottom: 6 }}>
                            <span>Stage Progress</span>
                            <span>{Math.round(progress)}%</span>
                          </div>
                          <div className="progress-bar" style={{ height: 4, background: 'rgba(0,242,254,0.1)' }}>
                            <div className="progress-bar-fill" style={{ width: `${progress}%`, transition: 'width 0.3s ease' }} />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Terminal & Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, height: '100%' }}>
          
          {/* Terminal */}
          <div className="glass-panel" style={{ flex: status === 'COMPLETED' ? '0 0 300px' : 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Terminal size={16} className="text-muted" />
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1 }}>Nexus Terminal</span>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 16, background: '#050505', fontFamily: 'monospace', fontSize: '0.85rem', lineHeight: 1.6 }}>
              {events.map((ev, i) => (
                <div key={i} style={{ display: 'flex', gap: 12, marginBottom: 8, opacity: 0.9 }}>
                  <span style={{ color: '#4b5563', flexShrink: 0 }}>
                    {new Date(ev.timestamp).toLocaleTimeString([], { hour12: false })}
                  </span>
                  <span style={{ 
                    flexShrink: 0, width: 50,
                    color: ev.level === 'ERROR' ? '#ef4444' : ev.level === 'WARN' ? '#f59e0b' : ev.type === 'STAGE_CHANGE' ? 'var(--accent)' : '#10b981'
                  }}>
                    {ev.type === 'STAGE_CHANGE' ? 'STAGE' : ev.level || 'INFO'}
                  </span>
                  <span style={{ color: ev.level === 'ERROR' ? '#fca5a5' : '#d1d5db', wordBreak: 'break-word' }}>
                    {ev.message || ev.stage || (ev.data ? JSON.stringify(ev.data) : '')}
                  </span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>

          {/* Completion Summary Card (Only shows when completed) */}
          {status === 'COMPLETED' && (
            <div className="glass-panel fade-in" style={{ padding: 24, border: '1px solid #10b981', background: 'linear-gradient(180deg, rgba(16,185,129,0.05) 0%, rgba(0,0,0,0) 100%)' }}>
              <h3 style={{ margin: '0 0 20px 0', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8, color: '#10b981' }}>
                <Target size={20} /> Mission Summary
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: 16, borderRadius: 8 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4 }}>Clips Generated</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Video size={18} className="text-muted" /> {executionData?.clips?.length || 0}
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: 16, borderRadius: 8 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4 }}>Top Viral Score</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)' }}>
                    <Zap size={18} /> {executionData?.clips?.length ? Math.round(Math.max(...executionData.clips.map((c: any) => c.viralScore || 0))) : 0}%
                  </div>
                </div>
              </div>

              <Link to={`/curator?workflowId=${workflowId}`} className="btn-primary" style={{ width: '100%', justifyContent: 'center', display: 'flex', textDecoration: 'none' }}>
                Open Curator Studio <ArrowRight size={18} style={{ marginLeft: 8 }} />
              </Link>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
