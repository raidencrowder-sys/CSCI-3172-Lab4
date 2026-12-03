import { useEffect, useState } from "react";
import Header from "./Header.jsx";
import Home from "./home.jsx";
import Login from "./login.jsx";
import Register from "./register.jsx";

function App() {
  const [page, setPage] = useState("welcome");
  const [currentUser, setCurrentUser] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const response = await fetch("/auth/me");

        if (response.status === 401) {
          return;
        }

        if (!response.ok) {
          throw new Error("Session check failed.");
        }

        const result = await response.json();
        if (typeof result?.user?.username !== "string") {
          throw new Error("The server returned an invalid session.");
        }

        if (active) {
          setCurrentUser(result.user);
          setPage("home");
        }
      } catch {
        if (active) {
          setSessionError("Could not verify your session. Check that the API is running.");
        }
      } finally {
        if (active) {
          setIsCheckingSession(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  function handleAuthSuccess(user) {
    setCurrentUser(user);
    setSessionError("");
    setPage("home");
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    setSessionError("");

    try {
      const response = await fetch("/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("The server could not end the session.");
      }

      window.history.replaceState(null, "", "/");
      setCurrentUser(null);
      setPage("welcome");
    } catch {
      setSessionError("Could not sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  if (isCheckingSession) {
    return (
      <main className="app">
        <Header
          title="SecureVault"
          description="Checking your session..."
        />
      </main>
    );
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
    return (
      <Home
        user={currentUser}
        onSignOut={handleSignOut}
        isSigningOut={isSigningOut}
        signOutError={sessionError}
      />
    );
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
          {sessionError && (
            <p className="session-message auth-message--error" role="alert">
              {sessionError}
            </p>
          )}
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
