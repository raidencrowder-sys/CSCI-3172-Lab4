function WorkspaceList({
  workspaces,
  isLoadingWorkspaces,
  workspaceError,
  workspaceName,
  setWorkspaceName,
  joinCode,
  setJoinCode,
  isSavingWorkspace,
  isNotesBusy,
  onCreateWorkspace,
  onJoinWorkspace,
  onOpenWorkspace,
}) {
  return (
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
                  onClick={() => onOpenWorkspace(workspace)}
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
          <h2 id="workspace-management-title">Create or join a workspace</h2>
          {workspaceError && (
            <p className="workspace-message workspace-message--error" role="alert">
              {workspaceError}
            </p>
          )}
          <div className="workspace-actions">
            <form className="workspace-form" onSubmit={onCreateWorkspace}>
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

            <form className="workspace-form" onSubmit={onJoinWorkspace}>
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
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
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
  );
}

export default WorkspaceList;
