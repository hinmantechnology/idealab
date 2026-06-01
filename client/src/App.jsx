import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Canvas from './components/Canvas';
import ChatPanel from './components/ChatPanel';
import Settings from './components/Settings';
import Toast from './components/Toast';
import SummaryModal from './components/SummaryModal';
import SpecModal from './components/SpecModal';
import { io } from 'socket.io-client';
import { Sparkles, Copy, Plus, Users, Settings as SettingsIcon, LogOut, Trash2, FileText, ClipboardList, MessageSquare as ChatIcon } from 'lucide-react';

function App() {
  const [user, setUser] = useState(null);
  const [boardId, setBoardId] = useState('');
  const [boardTitle, setBoardTitle] = useState('');
  
  // Real-time synchronization state
  const [socket, setSocket] = useState(null);
  const [notes, setNotes] = useState([]);
  const [connections, setConnections] = useState([]);
  const [messages, setMessages] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [participants, setParticipants] = useState([]);
  
  // Modal & Toast toggles
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [isSpecOpen, setIsSpecOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [geminiKeyConfigured, setGeminiKeyConfigured] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setIsChatOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Extract boardId from URL path on load (/board/xyz)
  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith('/board/')) {
      const id = path.split('/board/')[1];
      if (id) {
        setBoardId(id);
      }
    }

    // Check for cached user session
    const cachedUser = localStorage.getItem('idealab_user');
    if (cachedUser) {
      setUser(JSON.parse(cachedUser));
    }
  }, []);

  // Initialize socket connections once user and boardId are resolved
  useEffect(() => {
    if (!user || !boardId) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    // Establish WebSocket connection
    const serverUrl = window.location.origin.includes('localhost') ? 'http://localhost:5001' : window.location.origin;
    const newSocket = io(serverUrl);
    setSocket(newSocket);

    // Join room
    newSocket.emit('join_board', { boardId, user });

    // Sync complete board state on join
    newSocket.on('board_state', ({ notes, connections, messages, clusters, participants }) => {
      setNotes(notes);
      setConnections(connections);
      setMessages(messages);
      setClusters(clusters);
      setParticipants(participants);
    });

    // Real-time events
    newSocket.on('participants_updated', (userList) => {
      setParticipants(userList);
    });

    newSocket.on('note_added', (newNote) => {
      setNotes(prev => [...prev.filter(n => n.id !== newNote.id), newNote]);
    });

    newSocket.on('note_moved', ({ id, x, y }) => {
      setNotes(prev => prev.map(n => n.id === id ? { ...n, x, y } : n));
    });

    newSocket.on('note_updated', ({ id, content }) => {
      setNotes(prev => prev.map(n => n.id === id ? { ...n, content } : n));
    });

    newSocket.on('note_deleted', (id) => {
      setNotes(prev => prev.filter(n => n.id !== id));
      setConnections(prev => prev.filter(c => c.from_note_id !== id && c.to_note_id !== id));
    });

    newSocket.on('connection_created', (newConn) => {
      setConnections(prev => [...prev.filter(c => c.id !== newConn.id), newConn]);
    });

    newSocket.on('connection_deleted', (id) => {
      setConnections(prev => prev.filter(c => c.id !== id));
    });

    newSocket.on('chat_received', (msg) => {
      setMessages(prev => [...prev.filter(m => m.id !== msg.id), msg]);
    });

    newSocket.on('board_sync', ({ notes: syncedNotes, clusters: syncedClusters }) => {
      setNotes(syncedNotes);
      setClusters(syncedClusters);
    });

    newSocket.on('board_cleared', () => {
      setNotes([]);
      setConnections([]);
      setClusters([]);
      showToast('Board canvas cleared by admin', 'info');
    });

    // Fetch board information
    fetch(`/api/boards/${boardId}`)
      .then(res => res.json())
      .then(data => {
        if (data && data.title) {
          setBoardTitle(data.title);
          setGeminiKeyConfigured(!!data.gemini_key);
        }
      })
      .catch(err => console.error('Error fetching board title:', err));

    return () => {
      newSocket.disconnect();
    };
  }, [user, boardId]);

  // Toast builder
  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Log in user
  const handleLogin = (userData) => {
    localStorage.setItem('idealab_user', JSON.stringify(userData));
    setUser(userData);
    showToast(`Welcome back, ${userData.name}!`);
  };

  // Sign out user
  const handleLogout = () => {
    localStorage.removeItem('idealab_user');
    setUser(null);
    if (socket) socket.disconnect();
  };

  // Create a new board (Admin only)
  const handleCreateBoard = async (e) => {
    e.preventDefault();
    if (!boardTitle.trim()) return;

    const newId = `board-${Date.now()}`;
    try {
      const res = await fetch('/api/boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newId,
          title: boardTitle,
          creatorId: user.id
        })
      });
      const data = await res.json();
      
      // Update browser URL and state
      window.history.pushState({}, '', `/board/${newId}`);
      setBoardId(newId);
      showToast('Whiteboard session created!');
    } catch (err) {
      showToast('Failed to create board. Please try again.', 'error');
    }
  };

  // Copy Board Invite URL to Clipboard
  const handleCopyInvite = () => {
    const inviteUrl = window.location.href;
    navigator.clipboard.writeText(inviteUrl);
    showToast('Invite link copied to clipboard!');
  };

  // Settings modification
  const handleSaveSettings = (geminiKey) => {
    if (socket) {
      socket.emit('save_settings', { geminiKey });
      socket.once('settings_saved', ({ success, error }) => {
        if (success) {
          showToast('API configurations saved successfully!');
          setGeminiKeyConfigured(!!geminiKey);
          setIsSettingsOpen(false);
        } else {
          showToast(error || 'Failed to save configuration', 'error');
        }
      });
    }
  };

  // Leave active board to return to lobby dashboard
  const handleExitBoard = () => {
    window.history.pushState({}, '', '/');
    setBoardId('');
    setBoardTitle('');
    setNotes([]);
    setConnections([]);
    setMessages([]);
    setClusters([]);
    setParticipants([]);
  };

  // Clear entire board canvas (Admin only)
  const handleClearBoard = () => {
    if (socket && window.confirm('Are you sure you want to clear this entire board? All notes and links will be permanently deleted.')) {
      socket.emit('clear_board');
    }
  };

  // Render Login overlay
  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  // Render Central Dashboard if no board is selected
  if (!boardId) {
    return (
      <div className="mesh-bg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="glass-dark animate-scale-in" style={{ width: 'min(480px, calc(100vw - 32px))', padding: 'clamp(24px, 5vw, 40px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <div style={{ background: 'var(--primary)', padding: '10px', borderRadius: '12px', boxShadow: 'var(--shadow-glow)' }}>
              <Sparkles size={28} color="#fff" />
            </div>
            <div>
              <h1 style={{ fontSize: '24px', fontWeight: '800', tracking: '-0.02em', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>IdeaLab</h1>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)', fontWeight: '500' }}>Collaborative Whiteboard Dashboard</p>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-light)', padding: '16px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: user.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', color: '#1e293b' }}>
              {user.initials}
            </div>
            <div style={{ flex: 1 }}>
              <h4 style={{ fontSize: '14px', fontWeight: '700' }}>{user.name}</h4>
              <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)' }}>Role: <span style={{ textTransform: 'capitalize', fontWeight: '600' }}>{user.role}</span></p>
            </div>
            <button onClick={handleLogout} className="btn-secondary" style={{ padding: '8px 12px', fontSize: '12px' }} title="Log Out">
              <LogOut size={16} />
            </button>
          </div>

          {user.role === 'admin' ? (
            <form onSubmit={handleCreateBoard} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '700', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px' }}>Create Brainstorm Session</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', fontWeight: '600' }}>Session Title</label>
                <input 
                  type="text" 
                  value={boardTitle} 
                  onChange={(e) => setBoardTitle(e.target.value)} 
                  placeholder="e.g. Q3 Roadmap Review" 
                  required 
                />
              </div>
              <button type="submit" className="btn-primary" style={{ padding: '12px' }}>
                <Plus size={18} /> Initialize Board
              </button>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'center' }}>
              <div style={{ padding: '24px', background: 'rgba(255,255,255,0.02)', border: '1px dashed var(--border-light)', borderRadius: '12px' }}>
                <Users size={32} style={{ color: 'rgba(255,255,255,0.2)', marginBottom: '12px' }} />
                <h4 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '4px' }}>Waiting for Invite</h4>
                <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)' }}>
                  As a Participant, please click the unique invite link shared by your Session Admin to access a live whiteboard.
                </p>
              </div>
            </div>
          )}
        </div>
        <Toast toasts={toasts} />
      </div>
    );
  }

  // Render Whiteboard Canvas layout
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', overflow: 'hidden', position: 'relative' }}>
      
      {/* Canvas workspace */}
      <Canvas 
        notes={notes} 
        connections={connections} 
        clusters={clusters}
        socket={socket} 
        currentUser={user}
      />

      {/* Floating Header */}
      <header className="glass animate-fade-in" style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        right: isMobile ? '20px' : '420px',
        height: isMobile ? '56px' : '64px',
        zIndex: 10,
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        justifyContent: 'space-between',
        gap: '8px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button onClick={handleExitBoard} className="btn-secondary" style={{ padding: '8px 12px', fontSize: '12px' }}>
            Lobby
          </button>
          <div style={{ height: '20px', width: '1px', background: 'var(--border-light)' }}></div>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: '800' }}>{boardTitle || 'Brainstorm Board'}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
              <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>
                {participants.length} Active Brainstormers
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '6px' : '12px', flexShrink: 0 }}>
          {!isMobile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'rgba(255, 255, 255, 0.04)', padding: '6px 12px', borderRadius: '20px', border: '1px solid var(--border-light)' }}>
              <span style={{ fontSize: '11px', color: geminiKeyConfigured ? '#10b981' : 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase', tracking: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Sparkles size={12} fill={geminiKeyConfigured ? '#10b981' : 'none'} />
                {geminiKeyConfigured ? 'Gemini AI Active' : 'Local Clustering Mode'}
              </span>
            </div>
          )}

          {!isMobile && (
            <button onClick={() => setIsSummaryOpen(true)} className="btn-secondary" style={{ padding: '8px 14px', fontSize: '13px', border: '1px solid rgba(99, 102, 241, 0.25)', color: 'rgba(255,255,255,0.9)' }} title="Generate Board Summary">
              <ClipboardList size={15} style={{ color: 'var(--primary)' }} /> Summary
            </button>
          )}

          {!isMobile && (
            <button onClick={() => setIsSpecOpen(true)} className="btn-primary" style={{ padding: '8px 14px', fontSize: '13px', background: 'linear-gradient(135deg, var(--primary) 0%, #4f46e5 100%)', boxShadow: '0 4px 10px rgba(99, 102, 241, 0.2)' }} title="Create Product Specification">
              <FileText size={15} /> Create Spec
            </button>
          )}

          {isMobile && (
            <>
              <button onClick={() => setIsSummaryOpen(true)} className="btn-secondary" style={{ padding: '8px', borderRadius: '8px' }} title="Summary">
                <ClipboardList size={16} />
              </button>
              <button onClick={() => setIsSpecOpen(true)} className="btn-primary" style={{ padding: '8px', borderRadius: '8px' }} title="Create Spec">
                <FileText size={16} />
              </button>
            </>
          )}

          {!isMobile && (
            <button onClick={handleCopyInvite} className="btn-secondary" style={{ padding: '8px 16px', fontSize: '13px' }}>
              <Copy size={16} /> Copy Invite
            </button>
          )}

          <button onClick={() => setIsSettingsOpen(true)} className="btn-secondary" style={{ padding: '8px', borderRadius: '8px' }} title="Board Settings">
            <SettingsIcon size={18} />
          </button>

          {user.role === 'admin' && !isMobile && (
            <button onClick={handleClearBoard} className="btn-secondary" style={{ padding: '8px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#ef4444' }} title="Clear Canvas">
              <Trash2 size={18} />
            </button>
          )}

          {isMobile && (
            <button
              onClick={() => setIsChatOpen(true)}
              className="btn-secondary"
              style={{ padding: '8px', borderRadius: '8px' }}
              title="Open Chat"
            >
              <ChatIcon size={18} />
            </button>
          )}
        </div>
      </header>

      {/* Docked Chat interface */}
      {!isMobile && (
        <ChatPanel
          messages={messages}
          participants={participants}
          socket={socket}
          currentUser={user}
          isMobile={false}
        />
      )}

      {/* Mobile Chat Drawer */}
      {isMobile && isChatOpen && (
        <>
          <div className="mobile-chat-backdrop" onClick={() => setIsChatOpen(false)} />
          <ChatPanel
            messages={messages}
            participants={participants}
            socket={socket}
            currentUser={user}
            isMobile={true}
            isOpen={isChatOpen}
            onClose={() => setIsChatOpen(false)}
          />
        </>
      )}

      {/* Configurations Modal */}
      {isSettingsOpen && (
        <Settings 
          onClose={() => setIsSettingsOpen(false)} 
          onSave={handleSaveSettings}
          isConfigured={geminiKeyConfigured}
        />
      )}

      {/* Summary Modal */}
      {isSummaryOpen && (
        <SummaryModal
          boardId={boardId}
          geminiKeyConfigured={geminiKeyConfigured}
          onClose={() => setIsSummaryOpen(false)}
          showToast={showToast}
        />
      )}

      {/* Product Spec Modal */}
      {isSpecOpen && (
        <SpecModal
          boardId={boardId}
          geminiKeyConfigured={geminiKeyConfigured}
          onClose={() => setIsSpecOpen(false)}
          showToast={showToast}
        />
      )}

      {/* Floating System Notifications */}
      <Toast toasts={toasts} />
    </div>
  );
}

export default App;
