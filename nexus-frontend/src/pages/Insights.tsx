import React, { useState, useEffect } from 'react';
import { LineChart, Activity, TrendingUp } from 'lucide-react';

const API = '/api';

interface NicheInsight {
  niche: string;
  avgScore: number;
  clipsCount: number;
}

export default function Insights() {
  const [insights, setInsights] = useState<NicheInsight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/system/insights`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setInsights(data.sort((a, b) => b.avgScore - a.avgScore));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="fade-in" style={{ padding: 20 }}>Loading insights...</div>;
  }

  return (
    <div className="fade-in" style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ marginBottom: 32, display: 'flex', alignItems: 'center', gap: 12 }}>
        <LineChart size={32} color="var(--accent)" />
        <h1 style={{ fontSize: '2rem', letterSpacing: '-0.02em', margin: 0 }}>Insights</h1>
      </div>

      <div style={{ display: 'grid', gap: 24 }}>
        <div className="glass-panel fade-in" style={{ padding: 24 }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Activity size={20} color="var(--accent)" /> Niche Performance
          </h2>
          
          {insights.length === 0 ? (
            <p className="text-muted">No completed jobs yet. Run some executions to see insights!</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
              {insights.map(item => (
                <div key={item.niche} style={{ 
                  padding: 20, 
                  background: 'rgba(0,0,0,0.2)', 
                  borderRadius: 12, 
                  border: '1px solid rgba(255,255,255,0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12
                }}>
                  <div className="flex-between">
                    <span style={{ fontSize: '1.1rem', fontWeight: 600, textTransform: 'capitalize' }}>{item.niche}</span>
                    <TrendingUp size={18} color="var(--accent)" />
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--accent)', textShadow: '0 0 10px var(--accent-glow)' }}>
                      {Math.round(item.avgScore)}%
                    </span>
                    <span className="text-muted" style={{ fontSize: '0.85rem' }}>avg score</span>
                  </div>
                  
                  <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                    Based on {item.clipsCount} clips
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
