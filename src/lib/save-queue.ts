import type * as Storage from '../types/storage.types';

interface SaveJob<T> {
  snapshot: T;
  ticket: number;
}

/**
 * Serializes saves of whole-board snapshots. At most one save is in flight
 * and one waits; a newer snapshot replaces the waiting one, because each
 * snapshot holds the whole board and only the newest matters. Saves never
 * overlap, so a slow earlier save cannot land after a later one.
 *
 * Every enqueue takes a ticket. Only the outcome of the newest ticket reaches
 * `onStatusChange`: a save that a newer one has already overtaken cannot
 * show "saved" or "failed" over the newer save's "saving". After a failure,
 * the next enqueue simply tries again with the newest snapshot.
 *
 * @param options.save - Writes one snapshot
 * @param options.onStatusChange - Receives `saving` on every enqueue, then the newest outcome
 * @returns The queue
 *
 * @example
 * const queue = createSaveQueue({ save: (notes) => repository.save(notes), onStatusChange: setStatus });
 * queue.enqueue(notes);
 */
export const createSaveQueue = <T>({
  save,
  onStatusChange,
}: Storage.SaveQueueOptions<T>): Storage.SaveQueue<T> => {
  let latestTicket = 0;
  let isSaving = false;
  let waitingJob: SaveJob<T> | null = null;

  const saveSafely = async (snapshot: T): Promise<'saved' | 'failed'> => {
    try {
      await save(snapshot);
      return 'saved';
    } catch (error: unknown) {
      console.error('Could not save the notes; they are kept in memory only.', error);
      return 'failed';
    }
  };

  const drain = async (firstJob: SaveJob<T>) => {
    isSaving = true;
    try {
      let job: SaveJob<T> | null = firstJob;
      while (job) {
        // Sequential on purpose: this await is what keeps saves from overlapping.
        const outcome = await saveSafely(job.snapshot);
        if (job.ticket === latestTicket) onStatusChange(outcome);
        job = waitingJob;
        waitingJob = null;
      }
    } finally {
      isSaving = false;
    }
  };

  return {
    enqueue: (snapshot) => {
      latestTicket += 1;
      const job = { snapshot, ticket: latestTicket };
      onStatusChange('saving');
      if (isSaving) {
        waitingJob = job;
        return;
      }
      // Cannot reject: saveSafely turns every save failure into an outcome.
      void drain(job);
    },
  };
};
