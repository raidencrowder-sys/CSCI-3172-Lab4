import { useEffect, useState } from "react";
import Header from "./Header.jsx";
import WorkspaceList from "./WorkspaceList.jsx";
import WorkspacePage from "./WorkspacePage.jsx";
import { getResponseError } from "./api.js";
import { useWorkspaceNotes } from "./useWorkspaceNotes.js";

function getWorkspaceIdFromPath() {
  const match = window.location.pathname.match(/^\/workspace\/([1-9]\d*)\/?$/);
  return match ? match[1] : "";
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

  const activeWorkspace = workspaces.find(
    (workspace) => String(workspace.id) === routeWorkspaceId,
  );
  const noteState = useWorkspaceNotes(
    activeWorkspace ? routeWorkspaceId : "",
  );

  useEffect(() => {
    function handlePopState() {
      const workspaceId = getWorkspaceIdFromPath();
      if (!workspaceId && window.location.pathname !== "/") {
        window.history.replaceState(null, "", "/");
      }

      setRouteWorkspaceId(workspaceId);
      noteState.resetNoteForm();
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

  function openWorkspace(workspace) {
    window.history.pushState(null, "", `/workspace/${workspace.id}`);
    setRouteWorkspaceId(String(workspace.id));
    noteState.resetNoteForm();
    setWorkspaceError("");
  }

  function returnToWorkspaceList() {
    window.history.pushState(null, "", "/");
    setRouteWorkspaceId("");
    noteState.resetNoteForm();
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
        joinError instanceof Error
          ? joinError.message
          : "Could not join workspace.",
      );
    } finally {
      setIsSavingWorkspace(false);
    }
  }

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
        <WorkspacePage
          workspace={activeWorkspace}
          onBack={returnToWorkspaceList}
          noteState={noteState}
        />
      ) : (
        <WorkspaceList
          workspaces={workspaces}
          isLoadingWorkspaces={isLoadingWorkspaces}
          workspaceError={workspaceError}
          workspaceName={workspaceName}
          setWorkspaceName={setWorkspaceName}
          joinCode={joinCode}
          setJoinCode={setJoinCode}
          isSavingWorkspace={isSavingWorkspace}
          isNotesBusy={noteState.isNotesBusy}
          onCreateWorkspace={handleCreateWorkspace}
          onJoinWorkspace={handleJoinWorkspace}
          onOpenWorkspace={openWorkspace}
        />
      )}
    </main>
  );
}

export default Home;
