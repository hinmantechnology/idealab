import React from 'react';
import { CheckCircle, AlertCircle, Info } from 'lucide-react';

function Toast({ toasts }) {
  if (!toasts || toasts.length === 0) return null;

  const iconTypes = {
    success: <CheckCircle size={16} color="#10b981" />,
    error: <AlertCircle size={16} color="#ef4444" />,
    info: <Info size={16} color="#3b82f6" />
  };

  const bgColors = {
    success: 'rgba(16, 185, 129, 0.08)',
    error: 'rgba(239, 68, 68, 0.08)',
    info: 'rgba(59, 130, 246, 0.08)'
  };

  const borders = {
    success: '1px solid rgba(16, 185, 129, 0.18)',
    error: '1px solid rgba(239, 68, 68, 0.18)',
    info: '1px solid rgba(59, 130, 246, 0.18)'
  };

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '24px',
        right: '24px',
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        pointerEvents: 'none'
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="glass animate-fade-in"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 18px',
            background: bgColors[t.type] || 'rgba(18, 20, 26, 0.95)',
            border: borders[t.type] || '1px solid var(--border-light)',
            boxShadow: '0 12px 24px rgba(0, 0, 0, 0.4)',
            borderRadius: '10px',
            pointerEvents: 'auto',
            minWidth: '240px',
            maxWidth: '360px'
          }}
        >
          {iconTypes[t.type] || iconTypes.info}
          <p style={{ fontSize: '13px', fontWeight: '600', color: '#f8fafc', margin: 0, lineHeight: 1.4 }}>
            {t.message}
          </p>
        </div>
      ))}
    </div>
  );
}

export default Toast;
