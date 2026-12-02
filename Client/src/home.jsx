import { useEffect, useState } from "react";
import Header from "./Header.jsx";

const EMPTY_FORM = { title: "", content: "" };

async function getResponseError(response, fallback) {
  try {
    const result = await response.json();
    return typeof result?.error === "string" ? result.error : fallback;
  } catch {
    return fallback;
  }
}

function Home({ user, onSignOut, isSigningOut, signOutError }) {
  const [notes, setNotes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadNotes() {
      try {
        const response = await fetch("/notes", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(await getResponseError(response, "Could not load notes."));
        }

        const result = await response.json();
        if (!Array.isArray(result?.notes)) {
          throw new Error("The server returned an invalid notes response.");
        }

        setNotes(result.notes);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof Error ? loadError.message : "Could not load notes.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadNotes();
    return () => controller.abort();
  }, []);

  function startEditing(note) {
    setEditingNoteId(note.id);
    setForm({ title: note.title, content: note.content });
    setError("");
  }

  function cancelEditing() {
    setEditingNoteId(null);
    setForm(EMPTY_FORM);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    const isEditing = editingNoteId !== null;
    const url = isEditing ? `/notes/${editingNoteId}` : "/notes";

    try {
      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!response.ok) {
        throw new Error(
          await getResponseError(response, "Could not save this note."),
        );
      }

      const result = await response.json();
      if (!result?.note || typeof result.note.title !== "string") {
        throw new Error("The server returned an invalid note response.");
      }

      setNotes((currentNotes) => [
        result.note,
        ...currentNotes.filter((note) => note.id !== result.note.id),
      ]);
      setForm(EMPTY_FORM);
      setEditingNoteId(null);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save this note.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(note) {
    if (!window.confirm(`Delete "${note.title}"? This removes it for everyone.`)) {
      return;
    }

    setDeletingNoteId(note.id);
    setError("");

    try {
      const response = await fetch(`/notes/${note.id}`, { method: "DELETE" });
      if (!response.ok) {
        throw new Error(
          await getResponseError(response, "Could not delete this note."),
        );
      }

      setNotes((currentNotes) =>
        currentNotes.filter((currentNote) => currentNote.id !== note.id),
      );
      if (editingNoteId === note.id) {
        cancelEditing();
      }
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this note.",
      );
    } finally {
      setDeletingNoteId(null);
    }
  }

  return (
    <main className="app">
      <Header
        titleId="home-title"
        title={`Welcome, ${user.username}`}
        description="Your home for notes."
        onSignOut={onSignOut}
        isSigningOut={isSigningOut}
      />
      {signOutError && (
        <p className="session-message auth-message--error" role="alert">
          {signOutError}
        </p>
      )}
      <section className="note-card" aria-labelledby="create-note-title">
        <h2 id="create-note-title">
          {editingNoteId === null ? "Create a shared note" : "Edit note"}
        </h2>
        <form className="note-form" onSubmit={handleSubmit}>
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
              value={form.title}
              onChange={(event) =>
                setForm((currentForm) => ({
                  ...currentForm,
                  title: event.target.value,
                }))
              }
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
              value={form.content}
              onChange={(event) =>
                setForm((currentForm) => ({
                  ...currentForm,
                  content: event.target.value,
                }))
              }
            />
          </div>
          {error && (
            <p className="note-message note-message--error" role="alert">
              {error}
            </p>
          )}
          <div className="note-actions">
            <button
              className="auth-button"
              type="submit"
              disabled={isSaving || isLoading || deletingNoteId !== null}
            >
              {isSaving
                ? "Saving..."
                : editingNoteId === null
                  ? "Create note"
                  : "Save changes"}
            </button>
            {editingNoteId !== null && (
              <button
                className="note-button"
                type="button"
                onClick={cancelEditing}
                disabled={isSaving}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <section className="notes-section" aria-labelledby="notes-list-title">
          <h2 id="notes-list-title">Shared notes</h2>
          {isLoading ? (
            <p className="note-message" role="status">
              Loading notes...
            </p>
          ) : notes.length === 0 ? (
            <p className="note-message">No notes yet. Create one to get started.</p>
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
                      disabled={isSaving || deletingNoteId !== null}
                    >
                      Edit
                    </button>
                    <button
                      className="note-button note-button--danger"
                      type="button"
                      onClick={() => handleDelete(note)}
                      aria-label={`Delete ${note.title}`}
                      disabled={deletingNoteId !== null || isSaving}
                    >
                      {deletingNoteId === note.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

export default Home;