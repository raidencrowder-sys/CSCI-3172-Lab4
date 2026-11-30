import { useState } from "react";
import Header from "./Header.jsx";

function Login({ onBack, onSuccess }) {
    const [message, setMessage] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [messageType, setMessageType] = useState("status");

    async function handleSubmit(event) {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setMessage("");
        setIsSubmitting(true);

        try {
            const response = await fetch("/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: formData.get("username"),
                    password: formData.get("password"),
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
                setMessage(result.error || "Login failed.");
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
                titleId="login-title"
                title="Login"
                description="Enter your username and password."
            />
            <section className="auth-card" aria-labelledby="login-title">
                <form className="login-form" onSubmit={handleSubmit}>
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
                                autoComplete="current-password"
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
                        {isSubmitting ? "Logging in..." : "Login"}
                    </button>
                    {message && (
                        <p
                            className={`login-message ${messageType === "error" ? "auth-message--error" : ""}`}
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

export default Login;