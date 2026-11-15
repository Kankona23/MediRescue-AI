
import React, { useState } from "react";
import API_BASE from "../config";
import "./Login.css";

export default function Login({ onLogin, onSwitchToRegister }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading || success) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false) {
        let message = data.detail || data.message || "Login failed.";

        if (Array.isArray(message)) {
          message = message
            .map((item) => item.msg || "Invalid input")
            .join(", ");
        }

        throw new Error(message);
      }

      // Preserve the existing authentication storage behavior.
      if (data.access_token) {
        localStorage.setItem("medirescue_token", data.access_token);
      }

      if (data.user) {
        localStorage.setItem(
          "medirescue_user",
          JSON.stringify(data.user)
        );
      }

      localStorage.setItem("medirescue_logged_in", "true");

      // Show the success animation before opening the dashboard.
      setSuccess(true);

      setTimeout(() => {
        onLogin?.(data);
      }, 2600);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Unable to connect to the server. Please check that the backend is running."
          : err.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mr-login-page">
      <div className="mr-background-overlay" />

      <header className="mr-topbar">
        <a
          className="mr-brand"
          href="#"
          onClick={(e) => e.preventDefault()}
        >
          <span className="mr-brand-icon">✚</span>

          <span>
            Medi<span>Rescue AI</span>
            <small>Medical Emergency Response System</small>
          </span>
        </a>

        <div className="mr-topbar-caption">
          Faster Response <span>|</span> Smarter Decisions{" "}
          <span>|</span> <strong>Safer Lives</strong>
        </div>
      </header>

      <section className="mr-login-layout">
        <div className="mr-hero">
          <div className="mr-hero-content">
            <span className="mr-eyebrow">
              YOUR SAFETY, OUR PRIORITY
            </span>

            <h1>
              Emergency Help
              <br />
              Made <span>Smarter.</span>
            </h1>

            <p className="mr-hero-description">
              AI-powered emergency response, connecting people to
              nearby hospitals and ambulances when every second matters.
            </p>

            <div className="mr-feature-list">
              <div className="mr-feature">
                <div className="mr-feature-icon mr-red">ϟ</div>
                <div>
                  <h3>Quick SOS</h3>
                  <p>Request immediate emergency assistance</p>
                </div>
              </div>

              <div className="mr-feature">
                <div className="mr-feature-icon mr-blue">✚</div>
                <div>
                  <h3>Nearest Hospitals</h3>
                  <p>Find nearby hospitals and contact details</p>
                </div>
              </div>

              <div className="mr-feature">
                <div className="mr-feature-icon mr-green">🚑</div>
                <div>
                  <h3>Live Ambulance Tracking</h3>
                  <p>Follow ambulance movement and updates</p>
                </div>
              </div>

              <div className="mr-feature">
                <div className="mr-feature-icon mr-purple">♙</div>
                <div>
                  <h3>Family Notifications</h3>
                  <p>Keep your emergency contacts informed</p>
                </div>
              </div>
            </div>

            <div className="mr-mission">
              <span className="mr-mission-icon">✚</span>
              <div>
                <strong>Our Mission</strong>
                <p>
                  To make emergency medical assistance faster,
                  smarter, and accessible to everyone.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mr-form-side">
          <form className="mr-login-card" onSubmit={handleLogin}>
            <div className="mr-card-brand">
              <div className="mr-card-logo">🚑</div>

              <h2>
                MediRescue <span>AI</span>
              </h2>

              <p>Medical Emergency Response System</p>
            </div>

            <div className="mr-welcome">
              <h1>Welcome Back</h1>
              <p>
                Sign in to access emergency assistance, AI analysis,
                hospital matching and ambulance tracking.
              </p>
            </div>

            {error && (
              <div className="mr-error" role="alert">
                <span>!</span>
                <div>{error}</div>
              </div>
            )}

            <div className="mr-field">
              <label htmlFor="mr-email">Email Address</label>

              <div className="mr-input-wrap">
                <span className="mr-input-icon">✉</span>

                <input
                  id="mr-email"
                  type="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  disabled={loading || success}
                />
              </div>
            </div>

            <div className="mr-field">
              <label htmlFor="mr-password">Password</label>

              <div className="mr-input-wrap">
                <span className="mr-input-icon">♙</span>

                <input
                  id="mr-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  disabled={loading || success}
                />

                <button
                  type="button"
                  className="mr-password-toggle"
                  onClick={() =>
                    setShowPassword((current) => !current)
                  }
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  disabled={loading || success}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button
              className="mr-signin-button"
              type="submit"
              disabled={loading || success}
            >
              {loading ? (
                <>
                  <span className="mr-spinner" />
                  Signing in...
                </>
              ) : (
                <>
                  <span>🔒</span> Sign In
                </>
              )}
            </button>

            <div className="mr-divider">
              <span />
              <p>Don't have an account?</p>
              <span />
            </div>

            <button
              type="button"
              className="mr-register-button"
              onClick={onSwitchToRegister}
              disabled={loading || success}
            >
              ♙ &nbsp; Create New Account
            </button>

            <div className="mr-demo-notice">
              <span className="mr-demo-icon">ⓘ</span>

              <div>
                <strong>Demo / Development Mode</strong>
                <p>MediRescue AI is currently running locally.</p>
              </div>
            </div>

            <p className="mr-security-note">
              Your safety matters. Your account stays protected.
            </p>
          </form>
        </div>
      </section>

      {/* Animated success screen */}
      {success && (
        <div
          className="mr-success-overlay"
          role="status"
          aria-live="polite"
        >
          <div className="mr-particles" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => (
              <span
                key={i}
                style={{
                  "--i": i,
                  "--angle": `${i * 20}deg`,
                }}
              />
            ))}
          </div>

          <div className="mr-success-card">
            <div className="mr-success-badge">
              <div className="mr-ring mr-ring-one" />
              <div className="mr-ring mr-ring-two" />
              <div className="mr-ring mr-ring-three" />

              <div className="mr-success-icon">
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <circle
                    className="mr-success-circle"
                    cx="50"
                    cy="50"
                    r="39"
                  />
                  <path
                    className="mr-success-tick"
                    d="M29 51 L43 65 L72 35"
                  />
                </svg>
              </div>

              <span className="mr-orbit-dot mr-orbit-one" />
              <span className="mr-orbit-dot mr-orbit-two" />
              <span className="mr-orbit-dot mr-orbit-three" />
            </div>

            <div className="mr-success-label">
              <span className="mr-live-dot" />
              SECURE AUTHENTICATION COMPLETE
            </div>

            <h2>
              Login <span>Successful!</span>
            </h2>

            <p className="mr-success-welcome">
              Welcome to <strong>MediRescue AI</strong>
            </p>

            <p className="mr-success-description">
              Your emergency response dashboard is ready.
            </p>

            <div className="mr-success-status">
              <span className="mr-status-icon">✓</span>

              <div>
                <strong>Identity verified</strong>
                <small>
                  Authentication completed successfully
                </small>
              </div>

              <span className="mr-status-check">✓</span>
            </div>

            <div className="mr-success-progress">
              <span />
            </div>

            <div className="mr-redirect-text">
              <span className="mr-mini-spinner" />
              Preparing your dashboard...
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
