import * as NotesStorageUtils from '../helpers/notes-storage.helpers';
import type * as Api from '../types/api.types';

export const MOCK_API_STORAGE_KEY = 'sticky-notes-mock-api';

export const MOCK_API_DELAY_RANGE_MS = { min: 300, max: 900 } as const satisfies Api.DelayRange;

const EMPTY_BOARD_BODY = NotesStorageUtils.writeNotesPayload([]);

/**
 * An in-app stand-in for the notes REST API: `GET /notes` returns the saved
 * board and `PUT /notes` replaces it. Every answer arrives after a random
 * delay, so the app meets the latency and failures of a real network. Its
 * "database" is its own localStorage key: like a server's data, it outlives
 * the tab and is shared by every tab. Like `fetch`, it never rejects; errors
 * are statuses (400 bad body, 500 storage failed, 503 forced failure).
 *
 * @param options - Storage, delay and failure settings; every one has a default
 * @returns A client the API repository sends its requests to
 *
 * @example
 * const server = createMockNotesServer({ failureRate: 0.5 });
 * const response = await server.request({ method: 'GET', path: '/notes' });
 */
export const createMockNotesServer = ({
  storageKey = MOCK_API_STORAGE_KEY,
  getStorage = () => window.localStorage,
  delayRangeMs = MOCK_API_DELAY_RANGE_MS,
  failureRate = 0,
  random = Math.random,
}: Api.MockNotesServerOptions = {}): Api.NotesApiClient => {
  const respond = (request: Api.NotesApiRequest): Api.NotesApiResponse => {
    if (random() < failureRate) return { status: 503, body: '' };
    try {
      const storage = getStorage();
      switch (request.method) {
        case 'GET':
          return { status: 200, body: storage.getItem(storageKey) ?? EMPTY_BOARD_BODY };
        case 'PUT':
          if (!isCleanPayload(request.body)) return { status: 400, body: '' };
          storage.setItem(storageKey, request.body);
          return { status: 204, body: '' };
      }
    } catch {
      return { status: 500, body: '' };
    }
  };

  return {
    request: (request) =>
      new Promise((resolve) => {
        const delayMs = delayRangeMs.min + random() * (delayRangeMs.max - delayRangeMs.min);
        setTimeout(() => {
          resolve(respond(request));
        }, delayMs);
      }),
  };
};

/** The server stores only a board whose every note is valid, as a real API would validate. */
const isCleanPayload = (body: string): boolean => {
  const result = NotesStorageUtils.readNotesPayload(body);
  return result.status === 'valid' && result.droppedCount === 0;
};
