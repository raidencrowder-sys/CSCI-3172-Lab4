import Header from "./Header.jsx";

function Home({ user, onSignOut, isSigningOut, signOutError }) {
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
        <h2 id="create-note-title">Name a note</h2>
        <div className="note-form">
          <div className="form-group">
            <label htmlFor="note-name" className="form-label">
              Note name
            </label>
            <input
              type="text"
              id="note-name"
              name="name"
              className="form-input"
              placeholder="Note name"
            />
          </div>
        </div>
      </section>
    </main>
  );
}

export default Home;