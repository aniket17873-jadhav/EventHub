
import { useState } from "react";
import API from "./api";
import "./login.css";

function Register({ onRegisterSuccess, onGoToLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState("student");
  const [inviteCode, setInviteCode] = useState("");

  async function handleRegister(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await API.post("/auth/register", {
        name,
        email,
        password,
        role,
        organizer_invite_code: role === "organizer" ? inviteCode : undefined,
      });

      setMessage("Account created successfully!");

      onRegisterSuccess?.(role);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <form className="login-card" onSubmit={handleRegister}>
        <h2>Create Account</h2>
        <p>Join EventHub and explore college events.</p>

        <div className="role-picker" aria-label="Registration account type">
          <button type="button" className={role === "student" ? "active" : ""} onClick={() => setRole("student")}>
            Student
          </button>
          <button type="button" className={role === "organizer" ? "active" : ""} onClick={() => setRole("organizer")}>
            Organizer
          </button>
        </div>

        <label>Full Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your name"
          required
        />

        <label>Email Address</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
          required
        />

        <label>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 8 characters"
          minLength={8}
          maxLength={128}
          required
        />

        {role === "organizer" && (
          <>
            <label>Organizer Invite Code</label>
            <input
              type="password"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Enter organizer invite code"
              required
            />
          </>
        )}

        {message && <p>{message}</p>}
        {error && <p className="login-error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Creating Account..." : "Register"}
        </button>

        <p>
          Already have an account?{" "}
          <button type="button" onClick={onGoToLogin}>
            Login
          </button>
        </p>
      </form>
    </div>
  );
}

export default Register;
