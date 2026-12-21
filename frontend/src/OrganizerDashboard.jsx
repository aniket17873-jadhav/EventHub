import { useEffect, useMemo, useState } from "react";
import {
  createEvent,
  deleteEvent,
  getEvents,
  updateEvent,
} from "./services/eventApi";
import { getRegistrations } from "./services/registrationApi";

const emptyForm = {
  title: "",
  description: "",
  venue: "",
  capacity: "",
};

function OrganizerDashboard({ user, onLogout }) {
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [section, setSection] = useState("events");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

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
      setError(err.response?.data?.detail || "Unable to load organizer data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const counts = useMemo(() => {
    const result = {};
    registrations.forEach((registration) => {
      result[registration.event_id] = (result[registration.event_id] || 0) + 1;
    });
    return result;
  }, [registrations]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(event) {
    setEditingId(event.id);
    setForm({
      title: event.title,
      description: event.description,
      venue: event.venue,
      capacity: event.capacity,
    });
    setShowForm(true);
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setActionLoading(true);
    setNotice("");
    setError("");
    const payload = { ...form, capacity: Number(form.capacity) };
    try {
      if (editingId) {
        await updateEvent(editingId, payload);
        setNotice("Event updated successfully.");
      } else {
        await createEvent(payload);
        setNotice("Event created successfully.");
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to save event.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setActionLoading(true);
    setNotice("");
    setError("");
    try {
      await deleteEvent(deleteTarget.id);
      setNotice("Event deleted successfully.");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete event.");
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="dashboard">
      <aside className="dashboard-sidebar">
        <h2>EventHub</h2>
        <nav>
          <button className={section === "events" ? "active" : ""} onClick={() => setSection("events")}>
            Manage Events
          </button>
          <button className={section === "registrations" ? "active" : ""} onClick={() => setSection("registrations")}>
            All Registrations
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
            <p>Organizer Dashboard</p>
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
                <h2>Manage Events</h2>
                <p>Create and maintain EventHub events.</p>
              </div>
              <button className="button" onClick={openCreate}>Create Event</button>
            </div>
            {events.length === 0 ? (
              <div className="empty-state">No events have been created.</div>
            ) : (
              <div className="event-grid dashboard-grid">
                {events.map((event) => (
                  <article className="event-card" key={event.id}>
                    <h3>{event.title}</h3>
                    <p>{event.description}</p>
                    <div className="event-details">
                      <p>Venue: {event.venue}</p>
                      <p>Capacity: {counts[event.id] || 0}/{event.capacity}</p>
                    </div>
                    <div className="card-actions">
                      <button className="button secondary" onClick={() => openEdit(event)}>Edit</button>
                      <button className="button danger" onClick={() => setDeleteTarget(event)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : section === "registrations" ? (
          <>
            <div className="section-heading">
              <div>
                <h2>All Registrations</h2>
                <p>Student registrations across events.</p>
              </div>
            </div>
            {registrations.length === 0 ? (
              <div className="empty-state">No registrations have been submitted.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Student</th><th>Event</th><th>Registration ID</th></tr>
                  </thead>
                  <tbody>
                    {registrations.map((registration) => (
                      <tr key={registration.id}>
                        <td>{registration.student_name}</td>
                        <td>{events.find((event) => event.id === registration.event_id)?.title || `Event #${registration.event_id}`}</td>
                        <td>{registration.id}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <section className="profile-card">
            <h2>Organizer Profile</h2>
            <dl>
              <div><dt>Name</dt><dd>{user.name}</dd></div>
              <div><dt>Email</dt><dd>{user.email}</dd></div>
              <div><dt>Role</dt><dd>{user.role}</dd></div>
            </dl>
          </section>
        )}
      </main>

      {showForm && (
        <div className="modal-backdrop" onMouseDown={() => setShowForm(false)}>
          <form className="modal event-form" onMouseDown={(event) => event.stopPropagation()} onSubmit={handleSubmit}>
            <button type="button" className="modal-close" onClick={() => setShowForm(false)}>Close</button>
            <h2>{editingId ? "Edit Event" : "Create Event"}</h2>
            <label>Title<input name="title" value={form.title} onChange={updateField} minLength={3} maxLength={100} required /></label>
            <label>Description<textarea name="description" value={form.description} onChange={updateField} required /></label>
            <label>Venue<input name="venue" value={form.venue} onChange={updateField} minLength={2} maxLength={100} required /></label>
            <label>Capacity<input name="capacity" type="number" value={form.capacity} onChange={updateField} min={1} required /></label>
            <button className="button" type="submit" disabled={actionLoading}>
              {actionLoading ? "Saving..." : editingId ? "Save Changes" : "Create Event"}
            </button>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" onMouseDown={() => setDeleteTarget(null)}>
          <div className="modal confirm-modal" onMouseDown={(event) => event.stopPropagation()}>
            <h2>Delete event?</h2>
            <p>Delete "{deleteTarget.title}"? This action cannot be undone.</p>
            <div className="card-actions">
              <button className="button secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="button danger" onClick={handleDelete} disabled={actionLoading}>
                {actionLoading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default OrganizerDashboard;
