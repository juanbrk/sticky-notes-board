import * as MockApiUtils from '../helpers/mock-api.helpers';
import type * as Storage from '../types/storage.types';
import { createApiNotesRepository } from './api-notes.repository';
import { createLocalStorageNotesRepository } from './local-storage-notes.repository';
import { createMockNotesServer } from './mock-notes-server';

/**
 * Picks where the board's notes are kept, so the app never learns which
 * storage it uses. `local` keeps them in this browser's localStorage; unset or
 * `api` talks to the in-app mock REST API, whose failure rate QA can raise
 * with `?mockFailRate=0..1` in the page URL.
 *
 * @param backend - The `VITE_NOTES_BACKEND` value; an unknown one warns and uses the API
 * @returns The repository for `usePersistNotes`
 *
 * @example
 * const notesRepository = createNotesRepository(import.meta.env.VITE_NOTES_BACKEND);
 */
export const createNotesRepository = (backend: string | undefined): Storage.NotesRepository => {
  switch (backend) {
    case 'local':
      return createLocalStorageNotesRepository();
    case undefined:
    case 'api':
      return createMockApiNotesRepository();
    default:
      console.warn(`Unknown VITE_NOTES_BACKEND "${backend}"; using the mock API.`);
      return createMockApiNotesRepository();
  }
};

const createMockApiNotesRepository = () =>
  createApiNotesRepository(
    createMockNotesServer({
      failureRate: MockApiUtils.parseMockFailureRate(window.location.search),
    })
  );
