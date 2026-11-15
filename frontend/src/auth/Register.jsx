import React, { useState } from "react";

const API_URL = "http://127.0.0.1:8000";

export default function Register({
  onRegister,
  onSwitchToLogin,
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleRegister = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }

    if (!phone.trim()) {
      setError("Please enter your phone number.");
      return;
    }

    if (!password) {
      setError("Please enter a password.");
      return;
    }

    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Registration failed."
        );
      }

      setSuccess(
        "Registration successful. You can now sign in."
      );

      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setConfirmPassword("");

      // Give the parent the registered user
      if (onRegister) {
        onRegister(data.user);
      }

    } catch (err) {
      console.error("Registration error:", err);
      setError(err.message || "Unable to register.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>

        {/* Header */}
        <div style={styles.header}>

          <div style={styles.logo}>
            🚑
          </div>

          <h1 style={styles.title}>
            MediRescue AI
          </h1>

          <p style={styles.subtitle}>
            Create your emergency response account
          </p>

        </div>

        <div style={styles.sectionTitle}>
          Create Account
        </div>

        <p style={styles.description}>
          Register to access emergency assistance,
          hospital matching, ambulance tracking and
          family emergency alerts.
        </p>

        {/* Error */}
        {error && (
          <div style={styles.error}>
            ⚠️ {error}
          </div>
        )}

        {/* Success */}
        {success && (
          <div style={styles.success}>
            ✅ {success}
          </div>
        )}

        <form onSubmit={handleRegister}>

          {/* Full name */}
          <label style={styles.label}>
            Full Name
          </label>

          <input
            type="text"
            placeholder="Enter your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            style={styles.input}
            disabled={loading}
          />

          {/* Email */}
          <label style={styles.label}>
            Email Address
          </label>

          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.input}
            disabled={loading}
          />

          {/* Phone */}
          <label style={styles.label}>
            Phone Number
          </label>

          <input
            type="tel"
            placeholder="Enter your phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={styles.input}
            disabled={loading}
          />

          {/* Password */}
          <label style={styles.label}>
            Password
          </label>

          <input
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
            disabled={loading}
          />

          {/* Confirm password */}
          <label style={styles.label}>
            Confirm Password
          </label>

          <input
            type="password"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChange={(e) =>
              setConfirmPassword(e.target.value)
            }
            style={styles.input}
            disabled={loading}
          />

          {/* Register */}
          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.button,
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading
              ? "Creating Account..."
              : "Create Account"}
          </button>

        </form>

        {/* Login */}
        <div style={styles.switchText}>
          Already have an account?
        </div>

        <button
          type="button"
          onClick={onSwitchToLogin}
          style={styles.secondaryButton}
          disabled={loading}
        >
          Sign In
        </button>

        {/* Development note */}
        <div style={styles.demoNote}>
          <strong>MediRescue AI</strong>
          <br />
          Your information is stored in the project database.
        </div>

      </div>
    </div>
  );
}


const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    background:
      "linear-gradient(135deg, #eef5ff 0%, #f8fbff 50%, #eefaf4 100%)",
    padding: "30px 20px",
    boxSizing: "border-box",
    fontFamily:
      "Inter, Arial, Helvetica, sans-serif",
  },

  card: {
    width: "100%",
    maxWidth: "480px",
    background: "#ffffff",
    borderRadius: "20px",
    padding: "38px",
    boxSizing: "border-box",
    boxShadow:
      "0 15px 50px rgba(0, 0, 0, 0.12)",
  },

  header: {
    textAlign: "center",
    marginBottom: "26px",
  },

  logo: {
    fontSize: "50px",
    marginBottom: "8px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: "800",
    color: "#14213d",
  },

  subtitle: {
    marginTop: "8px",
    marginBottom: 0,
    color: "#667085",
    fontSize: "14px",
  },

  sectionTitle: {
    fontSize: "23px",
    fontWeight: "700",
    color: "#14213d",
    marginBottom: "8px",
  },

  description: {
    color: "#667085",
    fontSize: "14px",
    lineHeight: "1.6",
    marginBottom: "18px",
  },

  label: {
    display: "block",
    fontSize: "14px",
    fontWeight: "600",
    color: "#344054",
    marginBottom: "7px",
    marginTop: "15px",
  },

  input: {
    width: "100%",
    padding: "13px 14px",
    borderRadius: "10px",
    border: "1px solid #d0d5dd",
    fontSize: "15px",
    outline: "none",
    boxSizing: "border-box",
  },

  button: {
    width: "100%",
    marginTop: "24px",
    padding: "14px",
    border: "none",
    borderRadius: "10px",
    background: "#12b76a",
    color: "#ffffff",
    fontSize: "16px",
    fontWeight: "700",
    cursor: "pointer",
  },

  secondaryButton: {
    width: "100%",
    padding: "12px",
    borderRadius: "10px",
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    fontSize: "15px",
    fontWeight: "600",
    cursor: "pointer",
  },

  switchText: {
    textAlign: "center",
    marginTop: "24px",
    marginBottom: "10px",
    color: "#667085",
    fontSize: "14px",
  },

  error: {
    padding: "12px 14px",
    borderRadius: "10px",
    background: "#fef3f2",
    border: "1px solid #fecdca",
    color: "#b42318",
    fontSize: "14px",
    marginBottom: "15px",
  },

  success: {
    padding: "12px 14px",
    borderRadius: "10px",
    background: "#ecfdf3",
    border: "1px solid #abefc6",
    color: "#067647",
    fontSize: "14px",
    marginBottom: "15px",
  },

  demoNote: {
    marginTop: "25px",
    padding: "12px",
    borderRadius: "10px",
    background: "#f2f4f7",
    color: "#667085",
    fontSize: "12px",
    lineHeight: "1.5",
    textAlign: "center",
  },
};