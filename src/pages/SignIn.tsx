import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth, validEmail } from "../cloud/auth";
import SegmentedControl from "../components/SegmentedControl";
import { Icon } from "../components/Icon";

type Mode = "signin" | "signup" | "reset";

export default function SignIn() {
  const { user, loading, signIn, signUp, resetPassword, signOut } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
    setNotice("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const em = email.trim();
    if (!validEmail(em)) {
      setError("That email address does not look valid — please check it.");
      return;
    }
    if (mode === "signup" && !name.trim()) {
      setError("Enter your name.");
      return;
    }
    if (mode !== "reset") {
      if (!password) {
        setError("Enter your password.");
        return;
      }
      if (mode === "signup" && password.length < 6) {
        setError("Password is too weak — use at least 6 characters.");
        return;
      }
    }
    setPending(true);
    try {
      if (mode === "signin") {
        await signIn(em, password);
        navigate("/");
      } else if (mode === "signup") {
        await signUp(name.trim(), em, password);
        navigate("/");
      } else {
        await resetPassword(em);
        setNotice("Password reset email sent — check your inbox.");
      }
    } catch (err: any) {
      setError(err?.message || "Something went wrong — please try again.");
    } finally {
      setPending(false);
    }
  };

  const handleSignOut = async () => {
    setPending(true);
    try {
      await signOut();
    } catch {
      /* already signed out locally */
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="signin-page">
      <section className="signin-hero" aria-label="TypeSetu">
        <p className="signin-wordmark">
          TypeSetu<span aria-hidden="true">.</span>
        </p>
        <p className="signin-tagline">Roz ka riyaz. Pakki selection.</p>
      </section>

      <div className="signin-card">
        {!loading && user ? (
          <div className="signin-done">
            <span className="signin-avatar" aria-hidden="true">
              {(user.email || "?").trim().charAt(0).toUpperCase()}
            </span>
            <h1 className="signin-title">You&apos;re signed in</h1>
            <p className="signin-sub" role="status">
              You&apos;re signed in as {user.email}
            </p>
            <div className="signin-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate("/menu")}
              >
                <span>Open menu</span>
                <Icon name="arrowRight" size={15} />
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleSignOut}
                disabled={pending}
              >
                {pending ? "Please wait…" : "Sign out"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="signin-title">
              {mode === "reset"
                ? "Reset your password"
                : mode === "signup"
                  ? "Create your account"
                  : "Welcome back"}
            </h1>
            <p className="signin-sub">
              {mode === "reset"
                ? "Enter your account email and we will send you a reset link."
                : "Sync your practice history across devices."}
            </p>

            {mode !== "reset" && (
              <SegmentedControl
                options={[
                  { id: "signin", label: "Sign in" },
                  { id: "signup", label: "Create account" },
                ]}
                value={mode}
                onChange={(id) => switchMode(id as Mode)}
                layoutId="signin-mode-seg"
                ariaLabel="Sign in or create account"
                className="signin-seg"
              />
            )}

            <form className="signin-form" onSubmit={handleSubmit} noValidate>
              {mode === "signup" && (
                <div className="field">
                  <label htmlFor="signinName">Name</label>
                  <input
                    id="signinName"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>
              )}
              <div className="field">
                <label htmlFor="signinEmail">Email</label>
                <input
                  id="signinEmail"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              {mode !== "reset" && (
                <div className="field">
                  <label htmlFor="signinPassword">Password</label>
                  <input
                    id="signinPassword"
                    type="password"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                  />
                </div>
              )}

              {error && (
                <p className="form-alert" role="alert">
                  {error}
                </p>
              )}
              {notice && (
                <p className="form-notice" role="status" aria-live="polite">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                className="btn btn-primary signin-submit"
                disabled={pending}
              >
                {pending
                  ? "Please wait…"
                  : mode === "reset"
                    ? "Send reset email"
                    : mode === "signup"
                      ? "Create account"
                      : "Sign in"}
              </button>
            </form>

            <div className="signin-links">
              {mode === "signin" && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => switchMode("reset")}
                >
                  Forgot password?
                </button>
              )}
              {mode === "reset" && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => switchMode("signin")}
                >
                  Back to sign in
                </button>
              )}
              {mode === "signup" && (
                <span className="signin-note-inline">
                  Already have an account? Use the Sign in tab above.
                </span>
              )}
            </div>

            <p className="signin-merge-note">
              Your practice history on this device merges with your account when you sign
              in — nothing is lost.
            </p>
            <p className="signin-home-link">
              <Link to="/">Back to home</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
