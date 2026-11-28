import * as NotesStorageUtils from '../helpers/notes-storage.helpers';
import type * as Storage from '../types/storage.types';

export const NOTES_STORAGE_KEY = 'sticky-notes';

/**
 * Keeps the whole board in one localStorage key. localStorage is synchronous;
 * each call runs inside a promise so the repository meets the async contract,
 * and so storage that throws (blocked, or full on save) rejects instead of
 * throwing at the caller. Reading `window.localStorage` itself can throw when
 * storage is blocked, which is why it is only touched inside those promises.
 *
 * @param key - The localStorage key that holds the board
 * @returns A repository for `usePersistNotes`
 *
 * @example
 * const notesRepository = createLocalStorageNotesRepository();
 * const notes = await notesRepository.load();
 */
export const createLocalStorageNotesRepository = (
  key = NOTES_STORAGE_KEY
): Storage.NotesRepository => ({
  load: () =>
    Promise.resolve().then(() =>
      NotesStorageUtils.toLoadedNotes(
        NotesStorageUtils.readNotesPayload(window.localStorage.getItem(key))
      )
    ),
  save: (notes) =>
    Promise.resolve().then(() => {
      window.localStorage.setItem(key, NotesStorageUtils.writeNotesPayload(notes));
    }),
});
