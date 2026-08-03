import React, { useEffect, useState } from 'react';
import { Loader, CheckCircle, AlertTriangle } from 'lucide-react';

const API = '/api';

interface ActiveMissionWidgetProps {
  missionId: string;
  onComplete: () => void;
  onFail: (error: string) => void;
  onCancel?: () => void;
}

export default function ActiveMissionWidget({ missionId, onComplete, onFail, onCancel }: ActiveMissionWidgetProps) {
  const [status, setStatus] = useState<string>('Conectando con Nexus Engine...');
  const [progress, setProgress] = useState<number>(0);
  const [isCancelling, setIsCancelling] = useState(false);

  // Diagnostic metrics
  useEffect(() => {
    console.log('[METRIC] ActiveMissionWidget montado.');
    return () => console.log('[METRIC] ActiveMissionWidget desmontado.');
  }, []);

  const onCompleteRef = React.useRef(onComplete);
  const onFailRef = React.useRef(onFail);

  useEffect(() => {
    onCompleteRef.current = onComplete;
    onFailRef.current = onFail;
  }, [onComplete, onFail]);

  useEffect(() => {
    console.log('[METRIC] useEffect de EventSource ejecutado. missionId:', missionId);
    if (!missionId) return;

    const eventSource = new EventSource(`${API}/missions/${missionId}/events`);

    eventSource.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data);
        
        if (event.type === 'STAGE_CHANGE') {
           if (event.stage === 'COMPLETE') {
             setStatus('Misión completada');
             eventSource.close();
             onCompleteRef.current();
           } else {
             setStatus(event.message || `Procesando etapa: ${event.stage}`);
           }
        } else if (event.type === 'PROGRESS') {
           if (event.data?.progress) {
             setProgress(event.data.progress);
           }
        } else if (event.type === 'COMPLETE') {
           setStatus('Misión completada');
           eventSource.close();
           onCompleteRef.current();
        } else if (event.type === 'ERROR') {
           setStatus('Error en la misión');
           eventSource.close();
           onFailRef.current(event.message || 'Error desconocido');
        } else if (event.type === 'CONNECTED') {
           setStatus('Conectado. Iniciando...');
        }
      } catch (err) {
        console.error('Error parsing SSE:', err);
      }
    };

    eventSource.onerror = (err) => {
      console.error('SSE Error:', err);
      eventSource.close();
      // Only fail if it hasn't completed
      // Usually onerror triggers when the connection is closed abruptly by the server
    };

    return () => {
      console.log('[METRIC] eventSource.close() llamado desde el cleanup.');
      eventSource.close();
    };
  }, [missionId]);

  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
      <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Loader size={20} className="text-accent" style={{ animation: 'spin 1s linear infinite' }} />
      </div>
       <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
         <div style={{ color: 'var(--text-primary)', fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
           <span>Nexus está trabajando...</span>
           <button 
             onClick={async () => {
               if (window.confirm('¿Seguro que quieres cancelar esta misión?')) {
                 setIsCancelling(true);
                 try {
                   await fetch(`${API}/missions/${missionId}/cancel`, { method: 'POST' });
                   if (onCancel) onCancel();
                 } catch (e) {
                   console.error(e);
                 }
               }
             }}
             disabled={isCancelling}
             style={{
               background: 'transparent',
               border: '1px solid rgba(255,255,255,0.1)',
               color: 'var(--text-muted)',
               fontSize: '0.75rem',
               padding: '4px 8px',
               borderRadius: '4px',
               cursor: isCancelling ? 'not-allowed' : 'pointer',
               transition: 'all 0.2s'
             }}
             className="hover-bg-light"
           >
             {isCancelling ? 'Cancelando...' : 'Cancelar Misión'}
           </button>
         </div>
         <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontStyle: 'italic', background: 'rgba(255,255,255,0.05)', padding: '8px 12px', borderRadius: '8px', borderLeft: '2px solid var(--accent)' }}>
           {status} {progress > 0 && `(${progress.toFixed(0)}%)`}
         </div>
      </div>
    </div>
  );
}
