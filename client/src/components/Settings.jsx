import React, { useState } from 'react';
import { X, Sparkles, Key, Check } from 'lucide-react';

function Settings({ onClose, onSave, isConfigured }) {
  const [apiKey, setApiKey] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(apiKey.trim());
  };

  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      zIndex: 1000,
      background: 'rgba(5, 6, 8, 0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}>
      
      <div 
        className="glass-dark animate-scale-in"
        style={{
          width: '450px',
          padding: '30px',
          position: 'relative'
        }}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="btn-secondary"
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            padding: '6px',
            borderRadius: '50%'
          }}
        >
          <X size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
          <div style={{ background: 'var(--primary)', padding: '6px', borderRadius: '8px' }}>
            <Sparkles size={18} color="#fff" />
          </div>
          <h2 style={{ fontSize: '18px', fontWeight: '800' }}>AI Configurations</h2>
        </div>

        <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', lineHeight: 1.5, marginBottom: '24px' }}>
          By default, IdeaLab runs on a lightweight, built-in vector similarity algorithm to cluster ideas locally. 
          Provide your <strong>Google Gemini API Key</strong> to unlock high-fidelity AI vector embeddings (text-embedding-004) and contextual LLM theme names!
        </p>

        {isConfigured && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'rgba(16, 185, 129, 0.08)',
            border: '1px solid rgba(16, 185, 129, 0.2)',
            padding: '12px',
            borderRadius: '8px',
            color: '#10b981',
            fontSize: '12.5px',
            fontWeight: '600',
            marginBottom: '20px'
          }}>
            <Check size={16} /> Gemini API is configured and active on this board!
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Key size={11} /> Gemini API Key
            </label>
            <input 
              type="password" 
              value={apiKey} 
              onChange={(e) => setApiKey(e.target.value)} 
              placeholder={isConfigured ? "••••••••••••••••••••••••••••••••" : "Paste your API key here..."}
              required 
              style={{ width: '100%', padding: '10px 12px' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
            <button 
              type="button" 
              onClick={onClose} 
              className="btn-secondary" 
              style={{ flex: 1, padding: '10px 0' }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary" 
              style={{ flex: 1, padding: '10px 0' }}
            >
              Apply Configurations
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

export default Settings;
