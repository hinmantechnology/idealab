import React, { useState, useRef, useEffect } from 'react';
import { Send, Users, MessageSquare, Shield, Smile, Sparkles } from 'lucide-react';

function ChatPanel({ messages, participants, socket, currentUser, isMobile = false, isOpen = true, onClose }) {
  const [activeTab, setActiveTab] = useState('feed');
  const [chatInput, setChatInput] = useState('');
  
  // Custom sticky note color selector
  const [selectedColor, setSelectedColor] = useState('#fef08a'); // soft yellow default

  const chatColors = [
    { color: '#fef08a', name: 'Yellow' },
    { color: '#fed7aa', name: 'Orange' },
    { color: '#bfdbfe', name: 'Blue' },
    { color: '#a7f3d0', name: 'Green' },
    { color: '#fbcfe8', name: 'Pink' },
    { color: '#e9d5ff', name: 'Purple' }
  ];

  const messagesEndRef = useRef(null);

  // Auto-scroll chat history to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSubmitChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    // Send chat idea to WebSocket server
    socket.emit('submit_idea', {
      content: chatInput.trim(),
      color: selectedColor
    });

    setChatInput('');
  };

  return (
    <div
      className={`glass${isMobile ? ' mobile-chat-overlay' : ''}`}
      style={isMobile ? {
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: '1px solid var(--border-light)'
      } : {
        width: '380px',
        height: 'calc(100vh - 40px)',
        margin: '20px',
        marginLeft: 0,
        zIndex: 5,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: '1px solid var(--border-light)'
      }}
    >
      {isMobile && <div className="mobile-drag-handle" onClick={onClose} />}
      
      {/* Panel Tab headers */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border-light)', padding: '12px', alignItems: 'center' }}>
        <button
          onClick={() => setActiveTab('feed')}
          style={{
            flex: 1,
            padding: '8px 12px',
            background: activeTab === 'feed' ? 'rgba(255,255,255,0.06)' : 'transparent',
            border: 'none',
            color: activeTab === 'feed' ? '#fff' : 'rgba(255,255,255,0.4)',
            fontSize: '13px',
            fontWeight: '700',
            borderRadius: '8px'
          }}
        >
          <MessageSquare size={14} /> Idea Feed
        </button>
        <button
          onClick={() => setActiveTab('users')}
          style={{
            flex: 1,
            padding: '8px 12px',
            background: activeTab === 'users' ? 'rgba(255,255,255,0.06)' : 'transparent',
            border: 'none',
            color: activeTab === 'users' ? '#fff' : 'rgba(255,255,255,0.4)',
            fontSize: '13px',
            fontWeight: '700',
            borderRadius: '8px'
          }}
        >
          <Users size={14} /> Brainstormers ({participants.length})
        </button>
        {isMobile && onClose && (
          <button
            onClick={onClose}
            style={{ padding: '8px', background: 'transparent', color: 'rgba(255,255,255,0.4)', border: 'none', cursor: 'pointer', marginLeft: '4px' }}
            title="Close"
          >
            ✕
          </button>
        )}
      </div>

      {/* Main Tab Panels */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
        
        {/* Chat / Idea Feed tab */}
        {activeTab === 'feed' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minHeight: '100%' }}>
            {messages.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.2)', textAlign: 'center', padding: '24px' }}>
                <Sparkles size={28} style={{ marginBottom: '12px', color: 'rgba(255,255,255,0.1)' }} />
                <h4 style={{ fontSize: '13px', fontWeight: '700' }}>No Ideas Yet</h4>
                <p style={{ fontSize: '12px', marginTop: '4px' }}>Type an idea in the box below to instantly spawn a sticky note on the canvas!</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.user_id === currentUser.id;

                return (
                  <div
                    key={msg.id}
                    className="animate-fade-in"
                    style={{
                      alignSelf: isMe ? 'flex-end' : 'flex-start',
                      maxWidth: '85%',
                      background: isMe ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                      padding: '10px 14px',
                      borderRadius: '12px',
                      borderTopRightRadius: isMe ? '2px' : '12px',
                      borderTopLeftRadius: isMe ? '12px' : '2px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                      border: isMe ? 'none' : '1px solid var(--border-light)'
                    }}
                  >
                    {!isMe && (
                      <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', marginBottom: '2px' }}>
                        {msg.user_name}
                      </div>
                    )}
                    <p style={{ fontSize: '13px', color: '#fff', wordBreak: 'break-word', fontWeight: '500', lineHeight: 1.4 }}>
                      {msg.message}
                    </p>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Brainstormers / Participants tab */}
        {activeTab === 'users' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {participants.map((p, idx) => (
              <div
                key={idx}
                className="animate-fade-in"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--border-light)',
                  padding: '10px 14px',
                  borderRadius: '10px'
                }}
              >
                {/* User badge display */}
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: p.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: '800',
                  color: '#1e293b'
                }}>
                  {p.userInitials}
                </div>
                
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: '13px', fontWeight: '700', color: '#f8fafc' }}>
                    {p.userName} {p.userId === currentUser.id && <span style={{ opacity: 0.4 }}>(You)</span>}
                  </h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                    {p.role === 'admin' ? (
                      <span style={{ fontSize: '10px', color: '#10b981', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '2px' }}>
                        <Shield size={10} fill="#10b981" /> Board Creator
                      </span>
                    ) : (
                      <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>
                        Participant
                      </span>
                    )}
                  </div>
                </div>
                
                {/* Active pulse */}
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 10px #10b981' }}></div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Input controls footer */}
      {activeTab === 'feed' && (
        <div style={{ borderTop: '1px solid var(--border-light)', padding: '16px', background: 'rgba(10, 11, 14, 0.4)' }}>
          
          {/* Note Card Color Selection Grid */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase', tracking: '0.04em' }}>
              Note Theme Color:
            </span>
            <div style={{ display: 'flex', gap: '6px' }}>
              {chatColors.map((item) => (
                <button
                  key={item.color}
                  type="button"
                  onClick={() => setSelectedColor(item.color)}
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '4px',
                    background: item.color,
                    padding: 0,
                    border: selectedColor === item.color ? '2px solid #fff' : '1px solid rgba(255,255,255,0.1)',
                    cursor: 'pointer',
                    transform: selectedColor === item.color ? 'scale(1.15)' : 'none',
                    boxShadow: selectedColor === item.color ? '0 0 6px ' + item.color : 'none'
                  }}
                  title={item.name}
                />
              ))}
            </div>
          </div>

          {/* Form transmission box */}
          <form onSubmit={handleSubmitChat} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Submit an idea... (e.g. Better tutorials)"
              required
              style={{ flex: 1, padding: '10px 12px', fontSize: '13px' }}
            />
            <button type="submit" className="btn-primary" style={{ padding: '10px 12px' }} title="Submit Card">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

    </div>
  );
}

export default ChatPanel;
