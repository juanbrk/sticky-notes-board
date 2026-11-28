import type * as Notes from './notes.types';

// 1. Contract

/**
 * Where the board's notes are kept. Async even when the storage is synchronous
 * (localStorage), so an implementation with real latency (the mock REST API)
 * swaps in without the UI changing. Each save is a snapshot of the whole board.
 */
export interface NotesRepository {
  /** Resolves with the saved notes, already validated; rejects only when the storage cannot be read. */
  load(): Promise<readonly Notes.Note[]>;
  /** Rejects when the storage cannot be written (full or blocked). */
  save(notes: readonly Notes.Note[]): Promise<void>;
}

// 2. Saved payload

/** The shape written to storage. `version` lets a future shape be detected instead of misread. */
export interface NotesPayload {
  version: 1;
  notes: readonly Notes.Note[];
}

/** Why a saved payload was rejected as a whole. */
export type NotesPayloadIssue = 'json' | 'version' | 'shape';

/**
 * What reading a saved payload found: nothing saved, a payload whose valid notes
 * were kept (`droppedCount` invalid or repeated ones left out), or a payload
 * unusable as a whole.
 */
export type NotesPayloadReadResult =
  | { status: 'empty' }
  | { status: 'valid'; notes: readonly Notes.Note[]; droppedCount: number }
  | { status: 'invalid'; issue: NotesPayloadIssue };

// 3. Save queue

/** What a save queue reports: a save is under way, or how the newest one ended. */
export type SaveQueueStatus = 'saving' | 'saved' | 'failed';

export interface SaveQueueOptions<T> {
  /** Writes one snapshot; a rejection (or a throw) counts as a failed save. */
  save: (snapshot: T) => Promise<void>;
  onStatusChange: (status: SaveQueueStatus) => void;
}

export interface SaveQueue<T> {
  /** Asks for `snapshot` to be saved after every save already under way. */
  enqueue: (snapshot: T) => void;
}

// 4. Props

export interface SaveStatusProps {
  status: NotesSaveStatus;
}

// 5. Hook options and state

/**
 * `failed`: the storage could not be read; the board waits for Retry or
 * Continue without saving. `memoryOnly`: the user chose to continue; the board
 * is editable but never saves, so the unread storage is never overwritten.
 */
export type NotesLoadStatus = 'loading' | 'loaded' | 'failed' | 'memoryOnly';

/** `idle` until the first change is saved, then the newest save's state; `off` when the board runs in memory only. */
export type NotesSaveStatus = 'idle' | SaveQueueStatus | 'off';

export interface PersistNotesOptions {
  repository: NotesRepository;
  notes: readonly Notes.Note[];
  onLoad: (notes: readonly Notes.Note[]) => void;
}

/** What `usePersistNotes` exposes. */
export interface NotesPersistence {
  loadStatus: NotesLoadStatus;
  saveStatus: NotesSaveStatus;
  /** Reads the storage again; does nothing unless the load failed. */
  retryLoad: () => void;
  /** Gives up on the saved notes: the board becomes editable and never saves. Does nothing unless the load failed. */
  continueUnsaved: () => void;
}
