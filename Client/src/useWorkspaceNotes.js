import { useEffect, useState } from "react";
import { getResponseError } from "./api.js";

const EMPTY_NOTE_FORM = { title: "", content: "" };

export function useWorkspaceNotes(workspaceId) {
  const [notes, setNotes] = useState([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteForm, setNoteForm] = useState(EMPTY_NOTE_FORM);
  const [noteError, setNoteError] = useState("");

  useEffect(() => {
    setEditingNoteId(null);
    setNoteForm(EMPTY_NOTE_FORM);
    setNoteError("");

    if (!workspaceId) {
      setNotes([]);
      setIsLoadingNotes(false);
      return undefined;
    }

    const controller = new AbortController();
    setNotes([]);
    setIsLoadingNotes(true);

    async function loadNotes() {
      try {
        const response = await fetch(`/workspaces/${workspaceId}/notes`, {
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
  }, [workspaceId]);

  function resetNoteForm() {
    setEditingNoteId(null);
    setNoteForm(EMPTY_NOTE_FORM);
    setNoteError("");
  }

  function startEditing(note) {
    setEditingNoteId(note.id);
    setNoteForm({ title: note.title, content: note.content });
    setNoteError("");
  }

  async function handleNoteSubmit(event) {
    event.preventDefault();
    setIsSavingNote(true);
    setNoteError("");

    const isEditing = editingNoteId !== null;
    const baseUrl = `/workspaces/${workspaceId}/notes`;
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
        `/workspaces/${workspaceId}/notes/${note.id}`,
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
        resetNoteForm();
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

  return {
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
    isNotesBusy: isSavingNote || deletingNoteId !== null,
  };
}
