import React, { useState, useEffect } from 'react';
import { X, Sparkles, Copy, FileText, Check, Save, Code, Eye } from 'lucide-react';

function SpecModal({ boardId, geminiKeyConfigured, onClose, showToast }) {
  const [spec, setSpec] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [viewMode, setViewMode] = useState('preview'); // 'preview' or 'markdown'

  useEffect(() => {
    let active = true;

    const fetchSpecification = async () => {
      try {
        const res = await fetch(`/api/boards/${boardId}/specification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        const data = await res.json();
        if (active) {
          if (data.specification) {
            setSpec(data.specification);
          } else if (data.error) {
            showToast(data.error, 'error');
            onClose();
          }
        }
      } catch (err) {
        if (active) {
          showToast('Failed to compile product specification. Please try again.', 'error');
          onClose();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchSpecification();

    return () => {
      active = false;
    };
  }, [boardId, onClose, showToast]);

  const handleCopy = () => {
    if (!spec) return;
    navigator.clipboard.writeText(spec);
    setCopied(true);
    showToast('Specification Markdown copied to clipboard!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    if (!spec || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/boards/${boardId}/save-specification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ specification: spec })
      });
      const data = await res.json();
      if (data.success) {
        setSaved(true);
        showToast('SPECIFICATION_GENERATED.md saved to your workspace root!', 'success');
        setTimeout(() => setSaved(false), 3000);
      } else {
        showToast(data.error || 'Failed to save specification file', 'error');
      }
    } catch (err) {
      showToast('Backend error writing specification file.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Simple inline Markdown parser to style the rendered preview
  const parseInline = (text) => {
    const parts = text.split('**');
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <strong key={index} style={{ color: '#ffffff', fontWeight: '700' }}>{part}</strong>;
      }
      const subParts = part.split('*');
      return subParts.map((subPart, subIndex) => {
        if (subIndex % 2 === 1) {
          return <em key={subIndex} style={{ fontStyle: 'italic', color: 'rgba(255,255,255,0.7)' }}>{subPart}</em>;
        }
        return subPart;
      });
    });
  };

  const renderMarkdown = (text) => {
    if (!text) return null;
    const lines = text.split('\n');
    const elements = [];
    let listItems = [];
    let inList = false;

    const flushList = (key) => {
      if (listItems.length > 0) {
        elements.push(
          <ul key={`ul-${key}`} style={{ paddingLeft: '22px', marginBottom: '16px', color: 'rgba(255,255,255,0.85)' }}>
            {listItems}
          </ul>
        );
        listItems = [];
        inList = false;
      }
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      if (trimmed.startsWith('- ')) {
        inList = true;
        listItems.push(
          <li key={`li-${idx}`} style={{ marginBottom: '8px', lineHeight: 1.6, fontSize: '13.5px' }}>
            {parseInline(trimmed.slice(2))}
          </li>
        );
        return;
      } else if (trimmed.startsWith('* ')) {
        inList = true;
        listItems.push(
          <li key={`li-${idx}`} style={{ marginBottom: '8px', lineHeight: 1.6, fontSize: '13.5px' }}>
            {parseInline(trimmed.slice(2))}
          </li>
        );
        return;
      } else {
        flushList(idx);
      }

      if (line.startsWith('# ')) {
        elements.push(
          <h1 key={idx} style={{ fontSize: '22px', fontWeight: '800', margin: '20px 0 12px 0', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px', color: '#ffffff' }}>
            {parseInline(line.slice(2))}
          </h1>
        );
      } else if (line.startsWith('## ')) {
        elements.push(
          <h2 key={idx} style={{ fontSize: '17px', fontWeight: '750', margin: '18px 0 8px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '4px', color: '#ffffff' }}>
            {parseInline(line.slice(3))}
          </h2>
        );
      } else if (line.startsWith('### ')) {
        elements.push(
          <h3 key={idx} style={{ fontSize: '14px', fontWeight: '700', margin: '14px 0 6px 0', color: 'var(--primary)' }}>
            {parseInline(line.slice(4))}
          </h3>
        );
      } else if (trimmed === '') {
        elements.push(<div key={idx} style={{ height: '8px' }}></div>);
      } else {
        elements.push(
          <p key={idx} style={{ fontSize: '13.5px', lineHeight: 1.6, color: 'rgba(255,255,255,0.75)', marginBottom: '10px' }}>
            {parseInline(line)}
          </p>
        );
      }
    });

    flushList('final');
    return elements;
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
          width: '900px',
          maxWidth: '95%',
          height: '85%',
          maxHeight: '800px',
          padding: '30px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.9)'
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

        {/* Header Title */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexShrink: 0, paddingRight: '40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ background: 'var(--primary)', padding: '6px', borderRadius: '8px', boxShadow: '0 0 15px var(--primary-glow)' }}>
              <FileText size={18} color="#fff" />
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: '800' }}>Product Specification (PRD) Builder</h2>
          </div>

          {/* Toggle Tab (Preview vs Raw Markdown) */}
          {!loading && spec && (
            <div style={{
              display: 'flex',
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--border-light)',
              padding: '2px',
              borderRadius: '8px'
            }}>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: viewMode === 'preview' ? 'var(--primary)' : 'transparent',
                  color: '#fff',
                  gap: '4px'
                }}
              >
                <Eye size={12} /> Preview
              </button>
              <button
                type="button"
                onClick={() => setViewMode('markdown')}
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: viewMode === 'markdown' ? 'var(--primary)' : 'transparent',
                  color: '#fff',
                  gap: '4px'
                }}
              >
                <Code size={12} /> Raw MD
              </button>
            </div>
          )}
        </div>

        <p style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.45)', fontWeight: '500', marginBottom: '20px', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Sparkles size={13} style={{ color: geminiKeyConfigured ? '#10b981' : '#a855f7' }} />
          {geminiKeyConfigured 
            ? 'Compiled using Gemini AI 1.5 Flash - Fully structured PRD with target personas and Release roadmap' 
            : 'Compiled using Local Whiteboard NLP heuristics - Structured modules, active notes & connection details'
          }
        </p>

        {/* Content Container */}
        <div 
          className="glass"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px',
            background: 'rgba(10, 11, 14, 0.5)',
            border: '1px solid var(--border-light)',
            borderRadius: '12px',
            marginBottom: '20px',
            textAlign: loading ? 'center' : 'left'
          }}
        >
          {loading ? (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: '16px'
            }}>
              {/* Pulsing Spinning Loader */}
              <div style={{
                position: 'relative',
                width: '48px',
                height: '48px'
              }}>
                <div style={{
                  position: 'absolute',
                  width: '100%',
                  height: '100%',
                  border: '3px solid rgba(99, 102, 241, 0.1)',
                  borderTop: '3px solid var(--primary)',
                  borderRadius: '50%',
                  animation: 'spin-flow 1.5s linear infinite'
                }}></div>
                <div style={{
                  position: 'absolute',
                  top: '12px',
                  left: '12px',
                  width: '24px',
                  height: '24px',
                  background: 'var(--primary)',
                  borderRadius: '50%',
                  opacity: 0.6,
                  boxShadow: '0 0 15px var(--primary-glow)',
                  animation: 'pulse-glow 1.5s ease-in-out infinite'
                }}></div>
              </div>

              <div style={{ marginTop: '8px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#fff', marginBottom: '4px' }}>
                  {geminiKeyConfigured ? 'Compiling Product Specification via Gemini...' : 'Synthesizing Functional Specs...'}
                </h4>
                <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)' }}>
                  Mapping user roles, feature details, architecture stack, and MVP milestones
                </p>
              </div>

              <style dangerouslySetInnerHTML={{__html: `
                @keyframes spin-flow {
                  from { transform: rotate(0deg); }
                  to { transform: rotate(360deg); }
                }
                @keyframes pulse-glow {
                  0%, 100% { transform: scale(0.85); opacity: 0.4; }
                  50% { transform: scale(1.15); opacity: 0.8; }
                }
              `}} />
            </div>
          ) : (
            viewMode === 'preview' ? (
              renderMarkdown(spec)
            ) : (
              <pre style={{
                margin: 0,
                fontFamily: "Consolas, Monaco, 'Andale Mono', 'Ubuntu Mono', monospace",
                fontSize: '13px',
                color: 'rgba(255, 255, 255, 0.85)',
                whiteSpace: 'pre-wrap',
                lineHeight: 1.6
              }}>{spec}</pre>
            )
          )}
        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', gap: '12px', flexShrink: 0 }}>
          <button 
            type="button" 
            onClick={onClose} 
            className="btn-secondary" 
            style={{ width: '120px', padding: '12px 0' }}
          >
            Close
          </button>
          
          <button 
            type="button" 
            onClick={handleCopy}
            className="btn-secondary" 
            disabled={loading || !spec}
            style={{ flex: 1, padding: '12px 0', opacity: (loading || !spec) ? 0.5 : 1 }}
          >
            {copied ? (
              <>
                <Check size={16} /> Copied Markdown!
              </>
            ) : (
              <>
                <Copy size={16} /> Copy Spec Code
              </>
            )}
          </button>

          <button 
            type="button" 
            onClick={handleSave}
            className="btn-primary" 
            disabled={loading || !spec || saving}
            style={{ 
              flex: 1.3, 
              padding: '12px 0', 
              opacity: (loading || !spec || saving) ? 0.5 : 1,
              background: 'linear-gradient(135deg, var(--primary) 0%, #4f46e5 100%)',
              boxShadow: '0 4px 20px rgba(99, 102, 241, 0.35)'
            }}
          >
            {saving ? (
              <>
                <div style={{
                  width: '14px',
                  height: '14px',
                  border: '2px solid rgba(255,255,255,0.2)',
                  borderTop: '2px solid #fff',
                  borderRadius: '50%',
                  animation: 'spin-flow 1s linear infinite'
                }}></div> Saving file...
              </>
            ) : saved ? (
              <>
                <Check size={16} /> SPECIFICATION_GENERATED.md Saved!
              </>
            ) : (
              <>
                <Save size={16} /> Save as SPECIFICATION.md
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}

export default SpecModal;
