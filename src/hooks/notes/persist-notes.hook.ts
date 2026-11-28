import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createSaveQueue } from '../../lib/save-queue';
import type * as Notes from '../../types/notes.types';
import type * as Storage from '../../types/storage.types';

/**
 * Loads the saved notes, hands them to `onLoad`, then saves the board every
 * time `notes` changes. Nothing is saved before the load ends, so the empty
 * board shown meanwhile can never overwrite the saved one. If the load fails,
 * the caller offers `retryLoad` or `continueUnsaved`; after the latter the
 * board lives in memory only and never saves, because a failed read must not
 * wipe what the storage still holds.
 *
 * StrictMode runs the load effect twice on mount; both runs share one load
 * promise per attempt, so storage is read once. Saves go through a save queue:
 * one at a time, only the newest waiting, so a slow earlier save can never land
 * after a later one and rapid changes never pile up requests.
 *
 * @param options.repository - Where notes are kept; must keep the same identity across renders
 * @param options.notes - The board's current notes
 * @param options.onLoad - Receives the saved notes once loaded; must be stable
 * @returns The load and save status, and the two ways out of a failed load
 *
 * @example
 * const { loadStatus, saveStatus, retryLoad, continueUnsaved } = usePersistNotes({
 *   repository: notesRepository,
 *   notes,
 *   onLoad: loadNotes,
 * });
 */
export const usePersistNotes = ({
  repository,
  notes,
  onLoad,
}: Storage.PersistNotesOptions): Storage.NotesPersistence => {
  const [loadStatus, setLoadStatus] = useState<Storage.NotesLoadStatus>('loading');
  // Bumped by retryLoad so the load effect runs again.
  const [loadAttempt, setLoadAttempt] = useState(0);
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
        setLoadStatus('loaded');
      })
      .catch((error: unknown) => {
        if (isCancelled || hasHandledLoadRef.current) return;
        hasHandledLoadRef.current = true;
        console.warn('Could not read the saved notes.', error);
        setLoadStatus('failed');
      });
    return () => {
      isCancelled = true;
    };
  }, [repository, onLoad, loadAttempt]);

  useEffect(() => {
    const isSaveNeeded = loadStatus === 'loaded' && notes !== lastSyncedNotesRef.current;
    if (!isSaveNeeded) return;
    lastSyncedNotesRef.current = notes;
    saveQueue.enqueue(notes);
  }, [loadStatus, notes, saveQueue]);

  // Only reachable from `failed`: the previous attempt has settled, so it can
  // never apply its notes after the new one starts.
  const retryLoad = useCallback(() => {
    if (loadStatus !== 'failed') return;
    loadRef.current = null;
    hasHandledLoadRef.current = false;
    setLoadStatus('loading');
    setLoadAttempt((attempt) => attempt + 1);
  }, [loadStatus]);

  const continueUnsaved = useCallback(() => {
    if (loadStatus !== 'failed') return;
    setLoadStatus('memoryOnly');
  }, [loadStatus]);

  return {
    loadStatus,
    saveStatus: loadStatus === 'memoryOnly' ? 'off' : saveStatus,
    retryLoad,
    continueUnsaved,
  };
};
