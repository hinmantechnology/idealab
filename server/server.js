const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const db = require('./db');
const ai = require('./ai');

const app = express();
app.use(cors());
app.use(express.json());

// Serve static React client files in production
app.use(express.static(path.join(__dirname, '../client/dist')));

// API Routes
app.post('/api/boards', async (req, res) => {
  const { id, title, creatorId } = req.body;
  try {
    let board = await db.boards.get(id);
    if (!board) {
      board = await db.boards.create(id, title, creatorId);
    }
    res.json(board);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/boards/:id', async (req, res) => {
  try {
    const board = await db.boards.get(req.params.id);
    if (!board) return res.status(404).json({ error: 'Board not found' });
    res.json(board);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API Routes for Phase 2: Session Summaries & Specs
app.post('/api/boards/:id/summary', async (req, res) => {
  try {
    const boardId = req.params.id;
    const board = await db.boards.get(boardId);
    if (!board) return res.status(404).json({ error: 'Board not found' });
    
    const notes = await db.notes.getByBoard(boardId);
    const clusters = await db.clusters.getByBoard(boardId);
    
    const summaryText = await ai.generateBoardSummary(notes, clusters, board.gemini_key);
    res.json({ summary: summaryText });
  } catch (err) {
    console.error('Error generating summary:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/boards/:id/specification', async (req, res) => {
  try {
    const boardId = req.params.id;
    const board = await db.boards.get(boardId);
    if (!board) return res.status(404).json({ error: 'Board not found' });
    
    const notes = await db.notes.getByBoard(boardId);
    const clusters = await db.clusters.getByBoard(boardId);
    const connections = await db.connections.getByBoard(boardId);
    
    const specText = await ai.generateProductSpecification(notes, clusters, connections, board.gemini_key);
    res.json({ specification: specText });
  } catch (err) {
    console.error('Error generating specification:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/boards/:id/save-specification', async (req, res) => {
  try {
    const { specification } = req.body;
    if (!specification) {
      return res.status(400).json({ error: 'Specification content is required' });
    }
    
    const fs = require('fs');
    const targetPath = '/Users/hineshmandalia/Development/idealab/SPECIFICATION_GENERATED.md';
    
    fs.writeFileSync(targetPath, specification, 'utf8');
    res.json({ success: true, path: targetPath });
  } catch (err) {
    console.error('Error saving specification:', err);
    res.status(500).json({ error: err.message });
  }
});

// Fallback to React App
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Active user tracking per board
// boardId -> { socketId: { userId, userName, userInitials, color } }
const activeUsers = {};

// Helper to trigger AI pipeline and broadcast results
async function runAIPipeline(boardId) {
  try {
    const board = await db.boards.get(boardId);
    if (!board) return;

    const allNotes = await db.notes.getByBoard(boardId);
    if (allNotes.length < 2) {
      // Clear clusters if notes drop below 2
      await db.clusters.saveAll(boardId, []);
      io.to(boardId).emit('clusters_updated', []);
      return;
    }

    const { clusters, positionUpdates } = await ai.runClusteringPipeline(allNotes, board.gemini_key);

    // Persist visual clusters in database
    await db.clusters.saveAll(boardId, clusters);

    // Apply smooth coordinate shifts in database
    for (const update of positionUpdates) {
      await db.notes.updatePosition(update.id, update.x, update.y);
    }

    // Load final updated states of notes
    const updatedNotes = await db.notes.getByBoard(boardId);

    // Broadcast shifts and new clusters to all active board subscribers
    io.to(boardId).emit('board_sync', {
      notes: updatedNotes,
      clusters: clusters
    });
  } catch (err) {
    console.error('AI pipeline execution error:', err);
  }
}

// WebSocket connection handler
io.on('connection', (socket) => {
  let currentBoardId = null;
  let currentUser = null;

  socket.on('join_board', async ({ boardId, user }) => {
    currentBoardId = boardId;
    currentUser = user;

    socket.join(boardId);

    // Initialize user structure
    if (!activeUsers[boardId]) {
      activeUsers[boardId] = {};
    }
    
    // Assign a beautiful default profile color if not present
    const colors = ['#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6', '#10b981', '#ef4444'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    
    activeUsers[boardId][socket.id] = {
      userId: user.id,
      userName: user.name,
      userInitials: user.initials,
      role: user.role,
      color: user.color || randomColor
    };

    // Load complete existing board history to send to new client
    try {
      const notes = await db.notes.getByBoard(boardId);
      const connections = await db.connections.getByBoard(boardId);
      const messages = await db.chat.getByBoard(boardId);
      const clusters = await db.clusters.getByBoard(boardId);

      socket.emit('board_state', {
        notes,
        connections,
        messages,
        clusters,
        participants: Object.values(activeUsers[boardId])
      });

      // Notify others in room
      io.to(boardId).emit('participants_updated', Object.values(activeUsers[boardId]));
    } catch (err) {
      console.error('Error fetching board state:', err);
    }
  });

  // Handle new idea submission via Chat panel
  socket.on('submit_idea', async ({ content, color }) => {
    if (!currentBoardId || !currentUser) return;

    try {
      const noteId = `note-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      // Random coordinates near center to avoid piles
      const x = 300 + Math.floor(Math.random() * 300);
      const y = 200 + Math.floor(Math.random() * 200);
      
      // Natural visual tilt (paper card aesthetic)
      const tilt = -3 + Math.random() * 6; 

      const socketUser = activeUsers[currentBoardId][socket.id] || currentUser;

      // 1. Create note
      const newNote = await db.notes.create({
        id: noteId,
        boardId: currentBoardId,
        content,
        x,
        y,
        color: color || '#fef08a', // default soft sticky note yellow
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorInitials: currentUser.initials,
        tilt
      });

      // 2. Create corresponding chat timeline record
      const messageId = `msg-${Date.now()}`;
      const chatMessage = await db.chat.create({
        id: messageId,
        boardId: currentBoardId,
        userId: currentUser.id,
        userName: currentUser.name,
        message: content
      });

      // Broadcast note and message instantly for ultra-low latency UX
      io.to(currentBoardId).emit('note_added', newNote);
      io.to(currentBoardId).emit('chat_received', chatMessage);

      // Run AI pipeline in the background
      runAIPipeline(currentBoardId);
    } catch (err) {
      console.error('Error submitting idea note:', err);
    }
  });

  // Handle active note dragging movement coordinate sync
  socket.on('move_note', async ({ id, x, y }) => {
    if (!currentBoardId) return;
    try {
      await db.notes.updatePosition(id, x, y);
      
      // Broadcast movements to everyone except drag initiator to prevent loops
      socket.to(currentBoardId).emit('note_moved', { id, x, y });
    } catch (err) {
      console.error('Error moving note:', err);
    }
  });

  // Triggered when dragging completes to recalculate clusters
  socket.on('finish_move_note', () => {
    if (!currentBoardId) return;
    runAIPipeline(currentBoardId);
  });

  // Create an editable theme title manually (Admin feature)
  socket.on('create_admin_theme', async ({ content, x, y, color }) => {
    if (!currentBoardId || !currentUser) return;
    if (currentUser.role !== 'admin') return;

    try {
      const noteId = `note-admin-${Date.now()}`;
      const newNote = await db.notes.create({
        id: noteId,
        boardId: currentBoardId,
        content,
        x,
        y,
        color: color || '#a7f3d0', // mint green default for admin headers
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorInitials: currentUser.initials,
        tilt: 0 // Admin theme headers remain flat/aligned
      });

      io.to(currentBoardId).emit('note_added', newNote);
    } catch (err) {
      console.error('Error creating admin theme:', err);
    }
  });

  // Update existing sticky note content
  socket.on('update_note', async ({ id, content }) => {
    if (!currentBoardId) return;
    try {
      await db.notes.updateContent(id, content);
      io.to(currentBoardId).emit('note_updated', { id, content });
      
      runAIPipeline(currentBoardId);
    } catch (err) {
      console.error('Error updating note:', err);
    }
  });

  // Delete sticky note
  socket.on('delete_note', async (id) => {
    if (!currentBoardId) return;
    try {
      await db.notes.delete(id);
      await db.connections.deleteByNote(id);
      
      io.to(currentBoardId).emit('note_deleted', id);
      
      runAIPipeline(currentBoardId);
    } catch (err) {
      console.error('Error deleting note:', err);
    }
  });

  // Connection/Link Line drawn between notes
  socket.on('create_connection', async ({ fromNoteId, toNoteId, color }) => {
    if (!currentBoardId) return;
    try {
      const id = `conn-${Date.now()}`;
      const newConn = await db.connections.create({
        id,
        boardId: currentBoardId,
        fromNoteId,
        toNoteId,
        color: color || '#94a3b8' // neutral slate blue link line
      });

      io.to(currentBoardId).emit('connection_created', newConn);
    } catch (err) {
      console.error('Error creating link connection:', err);
    }
  });

  // Delete connection link line
  socket.on('delete_connection', async (id) => {
    if (!currentBoardId) return;
    try {
      await db.connections.delete(id);
      io.to(currentBoardId).emit('connection_deleted', id);
    } catch (err) {
      console.error('Error deleting connection:', err);
    }
  });

  // Clear whiteboard canvas completely (Admin only)
  socket.on('clear_board', async () => {
    if (!currentBoardId || !currentUser) return;
    if (currentUser.role !== 'admin') return;

    try {
      await db.notes.clearBoard(currentBoardId);
      await db.clusters.saveAll(currentBoardId, []);
      
      io.to(currentBoardId).emit('board_cleared');
    } catch (err) {
      console.error('Error clearing board:', err);
    }
  });

  // Save board settings (e.g. Gemini key)
  socket.on('save_settings', async ({ geminiKey }) => {
    if (!currentBoardId) return;
    try {
      await db.boards.updateKey(currentBoardId, geminiKey);
      
      // Broadcast settings saved confirmation
      socket.emit('settings_saved', { success: true });
      
      // Rerun clustering immediately with the new API key!
      runAIPipeline(currentBoardId);
    } catch (err) {
      console.error('Error saving board settings:', err);
      socket.emit('settings_saved', { success: false, error: err.message });
    }
  });

  // Disconnection handler
  socket.on('disconnect', () => {
    if (currentBoardId && activeUsers[currentBoardId]) {
      delete activeUsers[currentBoardId][socket.id];
      io.to(currentBoardId).emit('participants_updated', Object.values(activeUsers[currentBoardId]));
    }
  });
});

// Start listening
const PORT = process.env.PORT || 5001;
db.initDatabase().then(() => {
  server.listen(PORT, () => {
    console.log(`IdeaLab collaborative server running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Database initialization failed:', err);
});
