const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Helper to run query as a promise
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

// Helper to get single row
function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

// Helper to get all rows
function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

// Initialize tables
async function initDatabase() {
  await run(`
    CREATE TABLE IF NOT EXISTS boards (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      creator_id TEXT NOT NULL,
      gemini_key TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      content TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      color TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_initials TEXT NOT NULL,
      tilt REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      from_note_id TEXT NOT NULL,
      to_note_id TEXT NOT NULL,
      color TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
      FOREIGN KEY (from_note_id) REFERENCES notes(id) ON DELETE CASCADE,
      FOREIGN KEY (to_note_id) REFERENCES notes(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS clusters (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      theme_title TEXT NOT NULL,
      note_ids TEXT NOT NULL, -- JSON array of note IDs
      center_x REAL NOT NULL,
      center_y REAL NOT NULL,
      radius REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    )
  `);
}

// Board operations
const boards = {
  async create(id, title, creatorId) {
    await run(
      'INSERT INTO boards (id, title, creator_id) VALUES (?, ?, ?)',
      [id, title, creatorId]
    );
    return this.get(id);
  },
  async get(id) {
    return get('SELECT * FROM boards WHERE id = ?', [id]);
  },
  async updateKey(id, geminiKey) {
    await run('UPDATE boards SET gemini_key = ? WHERE id = ?', [geminiKey, id]);
  }
};

// Note operations
const notes = {
  async create({ id, boardId, content, x, y, color, authorId, authorName, authorInitials, tilt }) {
    await run(
      `INSERT INTO notes (id, board_id, content, x, y, color, author_id, author_name, author_initials, tilt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, boardId, content, x, y, color, authorId, authorName, authorInitials, tilt || 0]
    );
    return this.get(id);
  },
  async get(id) {
    return get('SELECT * FROM notes WHERE id = ?', [id]);
  },
  async getByBoard(boardId) {
    return all('SELECT * FROM notes WHERE board_id = ?', [boardId]);
  },
  async updatePosition(id, x, y) {
    await run('UPDATE notes SET x = ?, y = ? WHERE id = ?', [x, y, id]);
  },
  async updateContent(id, content) {
    await run('UPDATE notes SET content = ? WHERE id = ?', [content, id]);
  },
  async delete(id) {
    await run('DELETE FROM notes WHERE id = ?', [id]);
  },
  async clearBoard(boardId) {
    await run('DELETE FROM notes WHERE board_id = ?', [boardId]);
  }
};

// Connection operations
const connections = {
  async create({ id, boardId, fromNoteId, toNoteId, color }) {
    await run(
      'INSERT INTO connections (id, board_id, from_note_id, to_note_id, color) VALUES (?, ?, ?, ?, ?)',
      [id, boardId, fromNoteId, toNoteId, color]
    );
    return get('SELECT * FROM connections WHERE id = ?', [id]);
  },
  async getByBoard(boardId) {
    return all('SELECT * FROM connections WHERE board_id = ?', [boardId]);
  },
  async delete(id) {
    await run('DELETE FROM connections WHERE id = ?', [id]);
  },
  async deleteByNote(noteId) {
    await run('DELETE FROM connections WHERE from_note_id = ? OR to_note_id = ?', [noteId, noteId]);
  }
};

// Chat operations
const chat = {
  async create({ id, boardId, userId, userName, message }) {
    await run(
      'INSERT INTO chat_messages (id, board_id, user_id, user_name, message) VALUES (?, ?, ?, ?, ?)',
      [id, boardId, userId, userName, message]
    );
    return get('SELECT * FROM chat_messages WHERE id = ?', [id]);
  },
  async getByBoard(boardId, limit = 50) {
    return all(
      'SELECT * FROM chat_messages WHERE board_id = ? ORDER BY created_at ASC LIMIT ?',
      [boardId, limit]
    );
  }
};

// Cluster operations
const clusters = {
  async saveAll(boardId, clusterList) {
    // Transactional replacement of clusters for a board
    await run('DELETE FROM clusters WHERE board_id = ?', [boardId]);
    for (const c of clusterList) {
      await run(
        `INSERT INTO clusters (id, board_id, theme_title, note_ids, center_x, center_y, radius)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [c.id, boardId, c.themeTitle, JSON.stringify(c.noteIds), c.centerX, c.centerY, c.radius]
      );
    }
  },
  async getByBoard(boardId) {
    const rows = await all('SELECT * FROM clusters WHERE board_id = ?', [boardId]);
    return rows.map(r => ({
      ...r,
      noteIds: JSON.parse(r.note_ids || r.note_ids === '[]' ? r.note_ids : '[]')
    }));
  }
};

module.exports = {
  initDatabase,
  boards,
  notes,
  connections,
  chat,
  clusters
};
