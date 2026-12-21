import API from "../api";

export const getRegistrations = () => API.get("/registrations");
export const registerForEvent = (eventId) =>
  API.post("/registrations", { event_id: eventId });
export const cancelRegistration = (registrationId) =>
  API.delete(`/registrations/${registrationId}`);
