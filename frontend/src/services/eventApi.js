import API from "../api";

export const getEvents = () => API.get("/events");
export const getEvent = (eventId) => API.get(`/events/${eventId}`);
export const createEvent = (event) => API.post("/events", event);
export const updateEvent = (eventId, event) => API.put(`/events/${eventId}`, event);
export const deleteEvent = (eventId) => API.delete(`/events/${eventId}`);
