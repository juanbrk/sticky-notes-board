import { afterEach, describe, expect, it, vi } from 'vitest';

import * as NotesStorageUtils from '../helpers/notes-storage.helpers';
import type * as Api from '../types/api.types';
import type * as Notes from '../types/notes.types';
import { createApiNotesRepository } from './api-notes.repository';
import { createMockNotesServer } from './mock-notes-server';

const NOTE: Notes.Note = {
  id: 'a',
  x: 10,
  y: 20,
  width: 120,
  height: 80,
  z: 1,
  color: 'pink',
  text: 'Buy milk',
};

/** A client that answers every request with `response`, recording what was sent. */
const createClient = (response: Api.NotesApiResponse) => {
  const request = vi.fn<Api.NotesApiClient['request']>(() => Promise.resolve(response));
  return { request, client: { request } };
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('createApiNotesRepository', () => {
  describe('load', () => {
    it('sends GET /notes and resolves with the notes in the body', async () => {
      const { client, request } = createClient({
        status: 200,
        body: NotesStorageUtils.writeNotesPayload([NOTE]),
      });

      const notes = await createApiNotesRepository(client).load();

      expect(request).toHaveBeenCalledWith({ method: 'GET', path: '/notes' });
      expect(notes).toEqual([NOTE]);
    });

    it('opens an empty board when the body is not a valid payload', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { client } = createClient({ status: 200, body: 'not json' });

      await expect(createApiNotesRepository(client).load()).resolves.toEqual([]);
    });

    it.each([500, 503])('rejects on status %d', async (status) => {
      const { client } = createClient({ status, body: '' });

      await expect(createApiNotesRepository(client).load()).rejects.toThrow(`${status}`);
    });
  });

  describe('save', () => {
    it('sends PUT /notes with the whole board as the payload', async () => {
      const { client, request } = createClient({ status: 204, body: '' });

      await createApiNotesRepository(client).save([NOTE]);

      expect(request).toHaveBeenCalledWith({
        method: 'PUT',
        path: '/notes',
        body: NotesStorageUtils.writeNotesPayload([NOTE]),
      });
    });

    it.each([400, 500, 503])('rejects on status %d', async (status) => {
      const { client } = createClient({ status, body: '' });

      await expect(createApiNotesRepository(client).save([NOTE])).rejects.toThrow(`${status}`);
    });
  });

  it('loads what it saved through the mock server', async () => {
    vi.useFakeTimers();
    const items = new Map<string, string>();
    const repository = createApiNotesRepository(
      createMockNotesServer({
        getStorage: () => ({
          getItem: (key) => items.get(key) ?? null,
          setItem: (key, value) => {
            items.set(key, value);
          },
        }),
      })
    );

    const saved = repository.save([NOTE]);
    await vi.runAllTimersAsync();
    await saved;
    const loaded = repository.load();
    await vi.runAllTimersAsync();

    await expect(loaded).resolves.toEqual([NOTE]);
  });
});
