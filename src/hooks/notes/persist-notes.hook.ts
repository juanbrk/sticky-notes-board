import { useEffect, useMemo, useRef, useState } from 'react';

import { createSaveQueue } from '../../lib/save-queue';
import type * as Notes from '../../types/notes.types';
import type * as Storage from '../../types/storage.types';

/**
 * Loads the saved notes once, hands them to `onLoad`, then saves the board
 * every time `notes` changes. Nothing is saved before the load ends, so the
 * empty board shown meanwhile can never overwrite the saved one. If the load
 * fails, nothing is saved for the rest of the session either: a failed read
 * must not wipe what the storage still holds.
 *
 * StrictMode runs the load effect twice on mount; both runs share one load
 * promise, so storage is read once. Saves go through a save queue: one at a
 * time, only the newest waiting, so a slow earlier save can never land after
 * a later one and rapid changes never pile up requests.
 *
 * @param options.repository - Where notes are kept; must keep the same identity across renders
 * @param options.notes - The board's current notes
 * @param options.onLoad - Receives the saved notes once loaded; must be stable
 * @returns Whether the saved notes are still loading, and the newest save's status
 */
export const usePersistNotes = ({
  repository,
  notes,
  onLoad,
}: Storage.PersistNotesOptions): Storage.NotesPersistence => {
  const [status, setStatus] = useState<Storage.NotesLoadStatus>('loading');
  const [saveStatus, setSaveStatus] = useState<Storage.NotesSaveStatus>('idle');
  const loadRef = useRef<Promise<readonly Notes.Note[]> | null>(null);
  // A later effect run must not replay the old snapshot over newer edits.
  const hasHandledLoadRef = useRef(false);
  // The notes the storage holds or will hold: the loaded ones, then the last queued.
  const lastSyncedNotesRef = useRef<readonly Notes.Note[] | null>(null);
  const saveQueue = useMemo(
    () =>
      createSaveQueue<readonly Notes.Note[]>({
        save: (snapshot) => repository.save(snapshot),
        onStatusChange: setSaveStatus,
      }),
    [repository]
  );

  useEffect(() => {
    let isCancelled = false;
    loadRef.current ??= repository.load();
    loadRef.current
      .then((loadedNotes) => {
        if (isCancelled || hasHandledLoadRef.current) return;
        hasHandledLoadRef.current = true;
        lastSyncedNotesRef.current = loadedNotes;
        onLoad(loadedNotes);
        setStatus('loaded');
      })
      .catch((error: unknown) => {
        if (isCancelled || hasHandledLoadRef.current) return;
        hasHandledLoadRef.current = true;
        console.warn('Could not read the saved notes; changes will not be saved.', error);
        setStatus('failed');
      });
    return () => {
      isCancelled = true;
    };
  }, [repository, onLoad]);

  useEffect(() => {
    const isSaveNeeded = status === 'loaded' && notes !== lastSyncedNotesRef.current;
    if (!isSaveNeeded) return;
    lastSyncedNotesRef.current = notes;
    saveQueue.enqueue(notes);
  }, [status, notes, saveQueue]);

  return { isLoading: status === 'loading', saveStatus };
};
