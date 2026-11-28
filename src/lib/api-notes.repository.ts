import * as NotesStorageUtils from '../helpers/notes-storage.helpers';
import type * as Api from '../types/api.types';
import type * as Storage from '../types/storage.types';

/**
 * Keeps the board on a notes REST API: `load` is `GET /notes`, `save` is a
 * `PUT /notes` of the whole board. The body is checked with the same guards
 * as localStorage, because a server's answer is as untrusted as stored data.
 * Any error status rejects, so the caller can tell a failed save from a
 * saved one.
 *
 * @param client - Sends the requests: the in-app mock server, or a real one
 * @returns A repository for `usePersistNotes`
 *
 * @example
 * const notesRepository = createApiNotesRepository(createMockNotesServer());
 * await notesRepository.save(notes);
 */
export const createApiNotesRepository = (client: Api.NotesApiClient): Storage.NotesRepository => ({
  load: () =>
    client.request({ method: 'GET', path: '/notes' }).then((response) => {
      assertSuccess('GET', response);
      return NotesStorageUtils.toLoadedNotes(NotesStorageUtils.readNotesPayload(response.body));
    }),
  save: (notes) =>
    client
      .request({ method: 'PUT', path: '/notes', body: NotesStorageUtils.writeNotesPayload(notes) })
      .then((response) => {
        assertSuccess('PUT', response);
      }),
});

const assertSuccess = (method: Api.NotesApiRequest['method'], response: Api.NotesApiResponse) => {
  const isSuccess = response.status >= 200 && response.status < 300;
  if (!isSuccess) throw new Error(`${method} /notes answered ${response.status}`);
};
