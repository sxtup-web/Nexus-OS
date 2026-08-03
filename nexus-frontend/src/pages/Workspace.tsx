import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Zap, Film, AudioWaveform, Loader, PlayCircle, AlertTriangle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
interface MissionDraft {
  url?: string;
  count?: number;
  duration?: number;
  niche?: string;
  isConfirmed?: boolean;
}
import ActiveMissionWidget from '../components/ActiveMissionWidget';

const API = '/api';

type Message = {
  id: string;
  sender: 'user' | 'nexus';
  content: string;
};

export default function Workspace() {
  const navigate = useNavigate();
  const { id: conversationIdParam } = useParams<{ id: string }>();
  const [inputValue, setInputValue] = useState('');
  
  // State Machine & Memory
  const [stage, setStage] = useState<'idle' | 'conversing' | 'processing' | 'completed' | 'failed'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [missionDraft, setMissionDraft] = useState<MissionDraft>({});
  
  // Processing tracking
  const [activeWorkflowId, setActiveWorkflowId] = useState<string | null>(null);
  
  // Cache for projectId to avoid redundant API calls
  const cachedProjectIdRef = useRef<string | null>(null);
  
  const handleMissionComplete = useCallback(() => {
    setStage('completed');
    setMissionDraft({}); // Clear draft for next mission
    // We intentionally keep activeWorkflowId so the Curator link works
    // eslint-disable-next-line react-hooks/exhaustive-deps
    saveNexusMessage("¡Misión completada! He generado los clips con alto potencial.");
  }, [conversationIdParam]);

  const handleMissionFail = useCallback((err: string) => {
    saveNexusMessage(`Misión fallida: ${err}`);
    setErrorMessage(err);
    setStage('failed');
  }, [saveNexusMessage]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load conversation history if id is present
  useEffect(() => {
    async function loadConversation() {
      if (!conversationIdParam) {
        setMessages([{ 
          id: Date.now().toString(), 
          sender: 'nexus', 
          content: "¡Hola! Soy Nexus, tu asistente creativo.\nPuedes describir lo que necesitas en una sola frase (ej. 'Quiero 3 clips de 30s sobre motivación de este vídeo https...') o pegar la URL para empezar paso a paso." 
        }]);
        setStage('conversing');
        return;
      }

      try {
        
        const res = await fetch(`${API}/conversations/${conversationIdParam}`);
        if (res.ok) {
          const data = await res.json();
          setMessages(data.messages || []);
          
          if (data.missions && data.missions.length > 0) {
             const activeMission = data.missions[0];
             if (activeMission.status === 'RUNNING' || activeMission.status === 'QUEUED') {
                setStage('processing');
                setActiveWorkflowId(activeMission.id);
             } else if (activeMission.status === 'COMPLETED') {
                setStage('completed');
                setActiveWorkflowId(activeMission.id);
             } else if (activeMission.status === 'FAILED') {
                setStage('failed');
                setActiveWorkflowId(activeMission.id);
                setErrorMessage(activeMission.logs?.error || 'Misión fallida anteriormente.');
             } else {
                setStage('conversing');
             }
          } else {
             setStage('conversing');
          }
        } else {
          console.error('[API Error] failed to load conversation', res.status);
          setStage('conversing');
        }
      } catch (e) {
        console.error(e);
        setStage('conversing');
      }
    }
    loadConversation();
  }, [conversationIdParam]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, stage]);

  async function getOrCreateProject() {
    if (cachedProjectIdRef.current) return cachedProjectIdRef.current;

    let projects = [];
    try {
      const res = await fetch(`${API}/projects`, {
        
      });
      if (res.ok) {
        projects = await res.json();
      } else {
        console.error('[API Error] GET /projects falló:', res.status, await res.text());
      }
    } catch(e) {
      console.error('[API Error] GET /projects exception:', e);
    }
    
    if (projects.length > 0) {
      cachedProjectIdRef.current = projects[0].id;
      return projects[0].id;
    }

    // Create a workspace first
    let workspaceId = null;
    try {
      const wRes = await fetch(`${API}/workspaces`, {
        
      });
      let workspaces = [];
      if (wRes.ok) {
        workspaces = await wRes.json();
      } else {
        console.error('[API Error] GET /workspaces falló:', wRes.status, await wRes.text());
      }

      if (workspaces.length > 0) {
        workspaceId = workspaces[0].id;
      } else {
        const createWRes = await fetch(`${API}/workspaces`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            
          },
          body: JSON.stringify({ name: 'Default Workspace' })
        });
        if (createWRes.ok) {
          const wData = await createWRes.json();
          workspaceId = wData.id;
        } else {
          console.error('[API Error] POST /workspaces falló:', createWRes.status, await createWRes.text());
        }
      }
    } catch (e) {
      console.error('Failed to get/create workspace', e);
      return null;
    }

    if (!workspaceId) {
      console.error('[API Error] No se pudo obtener ni crear un workspaceId. getOrCreateProject se detiene.');
      return null;
    }

    try {
      const res = await fetch(`${API}/projects`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          
        },
        body: JSON.stringify({ name: 'Conversational Workspace', workspaceId })
      });
      if (!res.ok) {
        console.error('[API Error] POST /projects falló:', res.status, await res.text());
        return null;
      }
      const data = await res.json();
      cachedProjectIdRef.current = data.id;
      return data.id;
    } catch(e) {
      console.error('Failed to create project', e);
      return null;
    }
  }

  async function saveUserMessage(text: string) {
  console.log('[DEBUG] saveUserMessage started. currentConvId from params:', conversationIdParam);
    let currentConvId = conversationIdParam;
    
    // Create conversation if it doesn't exist
    if (!currentConvId) {
      console.log('[DEBUG] Calling getOrCreateProject()');
      const projectId = await getOrCreateProject();
      console.log('[DEBUG] getOrCreateProject returned projectId:', projectId);
      if (projectId) {
        const res = await fetch(`${API}/projects/${projectId}/conversations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            
          },
          body: JSON.stringify({ title: text.substring(0, 30) + '...' })
        });
        const data = await res.json();
        currentConvId = data.id;
      }
    }

    if (currentConvId) {
      await fetch(`${API}/conversations/${currentConvId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          
        },
        body: JSON.stringify({ sender: 'user', content: text })
      });
      
      if (!conversationIdParam) {
         navigate(`/c/${currentConvId}`, { replace: true });
      } else {
         setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'user', content: text }]);
      }
    }
    return currentConvId;
  }

  async function saveNexusMessage(text: string, convId?: string) {
    const targetConvId = convId || conversationIdParam;
    if (targetConvId) {
      await fetch(`${API}/conversations/${targetConvId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          
        },
        body: JSON.stringify({ sender: 'nexus', content: text })
      });
      setMessages(prev => [...prev, { id: Date.now().toString(), sender: 'nexus', content: text }]);
    }
  }

  async function extractIntentFromAPI(text: string, currentDraft: MissionDraft) {
    try {
      const res = await fetch(`${API}/chat/intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          
        },
        body: JSON.stringify({ text, draft: currentDraft })
      });
      const data = await res.json();
      
      return {
        draft: { ...currentDraft, ...data.parsed_fields },
        missingFields: data.missing_fields || [],
        clarificationMessage: data.clarification_msg || (data.parse_result === 'error' ? data.error : undefined)
      };
    } catch (e) {
      console.error(e);
      return {
        draft: currentDraft,
        missingFields: [],
        clarificationMessage: "Error conectando con el motor de análisis de Nexus."
      };
    }
  }

  async function handleSend() {
    console.log('[1] usuario confirmó / handleSend. inputValue:', inputValue);
    const text = inputValue.trim();
    if (!text) return;

    setInputValue('');

    if (stage === 'completed') {
      saveNexusMessage("La misión ya ha finalizado. Puedes revisar los resultados o iniciar una Nueva Misión desde el menú lateral.");
      return;
    }

    console.log('[DEBUG] Calling saveUserMessage with text:', text);
  const convId = await saveUserMessage(text);
  console.log('[DEBUG] saveUserMessage returned convId:', convId);
    if (!convId) return;

    if (missionDraft.isConfirmed) {
      if (text.toLowerCase() === 'sí' || text.toLowerCase() === 'si' || text.toLowerCase() === 'ok' || text.toLowerCase() === 'comenzar' || text.toLowerCase() === 'confirmo') {
        launchMission(missionDraft, convId);
      } else {
        const extraction = await extractIntentFromAPI(text, missionDraft);
        const { draft, missingFields, clarificationMessage } = extraction;
        setMissionDraft({...draft, isConfirmed: false});
        processDraftResponse(extraction, convId);
      }
      return;
    }

    const extraction = await extractIntentFromAPI(text, missionDraft);
    const { draft } = extraction;
    
    setMissionDraft(draft);
    processDraftResponse(extraction, convId);
  }

  function processDraftResponse(extraction: any, convId: string) {
    const { draft, missingFields, clarificationMessage } = extraction;

    if (clarificationMessage) {
      saveNexusMessage(clarificationMessage, convId);
      return;
    }

    if (missingFields.length > 0) {
      const field = missingFields[0];
      if (field === 'url') saveNexusMessage("¿Cuál es la URL del vídeo de YouTube?", convId);
      else if (field === 'count') saveNexusMessage("¿Cuántos clips te gustaría extraer?", convId);
      else if (field === 'duration') saveNexusMessage("¿Qué duración aproximada buscas para cada clip? (ej. 30 segundos)", convId);
      else if (field === 'niche') saveNexusMessage("¿Sobre qué temática o nicho quieres enfocarte? (ej. Motivación, Tecnología)", convId);
    } else {
      setMissionDraft(prev => ({ ...prev, isConfirmed: true }));
      saveNexusMessage(`Perfecto. He entendido lo siguiente:\n\n• Vídeo: ✓\n• Clips: ${draft.count}\n• Duración: ${draft.duration} segundos\n• Nicho: ${draft.niche}\n\nSi todo es correcto, confirma para comenzar (ej. "sí", "ok"). Si quieres cambiar algo, dímelo.`, convId);
    }
  }

  async function launchMission(draft: MissionDraft, convId: string) {
    setStage('processing');
    saveNexusMessage(`Todo listo. Voy a comenzar la misión.`, convId);
    
    try {
      const projectId = await getOrCreateProject();
      console.log('[2] creando mission payload para proyecto', projectId);
      
      const payload = {
          projectId,
          conversationId: convId,
          brief: {
            schema_version: "1.0",
            url: draft.url,
            niche: draft.niche,
            count: draft.count,
            duration_sec: draft.duration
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
      };

      const requestId = crypto.randomUUID();
      const t0 = Date.now();
      
      const debugTransport = localStorage.getItem('DEBUG_TRANSPORT') === 'true';
      if (debugTransport) {
        console.log(JSON.stringify({ timestamp: new Date().toISOString(), requestId, event: 'POST_MISSIONS_START' }));
      }

      console.log(`[3] POST /api/missions (llamada a punto de ejecutarse) [reqId: ${requestId}]`);
      const res = await fetch(`${API}/missions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          
          'X-Request-ID': requestId
        },
        body: JSON.stringify(payload)
      });
      
      if (debugTransport) {
        console.log(JSON.stringify({ timestamp: new Date().toISOString(), requestId, event: 'POST_MISSIONS_END', durationMs: Date.now() - t0, httpCode: res.status }));
      }

      console.log('[4] respuesta recibida. res.ok:', res.ok, 'status:', res.status);

      if (!res.ok) throw new Error('Failed to launch job');
      
      const data = await res.json();
      console.log('[5] missionId obtenido:', data.mission?.id);
      setActiveWorkflowId(data.mission.id); 
    } catch (err: any) {
      saveNexusMessage(`Error lanzando la misión: ${err.message}`, convId);
      setErrorMessage(err.message);
      setStage('failed');
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handlePromptClick(promptType: string) {
    let text = "";
    if (promptType === 'motivational') text = "Quiero sacar 3 clips motivacionales de este video: https://www.youtube.com/watch?v=LEX-1234567";
    if (promptType === 'viral') text = "Encuentra momentos virales de unos 45 segundos aquí: https://www.youtube.com/watch?v=LEX-1234567";
    if (promptType === 'teaser') text = "Haz 1 teaser de 60s estilo podcast de esta URL: https://www.youtube.com/watch?v=LEX-1234567";
    
    setInputValue(text);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', maxWidth: '900px', margin: '0 auto', position: 'relative', width: '100%' }}>
      
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px 40px', overflowY: 'auto' }}>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '20px' }}>
          
          {messages.map((msg, i) => (
            <div key={msg.id} style={{ 
              display: 'flex', 
              alignItems: 'flex-start', 
              gap: '16px',
              flexDirection: msg.sender === 'user' ? 'row-reverse' : 'row'
            }}>
              
              {msg.sender === 'nexus' && (
                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 0 10px var(--accent-glow)' }}>
                  <span style={{ color: '#000', fontWeight: 'bold', fontSize: '1rem' }}>N</span>
                </div>
              )}
              
              <div style={{ 
                maxWidth: '75%',
                background: msg.sender === 'user' ? 'rgba(255,255,255,0.08)' : 'transparent',
                padding: msg.sender === 'user' ? '12px 16px' : '0',
                borderRadius: msg.sender === 'user' ? '16px 16px 0 16px' : '0',
                fontSize: '1.05rem',
                lineHeight: '1.5',
                color: 'var(--text-primary)'
              }}>
                {msg.sender === 'nexus' && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '4px', fontWeight: 600 }}>Nexus Studio</div>}
                
                <div style={{ whiteSpace: 'pre-wrap' }}>
                  {msg.content}
                </div>

                {i === 0 && !conversationIdParam && (
                  <div style={{ display: 'flex', gap: '12px', marginTop: '20px', flexWrap: 'wrap' }}>
                    <button onClick={() => handlePromptClick('motivational')} className="glass-panel hover-bg-light" style={{ padding: '10px 16px', border: '1px solid var(--glass-border)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', background: 'transparent', color: 'var(--text-primary)' }}>
                      <Film size={16} className="text-accent" /> Extraer 3 clips motivacionales
                    </button>
                    <button onClick={() => handlePromptClick('viral')} className="glass-panel hover-bg-light" style={{ padding: '10px 16px', border: '1px solid var(--glass-border)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', background: 'transparent', color: 'var(--text-primary)' }}>
                      <Zap size={16} className="text-accent" /> Buscar momentos virales
                    </button>
                    <button onClick={() => handlePromptClick('teaser')} className="glass-panel hover-bg-light" style={{ padding: '10px 16px', border: '1px solid var(--glass-border)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', background: 'transparent', color: 'var(--text-primary)' }}>
                      <AudioWaveform size={16} className="text-accent" /> Crear un teaser para podcast
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {stage === 'processing' && activeWorkflowId && (
             <ActiveMissionWidget 
               missionId={activeWorkflowId} 
               onComplete={handleMissionComplete}
               onFail={handleMissionFail}
               onCancel={() => {
                 setStage('conversing');
                 setActiveWorkflowId(null);
                 setMissionDraft({});
                 saveNexusMessage("Misión cancelada.");
               }}
             />
          )}

          {stage === 'completed' && activeWorkflowId && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
               <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 0 10px var(--accent-glow)' }}>
                  <span style={{ color: '#000', fontWeight: 'bold', fontSize: '1rem' }}>N</span>
               </div>
               <div style={{ background: 'rgba(0, 242, 254, 0.05)', border: '1px solid var(--accent)', padding: '16px', borderRadius: '12px', marginTop: '8px', maxWidth: '75%' }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--accent)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <PlayCircle size={20} /> 
                    Resultados Listos
                  </div>
                  <p style={{ margin: '0 0 16px 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Tus clips ya están listos para revisión y edición.
                  </p>
                  <button className="btn-primary" onClick={() => navigate(`/curator?workflowId=${activeWorkflowId}`)}>
                    Abrir Curator Studio
                  </button>
               </div>
            </div>
          )}

          {stage === 'failed' && activeWorkflowId && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
               <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 0 10px rgba(255, 82, 82, 0.5)' }}>
                  <span style={{ color: '#fff', fontWeight: 'bold', fontSize: '1rem' }}>!</span>
               </div>
               <div style={{ background: 'rgba(255, 82, 82, 0.05)', border: '1px solid var(--danger)', padding: '16px', borderRadius: '12px', marginTop: '8px', maxWidth: '75%' }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--danger)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle size={20} /> 
                    Misión Fallida
                  </div>
                  <p style={{ color: 'var(--text-secondary)', lineHeight: '1.5', margin: '0 0 16px 0' }}>
                    Nexus encontró un error procesando el video: {errorMessage}
                  </p>
                  <button 
                    className="btn-primary" 
                    onClick={async () => {
                      setStage('processing');
                      setErrorMessage('');
                      try {
                        await fetch(`${API}/missions/${activeWorkflowId}/retry`, { method: 'POST' });
                      } catch (e) {
                        console.error(e);
                      }
                    }}
                  >
                    Reintentar Misión
                  </button>
               </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      <div style={{ padding: '0 40px 24px 40px' }}>
        <div className="glass-panel" style={{ display: 'flex', alignItems: 'flex-end', padding: '12px 16px', borderRadius: '16px', border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.03)' }}>
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={stage === 'processing' ? "Nexus está trabajando..." : "Escribe aquí tu respuesta..."}
            disabled={stage === 'processing'}
            style={{ 
              flex: 1, 
              background: 'transparent', 
              border: 'none', 
              color: 'var(--text-primary)', 
              fontSize: '1rem', 
              resize: 'none', 
              outline: 'none',
              minHeight: '24px',
              maxHeight: '120px',
              fontFamily: 'inherit',
              padding: '4px 0',
              opacity: stage === 'processing' ? 0.5 : 1
            }}
            rows={1}
            onInput={(e) => {
              const target = e.target as HTMLTextAreaElement;
              target.style.height = 'auto';
              target.style.height = target.scrollHeight + 'px';
            }}
          />
          <button 
            className="btn-icon" 
            onClick={handleSend}
            disabled={!inputValue.trim() || stage === 'processing'}
            style={{ 
              background: inputValue.trim() && stage !== 'processing' ? 'var(--accent)' : 'rgba(255,255,255,0.1)', 
              color: inputValue.trim() && stage !== 'processing' ? '#000' : 'var(--text-muted)',
              padding: '8px',
              borderRadius: '50%',
              marginLeft: '12px',
              transition: 'all 0.2s ease',
              cursor: inputValue.trim() && stage !== 'processing' ? 'pointer' : 'default',
              border: 'none'
            }}
          >
            <Send size={18} style={{ transform: 'translateX(1px) translateY(1px)' }} />
          </button>
        </div>
        <div style={{ textAlign: 'center', marginTop: '12px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Nexus Studio AI - El asistente puede cometer errores. Revisa los clips generados en Curator Studio.
        </div>
      </div>
    </div>
  );
}
