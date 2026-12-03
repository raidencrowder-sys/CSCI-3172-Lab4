import { useState } from "react";
import Header from "./Header.jsx";

function Register({ onBack, onSuccess }) {
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [messageType, setMessageType] = useState("status");

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setMessage("");
    const password = formData.get("password");

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9\s]/.test(password)
    ) {
      setMessageType("error");
      setMessage(
        "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character.",
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: formData.get("username"),
          password,
        }),
      });

      let result;
      try {
        result = await response.json();
      } catch {
        setMessageType("error");
        setMessage("The server returned an invalid response.");
        return;
      }

      if (!response.ok) {
        setMessageType("error");
        setMessage(result.error || "Registration failed.");
        return;
      }

      if (typeof result?.user?.username !== "string") {
        setMessageType("error");
        setMessage("The server returned an invalid response.");
        return;
      }

      onSuccess(result.user);
    } catch {
      setMessageType("error");
      setMessage("Could not reach the server. Check that the API is running.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="app">
      <Header
        titleId="register-title"
        title="Sign up"
        description="Enter a username and password."
      />
      <section className="auth-card" aria-labelledby="register-title">
        <form className="register-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username" className="form-label">
              Username
            </label>
            <input
              type="text"
              id="username"
              name="username"
              className="form-input"
              placeholder="Username"
              autoComplete="username"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <div className="password-field">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                className="form-input"
                placeholder="Password"
                autoComplete="new-password"
                minLength={8}
                required
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((isVisible) => !isVisible)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          <button className="auth-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Sign up"}
          </button>
          {message && (
            <p
              className={`register-message ${messageType === "error" ? "auth-message--error" : ""}`}
              role={messageType === "error" ? "alert" : "status"}
            >
              {message}
            </p>
          )}
        </form>
        <p className="auth-card__signup">
          <button className="auth-link" type="button" onClick={onBack}>
            Back
          </button>
        </p>
      </section>
    </main>
  );
}

export default Register;