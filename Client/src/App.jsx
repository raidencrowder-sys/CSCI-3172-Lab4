import { useState } from "react";
import Header from "./Header.jsx";
import Home from "./home.jsx";
import Login from "./login.jsx";
import Register from "./register.jsx";

function App() {
  const [page, setPage] = useState("welcome");
  const [currentUser, setCurrentUser] = useState(null);

  function handleAuthSuccess(user) {
    setCurrentUser(user);
    setPage("home");
  }

  function handleSignOut() {
    setCurrentUser(null);
    setPage("welcome");
  }

  if (page === "login") {
    return (
      <Login
        onBack={() => setPage("welcome")}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  if (page === "register") {
    return (
      <Register
        onBack={() => setPage("welcome")}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  if (page === "home") {
    return <Home user={currentUser} onSignOut={handleSignOut} />;
  }

  return (
    <main className="app">
      <Header
        titleId="auth-title"
        title="Welcome to SecureVault"
        description="Sign in or create an account to continue."
      />
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-card__actions">
          <button
            className="auth-button"
            type="button"
            onClick={() => setPage("login")}
          >
            Login
          </button>
          <p className="auth-card__signup">
            Don&apos;t have an account?{" "}
            <button
              className="auth-link"
              type="button"
              onClick={() => setPage("register")}
            >
              Sign up
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}

export default App;
