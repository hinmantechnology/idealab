import React, { useState, useRef, useEffect } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Link2, Trash2, ArrowUpRight, MessageSquare, Edit2, Check } from 'lucide-react';

function Canvas({ notes, connections, clusters, socket, currentUser }) {
  // Panning & Zooming
  const [pan, setPan] = useState({ x: 100, y: 100 });
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Note Dragging State
  const [draggedNoteId, setDraggedNoteId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Link/Arrow Connection Mode State
  const [isLinkMode, setIsLinkMode] = useState(false);
  const [linkStartNoteId, setLinkStartNoteId] = useState(null);

  // In-place Editing State
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editContent, setEditContent] = useState('');

  const canvasRef = useRef(null);

  // Constants
  const MIN_ZOOM = 0.2;
  const MAX_ZOOM = 2;
  const NOTE_WIDTH = 200;
  const NOTE_HEIGHT = 160;

  // Wheel listener to Zoom into mouse position
  const handleWheel = (e) => {
    e.preventDefault();
    if (!canvasRef.current) return;

    const zoomFactor = 1.1;
    let newZoom = zoom;

    if (e.deltaY < 0) {
      newZoom = Math.min(zoom * zoomFactor, MAX_ZOOM);
    } else {
      newZoom = Math.max(zoom / zoomFactor, MIN_ZOOM);
    }

    if (newZoom === zoom) return;

    // Zoom relative to cursor point
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const canvasX = (mouseX - pan.x) / zoom;
    const canvasY = (mouseY - pan.y) / zoom;

    setZoom(newZoom);
    setPan({
      x: mouseX - canvasX * newZoom,
      y: mouseY - canvasY * newZoom
    });
  };

  // Attach wheel event directly as passive:false to prevent page scrolling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => {
      if (canvas) {
        canvas.removeEventListener('wheel', handleWheel);
      }
    };
  }, [pan, zoom]);

  // Touch event handlers for mobile panning and note dragging
  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    if (e.target.closest('.sticky-note') || e.target.closest('.canvas-control-bar') || e.target.closest('button')) {
      return;
    }
    setIsPanning(true);
    setPanStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
  };

  const handleTouchMove = (e) => {
    if (e.touches.length !== 1) return;
    e.preventDefault();
    const touch = e.touches[0];
    if (isPanning) {
      setPan({
        x: touch.clientX - panStart.x,
        y: touch.clientY - panStart.y,
      });
      return;
    }
    if (draggedNoteId && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const rawX = touch.clientX - rect.left;
      const rawY = touch.clientY - rect.top;
      const newCanvasX = (rawX - pan.x) / zoom - dragOffset.x;
      const newCanvasY = (rawY - pan.y) / zoom - dragOffset.y;
      socket.emit('move_note', {
        id: draggedNoteId,
        x: Math.round(newCanvasX),
        y: Math.round(newCanvasY),
      });
    }
  };

  const handleTouchEnd = () => {
    if (isPanning) setIsPanning(false);
    if (draggedNoteId) {
      setDraggedNoteId(null);
      socket.emit('finish_move_note');
    }
  };

  // Attach touch events — touchmove as passive:false to allow preventDefault
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
    };
  }, [pan, zoom, isPanning, draggedNoteId, dragOffset, panStart]);

  // Touch handler for individual notes
  const handleNoteTouchStart = (e, note) => {
    e.stopPropagation();
    if (isLinkMode) {
      handleLinkNoteClick(note.id);
      return;
    }
    if (editingNoteId === note.id) return;
    if (e.touches.length !== 1) return;

    const touch = e.touches[0];
    const rect = canvasRef.current.getBoundingClientRect();
    const cursorCanvasX = (touch.clientX - rect.left - pan.x) / zoom;
    const cursorCanvasY = (touch.clientY - rect.top - pan.y) / zoom;

    setDraggedNoteId(note.id);
    setDragOffset({
      x: cursorCanvasX - note.x,
      y: cursorCanvasY - note.y,
    });
  };

  // Handle Drag / Pan Mouse Actions
  const handleMouseDown = (e) => {
    // If clicking directly on a note or action button, do not pan
    if (e.target.closest('.sticky-note') || e.target.closest('.canvas-control-bar') || e.target.closest('button')) {
      return;
    }

    setIsPanning(true);
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
      return;
    }

    if (draggedNoteId) {
      // Delta needs to be divided by zoom factor so drag speeds align
      const rect = canvasRef.current.getBoundingClientRect();
      const rawX = e.clientX - rect.left;
      const rawY = e.clientY - rect.top;

      const newCanvasX = (rawX - pan.x) / zoom - dragOffset.x;
      const newCanvasY = (rawY - pan.y) / zoom - dragOffset.y;

      // Sync position updates immediately with server
      socket.emit('move_note', {
        id: draggedNoteId,
        x: Math.round(newCanvasX),
        y: Math.round(newCanvasY)
      });
      
      // Update local state for immediate screen feedback
      setNotes((prev) =>
        prev.map((n) =>
          n.id === draggedNoteId
            ? { ...n, x: Math.round(newCanvasX), y: Math.round(newCanvasY) }
            : n
        )
      );
    }
  };

  const handleMouseUp = () => {
    if (isPanning) {
      setIsPanning(false);
    }

    if (draggedNoteId) {
      setDraggedNoteId(null);
      // Trigger cluster rebuild when note drag stops
      socket.emit('finish_move_note');
    }
  };

  // Sticky Note mouse event handlers
  const handleNoteMouseDown = (e, note) => {
    e.stopPropagation();
    if (isLinkMode) {
      handleLinkNoteClick(note.id);
      return;
    }

    if (editingNoteId === note.id) return; // Ignore drag if editing in-place

    const rect = canvasRef.current.getBoundingClientRect();
    const cursorCanvasX = (e.clientX - rect.left - pan.x) / zoom;
    const cursorCanvasY = (e.clientY - rect.top - pan.y) / zoom;

    setDraggedNoteId(note.id);
    setDragOffset({
      x: cursorCanvasX - note.x,
      y: cursorCanvasY - note.y
    });
  };

  // Link Arrow drawing logic
  const handleLinkNoteClick = (noteId) => {
    if (!linkStartNoteId) {
      setLinkStartNoteId(noteId);
    } else {
      if (linkStartNoteId !== noteId) {
        // Draw connection
        socket.emit('create_connection', {
          fromNoteId: linkStartNoteId,
          toNoteId: noteId,
          color: '#6366f1' // default line color
        });
      }
      // Reset modes
      setLinkStartNoteId(null);
      setIsLinkMode(false);
    }
  };

  // Double click sticky note to edit
  const handleNoteDoubleClick = (e, note) => {
    e.stopPropagation();
    // Allow editing only if creator or admin
    if (note.author_id === currentUser.id || currentUser.role === 'admin') {
      setEditingNoteId(note.id);
      setEditContent(note.content);
    }
  };

  const saveNoteEdit = () => {
    if (editingNoteId) {
      socket.emit('update_note', { id: editingNoteId, content: editContent });
      setEditingNoteId(null);
    }
  };

  const deleteNote = (noteId) => {
    if (window.confirm('Delete this sticky note?')) {
      socket.emit('delete_note', noteId);
    }
  };

  const deleteConnection = (connId) => {
    if (window.confirm('Remove this connecting arrow?')) {
      socket.emit('delete_connection', connId);
    }
  };

  // Center canvas coordinates relative to available note coordinates
  const handleFitScreen = () => {
    if (notes.length === 0) {
      setPan({ x: 100, y: 100 });
      setZoom(1);
      return;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    notes.forEach((n) => {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x > maxX) maxX = n.x;
      if (n.y > maxY) maxY = n.y;
    });

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    
    setZoom(0.85);
    setPan({
      x: rect.width / 2 - (centerX + NOTE_WIDTH / 2) * 0.85,
      y: rect.height / 2 - (centerY + NOTE_HEIGHT / 2) * 0.85
    });
  };

  // Build beautiful bezier curves to draw link lines
  const getConnectionCoords = (conn) => {
    const fromNote = notes.find((n) => n.id === conn.from_note_id);
    const toNote = notes.find((n) => n.id === conn.to_note_id);

    if (!fromNote || !toNote) return null;

    // Centers of each note
    const x1 = fromNote.x + NOTE_WIDTH / 2;
    const y1 = fromNote.y + NOTE_HEIGHT / 2;
    const x2 = toNote.x + NOTE_WIDTH / 2;
    const y2 = toNote.y + NOTE_HEIGHT / 2;

    // Draw cubic bezier curves
    const dx = x2 - x1;
    const dy = y2 - y1;
    const ctrlX1 = x1 + dx * 0.5;
    const ctrlY1 = y1;
    const ctrlX2 = x2 - dx * 0.5;
    const ctrlY2 = y2;

    return {
      path: `M ${x1} ${y1} C ${ctrlX1} ${ctrlY1}, ${ctrlX2} ${ctrlY2}, ${x2} ${y2}`,
      id: conn.id,
      color: conn.color
    };
  };

  return (
    <div
      ref={canvasRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className="grid-bg"
      style={{
        flex: 1,
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        cursor: isPanning ? 'grabbing' : 'default',
        background: '#0c0d12',
        touchAction: 'none'
      }}
    >
      {/* Transformation Container */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          pointerEvents: 'none' // allow drag events on background
        }}
      >
        {/* Render Translucent Clustering Circles */}
        {clusters && clusters.map((cluster) => (
          <div
            key={cluster.id}
            className="cluster-boundary animate-scale-in"
            style={{
              left: `${cluster.centerX}px`,
              top: `${cluster.centerY}px`,
              width: `${cluster.radius * 2}px`,
              height: `${cluster.radius * 2}px`
            }}
          >
            <div className="cluster-label">
              Theme: {cluster.themeTitle}
            </div>
          </div>
        ))}

        {/* SVG connection arrows layer */}
        <svg
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '8000px',
            height: '8000px',
            overflow: 'visible',
            pointerEvents: 'none',
            zIndex: 1
          }}
        >
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#6366f1" />
            </marker>
          </defs>

          {connections.map((conn) => {
            const coords = getConnectionCoords(conn);
            if (!coords) return null;

            return (
              <path
                key={coords.id}
                d={coords.path}
                className="connection-path"
                stroke={coords.color}
                markerEnd="url(#arrow)"
                style={{ pointerEvents: 'auto' }}
                onDoubleClick={() => deleteConnection(coords.id)}
                title="Double click link to delete"
              />
            );
          })}
        </svg>

        {/* Sticky Notes Layer */}
        <div style={{ position: 'relative', width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }}>
          {notes.map((note) => {
            const isEditing = editingNoteId === note.id;
            const isSelected = linkStartNoteId === note.id;

            return (
              <div
                key={note.id}
                onMouseDown={(e) => handleNoteMouseDown(e, note)}
                onTouchStart={(e) => handleNoteTouchStart(e, note)}
                onDoubleClick={(e) => handleNoteDoubleClick(e, note)}
                className={`sticky-note animate-scale-in ${note.tilt === 0 ? 'admin-header' : ''}`}
                style={{
                  left: `${note.x}px`,
                  top: `${note.y}px`,
                  backgroundColor: note.tilt === 0 ? undefined : note.color, // Admin headers use background gradients in CSS
                  transform: note.tilt === 0 ? 'none' : `rotate(${note.tilt}deg)`,
                  border: isSelected ? '3px solid #6366f1' : 'none',
                  boxShadow: isSelected ? '0 0 20px rgba(99, 102, 241, 0.6)' : undefined,
                  pointerEvents: 'auto'
                }}
              >
                {/* Note Author Avatar Badge */}
                {note.tilt !== 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'between', marginBottom: '8px', borderBottom: '1px solid rgba(0,0,0,0.06)', paddingBottom: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'rgba(0,0,0,0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '9px',
                        fontWeight: '700',
                        color: 'rgba(0,0,0,0.6)'
                      }}>
                        {note.author_initials}
                      </div>
                      <span style={{ fontSize: '10px', color: 'rgba(0,0,0,0.45)', fontWeight: '700' }}>
                        {note.author_name}
                      </span>
                    </div>
                    
                    {/* Delete action overlay */}
                    {(note.author_id === currentUser.id || currentUser.role === 'admin') && (
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteNote(note.id); }}
                        style={{ background: 'transparent', padding: '2px', borderRadius: '4px', color: 'rgba(0,0,0,0.45)' }}
                        title="Delete sticky note"
                        className="btn-delete-quick"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                )}

                {/* Content text block */}
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', gap: '6px', pointerEvents: 'auto' }}>
                      <textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        onBlur={saveNoteEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            saveNoteEdit();
                          }
                        }}
                        autoFocus
                        style={{
                          width: '100%',
                          height: '90px',
                          background: 'rgba(255, 255, 255, 0.9)',
                          color: '#000',
                          border: '1px solid #ccc',
                          padding: '6px',
                          fontSize: '13px',
                          resize: 'none'
                        }}
                      />
                      <button
                        onClick={saveNoteEdit}
                        style={{ padding: '4px 8px', fontSize: '11px', background: '#10b981', color: '#fff' }}
                      >
                        <Check size={12} /> Save
                      </button>
                    </div>
                  ) : (
                    <p style={{
                      fontWeight: note.tilt === 0 ? '700' : '500',
                      textAlign: note.tilt === 0 ? 'center' : 'left',
                      fontSize: note.tilt === 0 ? '16px' : '13px',
                      wordBreak: 'break-word',
                      width: '100%'
                    }}>
                      {note.content}
                    </p>
                  )}
                </div>

                {/* Footer hints */}
                {note.tilt !== 0 && !isEditing && (
                  <div style={{ position: 'absolute', bottom: '6px', right: '8px', opacity: 0.35, fontSize: '9px', fontWeight: '600' }}>
                    Double-click to edit
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Canvas Controls */}
      <div
        className="canvas-control-bar glass"
        style={{
          position: 'absolute',
          bottom: '20px',
          left: '20px',
          padding: '8px 12px',
          zIndex: 10,
          display: 'flex',
          gap: '8px',
          alignItems: 'center'
        }}
      >
        <button onClick={() => setZoom(prev => Math.min(prev * 1.2, MAX_ZOOM))} className="btn-secondary" style={{ padding: '8px' }} title="Zoom In">
          <ZoomIn size={16} />
        </button>
        <span style={{ fontSize: '11px', fontWeight: '700', width: '35px', textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
          {Math.round(zoom * 100)}%
        </span>
        <button onClick={() => setZoom(prev => Math.max(prev / 1.2, MIN_ZOOM))} className="btn-secondary" style={{ padding: '8px' }} title="Zoom Out">
          <ZoomOut size={16} />
        </button>
        <button onClick={handleFitScreen} className="btn-secondary" style={{ padding: '8px' }} title="Fit to Screen">
          <Maximize2 size={16} />
        </button>

        <div style={{ width: '1px', height: '16px', background: 'var(--border-light)' }}></div>

        {/* Link / Connection Toggle */}
        <button
          onClick={() => {
            setIsLinkMode(!isLinkMode);
            setLinkStartNoteId(null);
          }}
          className={isLinkMode ? 'btn-primary' : 'btn-secondary'}
          style={{ padding: '8px 12px', fontSize: '12px' }}
          title="Click first note, then second note to connect them with a live vector path"
        >
          <Link2 size={15} />
          {isLinkMode ? 'Cancel Link' : 'Draw Link'}
        </button>
      </div>
    </div>
  );
}

export default Canvas;
