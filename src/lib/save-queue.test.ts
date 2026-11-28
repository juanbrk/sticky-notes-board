import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Storage from '../types/storage.types';
import { createSaveQueue } from './save-queue';

/**
 * A save that takes `delays[snapshot]` ms (100 by default), rejecting the
 * snapshots in `failing`. `landed` records the order in which saves completed.
 */
const createSlowSave = (delays: Record<string, number> = {}, failing: string[] = []) => {
  const landed: string[] = [];
  const save = vi.fn(
    (snapshot: string) =>
      new Promise<void>((resolve, reject) => {
        setTimeout(() => {
          if (failing.includes(snapshot)) {
            reject(new Error(`save of ${snapshot} failed`));
            return;
          }
          landed.push(snapshot);
          resolve();
        }, delays[snapshot] ?? 100);
      })
  );
  return { landed, save };
};

const createQueue = (save: Storage.SaveQueueOptions<string>['save']) => {
  const statuses: Storage.SaveQueueStatus[] = [];
  const queue = createSaveQueue({
    save,
    onStatusChange: (status) => {
      statuses.push(status);
    },
  });
  return { queue, statuses };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('createSaveQueue', () => {
  it('starts a later save only after the earlier one ends, however slow it is', async () => {
    const { landed, save } = createSlowSave({ a: 900, b: 300 });
    const { queue } = createQueue(save);

    queue.enqueue('a');
    queue.enqueue('b');

    await vi.advanceTimersByTimeAsync(899);
    expect(save).toHaveBeenCalledTimes(1);
    await vi.runAllTimersAsync();
    expect(landed).toEqual(['a', 'b']);
  });

  it('keeps only the newest snapshot waiting while a save is in flight', async () => {
    const { landed, save } = createSlowSave();
    const { queue } = createQueue(save);

    queue.enqueue('a');
    queue.enqueue('b');
    queue.enqueue('c');
    queue.enqueue('d');
    await vi.runAllTimersAsync();

    expect(save.mock.calls).toEqual([['a'], ['d']]);
    expect(landed).toEqual(['a', 'd']);
  });

  it('reports saving, then saved', async () => {
    const { save } = createSlowSave();
    const { queue, statuses } = createQueue(save);

    queue.enqueue('a');
    expect(statuses).toEqual(['saving']);
    await vi.runAllTimersAsync();

    expect(statuses).toEqual(['saving', 'saved']);
  });

  it('does not report an overtaken save as saved while the newer one is in flight', async () => {
    const { save } = createSlowSave();
    const { queue, statuses } = createQueue(save);

    queue.enqueue('a');
    queue.enqueue('b');
    await vi.advanceTimersByTimeAsync(100);

    expect(statuses).toEqual(['saving', 'saving']);
    await vi.runAllTimersAsync();
    expect(statuses).toEqual(['saving', 'saving', 'saved']);
  });

  it('hides the failure of a save that a newer one overtook', async () => {
    const { landed, save } = createSlowSave({}, ['a']);
    const { queue, statuses } = createQueue(save);

    queue.enqueue('a');
    queue.enqueue('b');
    await vi.runAllTimersAsync();

    expect(statuses).not.toContain('failed');
    expect(statuses.at(-1)).toBe('saved');
    expect(landed).toEqual(['b']);
  });

  it('reports the newest save failing, and tries again on the next enqueue', async () => {
    const { landed, save } = createSlowSave({}, ['a']);
    const { queue, statuses } = createQueue(save);

    queue.enqueue('a');
    await vi.runAllTimersAsync();
    expect(statuses.at(-1)).toBe('failed');

    queue.enqueue('b');
    await vi.runAllTimersAsync();
    expect(statuses).toEqual(['saving', 'failed', 'saving', 'saved']);
    expect(landed).toEqual(['b']);
  });

  it('counts a save that throws instead of rejecting as failed, and keeps working', async () => {
    const save = vi.fn((snapshot: string) => {
      if (snapshot === 'a') throw new Error('sync failure');
      return Promise.resolve();
    });
    const { queue, statuses } = createQueue(save);

    queue.enqueue('a');
    await vi.runAllTimersAsync();
    queue.enqueue('b');
    await vi.runAllTimersAsync();

    expect(statuses).toEqual(['saving', 'failed', 'saving', 'saved']);
    expect(save).toHaveBeenCalledTimes(2);
  });
});
