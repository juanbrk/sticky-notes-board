import { useNotesReducer } from '../hooks/notes/notes-reducer.hook';
import { usePersistNotes } from '../hooks/notes/persist-notes.hook';
import { createNotesRepository } from '../lib/notes-repository';
import './app.css';
import { Board } from './board';
import { SaveStatus } from './save-status';

// The one place that picks where notes are kept; swapping storage changes only this line.
const notesRepository = createNotesRepository(import.meta.env.VITE_NOTES_BACKEND);

/** Root of the app: owns the notes store, keeps it saved, and hands it to the board. */
export const App = () => {
  const {
    notes,
    createNote,
    moveNote,
    resizeNote,
    deleteNote,
    setNoteColor,
    bringNoteToFront,
    setNoteText,
    loadNotes,
  } = useNotesReducer();
  const { loadStatus, saveStatus, retryLoad, continueUnsaved } = usePersistNotes({
    repository: notesRepository,
    notes,
    onLoad: loadNotes,
  });

  return (
    <main className="app">
      <header className="app__header">
        <h1 className="app__title">Sticky Notes</h1>
        <SaveStatus status={saveStatus} />
      </header>
      <Board
        notes={notes}
        loadStatus={loadStatus}
        onRetryLoad={retryLoad}
        onContinueUnsaved={continueUnsaved}
        onCreateNote={createNote}
        onMoveNote={moveNote}
        onResizeNote={resizeNote}
        onDeleteNote={deleteNote}
        onSetNoteColor={setNoteColor}
        onBringNoteToFront={bringNoteToFront}
        onSetNoteText={setNoteText}
      />
    </main>
  );
};
