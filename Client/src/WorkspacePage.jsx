function WorkspacePage({ workspace, onBack, noteState }) {
  const {
    notes,
    isLoadingNotes,
    isSavingNote,
    deletingNoteId,
    editingNoteId,
    noteForm,
    setNoteForm,
    noteError,
    resetNoteForm,
    startEditing,
    handleNoteSubmit,
    handleNoteDelete,
    isNotesBusy,
  } = noteState;

  return (
    <>
      <section className="workspace-card workspace-page-card">
        <button
          className="note-button workspace-back-button"
          type="button"
          onClick={onBack}
        >
          All workspaces
        </button>
        <h2>{workspace.name}</h2>
        <div className="workspace-invite">
          <span>Invite teammates with this join code</span>
          <code>{workspace.joinCode}</code>
        </div>
      </section>

      <section className="note-card" aria-labelledby="notes-title">
        <h2 id="notes-title">
          {editingNoteId === null ? "Shared notes" : "Edit note"}
        </h2>
        <form className="note-form" onSubmit={handleNoteSubmit}>
          <div className="form-group">
            <label htmlFor="note-title" className="form-label">
              Note title
            </label>
            <input
              type="text"
              id="note-title"
              name="title"
              className="form-input"
              placeholder="Note title"
              maxLength={120}
              value={noteForm.title}
              onChange={(event) =>
                setNoteForm((currentForm) => ({
                  ...currentForm,
                  title: event.target.value,
                }))
              }
              disabled={isNotesBusy}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="note-content" className="form-label">
              Content
            </label>
            <textarea
              id="note-content"
              name="content"
              className="form-input note-content"
              placeholder="Write your note"
              maxLength={20000}
              value={noteForm.content}
              onChange={(event) =>
                setNoteForm((currentForm) => ({
                  ...currentForm,
                  content: event.target.value,
                }))
              }
              disabled={isNotesBusy}
            />
          </div>
          {noteError && (
            <p className="note-message note-message--error" role="alert">
              {noteError}
            </p>
          )}
          <div className="note-actions">
            <button
              className="auth-button"
              type="submit"
              disabled={isNotesBusy || isLoadingNotes}
            >
              {isSavingNote
                ? "Saving..."
                : editingNoteId === null
                  ? "Create note"
                  : "Save changes"}
            </button>
            {editingNoteId !== null && (
              <button
                className="note-button"
                type="button"
                onClick={resetNoteForm}
                disabled={isNotesBusy}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {isLoadingNotes ? (
          <p className="note-message" role="status">
            Loading notes...
          </p>
        ) : notes.length === 0 ? (
          <p className="note-message">
            No notes in this workspace yet. Create one to get started.
          </p>
        ) : (
          <div className="notes-list">
            {notes.map((note) => (
              <article className="note-item" key={note.id}>
                <h3>{note.title}</h3>
                <p className="note-item__meta">
                  Created by {note.createdBy?.username || "a team member"}
                </p>
                <p className="note-item__content">
                  {note.content || "No content yet."}
                </p>
                <div className="note-actions">
                  <button
                    className="note-button"
                    type="button"
                    onClick={() => startEditing(note)}
                    aria-label={`Edit ${note.title}`}
                    disabled={isNotesBusy}
                  >
                    Edit
                  </button>
                  <button
                    className="note-button note-button--danger"
                    type="button"
                    onClick={() => handleNoteDelete(note)}
                    aria-label={`Delete ${note.title}`}
                    disabled={isNotesBusy}
                  >
                    {deletingNoteId === note.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default WorkspacePage;
