import React, { useState } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';

function Login({ onLogin }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('participant');
  const [color, setColor] = useState('#6366f1'); // Indigo default

  const avatarColors = [
    { color: '#6366f1', label: 'Indigo' },
    { color: '#ec4899', label: 'Pink' },
    { color: '#10b981', label: 'Emerald' },
    { color: '#f59e0b', label: 'Amber' },
    { color: '#8b5cf6', label: 'Purple' },
    { color: '#ef4444', label: 'Red' },
    { color: '#06b6d4', label: 'Cyan' }
  ];

  const getInitials = (userName) => {
    if (!userName.trim()) return '?';
    const parts = userName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    onLogin({
      id: `user-${Date.now()}`,
      name: name.trim(),
      initials: getInitials(name),
      role,
      color
    });
  };

  const handleSSOLogin = (provider) => {
    // Simulate beautiful SSO authentication workflow
    const ssoNames = {
      google: ['Sarah Jenkins', 'Alex Rivera', 'David Kuan', 'Elena Rostova'],
      github: ['code-runner-99', 'octocat-fanatic', 'dev_dan', 'byte-commander']
    };
    
    const randomNames = ssoNames[provider];
    const chosenName = randomNames[Math.floor(Math.random() * randomNames.length)];
    const randomColorObj = avatarColors[Math.floor(Math.random() * avatarColors.length)];

    onLogin({
      id: `sso-${provider}-${Date.now()}`,
      name: chosenName,
      initials: getInitials(chosenName),
      role: 'admin', // SSO users get elevated creator access for simplicity
      color: randomColorObj.color
    });
  };

  return (
    <div className="mesh-bg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflowY: 'auto', padding: '16px 0' }}>
      <div className="glass-dark animate-scale-in" style={{ width: 'min(420px, calc(100vw - 32px))', padding: 'clamp(24px, 5vw, 40px)' }}>
        
        {/* Logo Banner */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px', justifyContent: 'center' }}>
          <div style={{ background: 'var(--primary)', padding: '8px', borderRadius: '10px', boxShadow: 'var(--shadow-glow)' }}>
            <Sparkles size={24} color="#fff" />
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: '800', tracking: '-0.02em', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            IdeaLab
          </h1>
        </div>

        {/* SSO Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
          <button 
            type="button" 
            onClick={() => handleSSOLogin('google')}
            className="btn-secondary" 
            style={{ width: '100%', padding: '12px', justifyContent: 'center', fontWeight: '600', fontSize: '13px' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" style={{ marginRight: '4px' }}>
              <path fill="#ea4335" d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114-3.555 0-6.437-2.883-6.437-6.437 0-3.555 2.882-6.437 6.437-6.437 1.613 0 3.086.593 4.22 1.574l3.056-3.055C18.895 1.942 15.79 1 12.24 1 6.033 1 1 6.033 1 12.24s5.033 11.24 11.24 11.24c6.208 0 10.998-4.364 10.998-11.24 0-.61-.065-1.2-.187-1.955H12.24Z" />
            </svg>
            Continue with Google SSO
          </button>
          
          <button 
            type="button" 
            onClick={() => handleSSOLogin('github')}
            className="btn-secondary" 
            style={{ width: '100%', padding: '12px', justifyContent: 'center', fontWeight: '600', fontSize: '13px' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" style={{ marginRight: '4px' }} fill="currentColor">
              <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
            </svg>
            Continue with GitHub SSO
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', margin: '24px 0', gap: '16px' }}>
          <div style={{ flex: 1, height: '1px', background: 'var(--border-light)' }}></div>
          <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Or Enter as Guest</span>
          <div style={{ flex: 1, height: '1px', background: 'var(--border-light)' }}></div>
        </div>

        {/* Regular Login Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Your Display Name</label>
            <input 
              type="text" 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              placeholder="e.g. Charlie Brown" 
              required 
              style={{ width: '100%', padding: '12px' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '16px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Whiteboard Role</label>
              <select 
                value={role} 
                onChange={(e) => setRole(e.target.value)}
                style={{ width: '100%', padding: '12px' }}
              >
                <option value="participant">Participant</option>
                <option value="admin">Session Admin</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '90px', alignItems: 'center' }}>
              <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Avatar</label>
              <div style={{ 
                width: '45px', 
                height: '45px', 
                borderRadius: '50%', 
                background: color, 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontWeight: '800', 
                color: '#1e293b',
                boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
                fontSize: '14px'
              }}>
                {name ? getInitials(name) : 'G'}
              </div>
            </div>
          </div>

          {/* Color Selector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Select Profile Color</label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {avatarColors.map((item) => (
                <button
                  key={item.color}
                  type="button"
                  onClick={() => setColor(item.color)}
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    background: item.color,
                    padding: 0,
                    border: color === item.color ? '2.5px solid #fff' : '1px solid rgba(0,0,0,0.4)',
                    cursor: 'pointer',
                    boxShadow: color === item.color ? '0 0 10px ' + item.color : 'none',
                    transform: color === item.color ? 'scale(1.15)' : 'none'
                  }}
                  title={item.label}
                />
              ))}
            </div>
          </div>

          <button 
            type="submit" 
            className="btn-primary" 
            style={{ width: '100%', padding: '14px', marginTop: '10px', fontSize: '14px' }}
          >
            Enter Session <ArrowRight size={16} />
          </button>
        </form>

      </div>
    </div>
  );
}

export default Login;
