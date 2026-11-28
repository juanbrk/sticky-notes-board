import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as NotesStorageUtils from '../helpers/notes-storage.helpers';
import type * as Api from '../types/api.types';
import type * as Notes from '../types/notes.types';
import { createMockNotesServer, MOCK_API_STORAGE_KEY } from './mock-notes-server';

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

const GET_NOTES: Api.NotesApiRequest = { method: 'GET', path: '/notes' };

const putNotes = (body: string): Api.NotesApiRequest => ({ method: 'PUT', path: '/notes', body });

const createMemoryStorage = () => {
  const items = new Map<string, string>();
  const storage: Api.MockServerStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
  return { items, storage };
};

const createServer = (options: Api.MockNotesServerOptions = {}) => {
  const { items, storage } = createMemoryStorage();
  const server = createMockNotesServer({
    getStorage: () => storage,
    delayRangeMs: { min: 300, max: 900 },
    random: () => 0.5,
    ...options,
  });
  return { items, server };
};

/** Sends a request and runs the simulated delay to its end. */
const send = async (server: Api.NotesApiClient, request: Api.NotesApiRequest) => {
  const response = server.request(request);
  await vi.runAllTimersAsync();
  return response;
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createMockNotesServer', () => {
  it.each([
    [0, 300],
    [0.5, 600],
  ])('with random() = %d, answers after %d ms and not before', async (randomValue, delayMs) => {
    const { server } = createServer({ random: () => randomValue });
    const onResponse = vi.fn();

    void server.request(GET_NOTES).then(onResponse);

    await vi.advanceTimersByTimeAsync(delayMs - 1);
    expect(onResponse).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onResponse).toHaveBeenCalledOnce();
  });

  it('answers GET with an empty board when nothing was saved', async () => {
    const { server } = createServer();

    const response = await send(server, GET_NOTES);

    expect(response.status).toBe(200);
    expect(NotesStorageUtils.readNotesPayload(response.body)).toEqual({
      status: 'valid',
      notes: [],
      droppedCount: 0,
    });
  });

  it('keeps a PUT board in its own key and returns it on the next GET', async () => {
    const { items, server } = createServer();
    const body = NotesStorageUtils.writeNotesPayload([NOTE]);

    const putResponse = await send(server, putNotes(body));
    const getResponse = await send(server, GET_NOTES);

    expect(putResponse.status).toBe(204);
    expect(items.get(MOCK_API_STORAGE_KEY)).toBe(body);
    expect(getResponse).toEqual({ status: 200, body });
  });

  it.each([
    ['broken JSON', '{'],
    ['an unknown version', JSON.stringify({ version: 2, notes: [] })],
    ['an invalid note', JSON.stringify({ version: 1, notes: [{ ...NOTE, width: 0 }] })],
  ])('rejects a PUT with %s as 400 and stores nothing', async (_case, body) => {
    const { items, server } = createServer();

    const response = await send(server, putNotes(body));

    expect(response.status).toBe(400);
    expect(items.size).toBe(0);
  });

  it('answers 503 to every request at failure rate 1, and stores nothing', async () => {
    const { items, server } = createServer({ failureRate: 1 });

    const putResponse = await send(server, putNotes(NotesStorageUtils.writeNotesPayload([NOTE])));
    const getResponse = await send(server, GET_NOTES);

    expect(putResponse.status).toBe(503);
    expect(getResponse.status).toBe(503);
    expect(items.size).toBe(0);
  });

  it.each([
    [0.6, 503],
    [0.4, 200],
  ])('at failure rate %d with random() = 0.5, answers %d', async (failureRate, status) => {
    const { server } = createServer({ failureRate });

    const response = await send(server, GET_NOTES);

    expect(response.status).toBe(status);
  });

  it('answers 500 when its storage throws, instead of rejecting', async () => {
    const server = createMockNotesServer({
      getStorage: () => {
        throw new Error('blocked');
      },
    });

    const response = await send(server, GET_NOTES);

    expect(response.status).toBe(500);
  });
});
