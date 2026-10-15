import axios from "axios";

// One place for how this server calls the Python service (address, shared key, limits).
export const postToPython = (path, formData, { timeout } = {}) =>
  axios.post(`${process.env.PYTHON_API_URL || "http://localhost:8000"}${path}`, formData, {
    headers: {
      ...formData.getHeaders(),
      // Optional shared secret so only this server can call the Python service.
      ...(process.env.INTERNAL_API_KEY && { "x-api-key": process.env.INTERNAL_API_KEY }),
    },
    maxBodyLength: Infinity, // file uploads
    timeout: timeout ?? (Number(process.env.PYTHON_API_TIMEOUT_MS) || 120_000),
  });
