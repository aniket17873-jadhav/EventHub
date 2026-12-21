import { useEffect, useState } from "react";
import API from "./api";
import Register from "./register";
import Login from "./login";
import StudentDashboard from "./StudentDashboard";
import OrganizerDashboard from "./OrganizerDashboard";
import "./App.css";

function App() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRegister, setShowRegister] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [error, setError] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [loginRole, setLoginRole] = useState("student");

  function roleFromToken(token) {
    try {
      const payloadPart = token?.split(".")[1];
      if (!payloadPart) return null;
      const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized.padEnd(normalized.length + ((4 - normalized.length % 4) % 4), "=");
      return JSON.parse(window.atob(padded)).role?.toLowerCase() || null;
    } catch {
      return null;
    }
  }

  function normalizeUser(user, token) {
    return {
      ...user,
      role:
        (typeof user?.role === "string" ? user.role.toLowerCase() : null) ||
        roleFromToken(token),
    };
  }

  useEffect(() => {
    async function restoreSession() {
      const token = window.localStorage.getItem("eventhub_token");
      if (!token) {
        setAuthLoading(false);
        return;
      }
      try {
        API.defaults.headers.common.Authorization = `Bearer ${token}`;
        const response = await API.get("/auth/me");
        setCurrentUser(normalizeUser(response.data, token));
      } catch {
        window.localStorage.removeItem("eventhub_token");
        delete API.defaults.headers.common.Authorization;
      } finally {
        setAuthLoading(false);
      }
    }
    restoreSession();
  }, []);

  useEffect(() => {
    async function fetchEvents() {
      try {
        const response = await API.get("/events");
        setEvents(response.data);
      } catch (err) {
        setError(err.response?.data?.detail || "Unable to load events. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    fetchEvents();
  }, []);

  function handleLogout() {
    window.localStorage.removeItem("eventhub_token");
    delete API.defaults.headers.common.Authorization;
    setCurrentUser(null);
    setAuthError("");
  }

  function handleLoginSuccess(token, user) {
    window.localStorage.setItem("eventhub_token", token);
    API.defaults.headers.common.Authorization = `Bearer ${token}`;
    const normalizedUser = normalizeUser(user, token);
    setAuthError(
      normalizedUser.role
        ? ""
        : "Login succeeded, but the account role could not be determined."
    );
    setCurrentUser(normalizedUser);
    setShowLogin(false);
  }

  if (authLoading) {
    return <div className="app-loading">Loading EventHub...</div>;
  }

  if (currentUser?.role === "student") {
    return <StudentDashboard user={currentUser} onLogout={handleLogout} />;
  }

  if (currentUser?.role === "organizer") {
    return <OrganizerDashboard user={currentUser} onLogout={handleLogout} />;
  }

  if (currentUser) {
    return (
      <main className="app-loading">
        <div>
          <h2>Account role unavailable</h2>
          <p>{authError || "The authenticated profile did not include a recognized student or organizer role."}</p>
          <button className="button" onClick={handleLogout}>Logout</button>
        </div>
      </main>
    );
  }

  return (
    <div className="app">
      <nav className="navbar">
        <h2>EventHub</h2>
        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#events">Events</a>
          <button className="login-btn auth-action" onClick={() => {
            setLoginRole("student");
            setShowLogin(true);
            setShowRegister(false);
          }}>
            Login
          </button>
          <button className="login-btn auth-action" onClick={() => { setShowRegister(true); setShowLogin(false); }}>
            Register
          </button>
        </div>
      </nav>

      {showRegister && (
        <Register
          onRegisterSuccess={(role) => {
            setLoginRole(role || "student");
            setShowRegister(false);
            setShowLogin(true);
          }}
          onGoToLogin={() => {
            setLoginRole("student");
            setShowRegister(false);
            setShowLogin(true);
          }}
        />
      )}
      {showLogin && <Login initialRole={loginRole} onLoginSuccess={handleLoginSuccess} />}
      {authError && <div className="alert error">{authError}</div>}

      <section className="hero" id="home">
        <h1>Discover Events. Create Memories.</h1>
        <p>Find exciting college events, register and participate.</p>
        <a href="#events" className="explore-btn">Explore Events</a>
      </section>

      <section className="events-section" id="events">
        <h2>Upcoming Events</h2>
        {loading && <p>Loading events...</p>}
        {error && <p className="login-error">{error}</p>}
        {!loading && !error && events.length === 0 && <p>No events available yet.</p>}
        <div className="event-grid">
          {events.map((event) => (
            <div className="event-card" key={event.id}>
              <h3>{event.title}</h3>
              <p>{event.description}</p>
              <div className="event-details">
                <p>Venue: {event.venue}</p>
                <p>Capacity: {event.capacity}</p>
              </div>
              <button className="button" onClick={() => { setShowLogin(true); setShowRegister(false); }}>
                Login to Register
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default App;
