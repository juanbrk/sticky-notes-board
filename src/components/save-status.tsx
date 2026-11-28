import type * as Storage from '../types/storage.types';
import './save-status.css';

const SAVE_STATUS_LABELS = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved',
  failed: "Couldn't save",
  off: 'Not saving',
} as const satisfies Record<Storage.NotesSaveStatus, string>;

/**
 * Says whether the newest change was saved. Always mounted, even while empty,
 * because screen readers only announce changes to a live region that already
 * exists. "Saved" fades out on its own; "Couldn't save" stays until the next
 * change tries again; "Not saving" stays for the session.
 */
export const SaveStatus = ({ status }: Storage.SaveStatusProps) => (
  <p className="save-status" role="status" aria-live="polite" data-status={status}>
    {SAVE_STATUS_LABELS[status]}
  </p>
);
