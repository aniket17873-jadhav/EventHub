
import { useState } from "react";
import API from "./api";
import "./login.css";

function Login({ onLoginSuccess, initialRole = "student" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState(initialRole);

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const formData = new URLSearchParams();
      formData.append("username", email);
      formData.append("password", password);

      const response = await API.post(
        "/auth/login",
        formData
      );

      const token = response.data.access_token;
      API.defaults.headers.common.Authorization = `Bearer ${token}`;

      const userResponse = await API.get("/auth/me");
      const actualRole = userResponse.data.role?.toLowerCase();
      if (actualRole !== role) {
        throw {
          response: {
            data: {
              detail: `This account is registered as ${actualRole || "an unknown role"}, not ${role}.`,
            },
          },
        };
      }

      onLoginSuccess(token, userResponse.data);

    } catch (err) {
      delete API.defaults.headers.common.Authorization;
      setError(
        err.response?.data?.detail || "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <form className="login-card" onSubmit={handleLogin}>
        <h2>Welcome Back</h2>
        <p>Login to your EventHub account</p>

        <div className="role-picker" aria-label="Login account type">
          <button type="button" className={role === "student" ? "active" : ""} onClick={() => setRole("student")}>
            Student Login
          </button>
          <button type="button" className={role === "organizer" ? "active" : ""} onClick={() => setRole("organizer")}>
            Organizer Login
          </button>
        </div>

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
          placeholder="Enter your password"
          required
        />

        {error && <p className="login-error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Login"}
        </button>
      </form>
    </div>
  );
}

export default Login;
