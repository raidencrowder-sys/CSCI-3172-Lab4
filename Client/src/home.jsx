import { useEffect, useState } from "react";
import Header from "./Header.jsx";

const EMPTY_NOTE_FORM = { title: "", content: "" };

function getWorkspaceIdFromPath() {
  const match = window.location.pathname.match(/^\/workspace\/([1-9]\d*)\/?$/);
  return match ? match[1] : "";
}

async function getResponseError(response, fallback) {
  try {
    const result = await response.json();
    return typeof result?.error === "string" ? result.error : fallback;
  } catch {
    return fallback;
  }
}

function isWorkspace(value) {
  return (
    value &&
    Number.isInteger(value.id) &&
    typeof value.name === "string" &&
    typeof value.joinCode === "string"
  );
}

function Home({ user, onSignOut, isSigningOut, signOutError }) {
  const [workspaces, setWorkspaces] = useState([]);
  const [routeWorkspaceId, setRouteWorkspaceId] = useState(
    getWorkspaceIdFromPath,
  );
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] = useState(true);
  const [workspaceLoadFailed, setWorkspaceLoadFailed] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isSavingWorkspace, setIsSavingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");

  const [notes, setNotes] = useState([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteForm, setNoteForm] = useState(EMPTY_NOTE_FORM);
  const [noteError, setNoteError] = useState("");

  const activeWorkspace = workspaces.find(
    (workspace) => String(workspace.id) === routeWorkspaceId,
  );

  useEffect(() => {
    function handlePopState() {
      const workspaceId = getWorkspaceIdFromPath();
      if (!workspaceId && window.location.pathname !== "/") {
        window.history.replaceState(null, "", "/");
      }

      setRouteWorkspaceId(workspaceId);
      setEditingNoteId(null);
      setNoteForm(EMPTY_NOTE_FORM);
    }

    window.addEventListener("popstate", handlePopState);
    if (!routeWorkspaceId && window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }

    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadWorkspaces() {
      try {
        const response = await fetch("/workspaces", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(
            await getResponseError(response, "Could not load workspaces."),
          );
        }

        const result = await response.json();
        if (
          !Array.isArray(result?.workspaces) ||
          !result.workspaces.every(isWorkspace)
        ) {
          throw new Error("The server returned an invalid workspaces response.");
        }

        setWorkspaces(result.workspaces);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setWorkspaceLoadFailed(true);
          setWorkspaceError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load workspaces.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingWorkspaces(false);
        }
      }
    }

    loadWorkspaces();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isLoadingWorkspaces || workspaceLoadFailed || !routeWorkspaceId) {
      return;
    }

    if (!workspaces.some((workspace) => String(workspace.id) === routeWorkspaceId)) {
      window.history.replaceState(null, "", "/");
      setRouteWorkspaceId("");
      setWorkspaceError("That workspace is not available to your account.");
    }
  }, [
    isLoadingWorkspaces,
    routeWorkspaceId,
    workspaceLoadFailed,
    workspaces,
  ]);

  useEffect(() => {
    if (!routeWorkspaceId || !activeWorkspace) {
      setNotes([]);
      setIsLoadingNotes(false);
      setNoteError("");
      return undefined;
    }

    const controller = new AbortController();
    setNotes([]);
    setIsLoadingNotes(true);
    setNoteError("");

    async function loadNotes() {
      try {
        const response = await fetch(
          `/workspaces/${routeWorkspaceId}/notes`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );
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
          setNoteError(
            loadError instanceof Error ? loadError.message : "Could not load notes.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingNotes(false);
        }
      }
    }

    loadNotes();
    return () => controller.abort();
  }, [activeWorkspace, routeWorkspaceId]);

  function openWorkspace(workspace) {
    window.history.pushState(null, "", `/workspace/${workspace.id}`);
    setRouteWorkspaceId(String(workspace.id));
    setEditingNoteId(null);
    setNoteForm(EMPTY_NOTE_FORM);
    setNoteError("");
    setWorkspaceError("");
  }

  function returnToWorkspaceList() {
    window.history.pushState(null, "", "/");
    setRouteWorkspaceId("");
    setEditingNoteId(null);
    setNoteForm(EMPTY_NOTE_FORM);
    setNoteError("");
  }

  async function handleCreateWorkspace(event) {
    event.preventDefault();
    setIsSavingWorkspace(true);
    setWorkspaceError("");

    try {
      const response = await fetch("/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: workspaceName }),
      });
      if (!response.ok) {
        throw new Error(
          await getResponseError(response, "Could not create workspace."),
        );
      }

      const result = await response.json();
      if (!isWorkspace(result?.workspace)) {
        throw new Error("The server returned an invalid workspace response.");
      }

      setWorkspaces((currentWorkspaces) => [
        result.workspace,
        ...currentWorkspaces.filter(
          (workspace) => workspace.id !== result.workspace.id,
        ),
      ]);
      setWorkspaceName("");
      openWorkspace(result.workspace);
    } catch (saveError) {
      setWorkspaceError(
        saveError instanceof Error
          ? saveError.message
          : "Could not create workspace.",
      );
    } finally {
      setIsSavingWorkspace(false);
    }
  }

  async function handleJoinWorkspace(event) {
    event.preventDefault();
    setIsSavingWorkspace(true);
    setWorkspaceError("");

    try {
      const response = await fetch("/workspaces/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode }),
      });
      if (!response.ok) {
        throw new Error(
          await getResponseError(response, "Could not join workspace."),
        );
      }

      const result = await response.json();
      if (!isWorkspace(result?.workspace)) {
        throw new Error("The server returned an invalid workspace response.");
      }

      setWorkspaces((currentWorkspaces) => [
        result.workspace,
        ...currentWorkspaces.filter(
          (workspace) => workspace.id !== result.workspace.id,
        ),
      ]);
      setJoinCode("");
      openWorkspace(result.workspace);
    } catch (joinError) {
      setWorkspaceError(
        joinError instanceof Error ? joinError.message : "Could not join workspace.",
      );
    } finally {
      setIsSavingWorkspace(false);
    }
  }

  function startEditing(note) {
    setEditingNoteId(note.id);
    setNoteForm({ title: note.title, content: note.content });
    setNoteError("");
  }

  function cancelEditing() {
    setEditingNoteId(null);
    setNoteForm(EMPTY_NOTE_FORM);
    setNoteError("");
  }

  async function handleNoteSubmit(event) {
    event.preventDefault();
    setIsSavingNote(true);
    setNoteError("");

    const isEditing = editingNoteId !== null;
    const baseUrl = `/workspaces/${routeWorkspaceId}/notes`;
    const url = isEditing ? `${baseUrl}/${editingNoteId}` : baseUrl;

    try {
      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(noteForm),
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
      setNoteForm(EMPTY_NOTE_FORM);
      setEditingNoteId(null);
    } catch (saveError) {
      setNoteError(
        saveError instanceof Error ? saveError.message : "Could not save this note.",
      );
    } finally {
      setIsSavingNote(false);
    }
  }

  async function handleNoteDelete(note) {
    if (!window.confirm(`Delete "${note.title}"? This removes it for everyone.`)) {
      return;
    }

    setDeletingNoteId(note.id);
    setNoteError("");

    try {
      const response = await fetch(
        `/workspaces/${routeWorkspaceId}/notes/${note.id}`,
        { method: "DELETE" },
      );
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
      setNoteError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this note.",
      );
    } finally {
      setDeletingNoteId(null);
    }
  }

  const isNotesBusy = isSavingNote || deletingNoteId !== null;

  return (
    <main className="app">
      <Header
        titleId="home-title"
        title={`Welcome, ${user.username}`}
        description={
          activeWorkspace
            ? `Workspace: ${activeWorkspace.name}`
            : "Create or join a workspace to collaborate on notes."
        }
        onSignOut={onSignOut}
        isSigningOut={isSigningOut}
      />
      {signOutError && (
        <p className="session-message auth-message--error" role="alert">
          {signOutError}
        </p>
      )}

      {activeWorkspace ? (
        <>
          <section className="workspace-card workspace-page-card">
            <button
              className="note-button workspace-back-button"
              type="button"
              onClick={returnToWorkspaceList}
            >
              All workspaces
            </button>
            <h2>{activeWorkspace.name}</h2>
            <div className="workspace-invite">
              <span>Invite teammates with this join code</span>
              <code>{activeWorkspace.joinCode}</code>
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
                    onClick={cancelEditing}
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
      ) : (
        <>
          <section className="workspace-card" aria-labelledby="workspaces-title">
            <h2 id="workspaces-title">Your workspaces</h2>
            {isLoadingWorkspaces ? (
              <p className="workspace-message" role="status">
                Loading workspaces...
              </p>
            ) : workspaces.length === 0 ? (
              <p className="workspace-message">
                You are not in a workspace yet. Create one or join with a code.
              </p>
            ) : (
              <div className="workspace-list">
                {workspaces.map((workspace) => (
                  <article className="workspace-list-item" key={workspace.id}>
                    <div>
                      <h3>{workspace.name}</h3>
                      <p>
                        Created by {workspace.createdBy?.username || "a team member"}
                      </p>
                    </div>
                    <button
                      className="note-button"
                      type="button"
                      onClick={() => openWorkspace(workspace)}
                    >
                      Open workspace
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {!isLoadingWorkspaces && (
            <section
              className="workspace-card workspace-management"
              aria-labelledby="workspace-management-title"
            >
              <h2 id="workspace-management-title">
                Create or join a workspace
              </h2>
              {workspaceError && (
                <p className="workspace-message workspace-message--error" role="alert">
                  {workspaceError}
                </p>
              )}
              <div className="workspace-actions">
                <form className="workspace-form" onSubmit={handleCreateWorkspace}>
                  <h3>Create a workspace</h3>
                  <div className="form-group">
                    <label htmlFor="workspace-name" className="form-label">
                      Workspace name
                    </label>
                    <input
                      id="workspace-name"
                      name="name"
                      className="form-input"
                      value={workspaceName}
                      onChange={(event) => setWorkspaceName(event.target.value)}
                      maxLength={100}
                      required
                    />
                  </div>
                  <button
                    className="note-button"
                    type="submit"
                    disabled={isSavingWorkspace || isNotesBusy}
                  >
                    {isSavingWorkspace ? "Working..." : "Create workspace"}
                  </button>
                </form>

                <form className="workspace-form" onSubmit={handleJoinWorkspace}>
                  <h3>Join a workspace</h3>
                  <div className="form-group">
                    <label htmlFor="workspace-join-code" className="form-label">
                      Join code
                    </label>
                    <input
                      id="workspace-join-code"
                      name="joinCode"
                      className="form-input"
                      value={joinCode}
                      onChange={(event) =>
                        setJoinCode(event.target.value.toUpperCase())
                      }
                      maxLength={16}
                      autoComplete="off"
                      required
                    />
                  </div>
                  <button
                    className="note-button"
                    type="submit"
                    disabled={isSavingWorkspace || isNotesBusy}
                  >
                    {isSavingWorkspace ? "Working..." : "Join workspace"}
                  </button>
                </form>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}

export default Home;
