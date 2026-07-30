import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      width: '100vw',
      position: 'absolute',
      top: 0,
      left: 0,
      background: 'var(--bg-primary)',
      backgroundImage: `
        radial-gradient(circle at 15% 50%, rgba(20, 20, 40, 0.8), transparent 25%),
        radial-gradient(circle at 85% 30%, rgba(0, 50, 60, 0.5), transparent 25%)
      `,
      zIndex: 1000
    }}>
      <div className="glass-panel fade-in" style={{ width: '100%', maxWidth: 420, padding: 40, textAlign: 'center' }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{ 
            color: 'var(--accent)', 
            fontWeight: 'bold', 
            fontSize: '48px', 
            lineHeight: 1,
            textShadow: '0 0 20px var(--accent-glow)' 
          }}>
            N
          </div>
          <h2 style={{ marginTop: 16, fontSize: '1.5rem', letterSpacing: '0.05em' }}>NEXUS STUDIO</h2>
          <p className="text-muted" style={{ marginTop: 8, fontSize: '0.9rem' }}>Sign in to continue</p>
        </div>

        {error && (
          <div style={{ 
            padding: '12px', 
            marginBottom: '24px', 
            borderRadius: '8px', 
            backgroundColor: 'rgba(255, 82, 82, 0.1)',
            color: 'var(--danger)',
            border: '1px solid rgba(255, 82, 82, 0.3)',
            fontSize: '0.9rem'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ textAlign: 'left' }}>
            <label style={{ display: 'block', marginBottom: 8, color: 'var(--text-secondary)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Email</label>
            <input 
              type="email" 
              className="glass-input" 
              placeholder="admin@nexus.local" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              required 
            />
          </div>
          
          <div style={{ textAlign: 'left' }}>
            <div className="flex-between" style={{ marginBottom: 8 }}>
              <label style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Password</label>
            </div>
            <input 
              type="password" 
              className="glass-input" 
              placeholder="••••••••" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              required 
            />
          </div>
          
          <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: 12, padding: '14px', fontSize: '1rem', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            {loading ? <Loader size={18} style={{ animation: 'spin 1s linear infinite' }} /> : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
