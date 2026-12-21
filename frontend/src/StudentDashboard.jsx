import { useEffect, useMemo, useState } from "react";
import { getEvents } from "./services/eventApi";
import {
  cancelRegistration,
  getRegistrations,
  registerForEvent,
} from "./services/registrationApi";

function StudentDashboard({ user, onLogout }) {
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [section, setSection] = useState("events");
  const [selectedEvent, setSelectedEvent] = useState(null);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [eventsResponse, registrationsResponse] = await Promise.all([
        getEvents(),
        getRegistrations(),
      ]);
      setEvents(eventsResponse.data);
      setRegistrations(registrationsResponse.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const registeredEventIds = useMemo(
    () => new Set(registrations.map((registration) => registration.event_id)),
    [registrations]
  );

  const eventById = useMemo(
    () => new Map(events.map((event) => [event.id, event])),
    [events]
  );

  async function handleRegister(eventId) {
    if (registeredEventIds.has(eventId)) return;
    setActionId(eventId);
    setNotice("");
    setError("");
    try {
      await registerForEvent(eventId);
      setNotice("Registration successful.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to register for this event.");
    } finally {
      setActionId(null);
    }
  }

  async function handleCancel(registrationId) {
    setActionId(registrationId);
    setNotice("");
    setError("");
    try {
      await cancelRegistration(registrationId);
      setNotice("Registration cancelled.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to cancel registration.");
    } finally {
      setActionId(null);
    }
  }

  return (
    <div className="dashboard">
      <aside className="dashboard-sidebar">
        <h2>EventHub</h2>
        <nav>
          <button className={section === "events" ? "active" : ""} onClick={() => setSection("events")}>
            Browse Events
          </button>
          <button className={section === "registrations" ? "active" : ""} onClick={() => setSection("registrations")}>
            My Registrations
          </button>
          <button className={section === "profile" ? "active" : ""} onClick={() => setSection("profile")}>
            Profile
          </button>
        </nav>
        <button className="sidebar-logout" onClick={onLogout}>Logout</button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <p>Student Dashboard</p>
            <h1>Welcome, {user.name}</h1>
          </div>
          <div className="dashboard-header-actions">
            <div className="avatar" aria-hidden="true">{user.name?.charAt(0)?.toUpperCase()}</div>
            <button className="button danger" onClick={onLogout}>Logout</button>
          </div>
        </header>

        {notice && <div className="alert success">{notice}</div>}
        {error && <div className="alert error">{error}</div>}

        {loading ? (
          <div className="loading">Loading dashboard...</div>
        ) : section === "events" ? (
          <>
            <div className="section-heading">
              <div>
                <h2>Upcoming Events</h2>
                <p>Discover and register for college events.</p>
              </div>
            </div>
            {events.length === 0 ? (
              <div className="empty-state">No events available yet.</div>
            ) : (
              <div className="event-grid dashboard-grid">
                {events.map((event) => {
                  const isRegistered = registeredEventIds.has(event.id);
                  return (
                    <article className="event-card" key={event.id}>
                      <h3>{event.title}</h3>
                      <p>{event.description}</p>
                      <div className="event-details">
                        <p>Venue: {event.venue}</p>
                        <p>Capacity: {event.capacity}</p>
                      </div>
                      <div className="card-actions">
                        <button className="button secondary" onClick={() => setSelectedEvent(event)}>View Details</button>
                        <button
                          className="button"
                          disabled={isRegistered || actionId === event.id}
                          onClick={() => handleRegister(event.id)}
                        >
                          {actionId === event.id ? "Registering..." : isRegistered ? "Registered" : "Register"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : section === "registrations" ? (
          <>
            <div className="section-heading">
              <div>
                <h2>My Registrations</h2>
                <p>Events you are currently registered for.</p>
              </div>
            </div>
            {registrations.length === 0 ? (
              <div className="empty-state">You have no registrations yet.</div>
            ) : (
              <div className="registration-list">
                {registrations.map((registration) => {
                  const event = eventById.get(registration.event_id);
                  return (
                    <div className="registration-row" key={registration.id}>
                      <div>
                        <h3>{event?.title || `Event #${registration.event_id}`}</h3>
                        <p>{event?.venue || "Venue unavailable"}</p>
                      </div>
                      <button
                        className="button danger"
                        disabled={actionId === registration.id}
                        onClick={() => handleCancel(registration.id)}
                      >
                        {actionId === registration.id ? "Cancelling..." : "Cancel"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <section className="profile-card">
            <h2>Student Profile</h2>
            <dl>
              <div><dt>Name</dt><dd>{user.name}</dd></div>
              <div><dt>Email</dt><dd>{user.email}</dd></div>
              <div><dt>Role</dt><dd>{user.role}</dd></div>
            </dl>
          </section>
        )}
      </main>

      {selectedEvent && (
        <div className="modal-backdrop" onMouseDown={() => setSelectedEvent(null)}>
          <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedEvent(null)}>Close</button>
            <h2>{selectedEvent.title}</h2>
            <p>{selectedEvent.description}</p>
            <p><strong>Venue:</strong> {selectedEvent.venue}</p>
            <p><strong>Capacity:</strong> {selectedEvent.capacity}</p>
            <button
              className="button"
              disabled={registeredEventIds.has(selectedEvent.id)}
              onClick={() => handleRegister(selectedEvent.id)}
            >
              {registeredEventIds.has(selectedEvent.id) ? "Registered" : "Register"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentDashboard;
