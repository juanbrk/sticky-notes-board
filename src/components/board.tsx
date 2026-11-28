import { useCallback, useRef, useState } from 'react';

import * as GeometryUtils from '../helpers/geometry.helpers';
import { useDragGesture } from '../hooks/gestures/drag-gesture.hook';
import { BOARD_SIZE, DRAG_THRESHOLD_PX } from '../lib/board.constants';
import { setElementRect } from '../lib/element-rect';
import type * as Geometry from '../types/geometry.types';
import type * as Notes from '../types/notes.types';
import './board.css';
import { NoteCard } from './note-card';
import { TrashZone } from './trash-zone';

// Defined once, not inline: React re-runs a callback ref whose identity changes,
// so an inline one would pull focus back on every render.
const focusOnMount = (element: HTMLElement | null) => {
  element?.focus();
};

/**
 * Fixed-size board where dragging on empty space creates a note, with the
 * trash zone in its bottom-right corner. The live preview is written straight
 * to the DOM through a ref, so a drag costs no React renders; the board state
 * changes once, on release. Notes are painted by their `z`, always beneath the
 * preview and the trash; their rendered order never changes. The board also
 * knows which note, if any, is being edited, so only one note is in edit mode
 * at a time. Until the saved notes are loaded (or the user chose to continue
 * without them), an overlay takes every press, so nothing drawn meanwhile can
 * be replaced by the loaded notes. If the load fails, the overlay offers Retry
 * and Continue without saving instead of an empty board.
 */
export const Board = ({
  notes,
  loadStatus,
  onRetryLoad,
  onContinueUnsaved,
  onCreateNote,
  onMoveNote,
  onResizeNote,
  onDeleteNote,
  onSetNoteColor,
  onBringNoteToFront,
  onSetNoteText,
}: Notes.BoardProps) => {
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const trashRef = useRef<HTMLDivElement>(null);
  const boardOriginRef = useRef<Geometry.Point2d>({ x: 0, y: 0 });
  const dragStartRef = useRef<Geometry.Point2d>({ x: 0, y: 0 });

  const getDraftRect = useCallback((clientPoint: Geometry.Point2d): Geometry.Rect | null => {
    const current = GeometryUtils.clampPoint(
      GeometryUtils.getLocalPoint(clientPoint, boardOriginRef.current),
      BOARD_SIZE
    );
    const isDrag = GeometryUtils.isBeyondDragThreshold(
      dragStartRef.current,
      current,
      DRAG_THRESHOLD_PX
    );
    return isDrag ? GeometryUtils.getRectFromPoints(dragStartRef.current, current) : null;
  }, []);

  const setPreviewRect = useCallback((rect: Geometry.Rect | null) => {
    const preview = previewRef.current;
    if (!preview) return;
    preview.hidden = rect === null;
    if (rect) setElementRect(preview, rect);
  }, []);

  const handleDragStart = useCallback((clientOrigin: Geometry.Point2d) => {
    const board = boardRef.current;
    if (!board) return;
    // Measured once per gesture. Notes are positioned inside the padding box,
    // so the border width is added to the border-box corner.
    const bounds = board.getBoundingClientRect();
    boardOriginRef.current = { x: bounds.left + board.clientLeft, y: bounds.top + board.clientTop };
    // Clamped like the current point: a press on the board's border lands just outside it.
    dragStartRef.current = GeometryUtils.clampPoint(
      GeometryUtils.getLocalPoint(clientOrigin, boardOriginRef.current),
      BOARD_SIZE
    );
  }, []);

  const handleDragMove = useCallback(
    (clientPoint: Geometry.Point2d) => {
      setPreviewRect(getDraftRect(clientPoint));
    },
    [getDraftRect, setPreviewRect]
  );

  const handleDragEnd = useCallback(
    (clientPoint: Geometry.Point2d) => {
      setPreviewRect(null);
      const rect = getDraftRect(clientPoint);
      // A note just drawn opens ready to type: the card's edit-mode effect
      // focuses its text on mount.
      if (rect) setEditingNoteId(onCreateNote(rect));
    },
    [getDraftRect, onCreateNote, setPreviewRect]
  );

  const handleDragCancel = useCallback(() => {
    setPreviewRect(null);
  }, [setPreviewRect]);

  const handleStartEditing = useCallback((id: string) => {
    setEditingNoteId(id);
  }, []);

  // Clears only the note that asked: a late blur from the note just left must
  // not end editing on the note that has taken over.
  const handleStopEditing = useCallback((id: string) => {
    setEditingNoteId((current) => (current === id ? null : current));
  }, []);

  const dragHandlers = useDragGesture({
    onStart: handleDragStart,
    onMove: handleDragMove,
    onEnd: handleDragEnd,
    onCancel: handleDragCancel,
  });

  const isInteractive = loadStatus === 'loaded' || loadStatus === 'memoryOnly';

  const renderLoadingOverlay = () => (
    <div className="board__overlay" role="status">
      <div className="board__loading">
        <span className="board__spinner" aria-hidden />
        <span className="board__loading-label">Loading notes…</span>
      </div>
    </div>
  );

  // Retry takes focus when the error appears, so a keyboard user can answer at once.
  const renderLoadErrorOverlay = () => (
    <div className="board__overlay">
      <div className="board__load-error" role="alert">
        <p className="board__load-error-title">Couldn’t load your notes.</p>
        <p className="board__load-error-detail">
          Try again, or continue with an empty board that won’t be saved.
        </p>
        <div className="board__load-error-actions">
          <button
            ref={focusOnMount}
            type="button"
            className="board__button board__button--primary"
            onClick={onRetryLoad}
          >
            Retry
          </button>
          <button type="button" className="board__button" onClick={onContinueUnsaved}>
            Continue without saving
          </button>
        </div>
      </div>
    </div>
  );

  const renderOverlay = () => {
    switch (loadStatus) {
      case 'loading':
        return renderLoadingOverlay();
      case 'failed':
        return renderLoadErrorOverlay();
      case 'loaded':
      case 'memoryOnly':
        return null;
    }
  };

  // No drag handlers until interactive: a press on the overlay bubbles up to
  // the board and would otherwise start drawing a note.
  return (
    <div
      ref={boardRef}
      className="board"
      style={BOARD_SIZE}
      aria-busy={loadStatus === 'loading'}
      {...(isInteractive ? dragHandlers : {})}
    >
      <div className="board__notes">
        {notes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            onMove={onMoveNote}
            onResize={onResizeNote}
            onDelete={onDeleteNote}
            trashRef={trashRef}
            onColorChange={onSetNoteColor}
            onBringToFront={onBringNoteToFront}
            isEditing={note.id === editingNoteId}
            onStartEditing={handleStartEditing}
            onStopEditing={handleStopEditing}
            onTextChange={onSetNoteText}
          />
        ))}
      </div>
      <div ref={previewRef} className="board__preview" aria-hidden hidden />
      <TrashZone ref={trashRef} />
      {renderOverlay()}
    </div>
  );
};
